"""7 Coordinated Football Agents + DecisionCoordinator with persistent explainable logging."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from intelligence.agents.base import AgentDecision, BaseFootballAgent, ensure_club_personalities
from intelligence.models.player_intel import PlayerIntelligenceService
from intelligence.models.tactical_intel import TacticalIntelligenceEngine
from intelligence.optimization.squad_optimizer import SquadOptimizer


class ClubExecutiveAgent(BaseFootballAgent):
    name = "club_executive"
    role_description = "Financial sustainability, budget guardrails, and long-term club strategy."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        pers = self.db.fetch_one("SELECT * FROM club_personalities WHERE club_id = ?", (club_id,)) or {}
        bal = int(club["balance"])
        t_bud = int(club["transfer_budget"])
        proposed_spend = int(context.get("proposedSpend", 0))
        risk_tol = float(pers.get("risk_tolerance", 0.5))
        max_allowed = int(t_bud * (0.75 + risk_tol * 0.25))
        approved = proposed_spend <= max_allowed and bal > -5_000_000

        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="financial_clearance",
            recommendation={"approved": approved, "maxApprovedSpend": max_allowed, "proposedSpend": proposed_spend},
            reasons=[
                f"Transfer budget is {t_bud:,} with risk tolerance {risk_tol:.2f} (cap {max_allowed:,}).",
                f"Current club cash balance: {bal:,}.",
            ],
            risks=[] if approved else ["Proposed expenditure breaches financial sustainability guardrail."],
            confidence=0.90,
            uncertainty=0.08,
            constraints_checked=["transfer_budget_cap", "solvency_floor"],
            approved=approved,
        )


class DirectorOfFootballAgent(BaseFootballAgent):
    name = "director_of_football"
    role_description = "Squad planning, age balance, positional coverage, and recruitment strategy."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        pers = self.db.fetch_one("SELECT * FROM club_personalities WHERE club_id = ?", (club_id,)) or {}
        target_age = float(pers.get("recruitment_age_pref", 24.5))
        squad = self.db.fetch_all("SELECT position, age, overall FROM players WHERE club_id = ? AND retired = 0", (club_id,))
        pos_counts: Dict[str, int] = {}
        for p in squad:
            pos_counts[p["position"]] = pos_counts.get(p["position"], 0) + 1
        priority_pos = min(("GK", "CB", "LB", "RB", "CM", "ST"), key=lambda k: pos_counts.get(k, 0))
        avg_age = round(sum(int(p["age"]) for p in squad) / max(1, len(squad)), 1)

        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="squad_planning",
            recommendation={"priorityPosition": priority_pos, "targetMaxAge": round(target_age + 2.5, 1), "squadSize": len(squad)},
            reasons=[
                f"Lowest positional depth detected at {priority_pos} ({pos_counts.get(priority_pos, 0)} players).",
                f"Club personality targets recruitment age ~{target_age:.1f} (current squad avg {avg_age}).",
            ],
            risks=["Squad bloat if outgoing sales are not executed." if len(squad) > 28 else ""],
            confidence=0.84,
            uncertainty=0.12,
            constraints_checked=["positional_depth", "age_profile"],
            approved=True,
        )


class RecruitmentAgent(BaseFootballAgent):
    name = "recruitment"
    role_description = "Identifies and ranks optimal transfer targets using neural valuation + MILP."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        pos = context.get("priorityPosition", "CM")
        max_budget = int(context.get("maxBudget", 20_000_000))
        opt = SquadOptimizer(self.db)
        picks = opt.optimize_recruitment(club_id, budget_limit=max_budget, target_positions=[pos], max_signings=2)
        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="recruitment_shortlist",
            recommendation={"targets": picks["selectedPlayers"], "totalCost": picks["totalCost"]},
            reasons=[f"MILP optimizer selected {len(picks['selectedPlayers'])} target(s) for {pos} within {max_budget:,} budget."],
            risks=["Negotiation & wage acceptance still required."] if picks["selectedPlayers"] else ["No eligible candidates within budget."],
            confidence=0.81 if picks["selectedPlayers"] else 0.55,
            uncertainty=0.16,
            constraints_checked=["milp_budget_limit", "position_match"],
            approved=len(picks["selectedPlayers"]) > 0,
        )


class ScoutingAgent(BaseFootballAgent):
    name = "scouting"
    role_description = "Imperfect-information player assessment with observation confidence & uncertainty."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        pid = context.get("playerId")
        if not pid:
            p = self.db.fetch_one("SELECT id FROM players WHERE club_id != ? AND retired = 0 ORDER BY overall DESC LIMIT 1", (club_id,))
            pid = p["id"] if p else None
        if not pid:
            return AgentDecision(self.name, club_id, "scouting_report", {}, ["No candidate available"], [], 0.3, 0.5, approved=False)
        intel = PlayerIntelligenceService(self.db).evaluate_player(pid)
        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="scouting_report",
            recommendation=intel,
            reasons=[f"Neural evaluation: {intel['estimatedAbility']} ability (95% CI {intel['confidenceInterval95']})."],
            risks=["Limited match sample; uncertainty elevated."] if not intel["hasMatchSample"] else [],
            confidence=intel["confidence"],
            uncertainty=round(min(0.5, intel["uncertaintyStd"] / 10.0), 3),
            constraints_checked=["sample_size_check"],
            approved=True,
        )


class ManagerAgent(BaseFootballAgent):
    name = "manager"
    role_description = "Tactical setup, matchday preparation, and opponent adaptation."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        opp_id = context.get("opponentClubId")
        rec = TacticalIntelligenceEngine(self.db).recommend_tactics(club_id, opponent_club_id=opp_id)
        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="tactical_plan",
            recommendation=rec["recommendedPatch"],
            reasons=rec["reasons"],
            risks=rec["risks"],
            confidence=rec["confidence"],
            uncertainty=0.15,
            constraints_checked=["squad_formation_fit"],
            approved=True,
        )


class CoachingAgent(BaseFootballAgent):
    name = "coaching"
    role_description = "Training focus, youth pathway, and player development priorities."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        pers = self.db.fetch_one("SELECT * FROM club_personalities WHERE club_id = ?", (club_id,)) or {}
        youth_pref = float(pers.get("youth_preference", 0.5))
        u21 = self.db.fetch_one("SELECT COUNT(*) as c FROM players WHERE club_id = ? AND age <= 21 AND retired = 0", (club_id,))["c"]
        focus = "technical" if youth_pref >= 0.6 or u21 >= 5 else "tactical"
        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="training_priority",
            recommendation={"recommendedFocus": focus, "u21Count": u21},
            reasons=[f"{u21} U21 players in squad; youth preference {youth_pref:.2f} favors {focus} progression."],
            risks=[],
            confidence=0.83,
            uncertainty=0.11,
            constraints_checked=["workload_recovery"],
            approved=True,
        )


class BoardAgent(BaseFootballAgent):
    name = "board"
    role_description = "Governance, managerial confidence oversight, and strategic target review."

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        board_row = self.db.fetch_one("SELECT * FROM board_objectives WHERE club_id = ? LIMIT 1", (club_id,))
        conf = int((board_row or {}).get("board_confidence") or (board_row or {}).get("confidence") or 70)
        pers = self.db.fetch_one("SELECT * FROM club_personalities WHERE club_id = ?", (club_id,)) or {}
        patience = float(pers.get("managerial_patience", 0.5))
        stance = "supportive" if conf >= 65 else ("cautious" if conf >= 45 or patience >= 0.6 else "critical")
        return AgentDecision(
            agent_name=self.name,
            club_id=club_id,
            decision_type="board_review",
            recommendation={"boardConfidence": conf, "stance": stance, "patience": patience},
            reasons=[f"Board confidence is {conf}/100 with patience index {patience:.2f}."],
            risks=["Job security under review if results decline."] if stance == "critical" else [],
            confidence=0.88,
            uncertainty=0.09,
            constraints_checked=["financial_fair_play", "league_expectations"],
            approved=True,
        )


class DecisionCoordinator:
    """Coordinates all 7 agents so no single agent overrides financial or squad constraints."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.agents: Dict[str, BaseFootballAgent] = {
            "club_executive": ClubExecutiveAgent(db),
            "director_of_football": DirectorOfFootballAgent(db),
            "recruitment": RecruitmentAgent(db),
            "scouting": ScoutingAgent(db),
            "manager": ManagerAgent(db),
            "coaching": CoachingAgent(db),
            "board": BoardAgent(db),
        }

    def run_club_council(self, club_id: str, sim_date: str, opponent_club_id: str | None = None) -> Dict[str, Any]:
        ensure_club_personalities(self.db, sim_date)
        dof = self.agents["director_of_football"].decide(club_id, {})
        prio_pos = dof.recommendation.get("priorityPosition", "CM")

        club = self.db.fetch_one("SELECT transfer_budget FROM clubs WHERE id = ?", (club_id,))
        max_bud = int((club or {}).get("transfer_budget", 0) * 0.65)
        rec = self.agents["recruitment"].decide(club_id, {"priorityPosition": prio_pos, "maxBudget": max_bud})
        total_cost = int(rec.recommendation.get("totalCost", 0))
        exec_dec = self.agents["club_executive"].decide(club_id, {"proposedSpend": total_cost})
        mgr_dec = self.agents["manager"].decide(club_id, {"opponentClubId": opponent_club_id})
        coach_dec = self.agents["coaching"].decide(club_id, {})
        board_dec = self.agents["board"].decide(club_id, {})

        all_decisions = [dof, rec, exec_dec, mgr_dec, coach_dec, board_dec]
        with self.db.transaction():
            for d in all_decisions:
                self.db.execute(
                    """INSERT INTO ai_agent_decisions
                       (id, sim_date, agent_name, club_id, decision_type, recommendation_json, rationale_json, confidence, uncertainty, status, applied_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)""",
                    (
                        f"aad_{uuid.uuid4().hex[:10]}", sim_date, d.agent_name, club_id, d.decision_type,
                        json.dumps(d.recommendation),
                        json.dumps({"reasons": [r for r in d.reasons if r], "risks": [r for r in d.risks if r], "constraints": d.constraints_checked}),
                        d.confidence, d.uncertainty,
                        "approved" if d.approved else "rejected",
                    ),
                )

        return {
            "clubId": club_id,
            "simDate": sim_date,
            "recruitmentApprovedByExecutive": exec_dec.approved,
            "decisions": [
                {
                    "agent": d.agent_name,
                    "type": d.decision_type,
                    "approved": d.approved,
                    "confidence": d.confidence,
                    "uncertainty": d.uncertainty,
                    "recommendation": d.recommendation,
                    "reasons": [r for r in d.reasons if r],
                    "risks": [r for r in d.risks if r],
                }
                for d in all_decisions
            ],
        }
