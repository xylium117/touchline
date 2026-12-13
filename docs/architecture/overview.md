# Touchline — Architecture Overview & Phase 0 Audit

## 1. Existing Architecture Map

Touchline is a two-tier web application:
- **Frontend (`src/`)**: Next.js 14.2.5 (App Router), React 18.3.1, TypeScript 5.4.5, Zustand 4.5.2 + Immer 10.1.1, Tailwind CSS 3.4.4, Radix UI, Framer Motion, Lucide React. Next.js rewrites `/api/match-engine/*` to the FastAPI backend (`BACKEND_PORT`, default `8773`).
- **Backend (`server/`)**: Python 3.14.7, FastAPI 0.109.0, Uvicorn 0.27.0, Pydantic 2.5.3, NumPy, SciPy, wrapping the Hattrk spatial football match engine.

## 2. Current Engine & Module Inventory (`server/`)

| Module | Role | Status / Notes |
|--------|------|----------------|
| `main.py` | FastAPI entrypoint & all HTTP routes | Monolithic 419-line file; mixes routing, random fixture generation, and stubbed `/season/simulate`. |
| `match_engine.py` | Bridge between FastAPI and Hattrk | Loads `clubs.json`, `stadiums.json`, `leagues.json`, `database.csv`; translates club aliases and maps Hattrk outputs. |
| `models.py` | Pydantic request/response schemas | Partial DTOs (`Club`, `Player`, `Staff`, `Fixture`, `MatchSimulationRequest/Response`, `SquadPlayer`, `LeagueTableResponse`). |
| `engine.py` | Hattrk spatial pitch match engine | Core 124 KB spatial simulation engine (authoritative match truth). |
| `game.py`, `gamestate.py`, `grid.py`, `possession.py`, `tactics.py` | Hattrk match setup, pitch grid, possession, tactics | Supporting Hattrk spatial simulation modules. |
| `predictor.py` | Monte Carlo match predictor | `run_monte_carlo()` simulating N matches for pre-match odds. |
| `league.py`, `season.py`, `matchday.py`, `elo.py` | Hattrk season/league/Elo helpers | Used by `/leagues/{league_name}/table-real`; not wired to persistent career state. |
| `custom.py`, `customplayer.py` | Custom team/player utilities | Reads `variables/customteams.txt` and `variables/settings.txt`. |

## 3. Current Frontend Page Inventory (`src/app/`)

| Route | Status | Backend Integration |
|-------|--------|---------------------|
| `/` (`page.tsx`) | Implemented | Uses Zustand store + club/squad API. |
| `/onboarding` | Implemented | Fetches `/clubs` and `/leagues` to initialize Zustand state. |
| `/squad` | Implemented | Reads squad from Zustand (populated via `/clubs/{name}/squad`). |
| `/tactics` | Implemented | Interactive pitch & instructions; persists locally in Zustand. |
| `/matches` | Implemented | Calls `/match/simulate` and `/match/simulate-fast`. |
| `/transfers` | **Mocked** | Hardcoded `generateTransferTargets()`, `generateShortlist()`, `generateOffers()`, `generateHistory()`. |
| `/staff` | **Mocked** | Hardcoded `generateCurrentStaff()`, `generateAvailableStaff()`, `generateVacancies()`. |
| `/career`, `/career/{club,confirm,leagues,manager}` | Onboarding / Career setup | Local Zustand state only. |
| `/settings/{preferences,audio,notifications,data,about}` | Implemented | Local Zustand settings. |
| `/facilities`, `/career/{profile,history,achievements,contract,offers}`, `/world/{leagues,competitions,clubs,nations,transfers,hall-of-fame}` | **Missing (404)** | Linked in `Sidebar.tsx` but no `page.tsx` exists. |

## 4. Existing Data Model Inventory (`server/data/`)

- `database.csv` (4.3 MB): Full player database (EA/FC-style attributes, positions, playstyles, nationality, club, league, age, overall).
- `staff.csv` (3.8 MB): Rich staff dataset (`UID`, `Name`, `Nat`, `Age`, `Club`, `Salary`, `Expires`, `Club Job`, `Rating`, `Personality`, coaching/scouting attributes) — currently unused.
- `clubs.json` (432 KB), `club_ids.csv` (2.3 MB), `club_name_aliases.json`, `club_managers.json`: Club metadata, Elo, reputation, finances, colors, uniqueId.
- `leagues.json` (29 KB), `league_clubs.csv`: League definitions, tiers, continental/relegation spots.
- `stadiums.json`, `managers.csv`, `tactics.json`, `elo.json`: Stadium names, managers, tactical presets, Elo ratings.

## 5. Duplication & Technical Debt Report

1. **No Server-Side Persistence**: Career state lives solely in browser `localStorage` (Zustand). Advancing days, transfers, finances, injuries, and historical seasons cannot be persisted or simulated server-side.
2. **Hardcoded / Random Endpoints**: `GET /fixtures/{club_name}` generates random dates/results on every call; `POST /season/simulate` is a stub; `GET /competitions` is hardcoded.
3. **Mocked Frontend Pages**: `/transfers` and `/staff` ignore `server/data/database.csv` and `server/data/staff.csv`.
4. **12 Dead Sidebar Links**: `Sidebar.tsx` exposes routes for Facilities, Career (5 pages), and World (6 pages) that currently 404.
5. **Monolithic `server/main.py`**: All routes live in one file without service/repository/engine separation.
6. **Outdated Documentation**: `README.md` describes a Vite template and `CLAUDE.md` states the repo is empty.

## 6. Target Modular Monolith Architecture

```
server/
├── main.py                  # FastAPI app mounting modular routers + legacy compatibility routes
├── core/
│   ├── rng.py               # CareerRNG deterministic seeded streams
│   ├── events.py            # EventType, DomainEvent, EventBus
│   ├── domain.py            # Unified Pydantic v2 domain entities (20 core models)
│   ├── database.py          # SQLite connection, WAL, foreign keys, transaction manager
│   ├── migrations.py        # Versioned schema migrations (PostgreSQL-portable SQL)
│   ├── static_data.py       # Cached loader for server/data/*
│   └── career_factory.py    # Bootstraps a new career DB from static datasets
├── engines/
│   ├── base.py              # SimulationEngine ABC
│   ├── compute.py           # Vectorized NumPy + optional Numba/PyTorch/CUDA with CPU fallback
│   ├── match_sim.py         # Authoritative Hattrk wrapper (single/batch/matchday + profiling)
│   ├── analytics.py         # Predictive Monte Carlo & league odds (never dictates results)
│   ├── development.py       # Player progression, training plans, aging, attribute decline
│   ├── medical.py           # Injuries, workload risk, recovery, medical staff/facility modifiers
│   ├── contracts.py         # Player/staff/manager contracts, bonuses, clauses, renewals, expiry
│   ├── finances.py          # Auditable transaction ledger, budgets, cash flow, debt
│   ├── transfers.py         # Valuations, offers, negotiations, loans, free agents, AI transfers
│   ├── staff.py             # Staff directory, recruitment, assignments, coaching bonuses
│   ├── scouting.py          # Assignments, attribute uncertainty/confidence, shortlists
│   ├── tactics_analysis.py  # Tactical structure & opposition matchup analysis
│   ├── competitions.py      # Data-driven leagues, cups, continental, promotion/relegation
│   ├── youth.py             # Youth intake, academy development, promotion, youth loans
│   ├── facilities.py        # 7 facility types, upgrades, construction ticks, maintenance
│   ├── manager_career.py    # Manager profile, reputation, vacancies, applications, offers
│   ├── records.py           # Season archives, club/league/player records, Hall of Fame, achievements
│   ├── world.py             # AI club management, inactive leagues, retirements, global events
│   └── orchestrator.py      # Central calendar & Match/Daily/Weekly/Monthly/Seasonal ticks
├── routers/                 # 20 domain-focused FastAPI routers
├── tests/                   # Unit, integration, and full-season simulation tests
└── benchmarks/              # CPU vs. accelerated compute & engine benchmarks
```
