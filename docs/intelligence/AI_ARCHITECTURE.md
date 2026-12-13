# TOUCHLINE — ADVANCED AI INTELLIGENCE ARCHITECTURE

## 1. Environment & Existing System Audit
- **Runtime**: Python 3.14.7 with `numpy`, `scipy`, `pandas`, `fastapi`, `pydantic`, `sqlite3`. (`torch`, `sklearn`, `xgboost`, `networkx` are not installed.)
- **Match Engine Authority**: Hattrk (`server/engine.py`, `server/possession.py`, `server/grid.py`) remains the single authoritative spatial match simulator. AI models advise, predict, evaluate, and issue tactical/recruitment decisions, while Hattrk resolves all match outcomes.
- **Existing Mathematical/AI Components Preserved**:
  - `server/engines/xg_model.py`: Calibrated logistic xG model (`xg-logistic-v1.0`).
  - `server/engines/analytics.py`: Monte Carlo match predictor & team strength estimator.
  - `server/engines/club_ai.py` & `server/engines/manager_ai.py`: Rule-based club transfer strategies and managerial vacancy/dismissal logic.
  - `server/engines/tactics_engine.py`: Bidirectional `translate_to_hattrk()` adapter for Touchline's IP/OP/transition tactics schema.

## 2. Technology Selection & Hardware Strategy
- **Core Neural & ML Stack**: Vectorized **NumPy + SciPy** deep learning library (`server/intelligence/nn/`) providing exact analytical backpropagation, `AdamOptimizer`, `LayerNorm`, `Dropout` (with MC-Dropout uncertainty), `ResMLP`, `MultiTaskPlayerNet`, `TemporalAttentionEncoder`, `GRUSequenceEncoder`, `PassingNetworkGNN` (graph attention & message passing), and `PPOAgent` (Actor-Critic with GAE).
- **Statistical Baselines & Exact Optimization**: Closed-form Ridge regression, L-BFGS-B Logistic regression, Poisson goal models, and `scipy.optimize.milp` integer programming for constrained squad/lineup optimization.
- **CPU/GPU Policy**: `DeviceManager` detects CPU cores, NumPy/SciPy BLAS, and optional PyTorch/CUDA. All models run fast on CPU-only hardware with zero mandatory GPU requirement.

## 3. Model Opportunity Matrix & Cold-Start Hierarchy
Every model follows a strict fallback hierarchy:
`1. Trained Neural / GNN / RL Model -> 2. Validated Statistical Baseline (Ridge/Logistic/Poisson) -> 3. Documented Heuristic -> 4. Explicit Unavailable State`.

| Domain | Architecture | Baseline Comparison | Integration Point |
|--------|-------------|---------------------|-------------------|
| Player Ability, Value & Role Fit | `MultiTaskPlayerNet` (ResMLP + 16-d embedding) | Closed-form Ridge Regression | `/api/intelligence/players/{id}/evaluation` |
| Player Potential Forecast | `ResMLP` + MC-Dropout uncertainty | Age-curve Ridge Regression | `/api/intelligence/players/{id}/development-forecast` |
| Team Cohesion & Passing Style | `PassingNetworkGNN` over `match_events` | Graph density/centralization heuristic | `/api/intelligence/clubs/{id}/evaluation` |
| Match Trajectory & Form | `TemporalAttentionEncoder` / `GRUSequenceEncoder` | Exponentially weighted rolling mean | `/api/intelligence/matches/prediction` |
| Tactical Suitability & Advice | Tactical State Encoder + Suitability Net | Role-familiarity weighted heuristic | `/api/intelligence/tactics/recommend` & Tactics UI |
| In-Match Tactical Policy | `PPOAgent` + `BehavioralCloningTrainer` | Rule-based score/minute heuristic | `TacticalMatchEnv` (Hattrk) |
| Squad Construction | `scipy.optimize.milp` | Greedy value-per-wage heuristic | `/api/intelligence/clubs/{id}/recruitment` |
| Club Ecosystem | 7-Agent `DecisionCoordinator` + `club_personalities` | Rule-based `ClubAIEngine` | `/api/intelligence/agents` |
