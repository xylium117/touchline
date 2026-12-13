"""FastAPI Router for Touchline Advanced AI Intelligence (/api/intelligence/*)."""

import json
from typing import Any, Dict, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from core.database import get_career_db
from intelligence.core.orchestrator import IntelligenceOrchestrator
from intelligence.learning.supervised import train_and_benchmark_foundational_models

router = APIRouter(prefix="/api/intelligence", tags=["intelligence"])


def _orch(career_id: str) -> IntelligenceOrchestrator:
    db = get_career_db(career_id)
    return IntelligenceOrchestrator(db)


class TacticsEvalRequest(BaseModel):
    careerId: str
    clubId: Optional[str] = None
    tactics: Optional[Dict[str, Any]] = None
    opponentClubId: Optional[str] = None


class TransferProbRequest(BaseModel):
    careerId: str
    playerId: str
    buyingClubId: Optional[str] = None
    feeOffer: int
    wageOffer: int


@router.get("/status")
async def intelligence_status(careerId: str = Query(...)):
    return _orch(careerId).status()


@router.get("/models")
async def list_models(careerId: str = Query(...)):
    orch = _orch(careerId)
    orch.player_intel._ensure_models()
    return {"models": orch.db.fetch_all("SELECT * FROM ai_model_registry ORDER BY model_id")}


@router.get("/models/{model_id}")
async def get_model_detail(model_id: str, careerId: str = Query(...)):
    db = get_career_db(careerId)
    m = db.fetch_one("SELECT * FROM ai_model_registry WHERE model_id = ?", (model_id,))
    if not m:
        raise HTTPException(status_code=404, detail="Model not found")
    return m


@router.get("/predictions")
async def list_predictions(careerId: str = Query(...), limit: int = 50):
    db = get_career_db(careerId)
    return {"predictions": db.fetch_all("SELECT * FROM ai_predictions ORDER BY created_at DESC LIMIT ?", (limit,))}


@router.get("/players/{player_id}/evaluation")
async def evaluate_player(player_id: str, careerId: str = Query(...)):
    try:
        orch = _orch(careerId)
        ev = orch.predict("player_evaluation", player_id)
        sim = orch.player_intel.find_similar_players(player_id, top_k=5)
        return {**ev, "similarPlayers": sim["similarPlayers"]}
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/players/{player_id}/development-forecast")
async def forecast_player_development(player_id: str, careerId: str = Query(...)):
    try:
        return _orch(careerId).predict("player_development", player_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/players/{player_id}/role-recommendations")
async def recommend_player_roles(player_id: str, careerId: str = Query(...)):
    try:
        return _orch(careerId).player_intel.recommend_roles(player_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/clubs/{club_id}/evaluation")
async def evaluate_club(club_id: str, careerId: str = Query(...)):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"] if club_id == "user" and meta else club_id
    return orch.predict("club_evaluation", cid)


@router.get("/clubs/{club_id}/squad-analysis")
async def analyze_club_squad(club_id: str, careerId: str = Query(...)):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"] if club_id == "user" and meta else club_id
    return orch.decide("director_of_football", cid)


@router.get("/clubs/{club_id}/recruitment")
async def club_recruitment(club_id: str, careerId: str = Query(...), position: str = "all", maxSignings: int = 3):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"] if club_id == "user" and meta else club_id
    return orch.recruitment_intel.recommend_candidates(cid, position=position, max_signings=maxSignings)


@router.get("/managers/{manager_id}/evaluation")
async def evaluate_manager(manager_id: str, careerId: str = Query(...)):
    db = get_career_db(careerId)
    mgr = db.fetch_one("SELECT * FROM managers WHERE id = ?", (manager_id,))
    if not mgr:
        raise HTTPException(status_code=404, detail="Manager not found")
    stats = json.loads(mgr.get("stats_json") or "{}")
    matches = max(1, int(stats.get("matches", 0)))
    win_rate = round(int(stats.get("wins", 0)) / matches, 3)
    return {"managerId": manager_id, "fullName": mgr["full_name"], "reputation": mgr["reputation"], "tacticalStyle": mgr["tactical_style"], "winRate": win_rate}


@router.get("/managers/{manager_id}/tactical-profile")
async def manager_tactical_profile(manager_id: str, careerId: str = Query(...)):
    db = get_career_db(careerId)
    mgr = db.fetch_one("SELECT * FROM managers WHERE id = ?", (manager_id,))
    if not mgr:
        raise HTTPException(status_code=404, detail="Manager not found")
    return {"managerId": manager_id, "preferredFormation": mgr["preferred_formation"], "tacticalStyle": mgr["tactical_style"], "clubId": mgr.get("club_id")}


@router.post("/tactics/evaluate")
async def evaluate_tactics(req: TacticsEvalRequest):
    orch = _orch(req.careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = req.clubId or meta["user_club_id"]
    return orch.tactical_intel.evaluate_tactics(cid, req.tactics)


@router.post("/tactics/recommend")
async def recommend_tactics(req: TacticsEvalRequest):
    orch = _orch(req.careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = req.clubId or meta["user_club_id"]
    return orch.tactical_intel.recommend_tactics(cid, opponent_club_id=req.opponentClubId)


@router.get("/opponents/{opponent_id}/analysis")
async def analyze_opponent(opponent_id: str, careerId: str = Query(...)):
    return _orch(careerId).tactical_intel.analyze_opponent(opponent_id)


@router.get("/transfers/valuation")
async def valuate_transfer_player(careerId: str = Query(...), playerId: str = Query(...)):
    return _orch(careerId).recruitment_intel.valuate_player(playerId)


@router.get("/transfers/candidates")
async def transfer_candidates(careerId: str = Query(...), position: str = "all", maxSignings: int = 3):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return orch.recruitment_intel.recommend_candidates(meta["user_club_id"], position=position, max_signings=maxSignings)


@router.post("/transfers/probability")
async def transfer_probability(req: TransferProbRequest):
    orch = _orch(req.careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = req.buyingClubId or meta["user_club_id"]
    return orch.recruitment_intel.predict_transfer_probability(req.playerId, cid, req.feeOffer, req.wageOffer)


@router.get("/competitions/forecast")
async def forecast_competition(careerId: str = Query(...), competitionId: str = "eng_1", runs: int = 200):
    return _orch(careerId).predictive.forecast_competition(competitionId, runs=runs)


@router.get("/matches/prediction")
async def predict_match(careerId: str = Query(...), homeClubId: str = Query(...), awayClubId: str = Query(...)):
    return _orch(careerId).predict("match_prediction", homeClubId, {"awayClubId": awayClubId})


@router.get("/agents")
async def list_agents(careerId: str = Query(...), runCouncil: bool = False):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    council_out = orch.decide("council", meta["user_club_id"]) if runCouncil and meta else None
    pers = orch.db.fetch_one("SELECT * FROM club_personalities WHERE club_id = ?", (meta["user_club_id"],)) if meta else None
    return {
        "agents": [{"name": k, "role": v.role_description} for k, v in orch.council.agents.items()],
        "clubPersonality": pers,
        "councilRun": council_out,
    }


@router.get("/agents/{agent_id}/decisions")
async def get_agent_decisions(agent_id: str, careerId: str = Query(...), limit: int = 30):
    db = get_career_db(careerId)
    if agent_id == "all":
        rows = db.fetch_all("SELECT * FROM ai_agent_decisions ORDER BY rowid DESC LIMIT ?", (limit,))
    else:
        rows = db.fetch_all("SELECT * FROM ai_agent_decisions WHERE agent_name = ? ORDER BY rowid DESC LIMIT ?", (agent_id, limit))
    return {"decisions": rows}


@router.get("/training/runs")
async def list_training_runs(careerId: str = Query(...)):
    db = get_career_db(careerId)
    return {"runs": db.fetch_all("SELECT * FROM ai_training_runs ORDER BY created_at DESC LIMIT 20")}


@router.post("/training/runs")
async def trigger_training_run(careerId: str = Query(...)):
    db = get_career_db(careerId)
    return train_and_benchmark_foundational_models(db=db, limit=2000, epochs=35)


@router.get("/evaluation/reports")
async def evaluation_reports(careerId: str = Query(...)):
    orch = _orch(careerId)
    meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
    sim_date = meta["current_date"] if meta else "2024-07-01"
    drift = orch.monitor.run_drift_check("player_multitask", sim_date)
    reports = orch.db.fetch_all("SELECT * FROM ai_drift_reports ORDER BY rowid DESC LIMIT 20")
    return {"latest": drift, "reports": reports}
