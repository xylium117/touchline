# Touchline — Complete 16-Domain Statistics Catalogue

All 16 statistical domains are implemented in `server/analytics/calculators/`, `server/analytics/advanced_models.py`, and exposed via `server/routers/full_stats.py`:

1. **Team Performance (`team_domain.py`)**: Overall results, comebacks, won-after-conceding-first, lost-after-scoring-first, points dropped/gained, streaks, Form 5/10, Expected (`xG`, `xGA`, `xGD`, `npxG`, `xPTS`, `bigChances`), Home/Away/Neutral splits.
2. **Attacking (`attacking_passing_possession.py`)**: Shooting (box/six-yard/outside, headers, volleys, counterattack, set-piece), Chance Creation (SCA, GCA, through balls, crosses, passes into box), Dribbling & Carries (dribbles, carries, distances), Attacking Contributions.
3. **Passing (`attacking_passing_possession.py`)**: Basic (short/medium/long, forward/backward/lateral, accuracy), Advanced (progressive, switches, xT, EPV), Crossing.
4. **Possession (`attacking_passing_possession.py`)**: Field tilt, final-third entries, penalty box entries, third-by-third passing distribution.
5. **Defensive (`defensive_gk_physical.py`)**: Tackles (standing/sliding), interceptions, blocks, clearances, aerial duels, recoveries (high, within 5s), pressures, PPDA.
6. **Goalkeeping (`defensive_gk_physical.py`)**: Saves, save %, PSxG faced, goals prevented (`PSxG - GC`).
7. **Physical (`defensive_gk_physical.py`)**: Total distance km, distance/90, high-intensity km, sprint km, estimated sprints.
8. **Tactical (`tactical_spatial_match.py`)**: Formation usage, win %, GF/GA, xG/xGA/xGD, possession.
9. **Spatial (`tactical_spatial_match.py` & `stats_aggregator.py`)**: Pitch zone distributions, half-space vs wide channels, passing network nodes & edges.
10. **Set Pieces (`tactical_spatial_match.py`)**: Corners (short/direct), set-piece shots & xG.
11. **Match Records (`tactical_spatial_match.py`)**: First/second half splits, 15-minute intervals (`0-15` through `75-90`), match-state tagging.
12. **Competition Leaderboards (`club_career_leaderboards.py`)**: Team & player competition leaderboards.
13. **Advanced Models (`advanced_models.py`)**: `xG`, `xA`, `PSxG`, `xPTS`, `xT`, `EPV`, `VAEP`, `OBV`, `xOVA`, `PPDA`, `Field Tilt`, `xG Chain`, `xG Buildup`.
14. **Player Development (`full_stats.py`)**: Progression history, injury counts & injury days.
15. **Squad & Transfer ROI (`club_career_leaderboards.py`)**: Squad composition, homegrown/foreign, transfer spend/income/net/averages.
16. **Career & Historical Records (`club_career_leaderboards.py`)**: All-time appearances, goals, assists, xG, xA, highest-scoring match, season records.
