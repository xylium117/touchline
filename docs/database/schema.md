# Touchline — Database Schema & Testing Strategy

## SQLite Career Schema (`server/core/migrations.py`)
Each career is stored in `server/saves/<career_id>.db` with `PRAGMA foreign_keys = ON` and `WAL` mode, versioned via `schema_migrations`:
- `career_meta`, `seasons`, `nations`, `leagues`, `competitions`, `clubs`
- `players`, `staff`, `managers`, `contracts`
- `fixtures`, `matches`, `league_standings`
- `transfers`, `training_plans`, `player_progression_history`
- `facilities`, `injuries`, `financial_transactions`
- `scouting_assignments`, `shortlist`, `achievements`, `historical_records`
- `manager_career_history`, `job_vacancies`, `domain_events`

## Testing Strategy
1. `server/tests/test_phase1_foundation.py`: Deterministic RNG, EventBus, static datasets, SQLite career bootstrap & reload.
2. `server/tests/test_phase2_engines.py`: Compute fallback, analytics predictions, Hattrk match execution, medical workload/recovery, player development, transfer/contract/finance ledger consistency, staff, scouting, tactical analysis.
3. `server/tests/test_phase3_5_world_season.py`: Full 365-day season orchestration, facility construction, youth intake, season rollover, Hall of Fame, job vacancies, and manager career history.
4. Frontend: `npx tsc --noEmit` and `npm run build`.
