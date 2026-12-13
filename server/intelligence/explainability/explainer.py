"""AI Explainability: permutation/gradient attributions & structured decision rationales."""

from typing import Any, Callable, Dict, List
import numpy as np


class AIExplainer:
    """Generates transparent feature attributions and structured explanation cards."""

    @staticmethod
    def local_feature_attribution(
        predict_fn: Callable[[np.ndarray], float],
        x: np.ndarray,
        feature_names: List[str],
        top_k: int = 5,
    ) -> List[Dict[str, Any]]:
        """Finite-difference local sensitivity attribution around input vector x."""
        base = float(predict_fn(x))
        eps = 0.05
        contribs: List[Dict[str, Any]] = []
        for idx, name in enumerate(feature_names):
            if idx >= len(x):
                break
            xp = x.copy()
            xp[idx] += eps
            delta = (float(predict_fn(xp)) - base) / eps
            contribs.append({
                "feature": name,
                "value": round(float(x[idx]), 3),
                "sensitivity": round(delta, 4),
                "absImpact": abs(delta),
            })
        contribs.sort(key=lambda c: c["absImpact"], reverse=True)
        return contribs[:top_k]

    @staticmethod
    def build_explanation_card(
        decision: str,
        confidence: float,
        uncertainty: float,
        reasons: List[str],
        risks: List[str],
        alternatives: List[str] | None = None,
        label_type: str = "estimated_prediction",
    ) -> Dict[str, Any]:
        return {
            "decision": decision,
            "confidence": round(float(confidence), 3),
            "uncertainty": round(float(uncertainty), 3),
            "reasons": reasons,
            "risks": risks,
            "alternatives": alternatives or [],
            "labelType": label_type,
        }
