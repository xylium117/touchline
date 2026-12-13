# TOUCHLINE — EXPLAINABILITY & DRIFT MONITORING

- **`AIExplainer` (`server/intelligence/explainability/explainer.py`)**: Finite-difference local feature sensitivity attribution and structured explanation cards (`decision`, `confidence`, `uncertainty`, `reasons`, `risks`, `alternatives`, `labelType`) that clearly separate estimates/predictions from recorded statistics.
- **`DriftMonitor` (`server/intelligence/monitoring/drift.py`)**: Logs predictions to `ai_predictions`, reconciles actual outcomes, and computes Population Stability Index (PSI) and MAE drift into `ai_drift_reports`.
