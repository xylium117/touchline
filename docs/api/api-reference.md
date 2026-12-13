# Touchline — API Reference

All endpoints are served by FastAPI (`server/main.py`) and proxied by Next.js via `/api/match-engine/*`.

## Careers (`server/routers/careers.py`)
- `GET /careers` — List saved SQLite careers.
- `POST /careers` — Bootstrap a new persistent career from static datasets.
- `GET /careers/{career_id}` — Career overview (`meta`, `club`, `manager`, `nextFixture`).
- `DELETE /careers/{career_id}` — Delete career database.

## Simulation (`server/routers/simulation.py`)
- `GET /sim/compute` — Hardware compute capabilities.
- `POST /sim/compute/benchmark` — Run vectorized Monte Carlo benchmark.
- `POST /sim/{career_id}/advance` — Advance career calendar by `days`.
- `POST /sim/{career_id}/advance-async` — Queue background advancement job.
- `GET /sim/jobs/{job_id}` — Poll background job status.

## Club Management (`server/routers/management.py`)
- `GET /careers/{career_id}/transfers` — Budgets, deals, shortlist, free agents, expiring contracts.
- `POST /careers/{career_id}/transfers/offer` — Submit transfer or free-agent offer.
- `GET /careers/{career_id}/market/players` — Paginated, server-side filtered player search.
- `GET /careers/{career_id}/players/{player_id}/profile` — Full player bio, contract, injuries, progression, transfers.
- `POST /careers/{career_id}/shortlist` / `DELETE /careers/{career_id}/shortlist/{player_id}` — Manage shortlist.
- `GET /careers/{career_id}/staff` / `POST /staff/hire` / `DELETE /staff/{staff_id}` / `POST /staff/{staff_id}/assign`
- `GET /careers/{career_id}/facilities` / `POST /facilities/{facility_type}/upgrade`
- `GET /careers/{career_id}/finances` — Balance, budgets, revenue/expense totals, auditable ledger.
- `GET /careers/{career_id}/contracts` / `POST /contracts/renew`
- `GET /careers/{career_id}/training` / `POST /training`
- `GET /careers/{career_id}/scouting` / `POST /scouting`
- `GET /careers/{career_id}/youth` / `POST /youth/{player_id}/promote`

## World, Career & Analytics (`server/routers/world.py`)
- `GET /careers/{career_id}/world/leagues` & `GET /world/leagues/{league_id}/standings`
- `GET /careers/{career_id}/world/competitions`
- `GET /careers/{career_id}/world/clubs` & `GET /world/clubs/{club_id}`
- `GET /careers/{career_id}/world/nations`
- `GET /careers/{career_id}/world/hall-of-fame`
- `GET /careers/{career_id}/career/{profile,history,achievements,offers}`
- `POST /careers/{career_id}/career/offers/{vacancy_id}/apply`
- `GET /careers/{career_id}/analytics/predict`

## Legacy Compatibility Endpoints (`server/main.py`)
`/health`, `/clubs`, `/clubs/{club_name}/squad`, `/players/{player_query}`, `/leagues`, `/leagues/{league_name}/table`, `/match/simulate`, `/match/simulate-fast`, `/match/predict`, `/fixtures/{club_name}`, `/competitions`, `/season/simulate`.
