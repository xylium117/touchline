# Touchline — xG Model & Metric Definitions

## Calibrated xG Model (`server/engines/xg_model.py`, `xg-logistic-v1.0`)
- Pitch coordinate frame: `105.0 x 68.0` meters; attacking goal center at `(105.0, 34.0)` with goal width `7.32 m`.
- Features: Euclidean distance to goal center, visible goal-mouth angle (radians), shot type (`open_play`, `header`, `free_kick`, `counter`, `penalty`), defenders in lane, one-on-one flag, rebound flag, and shooter finishing attribute.
- Penalties are calibrated to `0.76`; all probabilities are strictly clamped to `[0.01, 0.98]`.
- `xA` (`compute_xa`) attributes shot `xG` to the chance-creating pass (`1.0x` open play, `0.92x` set piece).

## Aggregated Metrics (`server/engines/stats_aggregator.py`)
- **Team**: `played`, `wins`, `draws`, `losses`, `winPct`, `goalsFor`, `goalsAgainst`, `goalDiff`, `cleanSheets`, `avgPossession`, `xg`, `xga`, `xgd`, `goalsMinusXG`, `totalPasses`, `passAccuracy`, `progressivePasses`, `keyPasses`, `shots`, `shotsOnTarget`, `shotAccuracy`, `tackles`, `interceptions`, `pressures`, `totalDistanceKm`.
- **Player Per-90 & Percentiles**: Computed for players with `minutes >= 90` against their position cohort in the active season.
- **Structural Compactness**: `teamLength` (`max_x - min_x` of passing nodes), `teamWidth` (`max_y - min_y`), and `avgHeight`.
