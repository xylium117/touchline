# Touchline — Tactics & Analytics Audit (Phase 0)

## 1. Existing Tactics UI & State Inventory
- **Page**: `src/app/tactics/page.tsx` (2,225 lines) with `src/lib/tactics.ts` (`TacticsState`, `PhaseConfig`, `TeamInstructionState`, `SetPieceConfig`, `TacticalPreset`).
- **Phases**: Distinct `ip` (In Possession) and `oop` (Out of Possession) formations and player assignments, plus `teamInstructions` covering `mentality`, `ipSliders`, `ipToggles`, `oopSliders`, `oopToggles`, `oopDropdowns`, `transitionSliders`, `transitionToggles`, `transitionDropdowns`, and `setPieces`.
- **Gap**: `TacticsState` lived exclusively in client Zustand state. `server/match_engine.py:simulate_match()` accepted `home_tactics` and `away_tactics` parameters but never translated or applied them to `f.home.tactics` / `f.away.tactics`.

## 2. Existing Match Event & Analytics Inventory
- **Hattrk Engine (`server/engine.py`, `server/match_engine.py`)**: Outputs `homeScore`, `awayScore`, `homeXG`, `awayXG`, `possession`, aggregate `stats`, `playerRatings`, and basic `events`.
- **Gap**: No shot-level `xG` model persistence, no `xA` attribution, no spatial `(x, y, end_x, end_y)` event storage, no per-match player stats table, and no team/player/competition analytics aggregation layer.

## 3. Target Architecture
- **Migration v3 (`server/core/migrations.py`)**: `tactical_systems`, `match_events`, `match_player_stats`.
- **Calibrated xG/xA (`server/engines/xg_model.py`)**: Logistic model on Hattrk's 105×68m pitch (`xg-logistic-v1.0`).
- **Tactics Engine (`server/engines/tactics_engine.py`)**: Server-side validation, CRUD persistence, full `TacticsState -> Hattrk` adapter, and evidence-based tactical feedback.
- **Statistical Aggregator (`server/engines/stats_aggregator.py`)**: Populates spatial `match_events` and `match_player_stats` on every simulated match, serving Team, Player (with competition-relative percentiles), Match (shot map + passing network + compactness), Comparison, and Competition analytics.
