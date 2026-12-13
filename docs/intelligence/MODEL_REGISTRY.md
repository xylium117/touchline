# TOUCHLINE — AI MODEL REGISTRY

Every model is registered in `ai_model_registry` with an explicit contract (`ModelContract`), version, input/output schema, metrics, artifact path, and fallback hierarchy (`neural -> statistical -> heuristic -> unavailable`).

| `model_id` | Architecture | Inputs | Outputs | Fallback |
|------------|-------------|--------|---------|----------|
| `player_multitask` | `MultiTaskPlayerNet` (ResMLP + 16-d embedding) | 26-d `FeatureStore` player tensor | `ability`, `log_value`, `role_probs`, `embedding` | `ridge_ability` |
| `player_potential` | `ResMLP` + MC-Dropout (`15` samples) | 26-d `FeatureStore` player tensor | `potential`, `uncertaintyStd` | `ridge_ability` |
| `ridge_ability` | Closed-form L2 Ridge Regression | 26-d `FeatureStore` player tensor | `ability` | Heuristic |
| `ridge_valuation` | Closed-form L2 Ridge Regression | 26-d `FeatureStore` player tensor | `log_value` | Heuristic |
| `passing_gnn` | `PassingNetworkGNN` (2-layer GCN + attention pool) | Real `match_events` pass graph `(A, X_node)` | `cohesionScore`, `nodeImportance` | Density heuristic |
| `tactical_ppo` | `PPOAgent` (Actor-Critic MLP + GAE) | 10-d `TacticalMatchEnv` state | 6 discrete Hattrk tactical actions | `documented_baseline_policy` |
