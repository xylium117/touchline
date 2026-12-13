"""Predictive Football Analytics: calibrated match probabilities & Monte Carlo league forecasts."""

import math
from typing import Any, Dict, List
import numpy as np

from core.database import CareerDatabase
from intelligence.core.feature_store import FeatureStore
from intelligence.models.baselines import PoissonMatchModel


class PredictiveAnalyticsService:
    """Produces calibrated match and league forecasts separate from Hattrk match execution."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.fs = FeatureStore(db)

    def predict_match(self, home_club_id: str, away_club_id: str) -> Dict[str, Any]:
        hf = self.fs.extract_club_features(home_club_id)
        af = self.fs.extract_club_features(away_club_id)
        elo_diff = (hf["vector"][1] - af["vector"][1]) * 2200.0 + 55.0  # home advantage
        lam_h = max(0.35, min(3.4, 1.38 + (elo_diff / 400.0) * 0.65 + (hf["xiOverall"] - af["xiOverall"]) * 0.02))
        lam_a = max(0.30, min(3.1, 1.18 - (elo_diff / 400.0) * 0.55 - (hf["xiOverall"] - af["xiOverall"]) * 0.018))
        probs = PoissonMatchModel.predict_outcome_probs(lam_h, lam_a)
        return {
            "homeClubId": home_club_id,
            "homeClubName": hf["clubName"],
            "awayClubId": away_club_id,
            "awayClubName": af["clubName"],
            **probs,
            "model": "poisson_elo_calibrated_v1",
            "labelType": "probabilistic_forecast",
        }

    def forecast_competition(self, competition_id: str, runs: int = 200) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        sid = meta["current_season"] if meta else "2024/25"
        standings = self.db.fetch_all(
            """SELECT ls.club_id, ls.points, ls.gf, ls.ga, c.name, c.elo, c.reputation
               FROM league_standings ls JOIN clubs c ON c.id = ls.club_id
               WHERE ls.competition_id = ? AND ls.season_id = ?
               ORDER BY ls.points DESC""",
            (competition_id, sid),
        )
        if not standings:
            return {"competitionId": competition_id, "seasonId": sid, "forecasts": [], "available": False}

        remaining = self.db.fetch_all(
            "SELECT home_club_id, away_club_id FROM fixtures WHERE competition_id = ? AND season_id = ? AND status = 'scheduled'",
            (competition_id, sid),
        )
        cids = [s["club_id"] for s in standings]
        cid_idx = {cid: i for i, cid in enumerate(cids)}
        base_pts = np.array([float(s["points"]) for s in standings], dtype=np.float64)
        elos = np.array([float(s["elo"]) for s in standings], dtype=np.float64)

        rng = np.random.default_rng(2026)
        n = len(cids)
        sim_pts = np.tile(base_pts, (runs, 1))
        for fix in remaining:
            hi = cid_idx.get(fix["home_club_id"])
            ai = cid_idx.get(fix["away_club_id"])
            if hi is None or ai is None:
                continue
            diff = (elos[hi] + 55.0 - elos[ai]) / 400.0
            p_h = max(0.12, min(0.78, 0.44 + diff * 0.25))
            p_d = 0.26
            u = rng.random(runs)
            sim_pts[:, hi] += np.where(u < p_h, 3.0, np.where(u < p_h + p_d, 1.0, 0.0))
            sim_pts[:, ai] += np.where(u >= p_h + p_d, 3.0, np.where(u >= p_h, 1.0, 0.0))

        ranks = np.argsort(-sim_pts, axis=1)
        title_counts = np.zeros(n)
        top4_counts = np.zeros(n)
        rel_counts = np.zeros(n)
        for r in range(runs):
            order = ranks[r]
            title_counts[order[0]] += 1
            for pos_i in order[:4]:
                top4_counts[pos_i] += 1
            for pos_i in order[-3:]:
                rel_counts[pos_i] += 1

        forecasts = []
        for i, s in enumerate(standings):
            forecasts.append({
                "clubId": s["club_id"],
                "clubName": s["name"],
                "currentPoints": int(s["points"]),
                "projectedPoints": round(float(np.mean(sim_pts[:, i])), 1),
                "projectedStd": round(float(np.std(sim_pts[:, i])), 1),
                "titleProb": round(float(title_counts[i] / runs), 3),
                "top4Prob": round(float(top4_counts[i] / runs), 3),
                "relegationProb": round(float(rel_counts[i] / runs), 3),
            })
        forecasts.sort(key=lambda x: x["projectedPoints"], reverse=True)
        return {"competitionId": competition_id, "seasonId": sid, "runs": runs, "forecasts": forecasts, "available": True}
