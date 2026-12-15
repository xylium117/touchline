"""International Football Engine — national teams, FIFA windows, call-ups, and international fixtures."""

from datetime import datetime, timedelta
import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


# FIFA-style international break windows: (month, start_day, end_day)
INTERNATIONAL_WINDOWS = [
    (9, 2, 10),
    (10, 7, 15),
    (11, 11, 19),
    (3, 17, 25),
    (6, 2, 10),
]


class InternationalFootballEngine(SimulationEngine):
    name = "international"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def seed_national_teams(self, limit: int = 24) -> int:
        """Seed national teams from existing player nationalities without duplicating player rows."""
        existing = self.db.fetch_one("SELECT COUNT(*) as c FROM national_teams")
        if existing and existing["c"] > 0:
            return int(existing["c"])

        nations = self.db.fetch_all(
            """SELECT nationality, COUNT(*) as cnt, AVG(overall) as avg_ovr
               FROM players WHERE retired = 0 AND nationality IS NOT NULL AND nationality != ''
               GROUP BY nationality HAVING cnt >= 11
               ORDER BY avg_ovr DESC, cnt DESC LIMIT ?""",
            (limit,),
        )
        if not nations:
            nations = self.db.fetch_all(
                """SELECT nationality, COUNT(*) as cnt, AVG(overall) as avg_ovr
                   FROM players WHERE retired = 0 AND nationality IS NOT NULL AND nationality != ''
                   GROUP BY nationality ORDER BY cnt DESC LIMIT ?""",
                (limit,),
            )

        rows = []
        for idx, n in enumerate(nations):
            nat = n["nationality"]
            nid = f"nat_{nat.lower().replace(' ', '_')[:16]}"
            code = nat[:3].upper()
            rep = max(55, min(95, int(round(n["avg_ovr"] or 70))))
            rows.append((nid, nat, nat, code, rep, f"{nat} National Coach", "4-3-3", "{}"))

        if rows:
            with self.db.transaction():
                self.db.executemany(
                    """INSERT OR IGNORE INTO national_teams
                       (id, nation, name, fifa_code, reputation, manager_name, formation, tactics_json)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                    rows,
                )
        return len(rows)

    def is_international_break(self, sim_date: str) -> bool:
        dt = datetime.fromisoformat(sim_date)
        for m, d1, d2 in INTERNATIONAL_WINDOWS:
            if dt.month == m and d1 <= dt.day <= d2:
                return True
        return False

    def is_player_away_on_international_duty(self, player_id: str, sim_date: str) -> bool:
        row = self.db.fetch_one(
            """SELECT id FROM international_callups
               WHERE player_id = ? AND status = 'called_up' AND window_date <= ? AND return_date >= ?""",
            (player_id, sim_date, sim_date),
        )
        return row is not None

    def process_international_window(self, career_id: str, sim_date: str, user_club_id: str = "") -> Dict[str, Any]:
        """Return expired call-ups; during FIFA windows call up players and simulate international friendlies."""
        with self.db.transaction():
            self.db.execute(
                "UPDATE international_callups SET status = 'returned' WHERE status = 'called_up' AND return_date < ?",
                (sim_date,),
            )

        if not self.is_international_break(sim_date):
            return {"inWindow": False, "callups": 0, "matches": 0}

        # Only trigger call-ups once per window
        dt = datetime.fromisoformat(sim_date)
        win_end = None
        win_start = None
        for m, d1, d2 in INTERNATIONAL_WINDOWS:
            if dt.month == m and d1 <= dt.day <= d2:
                win_start = f"{dt.year}-{m:02d}-{d1:02d}"
                win_end = f"{dt.year}-{m:02d}-{d2:02d}"
                break
        if not win_start or not win_end:
            return {"inWindow": False, "callups": 0, "matches": 0}

        already = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM international_callups WHERE window_date = ?",
            (win_start,),
        )
        if already and already["c"] > 0:
            return {"inWindow": True, "callups": 0, "matches": 0}

        self.seed_national_teams()
        teams = self.db.fetch_all("SELECT * FROM national_teams ORDER BY reputation DESC")
        if len(teams) < 2:
            return {"inWindow": True, "callups": 0, "matches": 0}

        r = self.rng.stream("intl_window", win_start)
        callup_rows = []
        user_called: List[str] = []
        team_squads: Dict[str, List[Dict[str, Any]]] = {}

        for t in teams:
            squad = self.db.fetch_all(
                """SELECT p.* FROM players p
                   LEFT JOIN injuries inj ON inj.player_id = p.id AND inj.is_active = 1
                   WHERE p.nationality = ? AND p.retired = 0 AND inj.id IS NULL
                   ORDER BY p.overall DESC LIMIT 18""",
                (t["nation"],),
            )
            if len(squad) < 11:
                continue
            team_squads[t["id"]] = squad
            for p in squad:
                stats = json.loads(p.get("career_stats_json") or "{}")
                caps = int(stats.get("intlCaps", 0))
                callup_rows.append((
                    f"ic_{uuid.uuid4().hex[:10]}", t["id"], p["id"], win_start, win_end, "called_up", caps
                ))
                if user_club_id and p.get("club_id") == user_club_id:
                    user_called.append(f"{p['full_name']} ({t['fifa_code']})")

        if callup_rows:
            with self.db.transaction():
                self.db.executemany(
                    """INSERT INTO international_callups
                       (id, national_team_id, player_id, window_date, return_date, status, caps_before)
                       VALUES (?, ?, ?, ?, ?, ?, ?)""",
                    callup_rows,
                )

        # Simulate paired international friendlies and update caps/goals on existing player rows
        eligible_teams = [t for t in teams if t["id"] in team_squads]
        matches_simmed = 0
        for i in range(0, len(eligible_teams) - 1, 2):
            ht, at = eligible_teams[i], eligible_teams[i + 1]
            h_sq = team_squads[ht["id"]][:11]
            a_sq = team_squads[at["id"]][:11]
            h_ovr = sum(p["overall"] for p in h_sq) / max(1, len(h_sq))
            a_ovr = sum(p["overall"] for p in a_sq) / max(1, len(a_sq))
            diff = (h_ovr - a_ovr) / 12.0
            hg = max(0, min(5, int(round(max(0.2, 1.35 + diff * 0.5 + r.uniform(-0.9, 1.1))))))
            ag = max(0, min(5, int(round(max(0.2, 1.15 - diff * 0.5 + r.uniform(-0.9, 1.1))))))

            with self.db.transaction():
                for side_sq, goals in ((h_sq, hg), (a_sq, ag)):
                    for idx, p in enumerate(side_sq):
                        st = json.loads(p.get("career_stats_json") or "{}")
                        st["intlCaps"] = int(st.get("intlCaps", 0)) + 1
                        if idx == 0 and goals > 0:
                            st["intlGoals"] = int(st.get("intlGoals", 0)) + goals
                        self.db.execute(
                            "UPDATE players SET career_stats_json = ?, condition = MAX(65, condition - 8) WHERE id = ?",
                            (json.dumps(st), p["id"]),
                        )
            matches_simmed += 1

        if user_called:
            with self.db.transaction():
                self.db.execute(
                    """INSERT INTO inbox_messages (id, date, category, priority, title, body, related_entity_id, action_href, is_read)
                       VALUES (?, ?, 'international', 'normal', ?, ?, ?, '/world/nations', 0)""",
                    (
                        f"inb_{uuid.uuid4().hex[:10]}",
                        sim_date,
                        f"International Call-Ups ({len(user_called)} players)",
                        "Players called up for international duty: " + ", ".join(user_called[:8]),
                        user_club_id,
                    ),
                )

        return {"inWindow": True, "callups": len(callup_rows), "matches": matches_simmed}

    def get_national_teams(self) -> List[Dict[str, Any]]:
        self.seed_national_teams()
        return self.db.fetch_all(
            """SELECT nt.*, COUNT(p.id) as player_pool
               FROM national_teams nt
               LEFT JOIN players p ON p.nationality = nt.nation AND p.retired = 0
               GROUP BY nt.id
               ORDER BY nt.reputation DESC, nt.name ASC"""
        )

    def get_national_team_detail(self, nation_id: str) -> Dict[str, Any]:
        team = self.db.fetch_one("SELECT * FROM national_teams WHERE id = ?", (nation_id,))
        if not team:
            raise ValueError("National team not found")
        squad = self.db.fetch_all(
            """SELECT p.*, c.name as club_name
               FROM players p LEFT JOIN clubs c ON c.id = p.club_id
               WHERE p.nationality = ? AND p.retired = 0
               ORDER BY p.overall DESC LIMIT 26""",
            (team["nation"],),
        )
        callups = self.db.fetch_all(
            """SELECT ic.*, p.full_name, p.position, p.overall
               FROM international_callups ic
               JOIN players p ON p.id = ic.player_id
               WHERE ic.national_team_id = ?
               ORDER BY ic.window_date DESC LIMIT 26""",
            (nation_id,),
        )
        return {"team": team, "squad": squad, "recentCallups": callups}

    def run_summer_tournament(self, career_id: str, sim_date: str, season_id: str) -> Optional[Dict[str, Any]]:
        """Run major summer international tournaments (World Cup, Euros/Copa America, AFCON/Asian Cup)."""
        year = int(sim_date[:4])
        if year % 4 == 2:
            t_name = f"FIFA World Cup {year}"
            confed = None
        elif year % 4 == 0:
            t_name = f"UEFA Euro {year}"
            confed = "UEFA"
        else:
            t_name = f"Continental Nations Cup {year}"
            confed = None

        self.seed_national_teams(limit=24)
        teams = self.db.fetch_all(
            "SELECT * FROM national_teams" + (" WHERE confederation = ?" if confed else "") + " ORDER BY reputation DESC LIMIT 16",
            (confed,) if confed else (),
        )
        if len(teams) < 4:
            return None

        r = self.rng.stream("intl_tournament", sim_date)
        contenders = list(teams)
        while len(contenders) > 1:
            next_round = []
            for i in range(0, len(contenders) - 1, 2):
                a, b = contenders[i], contenders[i + 1]
                a_str = float(a.get("reputation") or 75) + r.uniform(-12.0, 12.0)
                b_str = float(b.get("reputation") or 75) + r.uniform(-12.0, 12.0)
                next_round.append(a if a_str >= b_str else b)
            if len(contenders) % 2 == 1:
                next_round.append(contenders[-1])
            contenders = next_round

        champion = contenders[0]
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO news_articles (id, date, category, headline, body, related_club_id, importance)
                   VALUES (?, ?, 'international', ?, ?, NULL, 'high')""",
                (
                    f"news_intl_{uuid.uuid4().hex[:8]}",
                    sim_date,
                    f"{champion['name']} win {t_name}!",
                    f"{champion['name']} lifted the {t_name} trophy after a dramatic knockout campaign.",
                ),
            )
            self.db.execute(
                """INSERT INTO records (id, category, season_id, holder_name, numeric_value, display_value, metadata_json)
                   VALUES (?, 'international_tournament', ?, ?, ?, ?, ?)""",
                (
                    f"rec_intl_{uuid.uuid4().hex[:8]}",
                    season_id,
                    champion["name"],
                    float(champion.get("reputation") or 80),
                    t_name,
                    json.dumps({"tournament": t_name, "nation": champion["nation"]}),
                ),
            )
        return {"tournament": t_name, "champion": champion["name"]}
