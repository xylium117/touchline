# Touchline — Multi-Engine Architecture

## Engine Boundaries & Responsibilities

Every engine inherits from `SimulationEngine` (`server/engines/base.py`), operates against the career SQLite database (`CareerDatabase`), uses `CareerRNG` for reproducible randomness, and communicates cross-engine side effects through `EventBus`.

| # | Engine | Module | Primary Responsibility | Key Dependencies |
|---|--------|--------|------------------------|------------------|
| 1 | Compute Acceleration | `engines/compute.py` | Hardware detection, vectorized batch Monte Carlo & matrix ops, CPU fallback, benchmarks | `numpy`, optional `numba`/`torch` |
| 2 | Match Simulation | `engines/match_sim.py` | Authoritative Hattrk spatial match execution, events, xG, ratings, condition deltas | `match_engine.py`, `core/rng.py`, `EventBus` |
| 3 | Match Prediction & Analytics | `engines/analytics.py` | Pre-match probabilities, xG projections, league finish/relegation odds | `compute.py`, `static_data.py` |
| 4 | Player Development & Training | `engines/development.py` | Age curves, potential ceiling, training plans, coaching/facility bonuses, progression history | `core/database.py`, `facilities.py`, `staff.py` |
| 5 | Injury & Medical | `engines/medical.py` | Workload injury risk, injury generation, recovery ticks, fitness recovery | `core/database.py`, `facilities.py`, `staff.py` |
| 6 | Contract & Wage | `engines/contracts.py` | Player/staff/manager contracts, bonuses, clauses, renewals, expiry | `core/database.py`, `finances.py` |
| 7 | Club Finance | `engines/finances.py` | Auditable `financial_transactions` ledger, budgets, cash flow, debt, forecasts | `core/database.py`, `EventBus` |
| 8 | Transfer Market | `engines/transfers.py` | Valuations, offers, counteroffers, loans, free agents, AI transfers | `contracts.py`, `finances.py`, `scouting.py` |
| 9 | Staff & Coaching | `engines/staff.py` | Staff recruitment, assignments, coaching/medical/scouting modifiers | `core/database.py`, `contracts.py` |
| 10 | Scouting | `engines/scouting.py` | Regional/youth/opposition assignments, uncertainty/confidence, shortlists | `core/database.py`, `staff.py`, `facilities.py` |
| 11 | Tactical Analysis | `engines/tactics_analysis.py` | Formation, pressing, line, width, tempo, matchup analysis | `tactics.py`, `static_data.py` |
| 12 | Youth Academy | `engines/youth.py` | Annual youth intake, academy progression, promotions, youth loans | `core/database.py`, `facilities.py`, `staff.py` |
| 13 | Competition & League | `engines/competitions.py` | Data-driven leagues, cups, continental ties, standings, promotion/relegation | `core/database.py`, `match_sim.py`, `finances.py` |
| 14 | Facilities & Infrastructure | `engines/facilities.py` | 7 facility types, upgrades, construction progress, maintenance costs | `core/database.py`, `finances.py` |
| 15 | Manager Career | `engines/manager_career.py` | Manager profile, reputation, vacancies, AI hirings/dismissals, interviews, offers | `core/database.py`, `contracts.py`, `records.py` |
| 16 | Records, History & Achievements | `engines/records.py` | Season archives, records, Hall of Fame, event-driven achievements | `core/database.py`, `EventBus` |
| 17 | World Simulation | `engines/world.py` | AI club management, inactive leagues, aging, retirements | `transfers.py`, `contracts.py`, `manager_career.py` |
| 18 | Central Orchestrator | `engines/orchestrator.py` | Calendar & Match/Daily/Weekly/Monthly/Seasonal tick execution | All engines + `EventBus` + `CareerDatabase` |

## Dependency Rules
- **Single Match Truth**: Only `match_sim.py` (wrapping Hattrk) determines actual match results. `analytics.py` never influences match outcomes.
- **Financial Integrity**: Every wage, transfer fee, bonus, prize, and facility upgrade passes through `finances.py` and writes an immutable `financial_transactions` row.
- **No Circular Imports**: Engines depend on `core/` and lower-tier engines or communicate via `EventBus`.
