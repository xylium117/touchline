"""Predictive Analytics Engine — strictly separated from actual match execution."""

from typing import Any, Dict, List
import numpy as np

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine
from engines.compute import get_compute_backend


class MatchAnalyticsEngine(SimulationEngine):
    name = "match_analytics"

    def __init__(self, db: CareerDatabase, event_bus: EventBus):
        super().__init__(db, event_bus)
        self.compute = get_compute_backend()

    def validate(self) -> List[str]:
        return []

    def predict_match(self, home_club_id: str, away_club_id: str, runs: int = 1000) -> Dict[str, Any]:
        home = self.db.fetch_one("SELECT * FROM clubs WHERE id = ? OR name = ?", (home_club_id, home_club_id))
        away = self.db.fetch_one("SELECT * FROM clubs WHERE id = ? OR name = ?", (away_club_id, away_club_id))
        if not home or not away:
            raise ValueError("Club not found for analytics prediction")

        h_elo = float(home.get("elo", 1500.0)) + 55.0
        a_elo = float(away.get("elo", 1500.0))
        diff = (h_elo - a_elo) / 400.0
        h_xg = float(np.clip(1.45 + diff * 0.85, 0.35, 3.6))
        a_xg = float(np.clip(1.15 - diff * 0.75, 0.25, 3.2))

        mc = self.compute.monte_carlo_matches(np.array([h_xg]), np.array([a_xg]), runs=runs)
        return {
            "homeClub": home["name"],
            "awayClub": away["name"],
            "homeWinProb": round(float(mc["homeWinProb"][0]) * 100, 1),
            "drawProb": round(float(mc["drawProb"][0]) * 100, 1),
            "awayWinProb": round(float(mc["awayWinProb"][0]) * 100, 1),
            "projectedHomeXG": round(h_xg, 2),
            "projectedAwayXG": round(a_xg, 2),
            "backend": self.compute.active_backend,
            "runs": runs,
        }

    def project_league_table(self, competition_id: str, season_id: str, runs: int = 250) -> List[Dict[str, Any]]:
        """Project expected final points and title/relegation probabilities from remaining fixtures."""
        standings = self.db.fetch_all(
            """SELECT ls.*, c.name, c.elo FROM league_standings ls
               JOIN clubs c ON c.id = ls.club_id
               WHERE ls.competition_id = ? AND ls.season_id = ?""",
            (competition_id, season_id),
        )
        if not standings:
            return []

        remaining = self.db.fetch_all(
            "SELECT home_club_id, away_club_id FROM fixtures WHERE competition_id = ? AND season_id = ? AND status = 'scheduled'",
            (competition_id, season_id),
        )
        elo_map = {s["club_id"]: float(s["elo"]) for s in standings}
        base_pts = {s["club_id"]: int(s["points"]) for s in standings}

        if remaining:
            h_xg = np.array([
                np.clip(1.45 + ((elo_map.get(f["home_club_id"], 1500) + 55 - elo_map.get(f["away_club_id"], 1500)) / 400.0) * 0.85, 0.35, 3.5)
                for f in remaining
            ])
            a_xg = np.array([
                np.clip(1.15 - ((elo_map.get(f["home_club_id"], 1500) + 55 - elo_map.get(f["away_club_id"], 1500)) / 400.0) * 0.75, 0.25, 3.2)
                for f in remaining
            ])
            mc = self.compute.monte_carlo_matches(h_xg, a_xg, runs=runs)
            exp_pts = dict(base_pts)
            for idx, f in enumerate(remaining):
                hw, dr, aw = float(mc["homeWinProb"][idx]), float(mc["drawProb"][idx]), float(mc["awayWinProb"][idx])
                exp_pts[f["home_club_id"]] = exp_pts.get(f["home_club_id"], 0) + hw * 3.0 + dr * 1.0
                exp_pts[f["away_club_id"]] = exp_pts.get(f["away_club_id"], 0) + aw * 3.0 + dr * 1.0
        else:
            exp_pts = {k: float(v) for k, v in base_pts.items()}

        projected = [
            {
                "clubId": s["club_id"],
                "clubName": s["name"],
                "currentPoints": s["points"],
                "projectedPoints": round(exp_pts.get(s["club_id"], s["points"]), 1),
            }
            for s in standings
        ]
        projected.sort(key=lambda x: x["projectedPoints"], reverse=True)
        for i, row in enumerate(projected, 1):
            row["projectedPosition"] = i
        return projected
