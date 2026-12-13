"""Recruitment & Transfer Intelligence: valuation, probability, ranking, MILP optimization."""

import math
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from intelligence.models.player_intel import PlayerIntelligenceService
from intelligence.optimization.squad_optimizer import SquadOptimizer


class RecruitmentIntelligenceService:
    """Combines neural valuation, transfer probability, and MILP squad optimization."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.player_intel = PlayerIntelligenceService(db)
        self.optimizer = SquadOptimizer(db)

    def valuate_player(self, player_id: str) -> Dict[str, Any]:
        ev = self.player_intel.evaluate_player(player_id)
        p = self.db.fetch_one("SELECT value, wage, contract_until FROM players WHERE id = ?", (player_id,))
        listed_val = int(p["value"]) if p else ev["estimatedMarketValue"]
        fair_val = ev["estimatedMarketValue"]
        lo = int(fair_val * 0.82)
        hi = int(fair_val * 1.18)
        return {
            "playerId": player_id,
            "fairMarketValue": fair_val,
            "valuationRange": [lo, hi],
            "listedClubValue": listed_val,
            "valueSpreadPct": round(((fair_val - listed_val) / max(1, listed_val)) * 100.0, 1),
            "confidence": ev["confidence"],
            "labelType": "estimated_valuation",
        }

    def predict_transfer_probability(self, player_id: str, buying_club_id: str, fee_offer: int, wage_offer: int) -> Dict[str, Any]:
        p = self.db.fetch_one("SELECT * FROM players WHERE id = ?", (player_id,))
        buyer = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (buying_club_id,))
        if not p or not buyer:
            raise ValueError("Player or buying club not found")

        val = max(1, int(p["value"]))
        wage = max(1, int(p["wage"]))
        rep_diff = int(buyer["reputation"]) - int(p["overall"])
        fee_ratio = fee_offer / val
        wage_ratio = wage_offer / wage

        club_logit = (fee_ratio - 0.95) * 6.0
        player_logit = (wage_ratio - 0.95) * 4.5 + rep_diff * 0.08
        club_prob = 1.0 / (1.0 + math.exp(-max(-10.0, min(10.0, club_logit)))) if p.get("club_id") else 0.98
        player_prob = 1.0 / (1.0 + math.exp(-max(-10.0, min(10.0, player_logit))))
        combined = round(club_prob * player_prob, 4)

        return {
            "playerId": player_id,
            "buyingClubId": buying_club_id,
            "clubAcceptanceProb": round(club_prob, 4),
            "playerAgreementProb": round(player_prob, 4),
            "overallDealProbability": combined,
            "labelType": "estimated_probability",
        }

    def recommend_candidates(
        self,
        club_id: str,
        position: Optional[str] = None,
        budget_limit: Optional[int] = None,
        max_signings: int = 3,
    ) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT transfer_budget FROM clubs WHERE id = ?", (club_id,))
        bud = int(budget_limit if budget_limit is not None else (club["transfer_budget"] if club else 20_000_000))
        pos_list = [position] if position and position != "all" else None
        milp_res = self.optimizer.optimize_recruitment(club_id, budget_limit=bud, target_positions=pos_list, max_signings=max_signings)
        return {
            "clubId": club_id,
            "candidates": milp_res["selectedPlayers"],
            "totalCost": milp_res["totalCost"],
            "totalWeeklyWage": milp_res["totalWeeklyWage"],
            "solver": milp_res["solver"],
            "labelType": "optimization_recommendation",
        }
