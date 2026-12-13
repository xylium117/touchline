# Touchline — Advanced Football Models (`server/analytics/advanced_models.py`)

- **Expected Threat (`xT`, `xt-grid-12x8-v1.0`)**: 12×8 spatial value grid over Hattrk's `105 x 68m` pitch; `compute_xt_added` returns `grid[end] - grid[start]` for completed passes.
- **Post-Shot xG (`PSxG`, `psxg-v1.0`) & Goals Prevented**: Evaluates shot-on-target finishing quality (`0.0` for off-target); `goals_prevented = psxg_faced - goals_conceded`.
- **Expected Points (`xPTS`, `xpts-poisson-v1.0`)**: Analytical Poisson PMF grid (`0..10` goals) from `(home_xg, away_xg)`.
- **PPDA**: `opp_passes_att60 / max(1, team_def_actions_att60)` measuring pressing intensity.
- **Field Tilt**: `(team_final_third_passes / total_final_third_passes) * 100` measuring territorial dominance.
- **xG Chain**: Sums shot `xG` per `possession_id` and attributes it to participating players.
