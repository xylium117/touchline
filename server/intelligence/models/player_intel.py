"""Player Intelligence Service — ability, potential, roles, and stylistic similarity embeddings."""

import math
from typing import Any, Dict, List, Optional
import numpy as np

from core.database import CareerDatabase
from intelligence.core.configuration import ARTIFACTS_DIR
from intelligence.core.feature_store import FeatureStore
from intelligence.learning.supervised import train_and_benchmark_foundational_models
from intelligence.models.baselines import RidgeBaseline
from intelligence.nn.networks import MultiTaskPlayerNet, ResMLP


ROLE_LABELS = ["Goalkeeper", "Defender", "Midfielder", "Attacker"]


class PlayerIntelligenceService:
    """Serves neural + baseline player evaluations, forecasts, role fits, and similarity."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.fs = FeatureStore(db)
        self._mt_net: Optional[MultiTaskPlayerNet] = None
        self._pot_net: Optional[ResMLP] = None
        self._ridge_ab: Optional[RidgeBaseline] = None

    def _ensure_models(self) -> None:
        mt_path = ARTIFACTS_DIR / "player_multitask_v1.npz"
        pot_path = ARTIFACTS_DIR / "player_potential_v1.npz"
        r_path = ARTIFACTS_DIR / "ridge_ability_v1.npz"
        if not mt_path.exists() or not pot_path.exists() or not r_path.exists():
            train_and_benchmark_foundational_models(self.db, limit=1800, epochs=35)
        if self._mt_net is None and mt_path.exists():
            self._mt_net = MultiTaskPlayerNet.load(mt_path)
        if self._pot_net is None and pot_path.exists():
            self._pot_net = ResMLP.load(pot_path)
        if self._ridge_ab is None and r_path.exists():
            self._ridge_ab = RidgeBaseline.load(r_path)

    def evaluate_player(self, player_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        self._ensure_models()
        feat = self.fs.extract_player_features(player_id, as_of_date=as_of_date)
        X = feat["vector"].reshape(1, -1)

        if self._mt_net is not None:
            pred = self._mt_net.predict(X, mc_samples=12)
            est_ability = round(float(pred["ability"][0]), 2)
            ab_std = round(float(pred["abilityStd"][0]), 3)
            est_value = int(math.expm1(max(10.0, min(19.5, float(pred["logValue"][0])))))
            role_probs = [round(float(x), 4) for x in pred["roleProbs"][0]]
            model_used = "player_multitask_v1"
        else:
            est_ability = round(float(self._ridge_ab.predict(X)[0]), 2) if self._ridge_ab else float(feat["overall"])
            ab_std = 2.5
            est_value = feat["value"]
            role_probs = [0.25, 0.25, 0.25, 0.25]
            model_used = "ridge_ability_v1_fallback"

        confidence = round(max(0.35, min(0.96, 0.88 - ab_std * 0.08 + (0.06 if feat["hasMatchSample"] else -0.08))), 3)
        return {
            "playerId": player_id,
            "modelUsed": model_used,
            "labelType": "estimated_prediction",
            "estimatedAbility": est_ability,
            "recordedOverall": feat["overall"],
            "confidenceInterval95": [round(est_ability - 1.96 * ab_std, 1), round(est_ability + 1.96 * ab_std, 1)],
            "uncertaintyStd": ab_std,
            "confidence": confidence,
            "estimatedMarketValue": est_value,
            "roleSuitability": {ROLE_LABELS[i]: role_probs[i] for i in range(4)},
            "hasMatchSample": feat["hasMatchSample"],
            "asOfDate": feat["asOfDate"],
        }

    def forecast_development(self, player_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        self._ensure_models()
        feat = self.fs.extract_player_features(player_id, as_of_date=as_of_date)
        X = feat["vector"].reshape(1, -1)
        if self._pot_net is not None:
            p_mean, p_std = self._pot_net.predict_with_uncertainty(X, mc_samples=15)
            pred_pot = round(float(p_mean[0]), 2)
            std = round(float(p_std[0]), 3)
            model_used = "player_potential_v1"
        else:
            pred_pot = float(feat["potential"])
            std = 2.0
            model_used = "heuristic_fallback"

        return {
            "playerId": player_id,
            "modelUsed": model_used,
            "labelType": "estimated_forecast",
            "currentOverall": feat["overall"],
            "predictedPeakAbility": pred_pot,
            "potentialRange": [round(pred_pot - 1.96 * std, 1), round(min(99.0, pred_pot + 1.96 * std), 1)],
            "uncertaintyStd": std,
            "probabilityReach80Plus": round(float(1.0 / (1.0 + math.exp(-(pred_pot - 80.0) / max(1.0, std)))), 3),
        }

    def recommend_roles(self, player_id: str) -> Dict[str, Any]:
        ev = self.evaluate_player(player_id)
        ranked = sorted(ev["roleSuitability"].items(), key=lambda x: x[1], reverse=True)
        return {
            "playerId": player_id,
            "recommendedRoles": [{"role": r, "suitability": s} for r, s in ranked],
            "primaryRecommendation": ranked[0][0] if ranked else "Midfielder",
            "confidence": ev["confidence"],
        }

    def find_similar_players(self, player_id: str, top_k: int = 5) -> Dict[str, Any]:
        """Find stylistically similar players in 16-d learned embedding space, separate from ability."""
        self._ensure_models()
        assert self._mt_net is not None
        target_feat = self.fs.extract_player_features(player_id)
        t_emb = self._mt_net.encode(target_feat["vector"].reshape(1, -1))[0]
        t_norm = max(1e-8, float(np.linalg.norm(t_emb)))

        cands = self.db.fetch_all(
            "SELECT id, full_name, position, overall, age, club_id FROM players WHERE id != ? AND retired = 0 ORDER BY overall DESC LIMIT 80",
            (player_id,),
        )
        scored = []
        for c in cands:
            cf = self.fs.extract_player_features(c["id"])
            c_emb = self._mt_net.encode(cf["vector"].reshape(1, -1))[0]
            sim = float(np.dot(t_emb, c_emb) / (t_norm * max(1e-8, float(np.linalg.norm(c_emb)))))
            scored.append({
                "playerId": c["id"],
                "fullName": c["full_name"],
                "position": c["position"],
                "overall": c["overall"],
                "age": c["age"],
                "stylisticSimilarity": round(sim, 4),
                "abilityDelta": int(c["overall"]) - int(target_feat["overall"]),
            })
        scored.sort(key=lambda x: x["stylisticSimilarity"], reverse=True)
        return {"playerId": player_id, "similarPlayers": scored[:top_k]}
