# Touchline — Data Model & Persistence Architecture

## Separation of Static vs. Mutable State

- **Static Reference Datasets (`server/data/`)**: Read-only baseline world data (`database.csv`, `staff.csv`, `clubs.json`, `leagues.json`, `stadiums.json`, `managers.csv`, `club_managers.json`, `elo.json`, `club_name_aliases.json`), loaded once via `server/core/static_data.py`.
- **Mutable Career State (`server/saves/<career_id>.db`)**: Each career save is an isolated SQLite database with `PRAGMA foreign_keys = ON` and `WAL` journal mode. SQL statements use standard ANSI/SQLite types compatible with future PostgreSQL migration.

## Core Domain Entities (`server/core/domain.py`)

1. `CareerSave` — Career metadata, seed, current date, active season, user club/manager IDs, schema version.
2. `Nation` — Nation ID, name, confederation, FIFA/ranking score, youth rating.
3. `League` — League ID, name, nation, tier, promotion/relegation/continental spots, rules JSON.
4. `Competition` — Domestic league, domestic cup, continental competition, format, prize rules.
5. `Season` — Season ID (`2024/25`), start/end dates, active flag, archived summary.
6. `Club` — Club ID, name, short name, nation, league, reputation, Elo, colors, finances (`balance`, `transfer_budget`, `wage_budget`, `debt`), stadium capacity.
7. `Player` — Player ID, bio, nationality, DOB/age, position(s), club ID, CA/PA, detailed attributes JSON, morale, condition, sharpness, value, wage, squad role.
8. `Staff` — Staff ID, bio, role, nationality, club ID, attributes JSON, reputation, wage.
9. `Manager` — Manager ID, bio, nationality, attributes JSON, reputation, tactical identity, current club ID, career stats.
10. `Contract` — Entity type (`player`/`staff`/`manager`), entity ID, club ID, weekly wage, start/end dates, bonuses JSON, release clause, status.
11. `Fixture` — Fixture ID, competition ID, season ID, round/matchday, date, home/away club IDs, status, home/away score, leg/aggregate metadata.
12. `Match` — Match ID, fixture ID, seed, formations, tactics JSON, xG, possession, stats JSON, events JSON, player ratings JSON, duration_ms.
13. `Transfer` — Transfer ID, player ID, from/to club IDs, type (`permanent`/`loan`/`free`/`pre_contract`), fee, installments JSON, sell-on %, wage offer, status, window.
14. `TrainingPlan` — Plan ID, club/player scope, focus, intensity, schedule JSON, updated_at.
15. `Facility` — Facility ID, club ID, type (`training`/`academy`/`stadium`/`medical`/`sports_science`/`scouting`/`hq`), level (1-10), quality, maintenance cost, upgrade state.
16. `Injury` — Injury ID, player ID, name, severity, start/expected return dates, days remaining, active flag.
17. `FinancialTransaction` — Transaction ID, club ID, date, category, amount (signed), description, reference ID.
18. `ScoutingAssignment` — Assignment ID, club ID, scout ID, target type/region/player, progress, confidence, knowledge, status.
19. `Achievement` — Achievement ID, key, title, category, description, unlocked_at, progress, target.
20. `HistoricalRecord` — Record ID, scope (`club`/`league`/`competition`/`manager`/`player`), category, season, holder, value, metadata JSON.

## Schema Migrations (`server/core/migrations.py`)
- Tracked via `schema_migrations (version INTEGER PRIMARY KEY, name TEXT, applied_at TEXT)`.
- Migrations run inside transactions on database open.
