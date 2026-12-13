# Touchline — Football Statistics Audit

## 1. Existing Authoritative Data Sources
- **Hattrk Spatial Match Engine (`server/engine.py`, `server/match_engine.py`)**: Generates `homeScore`, `awayScore`, `homeXG`, `awayXG`, `possession`, aggregate `stats` (`shots`, `shotsOnTarget`, `corners`, `fouls`, `yellowCards`, `redCards`), and `playerRatings`.
- **SQLite Career Tables (`server/core/migrations.py`)**: `matches`, `fixtures`, `league_standings`, `match_events` (`x, y, end_x, end_y, xg, xa, outcome, possession_id`), `match_player_stats` (`goals`, `assists`, `shots`, `shots_on_target`, `xg`, `xa`, `passes`, `passes_completed`, `progressive_passes`, `key_passes`, `carries`, `progressive_carries`, `tackles`, `interceptions`, `pressures`, `saves`, `goals_conceded`, `rating`, `distance_km`), `financial_transactions`, `transfers`, `development_reports`.

## 2. Implemented & Newly Added Metrics
- **Core & Streaks**: `played`, `wins`, `draws`, `losses`, `win_pct`, `points`, `goals_for`, `goals_against`, `goal_diff`, `clean_sheets`, `win_streak`, `unbeaten_streak`, `clean_sheet_streak`, `rolling5`, `rolling10`, venue splits (`all`/`home`/`away`).
- **Expected & Advanced Models**: `xg`, `xga`, `xgd`, `xa`, `xt_added` (`xt-grid-12x8-v1.0`), `psxg_faced`, `goals_prevented` (`psxg-v1.0`), `xpts` (`xpts-poisson-v1.0`), `ppda`, `field_tilt`, `xg_chain`.

## 3. Unsupported Metrics (Explicitly Marked in Registry)
- `sprint_deceleration_count`, `gps_peak_speed_ms`: Hattrk models match-level `distance_km` and condition drain, not 10Hz GPS acceleration/deceleration telemetry. Marked `unsupported_by_simulation_data` in `METRIC_REGISTRY`.
