# TOUCHLINE — MULTI-AGENT SYSTEM & CLUB PERSONALITIES

- **Club Personalities (`club_personalities`)**: 12-d deterministic personality vector per club (`risk_tolerance`, `youth_preference`, `recruitment_age_pref`, `transfer_aggressiveness`, `wage_discipline`, `tactical_conservatism`, `managerial_patience`, `development_philosophy`, `domestic_pref`, `intl_pref`, `short_term_ambition`, `long_term_ambition`).
- **7 Coordinated Agents (`server/intelligence/agents/council.py`)**: `ClubExecutiveAgent`, `DirectorOfFootballAgent`, `RecruitmentAgent` (backed by `scipy.optimize.milp`), `ScoutingAgent`, `ManagerAgent`, `CoachingAgent`, and `BoardAgent`.
- **`DecisionCoordinator`**: Runs cross-department reviews (DoF identifies positional need -> Recruitment runs MILP within budget -> Executive validates financial guardrails -> Manager/Coaching/Board issue tactical/training/governance reviews) and logs every decision with rationale, confidence, and uncertainty to `ai_agent_decisions`.
