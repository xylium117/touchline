# Touchline — Tactics & Analytics Overhaul Tracker

| Feature | Backend | Frontend | Data Source | Tests | Status |
|---|---|---|---|---|---|
| SQLite Migration v3 (`tactical_systems`, `match_events`, `match_player_stats`) | Implemented | N/A | SQLite | `test_tactics_analytics.py` | **Verified** |
| Calibrated xG & xA Model (`xg-logistic-v1.0`) | Implemented | `AnalyticsCharts.tsx` | Pitch coords + shot features | `test_xg_model_calibration_and_bounds` | **Verified** |
| Tactical Validation, Persistence & Hattrk Adapter | Implemented | Preserved `/tactics` UI | `tactical_systems` | `test_tactical_validation_persistence_and_hattrk_translation` | **Verified** |
| Match Tactical Feedback | Implemented | `src/app/analytics/page.tsx` | `match_events` + `tactical_systems` | `test_end_to_end_match_events_and_analytics_pipeline` | **Verified** |
| Spatial Event Pipeline & `stats_aggregator.py` | Implemented | `PitchMap.tsx` | `match_events` + `match_player_stats` | `test_end_to_end_match_events_and_analytics_pipeline` | **Verified** |
| Team, Player, Match, Comparison & Competition Analytics | Implemented | `src/app/analytics/page.tsx` | Aggregated SQLite tables | `test_end_to_end_match_events_and_analytics_pipeline` | **Verified** |
| Passing Network & Structural Compactness | Implemented | `PitchMap.tsx` | `match_events` (passes) | `test_end_to_end_match_events_and_analytics_pipeline` | **Verified** |
