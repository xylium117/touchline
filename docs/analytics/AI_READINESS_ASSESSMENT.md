# TOUCHLINE — AI READINESS ASSESSMENT REPORT

## 1. Verified Data Foundations
Touchline's SQLite career schema (Migration v6) now persists clean, provenance-tagged football data suitable for downstream machine learning and reinforcement learning:

| Table | Purpose | Provenance / Integrity Guarantee |
|-------|---------|----------------------------------|
| `match_events` | Tick-level spatial events (`pass`, `carry`, `shot`, `goal`, `tackle`, `interception`, `save`, `foul`, `yellow_card`, `red_card`, `substitution`, `tactical_change`) | `source_engine` (`hattrk` \| `compact_spatial` \| `inferred_legacy`), `schema_version`, `event_seq`, canonical `[0..105] x [0..68]` bounds |
| `matches` | Match outcomes, xG, possession, formations, ET, penalties | `data_provenance` (`hattrk` \| `compact_spatial`) |
| `match_player_stats` | Per-match player appearances, goals, assists, shots, xG, xA, passes, tackles, saves, rating | Reconciled with `match_events` and idempotent per `match_id` |
| `ai_decision_logs` | Timestamped AI transfer & managerial hiring decisions with context/action/outcome | Enables offline policy & calibration evaluation |
| `financial_transactions` | Auditable ledger (`matchday_gate`, `matchday_ops`, `broadcast_tv`, `wages`, `transfer_in/out`, `prize_money`, `sponsorship`) | Balance = sum of ledger transactions |
| `transfers` & `loan_agreements` | Permanent, pre-contract, and full loan state machine records | Validated state transitions |
| `manager_interviews` | Multi-round scoring (`philosophy`, `strategy`, `management`, `total`) | Grounded hiring history |
| `knockout_ties` & `competition_groups` | Cup and continental tournament progression | Draw integrity & Hattrk ET/penalties |
| `international_callups` | FIFA window call-ups linked to existing `players.id` | Zero duplicate player rows |

## 2. Calibration Benchmark (Before vs. After Phase 7)
Running `server/benchmarks/calibrate_simulation.py` (90-day career simulation):
- **Matches simulated**: 2,101
- **Average goals per match**: 2.58 (within target 2.2–3.3)
- **Clubs in negative balance**: **192 (baseline) → 48 (calibrated)** — a **75% reduction** driven by authentic matchday gate receipts (separating season-ticket holders from GA/hospitality) and competition-tiered monthly broadcast TV distributions.

## 3. AI/ML Readiness Matrix
| Model Family | Status | Primary Data Source | Notes |
|--------------|--------|---------------------|-------|
| **Player Ability & Multi-Task Evaluator (`MultiTaskPlayerNet` + Ridge)** | **Ready Now** | `server/data/database.csv` (10,000+ players) + career `players` | Rich attribute, position, age, and market value labels immediately available |
| **Transfer Valuation & Potential Forecaster (`ResMLP` + Ridge)** | **Ready Now** | `database.csv` + `players` | Train/val/test split with MC-Dropout uncertainty |
| **Team Strength & Match Predictor (Logistic + Poisson + Neural)** | **Ready Now** | `clubs` Elo/reputation + `matches` | Calibrated Brier score & Log Loss evaluation |
| **Passing Network GNN (`PassingNetworkGNN`)** | **Ready Now** | `match_events` (`source_engine='hattrk'`, `event_type='pass'`) | Real passing adjacency graphs from Hattrk matches |
| **Tactical RL (`TacticalMatchEnv` + `PPOAgent`)** | **Ready Now** | Live `LiveMatchSession` (Hattrk `PossessionEngine`) | Real match-engine stepping, multi-objective reward, offline benchmark vs baseline |
| **Constrained Squad Optimizer (`scipy.optimize.milp`)** | **Ready Now** | `players`, `clubs`, `squad_registrations` | Exact integer programming under budget/wage/position constraints |
| **Long-Horizon Multi-Season Career RL** | **Needs Multi-Season Corpus** | `ai_predictions` + `ai_decision_logs` across 5+ simulated seasons | Collect via prediction tracking & drift monitoring first; use Behavioral Cloning + Multi-Agent Council now |
