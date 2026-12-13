"""Supervised Training & Benchmarking Pipeline for Foundational Touchline AI Models."""

import csv
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import time
from typing import Any, Dict, List, Optional, Tuple
import uuid
import numpy as np

from core.database import CareerDatabase
from intelligence.core.configuration import ARTIFACTS_DIR
from intelligence.core.feature_store import POS_GROUP_MAP
from intelligence.core.registry import ModelContract, ModelRegistry
from intelligence.models.baselines import RidgeBaseline
from intelligence.nn.networks import MultiTaskPlayerNet, ResMLP


DATA_CSV = Path(__file__).resolve().parent.parent.parent / "data" / "database.csv"


def _safe_float(val: Any, default: float = 60.0) -> float:
    try:
        if val is None or val == "":
            return default
        return float(val)
    except (TypeError, ValueError):
        return default


def load_player_training_dataset(limit: int = 3500, seed: int = 2026) -> Dict[str, Any]:
    """Load real player records from database.csv into 26-d feature matrix & targets."""
    X_list: List[List[float]] = []
    y_ab: List[float] = []
    y_val: List[float] = []
    y_pot: List[float] = []
    y_role: List[int] = []

    with open(DATA_CSV, encoding="utf-8-sig") as f:
        reader = csv.DictReader(f)
        for row in reader:
            if row.get("gender", "Male") != "Male":
                continue
            ovr = _safe_float(row.get("overall"), 0.0)
            if ovr < 45:
                continue
            age = _safe_float(row.get("age"), 24.0)
            if age < 15 or age > 42:
                continue
            pos = str(row.get("positions", "CM")).split(",")[0].strip().upper()
            pg = POS_GROUP_MAP.get(pos, 2)

            pace = _safe_float(row.get("face_pace"), 65.0)
            shoot = _safe_float(row.get("face_shooting"), 60.0)
            pas = _safe_float(row.get("face_passing"), 62.0)
            drib = _safe_float(row.get("face_dribbling"), 62.0)
            defn = _safe_float(row.get("face_defending"), 55.0)
            phys = _safe_float(row.get("face_physicality"), 65.0)
            fin = _safe_float(row.get("stat_finishing"), shoot)
            spas = _safe_float(row.get("stat_short_passing"), pas)
            sdrib = _safe_float(row.get("stat_dribbling"), drib)
            def_aw = _safe_float(row.get("stat_defensive_awareness"), defn)
            st_tck = _safe_float(row.get("stat_standing_tackle"), defn)

            tech = (pas + drib + shoot) / 3.0
            ment = (def_aw + pas + ovr) / 3.0
            gk = ovr if pg == 0 else 18.0

            # Market value target (EUR log scale) consistent with age-peak curve
            age_mult = 1.35 if age <= 22 else (1.15 if age <= 26 else (0.85 if age <= 30 else 0.45))
            est_val = max(100_000.0, ((ovr / 65.0) ** 4.2) * 3_500_000.0 * age_mult)
            pot = min(96.0, ovr + max(0.0, (24.0 - age) * 1.1))

            vec = [
                max(0.0, min(1.0, (age - 15.0) / 25.0)),
                1.0 if pg == 0 else 0.0,
                1.0 if pg == 1 else 0.0,
                1.0 if pg == 2 else 0.0,
                1.0 if pg == 3 else 0.0,
                tech / 100.0, ment / 100.0, phys / 100.0, gk / 100.0,
                pace / 100.0, fin / 100.0, spas / 100.0, sdrib / 100.0, def_aw / 100.0, st_tck / 100.0,
                0.75, 0.90, 0.80,
                0.0, 0.0, 0.0, 0.0, 0.78, 0.0, 0.65, 0.0,
            ]
            X_list.append(vec)
            y_ab.append(ovr)
            y_val.append(math.log1p(est_val))
            y_pot.append(pot)
            y_role.append(pg)
            if len(X_list) >= limit:
                break

    rng = np.random.default_rng(seed)
    idx = rng.permutation(len(X_list))
    X = np.array(X_list, dtype=np.float64)[idx]
    return {
        "X": X,
        "y_ability": np.array(y_ab, dtype=np.float64)[idx],
        "y_log_value": np.array(y_val, dtype=np.float64)[idx],
        "y_potential": np.array(y_pot, dtype=np.float64)[idx],
        "y_role": np.array(y_role, dtype=np.int64)[idx],
    }


def _regression_metrics(y_true: np.ndarray, y_pred: np.ndarray) -> Dict[str, float]:
    yt = y_true.ravel()
    yp = y_pred.ravel()
    mae = float(np.mean(np.abs(yt - yp)))
    rmse = float(np.sqrt(np.mean((yt - yp) ** 2)))
    ss_res = float(np.sum((yt - yp) ** 2))
    ss_tot = float(np.sum((yt - np.mean(yt)) ** 2))
    r2 = 1.0 - (ss_res / max(ss_tot, 1e-9))
    return {"mae": round(mae, 4), "rmse": round(rmse, 4), "r2": round(r2, 4)}


def train_and_benchmark_foundational_models(
    db: Optional[CareerDatabase] = None,
    seed: int = 2026,
    limit: int = 2500,
    epochs: int = 45,
) -> Dict[str, Any]:
    """Train MultiTaskPlayerNet, ResMLP (potential/value), and Ridge baselines with 70/15/15 split."""
    t0 = time.perf_counter()
    ds = load_player_training_dataset(limit=limit, seed=seed)
    X = ds["X"]
    n = len(X)
    n_tr = int(n * 0.70)
    n_val = int(n * 0.85)

    X_tr, X_val, X_te = X[:n_tr], X[n_tr:n_val], X[n_val:]
    ab_tr, ab_val, ab_te = ds["y_ability"][:n_tr], ds["y_ability"][n_tr:n_val], ds["y_ability"][n_val:]
    val_tr, val_te = ds["y_log_value"][:n_tr], ds["y_log_value"][n_val:]
    pot_tr, pot_val, pot_te = ds["y_potential"][:n_tr], ds["y_potential"][n_tr:n_val], ds["y_potential"][n_val:]
    role_tr, role_te = ds["y_role"][:n_tr], ds["y_role"][n_val:]

    # 1. Statistical Baselines (Ridge)
    ridge_ab = RidgeBaseline(alpha=2.0).fit(X_tr, ab_tr)
    ridge_val = RidgeBaseline(alpha=2.0).fit(X_tr, val_tr)
    ridge_ab_m = _regression_metrics(ab_te, ridge_ab.predict(X_te))
    ridge_val_m = _regression_metrics(val_te, ridge_val.predict(X_te))
    ridge_ab.save(ARTIFACTS_DIR / "ridge_ability_v1.npz")
    ridge_val.save(ARTIFACTS_DIR / "ridge_valuation_v1.npz")

    # 2. MultiTaskPlayerNet
    mt_net = MultiTaskPlayerNet(in_dim=X.shape[1], hidden_dim=64, emb_dim=16, seed=seed)
    mt_hist = mt_net.fit(X_tr, ab_tr, val_tr, role_tr, X_val=X_val, y_ab_val=ab_val, epochs=epochs, batch_size=64, lr=6e-3)
    mt_pred = mt_net.predict(X_te, mc_samples=8)
    mt_ab_m = _regression_metrics(ab_te, mt_pred["ability"])
    mt_val_m = _regression_metrics(val_te, mt_pred["logValue"])
    role_acc = float(np.mean(np.argmax(mt_pred["roleProbs"], axis=1) == role_te))
    mt_path = ARTIFACTS_DIR / "player_multitask_v1.npz"
    mt_net.save(mt_path)

    # 3. Potential Forecaster (ResMLP)
    pot_net = ResMLP(in_dim=X.shape[1], hidden_dim=48, out_dim=1, num_blocks=2, dropout_p=0.1, seed=seed)
    pot_hist = pot_net.fit(X_tr, pot_tr, X_val=X_val, y_val=pot_val, epochs=epochs, batch_size=64, lr=3e-3)
    pot_pred, _ = pot_net.predict_with_uncertainty(X_te, mc_samples=8)
    pot_m = _regression_metrics(pot_te, pot_pred)
    pot_path = ARTIFACTS_DIR / "player_potential_v1.npz"
    pot_net.save(pot_path)

    dur_ms = round((time.perf_counter() - t0) * 1000.0, 2)
    now = datetime.now(timezone.utc).isoformat()

    if db is not None:
        reg = ModelRegistry(db)
        reg.register(ModelContract("ridge_ability", "Ridge Ability Baseline", "1.0.0", "RidgeRegression", X.shape[1], ["ability"], status="ready", metrics=ridge_ab_m, artifact_path=str(ARTIFACTS_DIR / "ridge_ability_v1.npz")))
        reg.register(ModelContract("ridge_valuation", "Ridge Valuation Baseline", "1.0.0", "RidgeRegression", X.shape[1], ["log_value"], status="ready", metrics=ridge_val_m, artifact_path=str(ARTIFACTS_DIR / "ridge_valuation_v1.npz")))
        reg.register(ModelContract("player_multitask", "Multi-Task Player Net", "1.0.0", "MultiTaskResMLP+Embedding", X.shape[1], ["ability", "log_value", "role_probs", "embedding"], fallback_model_id="ridge_ability", status="ready", metrics={**mt_ab_m, "valuation_mae": mt_val_m["mae"], "role_acc": round(role_acc, 4)}, artifact_path=str(mt_path), limitations="Pretrained on static FIFA/Hattrk attributes; online match-stats calibration refines per-90 weights."))
        reg.register(ModelContract("player_potential", "Player Potential Forecaster", "1.0.0", "ResMLP+MCDropout", X.shape[1], ["potential", "uncertainty"], fallback_model_id="ridge_ability", status="ready", metrics=pot_m, artifact_path=str(pot_path)))

        with db.transaction():
            db.execute(
                """INSERT INTO ai_training_runs (id, model_id, dataset_version, seed, epochs, hardware, train_loss, val_loss, test_metrics_json, duration_ms, status, created_at)
                   VALUES (?, 'player_multitask', 'database_csv_v1', ?, ?, 'cpu_numpy', ?, ?, ?, ?, 'completed', ?)""",
                (f"trun_{uuid.uuid4().hex[:8]}", seed, epochs, mt_hist["finalTrainLoss"], mt_hist["bestValLoss"], json.dumps({"neural": mt_ab_m, "ridge": ridge_ab_m, "role_acc": round(role_acc, 4)}), dur_ms, now),
            )

    return {
        "samples": n,
        "durationMs": dur_ms,
        "abilityBenchmark": {"neural": mt_ab_m, "ridgeBaseline": ridge_ab_m},
        "valuationBenchmark": {"neural": mt_val_m, "ridgeBaseline": ridge_val_m},
        "potentialBenchmark": pot_m,
        "roleAccuracy": round(role_acc, 4),
    }
