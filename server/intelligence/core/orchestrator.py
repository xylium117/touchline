"""Central Intelligence Orchestrator coordinating models, agents, predictions, and drift monitoring."""

import time
from typing import Any, Dict, Optional

from core.database import CareerDatabase
from intelligence.agents.base import ensure_club_personalities
from intelligence.agents.council import DecisionCoordinator
from intelligence.core.device_manager import DEVICE_MANAGER
from intelligence.core.registry import ModelRegistry
from intelligence.explainability.explainer import AIExplainer
from intelligence.models.player_intel import PlayerIntelligenceService
from intelligence.models.predictive_intel import PredictiveAnalyticsService
from intelligence.models.recruitment_intel import RecruitmentIntelligenceService
from intelligence.models.tactical_intel import TacticalIntelligenceEngine
from intelligence.models.team_intel import TeamIntelligenceService
from intelligence.monitoring.drift import DriftMonitor


class IntelligenceOrchestrator:
    """Unified entry point: predict(model, ...), decide(agent, ...), status, training, and evaluation."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.registry = ModelRegistry(db)
        self.player_intel = PlayerIntelligenceService(db)
        self.team_intel = TeamIntelligenceService(db)
        self.tactical_intel = TacticalIntelligenceEngine(db)
        self.recruitment_intel = RecruitmentIntelligenceService(db)
        self.predictive = PredictiveAnalyticsService(db)
        self.council = DecisionCoordinator(db)
        self.monitor = DriftMonitor(db)
        self.explainer = AIExplainer()

    def status(self) -> Dict[str, Any]:
        self.player_intel._ensure_models()
        models = self.db.fetch_all("SELECT * FROM ai_model_registry ORDER BY model_id")
        runs = self.db.fetch_all("SELECT * FROM ai_training_runs ORDER BY created_at DESC LIMIT 10")
        preds_cnt = self.db.fetch_one("SELECT COUNT(*) as c FROM ai_predictions")["c"]
        decs_cnt = self.db.fetch_one("SELECT COUNT(*) as c FROM ai_agent_decisions")["c"]
        return {
            "hardware": DEVICE_MANAGER.capabilities(),
            "modelsCount": len(models),
            "models": models,
            "recentTrainingRuns": runs,
            "predictionsTracked": preds_cnt,
            "agentDecisionsLogged": decs_cnt,
            "agents": list(self.council.agents.keys()),
        }

    def predict(self, model: str, entity_id: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        t0 = time.perf_counter()
        ctx = context or {}
        meta = self.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        sim_date = meta["current_date"] if meta else "2024-07-01"

        if model == "player_evaluation":
            res = self.player_intel.evaluate_player(entity_id, as_of_date=ctx.get("asOfDate"))
            self.monitor.record_prediction(sim_date, "player_multitask", "1.0.0", "player", entity_id, res, res["confidence"], res["uncertaintyStd"])
        elif model == "player_development":
            res = self.player_intel.forecast_development(entity_id, as_of_date=ctx.get("asOfDate"))
            self.monitor.record_prediction(sim_date, "player_potential", "1.0.0", "player", entity_id, res, 0.80, res["uncertaintyStd"])
        elif model == "club_evaluation":
            res = self.team_intel.evaluate_club(entity_id, as_of_date=ctx.get("asOfDate"))
        elif model == "match_prediction":
            away_id = ctx.get("awayClubId", entity_id)
            res = self.predictive.predict_match(entity_id, away_id)
        else:
            raise ValueError(f"Unknown intelligence model '{model}'")

        res["inferenceMs"] = round((time.perf_counter() - t0) * 1000.0, 2)
        return res

    def decide(self, agent: str, club_id: str, context: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        sim_date = meta["current_date"] if meta else "2024-07-01"
        ensure_club_personalities(self.db, sim_date)
        if agent == "council":
            return self.council.run_club_council(club_id, sim_date, opponent_club_id=(context or {}).get("opponentClubId"))
        ag = self.council.agents.get(agent)
        if not ag:
            raise ValueError(f"Unknown agent '{agent}'")
        dec = ag.decide(club_id, context or {})
        return {
            "agent": dec.agent_name,
            "clubId": dec.club_id,
            "decisionType": dec.decision_type,
            "approved": dec.approved,
            "confidence": dec.confidence,
            "uncertainty": dec.uncertainty,
            "recommendation": dec.recommendation,
            "reasons": [r for r in dec.reasons if r],
            "risks": [r for r in dec.risks if r],
        }
