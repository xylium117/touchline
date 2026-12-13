"""Squad Operations Engine — hierarchy, captaincy, squad numbers, roles, and depth diagnostics."""

from collections import Counter
import uuid
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine


RECOMMENDED_MIN_DEPTH = {"GK": 2, "CB": 4, "LB": 2, "RB": 2, "CDM": 2, "CM": 4, "CAM": 2, "LW": 2, "RW": 2, "ST": 2}


class SquadOperationsEngine(SimulationEngine):
    name = "squad_operations"

    def validate(self) -> List[str]:
        return []

    def set_captain(self, club_id: str, player_id: str, is_vice: bool = False) -> Dict[str, Any]:
        col = "is_vice_captain" if is_vice else "is_captain"
        with self.db.transaction():
            self.db.execute(f"UPDATE players SET {col} = 0 WHERE club_id = ?", (club_id,))
            self.db.execute(f"UPDATE players SET {col} = 1 WHERE id = ? AND club_id = ?", (player_id, club_id))
        return self.db.fetch_one("SELECT id, full_name, is_captain, is_vice_captain FROM players WHERE id = ?", (player_id,))

    def set_squad_number(self, club_id: str, player_id: str, number: int) -> Dict[str, Any]:
        if number < 1 or number > 99:
            raise ValueError("Squad number must be between 1 and 99")
        with self.db.transaction():
            self.db.execute("UPDATE players SET squad_number = NULL WHERE club_id = ? AND squad_number = ?", (club_id, number))
            self.db.execute("UPDATE players SET squad_number = ? WHERE id = ? AND club_id = ?", (number, player_id, club_id))
        return self.db.fetch_one("SELECT id, full_name, squad_number FROM players WHERE id = ?", (player_id,))

    def set_squad_role(self, club_id: str, player_id: str, role: str) -> Dict[str, Any]:
        with self.db.transaction():
            self.db.execute("UPDATE players SET squad_role = ? WHERE id = ? AND club_id = ?", (role, player_id, club_id))
        return self.db.fetch_one("SELECT id, full_name, squad_role FROM players WHERE id = ?", (player_id,))

    def get_squad_diagnostics(self, club_id: str) -> Dict[str, Any]:
        players = self.db.fetch_all(
            "SELECT * FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC",
            (club_id,),
        )
        pos_counts = Counter(p["position"] for p in players)
        shortages = [
            {"position": pos, "have": pos_counts.get(pos, 0), "recommended": req}
            for pos, req in RECOMMENDED_MIN_DEPTH.items()
            if pos_counts.get(pos, 0) < req
        ]
        aging = [p["full_name"] for p in players if int(p["age"]) >= 31]
        expiring = [p["full_name"] for p in players if str(p.get("contract_until", "")).startswith("2025")]
        avg_age = round(sum(int(p["age"]) for p in players) / max(1, len(players)), 1)
        total_wage = sum(int(p["wage"]) for p in players)
        return {
            "squadSize": len(players),
            "avgAge": avg_age,
            "totalWeeklyWage": total_wage,
            "positionCounts": dict(pos_counts),
            "shortages": shortages,
            "agingPlayers": aging,
            "expiringSoon": expiring,
            "players": players,
        }

    def record_disciplinary_event(
        self,
        player_id: str,
        club_id: str,
        competition_id: str,
        season_id: str,
        card_type: str,
        sim_date: str,
    ) -> Dict[str, Any]:
        """Record yellow/red card and compute automatic suspension bans."""
        rec = self.db.fetch_one(
            "SELECT * FROM disciplinary_records WHERE player_id = ? AND competition_id = ? AND season_id = ?",
            (player_id, competition_id, season_id),
        )
        yellows = int(rec["yellow_cards"]) if rec else 0
        reds = int(rec["red_cards"]) if rec else 0
        susp = int(rec["suspended_matches"]) if rec else 0
        reason = rec["ban_reason"] if rec else ""

        if card_type == "yellow_card":
            yellows += 1
            if yellows in (5, 10, 15):
                ban = 1 if yellows == 5 else 2
                susp += ban
                reason = f"Yellow card accumulation ({yellows})"
        elif card_type == "second_yellow":
            yellows += 1
            reds += 1
            susp += 1
            reason = "Two yellow cards in match"
        elif card_type == "red_card":
            reds += 1
            susp += 3
            reason = "Direct red card"

        rid = rec["id"] if rec else f"disc_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT OR REPLACE INTO disciplinary_records
                   (id, player_id, club_id, competition_id, season_id, yellow_cards, red_cards, suspended_matches, ban_reason, last_updated)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (rid, player_id, club_id, competition_id, season_id, yellows, reds, susp, reason, sim_date),
            )
        return self.db.fetch_one("SELECT * FROM disciplinary_records WHERE id = ?", (rid,))

    def decrement_suspensions_after_match(self, club_id: str, competition_id: str, season_id: str, sim_date: str) -> int:
        rows = self.db.fetch_all(
            "SELECT id, suspended_matches FROM disciplinary_records WHERE club_id = ? AND competition_id = ? AND season_id = ? AND suspended_matches > 0",
            (club_id, competition_id, season_id),
        )
        if not rows:
            return 0
        with self.db.transaction():
            self.db.execute(
                "UPDATE disciplinary_records SET suspended_matches = MAX(0, suspended_matches - 1), last_updated = ? WHERE club_id = ? AND competition_id = ? AND season_id = ? AND suspended_matches > 0",
                (sim_date, club_id, competition_id, season_id),
            )
        return len(rows)

    def is_player_suspended(self, player_id: str, competition_id: str, season_id: str) -> bool:
        row = self.db.fetch_one(
            "SELECT suspended_matches FROM disciplinary_records WHERE player_id = ? AND competition_id = ? AND season_id = ?",
            (player_id, competition_id, season_id),
        )
        return bool(row and int(row["suspended_matches"]) > 0)

    def validate_squad_registration(
        self,
        club_id: str,
        competition_id: str,
        season_id: str,
        player_ids: List[str],
        max_senior: int = 25,
        min_homegrown: int = 8,
        max_foreign: int = 17,
    ) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT nation FROM clubs WHERE id = ?", (club_id,))
        club_nation = club["nation"] if club else "England"
        placeholders = ",".join("?" for _ in player_ids)
        players = self.db.fetch_all(
            f"SELECT id, full_name, age, nationality FROM players WHERE club_id = ? AND retired = 0 AND id IN ({placeholders})",
            tuple([club_id] + list(player_ids)),
        ) if player_ids else []

        senior_players = [p for p in players if int(p["age"]) > 21]
        homegrown = [p for p in senior_players if p["nationality"] == club_nation]
        foreign = [p for p in senior_players if p["nationality"] != club_nation]

        errors: List[str] = []
        if len(senior_players) > max_senior:
            errors.append(f"Senior squad exceeds maximum {max_senior} players ({len(senior_players)} selected)")
        if len(senior_players) >= max_senior and len(homegrown) < min_homegrown:
            errors.append(f"Need at least {min_homegrown} homegrown senior players (have {len(homegrown)})")
        if len(foreign) > max_foreign:
            errors.append(f"Foreign players exceed limit of {max_foreign} ({len(foreign)} selected)")

        return {
            "valid": len(errors) == 0,
            "errors": errors,
            "seniorCount": len(senior_players),
            "homegrownCount": len(homegrown),
            "foreignCount": len(foreign),
            "u21ExemptCount": len(players) - len(senior_players),
            "clubNation": club_nation,
        }

    def register_squad(
        self,
        club_id: str,
        competition_id: str,
        season_id: str,
        player_ids: List[str],
        sim_date: str,
    ) -> Dict[str, Any]:
        check = self.validate_squad_registration(club_id, competition_id, season_id, player_ids)
        if not check["valid"]:
            raise ValueError("; ".join(check["errors"]))

        club_nation = check["clubNation"]
        placeholders = ",".join("?" for _ in player_ids)
        players = self.db.fetch_all(
            f"SELECT id, nationality, squad_number FROM players WHERE club_id = ? AND retired = 0 AND id IN ({placeholders})",
            tuple([club_id] + list(player_ids)),
        ) if player_ids else []

        with self.db.transaction():
            self.db.execute(
                "DELETE FROM squad_registrations WHERE club_id = ? AND competition_id = ? AND season_id = ?",
                (club_id, competition_id, season_id),
            )
            rows = [
                (
                    f"sreg_{uuid.uuid4().hex[:10]}",
                    club_id,
                    competition_id,
                    season_id,
                    p["id"],
                    p.get("squad_number"),
                    1 if p["nationality"] == club_nation else 0,
                    1 if p["nationality"] != club_nation else 0,
                    sim_date,
                )
                for p in players
            ]
            if rows:
                self.db.executemany(
                    """INSERT INTO squad_registrations
                       (id, club_id, competition_id, season_id, player_id, squad_number, is_homegrown, is_foreign, registered_date)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    rows,
                )
        return {"registered": len(rows), "validation": check}

    def get_eligible_xi(
        self,
        club_id: str,
        competition_id: str,
        season_id: str,
        sim_date: str,
    ) -> List[Dict[str, Any]]:
        """Return matchday-eligible players excluding injured, suspended, and international-duty players."""
        reg_count = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM squad_registrations WHERE club_id = ? AND competition_id = ? AND season_id = ?",
            (club_id, competition_id, season_id),
        )
        has_reg = bool(reg_count and reg_count["c"] > 0)

        players = self.db.fetch_all(
            """SELECT p.* FROM players p
               LEFT JOIN injuries inj ON inj.player_id = p.id AND inj.is_active = 1
               LEFT JOIN disciplinary_records dr ON dr.player_id = p.id AND dr.competition_id = ? AND dr.season_id = ? AND dr.suspended_matches > 0
               LEFT JOIN international_callups ic ON ic.player_id = p.id AND ic.status = 'called_up' AND ic.window_date <= ? AND ic.return_date >= ?
               WHERE p.club_id = ? AND p.retired = 0 AND inj.id IS NULL AND dr.id IS NULL AND ic.id IS NULL
               ORDER BY p.overall DESC""",
            (competition_id, season_id, sim_date, sim_date, club_id),
        )
        if has_reg:
            reg_ids = {
                r["player_id"]
                for r in self.db.fetch_all(
                    "SELECT player_id FROM squad_registrations WHERE club_id = ? AND competition_id = ? AND season_id = ?",
                    (club_id, competition_id, season_id),
                )
            }
            filtered = [p for p in players if p["id"] in reg_ids or int(p["age"]) <= 21]
            if len(filtered) >= 11:
                players = filtered
        return players[:11]
