"""Competition & League Engine — leagues, domestic knockout cups, continental brackets, prize money, season rollover."""

from datetime import datetime, timedelta
import json
import uuid
from typing import Any, Dict, List, Optional

from core.career_factory import generate_round_robin_fixtures
from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine
from engines.finances import ClubFinanceEngine


ROUND_NAMES_BY_COUNT = {
    32: ("Round of 32", 1),
    16: ("Round of 16", 2),
    8: ("Quarter-Finals", 3),
    4: ("Semi-Finals", 4),
    2: ("Final", 5),
}


class CompetitionEngine(SimulationEngine):
    name = "competitions"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, finances: ClubFinanceEngine):
        super().__init__(db, event_bus)
        self.finances = finances

    def validate(self) -> List[str]:
        return []

    def initialize_season_cups(self, career_id: str, season_id: str, start_year: int) -> Dict[str, Any]:
        """Seed configurable domestic knockout cup and continental group-to-knockout competition."""
        # 1. Domestic Cup (FA Cup style: 16 clubs, single-leg knockout, ET + penalties)
        eng_clubs = self.db.fetch_all(
            "SELECT id, name, reputation FROM clubs WHERE nation = 'England' ORDER BY reputation DESC LIMIT 16"
        )
        if len(eng_clubs) < 8:
            eng_clubs = self.db.fetch_all("SELECT id, name, reputation FROM clubs ORDER BY reputation DESC LIMIT 16")
        cup_clubs = [c["id"] for c in eng_clubs[:16]]
        if len(cup_clubs) >= 8:
            if len(cup_clubs) < 16:
                cup_clubs = cup_clubs[:8]
            cup_id = "cup_england"
            with self.db.transaction():
                self.db.execute(
                    """INSERT OR REPLACE INTO competitions (id, name, short_name, comp_type, nation, reputation, prize_pool, rules_json)
                       VALUES (?, 'FA Cup', 'FAC', 'cup', 'England', 88, 20000000, ?)""",
                    (cup_id, json.dumps({"legs": 1, "extraTime": True, "penalties": True})),
                )
                self.db.execute(
                    """INSERT OR REPLACE INTO competition_configs
                       (competition_id, format_type, num_teams, group_count, knockout_legs, extra_time_enabled, penalties_enabled, away_goals, prize_pool_json, rules_json)
                       VALUES (?, 'knockout', ?, 0, 1, 1, 1, 0, ?, '{}')""",
                    (cup_id, len(cup_clubs), json.dumps({"round_win": 750_000, "winner": 6_000_000, "runner_up": 3_000_000})),
                )
            self._schedule_knockout_round(
                cup_id, season_id, cup_clubs,
                kickoff_date=f"{start_year}-11-05",
                legs=1,
            )

        # 2. Continental Cup (Champions League style: 16 clubs, 4 groups of 4 -> 2-leg QF & SF -> 1-leg Final)
        ucl_clubs = self.db.fetch_all("SELECT id, name, reputation FROM clubs ORDER BY reputation DESC LIMIT 16")
        if len(ucl_clubs) >= 8:
            ucl_id = "cont_ucl"
            num_groups = 4 if len(ucl_clubs) >= 16 else 2
            top_n = num_groups * 4
            selected = [c["id"] for c in ucl_clubs[:top_n]]
            with self.db.transaction():
                self.db.execute(
                    """INSERT OR REPLACE INTO competitions (id, name, short_name, comp_type, nation, reputation, prize_pool, rules_json)
                       VALUES (?, 'Champions League', 'UCL', 'continental', 'Europe', 98, 120000000, ?)""",
                    (ucl_id, json.dumps({"groups": num_groups, "knockoutLegs": 2, "extraTime": True, "penalties": True})),
                )
                self.db.execute(
                    """INSERT OR REPLACE INTO competition_configs
                       (competition_id, format_type, num_teams, group_count, knockout_legs, extra_time_enabled, penalties_enabled, away_goals, prize_pool_json, rules_json)
                       VALUES (?, 'group_knockout', ?, ?, 2, 1, 1, 0, ?, '{}')""",
                    (ucl_id, top_n, num_groups, json.dumps({"group_win": 2_000_000, "round_win": 5_000_000, "winner": 20_000_000, "runner_up": 12_000_000})),
                )
                self.db.execute("DELETE FROM competition_groups WHERE competition_id = ? AND season_id = ?", (ucl_id, season_id))

            group_names = ["Group A", "Group B", "Group C", "Group D"][:num_groups]
            group_clubs: Dict[str, List[str]] = {g: [] for g in group_names}
            # Pot-seeded snake assignment for balanced groups
            for idx, cid in enumerate(selected):
                g_idx = idx % num_groups if (idx // num_groups) % 2 == 0 else (num_groups - 1 - (idx % num_groups))
                group_clubs[group_names[g_idx]].append(cid)

            group_rows = []
            fix_rows = []
            base_dt = datetime.fromisoformat(f"{start_year}-09-17")
            for gname, g_cids in group_clubs.items():
                for cid in g_cids:
                    group_rows.append((f"cg_{ucl_id}_{season_id}_{gname}_{cid}", ucl_id, season_id, gname, cid))
                # Double round-robin within 4-team group (6 matchdays)
                n = len(g_cids)
                for round_idx in range(n - 1):
                    md1_dt = (base_dt + timedelta(days=round_idx * 14)).date().isoformat()
                    md2_dt = (base_dt + timedelta(days=(round_idx + n - 1) * 14)).date().isoformat()
                    for i in range(n // 2):
                        h = g_cids[i]
                        a = g_cids[n - 1 - i]
                        if round_idx % 2 == 1:
                            h, a = a, h
                        fix_rows.append((f"fix_{uuid.uuid4().hex[:10]}", ucl_id, season_id, gname, round_idx + 1, md1_dt, h, a, "scheduled", None, None, 1, None))
                        fix_rows.append((f"fix_{uuid.uuid4().hex[:10]}", ucl_id, season_id, gname, round_idx + n, md2_dt, a, h, "scheduled", None, None, 2, None))
                    g_cids.insert(1, g_cids.pop())

            with self.db.transaction():
                self.db.executemany(
                    """INSERT OR REPLACE INTO competition_groups
                       (id, competition_id, season_id, group_name, club_id, played, won, drawn, lost, gf, ga, points)
                       VALUES (?, ?, ?, ?, ?, 0, 0, 0, 0, 0, 0, 0)""",
                    group_rows,
                )
                self.db.executemany(
                    """INSERT OR REPLACE INTO fixtures
                       (id, competition_id, season_id, round_name, matchday, date, home_club_id, away_club_id, status, home_score, away_score, leg, aggregate_tie_id)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    fix_rows,
                )

        return {"cupInitialized": True, "uclInitialized": True}

    def _schedule_knockout_round(
        self,
        competition_id: str,
        season_id: str,
        club_ids: List[str],
        kickoff_date: str,
        legs: int = 1,
        avoid_pairs: Optional[set] = None,
    ) -> List[Dict[str, Any]]:
        """Create seeded knockout ties with draw integrity checks."""
        n = len(club_ids)
        if n < 2 or n % 2 != 0:
            return []
        round_name, round_order = ROUND_NAMES_BY_COUNT.get(n, (f"Round of {n}", 1))
        if round_name == "Final":
            legs = 1  # Finals are always single-leg

        # Pair seeded top-vs-bottom while respecting avoid_pairs (e.g. same-group avoidance)
        used = set()
        pairs: List[tuple] = []
        half = n // 2
        top_half = club_ids[:half]
        bot_half = list(reversed(club_ids[half:]))
        for h in top_half:
            if h in used:
                continue
            chosen = None
            for cand in bot_half:
                if cand in used or cand == h:
                    continue
                if avoid_pairs and ((h, cand) in avoid_pairs or (cand, h) in avoid_pairs):
                    continue
                chosen = cand
                break
            if not chosen:
                for cand in club_ids:
                    if cand not in used and cand != h:
                        chosen = cand
                        break
            if chosen:
                used.add(h)
                used.add(chosen)
                pairs.append((h, chosen))

        dt1 = datetime.fromisoformat(kickoff_date)
        dt2 = dt1 + timedelta(days=14)
        tie_rows = []
        fix_rows = []
        created_ties = []
        for idx, (home_id, away_id) in enumerate(pairs, 1):
            tie_id = f"tie_{competition_id}_{round_order}_{uuid.uuid4().hex[:8]}"
            f1_id = f"fix_{uuid.uuid4().hex[:10]}"
            f2_id = f"fix_{uuid.uuid4().hex[:10]}" if legs == 2 else None
            fix_rows.append((f1_id, competition_id, season_id, round_name, round_order * 10 + 1, dt1.date().isoformat(), home_id, away_id, "scheduled", None, None, 1, tie_id))
            if f2_id:
                fix_rows.append((f2_id, competition_id, season_id, round_name, round_order * 10 + 2, dt2.date().isoformat(), away_id, home_id, "scheduled", None, None, 2, tie_id))
            tie_rows.append((tie_id, competition_id, season_id, round_name, round_order, home_id, away_id, f1_id, f2_id, 0, 0, None, "regular", "scheduled"))
            created_ties.append({"id": tie_id, "round_name": round_name, "home_club_id": home_id, "away_club_id": away_id})

        with self.db.transaction():
            self.db.executemany(
                """INSERT OR REPLACE INTO knockout_ties
                   (id, competition_id, season_id, round_name, round_order, home_club_id, away_club_id,
                    leg1_fixture_id, leg2_fixture_id, agg_home, agg_away, winner_club_id, decided_by, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                tie_rows,
            )
            self.db.executemany(
                """INSERT OR REPLACE INTO fixtures
                   (id, competition_id, season_id, round_name, matchday, date, home_club_id, away_club_id, status, home_score, away_score, leg, aggregate_tie_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                fix_rows,
            )
        return created_ties

    def apply_match_result(
        self,
        competition_id: str,
        season_id: str,
        home_id: str,
        away_id: str,
        home_score: int,
        away_score: int,
        fixture_id: Optional[str] = None,
        sim_date: Optional[str] = None,
        career_id: str = "",
    ) -> None:
        comp = self.db.fetch_one("SELECT * FROM competitions WHERE id = ?", (competition_id,))
        if not comp:
            return
        ctype = comp["comp_type"]

        if ctype == "league":
            self._apply_league_result(competition_id, season_id, home_id, away_id, home_score, away_score)
            return

        if ctype in ("cup", "continental"):
            fix = self.db.fetch_one("SELECT * FROM fixtures WHERE id = ?", (fixture_id,)) if fixture_id else None
            if fix and fix.get("aggregate_tie_id"):
                self._apply_knockout_leg_result(career_id, comp, fix, home_score, away_score, sim_date or fix["date"])
            elif ctype == "continental":
                self._apply_group_result(career_id, comp, season_id, home_id, away_id, home_score, away_score, sim_date or "2024-09-17")

    def _apply_league_result(self, competition_id: str, season_id: str, home_id: str, away_id: str, home_score: int, away_score: int) -> None:
        h_pts = 3 if home_score > away_score else (1 if home_score == away_score else 0)
        a_pts = 3 if away_score > home_score else (1 if home_score == away_score else 0)
        h_res = "W" if h_pts == 3 else ("D" if h_pts == 1 else "L")
        a_res = "W" if a_pts == 3 else ("D" if a_pts == 1 else "L")

        with self.db.transaction():
            self.db.execute(
                """UPDATE league_standings SET
                     played = played + 1, won = won + ?, drawn = drawn + ?, lost = lost + ?,
                     gf = gf + ?, ga = ga + ?, points = points + ?, form = SUBSTR(form || ?, -5)
                   WHERE competition_id = ? AND season_id = ? AND club_id = ?""",
                (1 if h_pts == 3 else 0, 1 if h_pts == 1 else 0, 1 if h_pts == 0 else 0,
                 home_score, away_score, h_pts, h_res, competition_id, season_id, home_id),
            )
            self.db.execute(
                """UPDATE league_standings SET
                     played = played + 1, won = won + ?, drawn = drawn + ?, lost = lost + ?,
                     gf = gf + ?, ga = ga + ?, points = points + ?, form = SUBSTR(form || ?, -5)
                   WHERE competition_id = ? AND season_id = ? AND club_id = ?""",
                (1 if a_pts == 3 else 0, 1 if a_pts == 1 else 0, 1 if a_pts == 0 else 0,
                 away_score, home_score, a_pts, a_res, competition_id, season_id, away_id),
            )

    def _apply_group_result(self, career_id: str, comp: Dict[str, Any], season_id: str, home_id: str, away_id: str, home_score: int, away_score: int, sim_date: str) -> None:
        comp_id = comp["id"]
        h_pts = 3 if home_score > away_score else (1 if home_score == away_score else 0)
        a_pts = 3 if away_score > home_score else (1 if home_score == away_score else 0)
        with self.db.transaction():
            self.db.execute(
                """UPDATE competition_groups SET
                     played = played + 1, won = won + ?, drawn = drawn + ?, lost = lost + ?,
                     gf = gf + ?, ga = ga + ?, points = points + ?
                   WHERE competition_id = ? AND season_id = ? AND club_id = ?""",
                (1 if h_pts == 3 else 0, 1 if h_pts == 1 else 0, 1 if h_pts == 0 else 0,
                 home_score, away_score, h_pts, comp_id, season_id, home_id),
            )
            self.db.execute(
                """UPDATE competition_groups SET
                     played = played + 1, won = won + ?, drawn = drawn + ?, lost = lost + ?,
                     gf = gf + ?, ga = ga + ?, points = points + ?
                   WHERE competition_id = ? AND season_id = ? AND club_id = ?""",
                (1 if a_pts == 3 else 0, 1 if a_pts == 1 else 0, 1 if a_pts == 0 else 0,
                 away_score, home_score, a_pts, comp_id, season_id, away_id),
            )

        # Check if all group fixtures are finished -> draw knockout stage
        remaining = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM fixtures WHERE competition_id = ? AND season_id = ? AND aggregate_tie_id IS NULL AND status != 'finished'",
            (comp_id, season_id),
        )
        existing_ties = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM knockout_ties WHERE competition_id = ? AND season_id = ?",
            (comp_id, season_id),
        )
        if remaining and remaining["c"] == 0 and existing_ties and existing_ties["c"] == 0:
            self.advance_from_groups(comp_id, season_id, sim_date)

    def advance_from_groups(self, competition_id: str, season_id: str, sim_date: str) -> List[Dict[str, Any]]:
        groups = self.get_groups(competition_id, season_id)
        winners: List[str] = []
        runners_up: List[str] = []
        avoid_pairs = set()
        for gname, rows in groups.items():
            if len(rows) >= 2:
                w_id, r_id = rows[0]["club_id"], rows[1]["club_id"]
                winners.append(w_id)
                runners_up.append(r_id)
                avoid_pairs.add((w_id, r_id))
        qualifiers = winners + runners_up
        if len(qualifiers) < 2:
            return []
        cfg = self.db.fetch_one("SELECT * FROM competition_configs WHERE competition_id = ?", (competition_id,))
        legs = int(cfg["knockout_legs"]) if cfg else 2
        kickoff = (datetime.fromisoformat(sim_date) + timedelta(days=21)).date().isoformat()
        return self._schedule_knockout_round(competition_id, season_id, qualifiers, kickoff_date=kickoff, legs=legs, avoid_pairs=avoid_pairs)

    def _apply_knockout_leg_result(self, career_id: str, comp: Dict[str, Any], fix: Dict[str, Any], home_score: int, away_score: int, sim_date: str) -> None:
        tie_id = fix["aggregate_tie_id"]
        tie = self.db.fetch_one("SELECT * FROM knockout_ties WHERE id = ?", (tie_id,))
        if not tie or tie["status"] == "completed":
            return

        comp_id = comp["id"]
        season_id = fix["season_id"]
        is_leg1 = (tie["leg1_fixture_id"] == fix["id"])
        match_row = self.db.fetch_one("SELECT extra_time, penalties_home, penalties_away FROM matches WHERE fixture_id = ?", (fix["id"],))

        agg_h = tie["agg_home"]
        agg_a = tie["agg_away"]
        if is_leg1:
            agg_h += home_score
            agg_a += away_score
        else:
            # Leg 2 has tie.away_club_id at home
            agg_h += away_score
            agg_a += home_score

        single_leg = (tie["leg2_fixture_id"] is None)
        tie_complete = single_leg or (not is_leg1)

        if not tie_complete:
            with self.db.transaction():
                self.db.execute(
                    "UPDATE knockout_ties SET agg_home = ?, agg_away = ?, status = 'in_progress' WHERE id = ?",
                    (agg_h, agg_a, tie_id),
                )
            return

        # Resolve tie winner
        decided_by = "regular"
        if agg_h > agg_a:
            winner_id = tie["home_club_id"]
            if match_row and match_row.get("extra_time"):
                decided_by = "extra_time"
        elif agg_a > agg_h:
            winner_id = tie["away_club_id"]
            if match_row and match_row.get("extra_time"):
                decided_by = "extra_time"
        else:
            ph = match_row.get("penalties_home") if match_row else None
            pa = match_row.get("penalties_away") if match_row else None
            if ph is not None and pa is not None and ph != pa:
                decided_by = "penalties"
                if is_leg1:
                    winner_id = tie["home_club_id"] if ph > pa else tie["away_club_id"]
                else:
                    winner_id = tie["away_club_id"] if ph > pa else tie["home_club_id"]
            else:
                decided_by = "penalties"
                winner_id = tie["home_club_id"]

        with self.db.transaction():
            self.db.execute(
                "UPDATE knockout_ties SET agg_home = ?, agg_away = ?, winner_club_id = ?, decided_by = ?, status = 'completed' WHERE id = ?",
                (agg_h, agg_a, winner_id, decided_by, tie_id),
            )

        cfg = self.db.fetch_one("SELECT prize_pool_json FROM competition_configs WHERE competition_id = ?", (comp_id,))
        prizes = json.loads(cfg["prize_pool_json"]) if cfg and cfg.get("prize_pool_json") else {}
        if career_id:
            round_prize = int(prizes.get("round_win", 500_000))
            if round_prize > 0:
                self.finances.record_transaction(career_id, winner_id, sim_date, "prize_money", round_prize, f"{comp['name']} {tie['round_name']} progression", reference_id=tie_id, adjust_transfer_budget=True)

        # Check if entire round is complete
        pending = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM knockout_ties WHERE competition_id = ? AND season_id = ? AND round_order = ? AND status != 'completed'",
            (comp_id, season_id, tie["round_order"]),
        )
        if pending and pending["c"] == 0:
            self._advance_knockout_round(career_id, comp, season_id, tie["round_order"], sim_date, prizes)

    def _advance_knockout_round(
        self,
        career_id: str,
        comp: Dict[str, Any],
        season_id: str,
        completed_round_order: int,
        sim_date: str,
        prizes: Dict[str, Any],
    ) -> None:
        comp_id = comp["id"]
        ties = self.db.fetch_all(
            "SELECT * FROM knockout_ties WHERE competition_id = ? AND season_id = ? AND round_order = ? ORDER BY id",
            (comp_id, season_id, completed_round_order),
        )
        winners = [t["winner_club_id"] for t in ties if t.get("winner_club_id")]
        if len(winners) == 1:
            champ_id = winners[0]
            champ = self.db.fetch_one("SELECT name FROM clubs WHERE id = ?", (champ_id,))
            champ_name = champ["name"] if champ else champ_id
            if career_id:
                win_prize = int(prizes.get("winner", 5_000_000))
                self.finances.record_transaction(career_id, champ_id, sim_date, "prize_money", win_prize, f"{comp['name']} {season_id} Winner", reference_id=comp_id, adjust_transfer_budget=True)
            with self.db.transaction():
                self.db.execute(
                    "INSERT INTO historical_records (id, scope, category, season_id, holder_id, holder_name, value, display_value, metadata_json) VALUES (?, 'competition', 'trophy', ?, ?, ?, 1, ?, ?)",
                    (f"rec_{uuid.uuid4().hex[:8]}", season_id, champ_id, champ_name, f"{comp['name']} {season_id} Winner", json.dumps({"competition_id": comp_id, "competition_name": comp["name"]})),
                )
            return

        if len(winners) >= 2 and len(winners) % 2 == 0:
            cfg = self.db.fetch_one("SELECT knockout_legs FROM competition_configs WHERE competition_id = ?", (comp_id,))
            legs = 1 if len(winners) == 2 else (int(cfg["knockout_legs"]) if cfg else 1)
            kickoff = (datetime.fromisoformat(sim_date) + timedelta(days=21)).date().isoformat()
            self._schedule_knockout_round(comp_id, season_id, winners, kickoff_date=kickoff, legs=legs)

    def get_groups(self, competition_id: str, season_id: str) -> Dict[str, List[Dict[str, Any]]]:
        rows = self.db.fetch_all(
            """SELECT cg.*, c.name as club_name, c.short_name, (cg.gf - cg.ga) as gd
               FROM competition_groups cg
               JOIN clubs c ON c.id = cg.club_id
               WHERE cg.competition_id = ? AND cg.season_id = ?
               ORDER BY cg.group_name ASC, cg.points DESC, gd DESC, cg.gf DESC, c.name ASC""",
            (competition_id, season_id),
        )
        grouped: Dict[str, List[Dict[str, Any]]] = {}
        for r in rows:
            grouped.setdefault(r["group_name"], []).append(r)
        return grouped

    def get_bracket(self, competition_id: str, season_id: str) -> List[Dict[str, Any]]:
        return self.db.fetch_all(
            """SELECT kt.*, hc.name as home_club_name, ac.name as away_club_name, wc.name as winner_club_name
               FROM knockout_ties kt
               JOIN clubs hc ON hc.id = kt.home_club_id
               JOIN clubs ac ON ac.id = kt.away_club_id
               LEFT JOIN clubs wc ON wc.id = kt.winner_club_id
               WHERE kt.competition_id = ? AND kt.season_id = ?
               ORDER BY kt.round_order ASC, kt.id ASC""",
            (competition_id, season_id),
        )

    def get_standings(self, competition_id: str, season_id: str) -> List[Dict[str, Any]]:
        rows = self.db.fetch_all(
            """SELECT ls.*, c.name as club_name, c.short_name, c.reputation,
                      (ls.gf - ls.ga) as gd
               FROM league_standings ls
               JOIN clubs c ON c.id = ls.club_id
               WHERE ls.competition_id = ? AND ls.season_id = ?
               ORDER BY ls.points DESC, gd DESC, ls.gf DESC, c.name ASC""",
            (competition_id, season_id),
        )
        for idx, r in enumerate(rows, 1):
            r["position"] = idx
        return rows

    def finalize_season(self, career_id: str, old_season: str, new_season: str, sim_date: str, new_start_date: str) -> Dict[str, Any]:
        """Distribute prize money, process promotion/relegation, and generate next season's fixtures & cups."""
        leagues = self.db.fetch_all("SELECT * FROM leagues ORDER BY country, tier")
        champions: List[Dict[str, Any]] = []

        by_country: Dict[str, List[Dict[str, Any]]] = {}
        for lg in leagues:
            by_country.setdefault(lg["country"], []).append(lg)

        for lg in leagues:
            lid = lg["id"]
            table = self.get_standings(lid, old_season)
            if not table:
                continue
            champions.append({"league": lg["name"], "league_id": lid, "champion_id": table[0]["club_id"], "champion_name": table[0]["club_name"], "points": table[0]["points"]})

            base_pool = 100_000_000 if int(lg["tier"]) == 1 else 25_000_000
            n = len(table)
            for pos, row in enumerate(table, 1):
                prize = int(base_pool * ((n - pos + 1) / max(1, n * (n + 1) / 2)) * 2.0)
                self.finances.record_transaction(
                    career_id, row["club_id"], sim_date, "prize_money", prize,
                    f"{lg['name']} {old_season} prize money (#{pos})", reference_id=lid, adjust_transfer_budget=True
                )

        for country, clist in by_country.items():
            clist.sort(key=lambda x: int(x["tier"]))
            for i in range(len(clist) - 1):
                upper, lower = clist[i], clist[i + 1]
                u_table = self.get_standings(upper["id"], old_season)
                l_table = self.get_standings(lower["id"], old_season)
                spots = min(int(upper.get("relegation_spots", 3)), len(u_table), len(l_table))
                if spots <= 0:
                    continue
                relegated = [r["club_id"] for r in u_table[-spots:]]
                promoted = [r["club_id"] for r in l_table[:spots]]
                with self.db.transaction():
                    for cid in relegated:
                        self.db.execute("UPDATE clubs SET league_id = ? WHERE id = ?", (lower["id"], cid))
                    for cid in promoted:
                        self.db.execute("UPDATE clubs SET league_id = ? WHERE id = ?", (upper["id"], cid))

        start_year = int(new_season.split("/")[0])
        new_end = f"{start_year + 1}-06-30"
        league_kickoff = f"{start_year}-08-17"
        with self.db.transaction():
            self.db.execute("UPDATE seasons SET is_active = 0 WHERE id = ?", (old_season,))
            self.db.execute(
                "INSERT OR REPLACE INTO seasons (id, start_date, end_date, is_active, summary_json) VALUES (?, ?, ?, 1, '{}')",
                (new_season, new_start_date, new_end),
            )
            for lg in leagues:
                cids = [r["id"] for r in self.db.fetch_all("SELECT id FROM clubs WHERE league_id = ? ORDER BY reputation DESC LIMIT 20", (lg["id"],))]
                if len(cids) < 2:
                    continue
                self.db.executemany(
                    "INSERT OR REPLACE INTO league_standings (competition_id, season_id, club_id, played, won, drawn, lost, gf, ga, points, form) VALUES (?, ?, ?, 0, 0, 0, 0, 0, 0, 0, '')",
                    [(lg["id"], new_season, cid) for cid in cids],
                )
                fix_rows = generate_round_robin_fixtures(cids, lg["id"], new_season, start_date_str=league_kickoff)
                self.db.executemany(
                    "INSERT OR REPLACE INTO fixtures (id, competition_id, season_id, round_name, matchday, date, home_club_id, away_club_id, status, home_score, away_score, leg, aggregate_tie_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    fix_rows,
                )

        self.initialize_season_cups(career_id, new_season, start_year)
        return {"champions": champions, "newSeason": new_season}
