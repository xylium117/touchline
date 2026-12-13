# Touchline — Tactical Mapping & Data Pipeline

## Tactical Mapping (`server/engines/tactics_engine.py`)
`translate_to_hattrk()` maps Touchline's `TacticsState` (`ip`, `oop`, `teamInstructions`, `setPieces`) to Hattrk parameters consumed by `server/match_engine.py:simulate_match()`:
- `teamInstructions.mentality` -> `mentality_mod` (`-0.22` to `+0.22`)
- `ipSliders.passing_directness` -> `build_up_style` (`short_patient` / `mixed` / `direct_fast`)
- `ipSliders.tempo`, `ipSliders.attacking_width` -> `tempo`, `width`
- `oopSliders.defensive_line` -> `defensive_line` (`low_block` / `mid_block` / `high_line`)
- `oopSliders.pressing_intensity` -> `pressing_trigger` (`stand_off` / `press_on_touch` / `press_high`)
- `oopToggles.use_offside_trap` -> `offside_trap`
- `transitionToggles.counter_press`, `transitionToggles.counter_attack`, `transitionSliders.transition_speed` -> transition flags

## Data Pipeline
`MatchSimulationEngine.simulate_fixture()` -> `StatsAggregatorEngine.record_match_analytics()` -> `match_events` + `match_player_stats` (SQLite) -> `server/routers/tactics_analytics.py` -> `src/app/analytics/page.tsx` (`PitchMap.tsx` + `AnalyticsCharts.tsx`).
