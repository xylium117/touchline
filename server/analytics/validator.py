"""Statistical Integrity Cross-Checker validating event-to-aggregate consistency."""

from typing import Any, Dict, List

from core.database import CareerDatabase


class StatsIntegrityValidator:
    """Validates that match events, shot xG, player stats, and match totals agree."""

    def __init__(self, db: CareerDatabase):
        self.db = db

    def validate(self) -> Dict[str, Any]:
        errors: List[str] = []
        checks = 0

        # 1. Duplicate event IDs
        checks += 1
        dups = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM (SELECT id FROM match_events GROUP BY id HAVING COUNT(*) > 1)"
        )
        if dups and dups["c"] > 0:
            errors.append(f"Found {dups['c']} duplicate match_event IDs")

        # 2. Shot coordinate & probability bounds
        checks += 1
        bad_shots = self.db.fetch_one(
            """SELECT COUNT(*) as c FROM match_events
               WHERE event_type = 'shot' AND (x < 0 OR x > 105 OR y < 0 OR y > 68 OR xg < 0 OR xg > 1)"""
        )
        if bad_shots and bad_shots["c"] > 0:
            errors.append(f"Found {bad_shots['c']} shots with out-of-bounds coordinates or xG")

        # 3. Match-level cross-check: sum(shot_xg) == match_xg and sum(player_goals) == match_score
        matches = self.db.fetch_all("SELECT id, home_club_id, away_club_id, home_score, away_score, home_xg, away_xg FROM matches")
        for m in matches:
            checks += 1
            mid = m["id"]
            mps_cnt = self.db.fetch_one("SELECT COUNT(*) as c FROM match_player_stats WHERE match_id = ?", (mid,))["c"]
            if mps_cnt == 0:
                continue

            for side, cid, score, m_xg in (
                ("home", m["home_club_id"], int(m["home_score"]), float(m["home_xg"])),
                ("away", m["away_club_id"], int(m["away_score"]), float(m["away_xg"])),
            ):
                p_goals = self.db.fetch_one(
                    "SELECT COALESCE(SUM(goals), 0) as g FROM match_player_stats WHERE match_id = ? AND club_id = ?",
                    (mid, cid),
                )["g"]
                if int(p_goals) != score:
                    errors.append(f"Match {mid} {side}: player goals ({p_goals}) != match score ({score})")

                s_xg = self.db.fetch_one(
                    "SELECT COALESCE(SUM(xg), 0) as x FROM match_events WHERE match_id = ? AND team_id = ? AND event_type = 'shot'",
                    (mid, cid),
                )["x"]
                if abs(float(s_xg) - m_xg) > 0.02:
                    errors.append(f"Match {mid} {side}: sum(shot_xg) ({s_xg:.3f}) != match_xg ({m_xg:.3f})")

        return {"valid": len(errors) == 0, "checksRun": checks, "errors": errors}
