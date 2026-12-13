# Touchline — Central Simulation Orchestration

## Calendar & Tick Frequencies (`server/engines/orchestrator.py`)

`SimulationOrchestrator.advance_days(career_id, days)` advances the career calendar one day at a time inside transaction-safe checkpoints, triggering only the engines relevant to each tick:

### 1. Match-Level Tick (Triggered on matchday fixtures)
- Pre-match tactical & condition preparation.
- Execute authoritative Hattrk spatial match (`match_sim.py`) with deterministic seed `rng.stream("match", fixture_id)`.
- Persist `Match` record and update `Fixture` score/status.
- Update competition standings / knockout progression (`competitions.py`).
- Apply match fatigue, sharpness, morale, and match XP (`medical.py`, `development.py`).
- Evaluate match-workload injuries (`medical.py`).
- Record matchday gate receipts & appearance/goal/clean-sheet bonuses (`finances.py`).
- Emit `MATCH_COMPLETED` -> `records.py` checks match/goal/milestone achievements.

### 2. Daily Tick (Every calendar day)
- Advance injury recovery & condition/fatigue regeneration (`medical.py`).
- Advance facility construction timers (`facilities.py`).
- Process scouting assignment progress (`scouting.py`).
- Process active transfer offers/negotiations & AI transfer bids during open windows (`transfers.py`).
- Simulate scheduled fixtures for that date across active competitions (`competitions.py`, `match_sim.py`).

### 3. Weekly Tick (Every 7 days / Mondays)
- Process weekly player development ticks influenced by training plan, coaching staff, facilities, morale, and match minutes (`development.py`).
- Process weekly wage bills (`finances.py`).
- Run AI club squad/tactics/staff evaluations (`world.py`).
- Update job market vacancies & AI managerial appointments/dismissals (`manager_career.py`).

### 4. Monthly Tick (1st of each month)
- Generate monthly financial summary, sponsor/merchandise/maintenance transactions (`finances.py`).
- Record monthly player progression snapshots (`development.py`).
- Update market values (`transfers.py`) and board/manager reputation evaluations (`manager_career.py`).

### 5. Seasonal Tick (End of season — June 30)
- Finalize league & cup competitions, distribute prize money (`competitions.py`, `finances.py`).
- Archive season standings, top scorers, trophies, and Hall of Fame candidates (`records.py`).
- Process promotion & relegation (`competitions.py`).
- Age players, process retirements, and generate annual youth intake (`world.py`, `youth.py`).
- Process contract expirations to free agency (`contracts.py`).
- Generate next season's fixtures and increment active season (`competitions.py`).
