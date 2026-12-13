# Touchline — Statistics Engine Implementation Tracker

| Component / Metric Group | Backend | API | Frontend | Tests | Status |
|---|---|---|---|---|---|
| Centralized Metric Registry (20 Categories) | `server/analytics/metrics/registry.py` | `/analytics/metrics` | `src/app/analytics/page.tsx` (Catalogue Tab) | `test_metric_registry_and_categories` | **Verified** |
| Advanced Models (`xT`, `PSxG`, `xPTS`, `PPDA`, `Field Tilt`, `xG Chain`) | `server/analytics/advanced_models.py` | `/analytics/team/{id}/advanced` | `src/app/analytics/page.tsx` | `test_advanced_models` | **Verified** |
| Venue Splits (`all`/`home`/`away`), Rolling 5/10 & Streaks | `server/engines/stats_aggregator.py` | `/analytics/team/{id}?venue=` | `src/app/analytics/page.tsx` | `test_venue_splits_advanced_analytics_and_integrity_validator` | **Verified** |
| Statistical Integrity Cross-Checker | `server/analytics/validator.py` | `/analytics/validate` | Available via API | `test_venue_splits_advanced_analytics_and_integrity_validator` | **Verified** |
| Unsupported Biometric Metrics (`gps_decelerations`) | Marked `unsupported_by_simulation_data` | `/analytics/metrics` | Badged `Unsupported` | `test_metric_registry_and_categories` | **Verified** |
