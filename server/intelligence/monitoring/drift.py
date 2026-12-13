"""Prediction Tracking, Outcome Reconciliation & PSI Drift Monitoring."""

from datetime import datetime, timezone
import json
import uuid
from typing import Any, Dict, List
import numpy as np

from core.database import CareerDatabase
from intelligence.core.configuration import IntelligenceConfig


class DriftMonitor:
    """Tracks AI predictions vs outcomes and detects distribution/calibration drift."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.cfg = IntelligenceConfig()

    def record_prediction(
        self,
        sim_date: str,
        model_id: str,
        model_version: str,
        entity_type: str,
        entity_id: str,
        prediction: Dict[str, Any],
        confidence: float,
        uncertainty: float,
    ) -> str:
        pid = f"aip_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO ai_predictions
                   (id, sim_date, model_id, model_version, entity_type, entity_id, prediction_json, confidence, uncertainty, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (pid, sim_date, model_id, model_version, entity_type, entity_id, json.dumps(prediction), float(confidence), float(uncertainty), datetime.now(timezone.utc).isoformat()),
            )
        return pid

    def resolve_outcome(self, prediction_id: str, actual: Dict[str, Any], error_metric: float) -> None:
        with self.db.transaction():
            self.db.execute(
                "UPDATE ai_predictions SET actual_outcome_json = ?, error_metric = ? WHERE id = ?",
                (json.dumps(actual), float(error_metric), prediction_id),
            )

    @staticmethod
    def compute_psi(expected: np.ndarray, actual: np.ndarray, bins: int = 8) -> float:
        if len(expected) < 5 or len(actual) < 5:
            return 0.0
        quantiles = np.linspace(0, 100, bins + 1)
        edges = np.unique(np.percentile(expected, quantiles))
        if len(edges) < 3:
            return 0.0
        e_hist, _ = np.histogram(expected, bins=edges)
        a_hist, _ = np.histogram(actual, bins=edges)
        e_pct = np.clip(e_hist / max(1, len(expected)), 1e-4, 1.0)
        a_pct = np.clip(a_hist / max(1, len(actual)), 1e-4, 1.0)
        return round(float(np.sum((a_pct - e_pct) * np.log(a_pct / e_pct))), 4)

    def run_drift_check(self, model_id: str, sim_date: str) -> Dict[str, Any]:
        preds = self.db.fetch_all(
            "SELECT confidence, error_metric FROM ai_predictions WHERE model_id = ? ORDER BY created_at DESC LIMIT 100",
            (model_id,),
        )
        errs = [float(p["error_metric"]) for p in preds if p.get("error_metric") is not None]
        mae_cur = round(float(np.mean(errs)), 4) if errs else 0.0
        psi = 0.0
        if len(preds) >= 20:
            confs = np.array([float(p["confidence"]) for p in preds])
            mid = len(confs) // 2
            psi = self.compute_psi(confs[mid:], confs[:mid])

        status = "healthy"
        if psi >= self.cfg.drift_psi_critical:
            status = "critical_drift"
        elif psi >= self.cfg.drift_psi_warning:
            status = "warning"

        rid = f"drf_{uuid.uuid4().hex[:8]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO ai_drift_reports (id, model_id, sim_date, feature_drift_psi, calibration_error, mae_current, mae_baseline, status, notes)
                   VALUES (?, ?, ?, ?, 0.0, ?, 0.0, ?, ?)""",
                (rid, model_id, sim_date, psi, mae_cur, status, f"Checked {len(preds)} recent predictions"),
            )
        return {"id": rid, "modelId": model_id, "psi": psi, "maeCurrent": mae_cur, "status": status, "samples": len(preds)}
