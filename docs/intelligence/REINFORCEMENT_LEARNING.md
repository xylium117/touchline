# TOUCHLINE — REINFORCEMENT LEARNING & IMITATION LEARNING

- **`TacticalMatchEnv` (`server/intelligence/learning/rl_env.py`)**: Wraps `LiveMatchSession` (Hattrk `PossessionEngine`) in 15-minute decision intervals (6 steps/match). State is a 10-d vector (minute, goal diff, xG diff, possession, team fitness, formation, trailing flag); actions are 6 validated Hattrk tactical adjustments; reward combines goal difference delta, xG difference delta, and fatigue penalty to prevent possession-only reward hacking.
- **`PPOAgent` (`server/intelligence/learning/ppo.py`)**: Actor-Critic MLP with GAE (`gamma=0.99, lambda=0.95`) and clipped PPO surrogate objective, evaluated offline against `documented_baseline_policy`.
- **`BehavioralCloningTrainer` (`server/intelligence/learning/imitation.py`)**: Cross-entropy imitation learning over demonstrations explicitly labeled `demonstration_source = "documented_baseline_policy"`.
