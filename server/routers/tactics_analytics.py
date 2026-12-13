"""Tactics persistence/validation/feedback & Football Analytics API endpoints."""

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query

from analytics.metrics.registry import get_metric, list_categories, list_metrics
from analytics.validator import StatsIntegrityValidator
from core.database import get_career_db
from engines.orchestrator import SimulationOrchestrator
from engines.tactics_engine import validate_tactics

router = APIRouter(prefix="/careers/{career_id}", tags=["tactics-analytics"])


# --- Tactics CRUD, Validation & Feedback ---

@router.get("/tactics")
async def list_club_tactics(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return {"tactics": orch.tactics_engine.list_tactics(meta["user_club_id"])}


@router.post("/tactics")
async def save_club_tactics(career_id: str, payload: Dict[str, Any]):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        return orch.tactics_engine.save_tactics(meta["user_club_id"], payload)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/tactics/validate")
async def validate_club_tactics(career_id: str, payload: Dict[str, Any]):
    return validate_tactics(payload)


@router.post("/tactics/{tactic_id}/duplicate")
async def duplicate_club_tactics(career_id: str, tactic_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        return orch.tactics_engine.duplicate_tactics(meta["user_club_id"], tactic_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.delete("/tactics/{tactic_id}")
async def delete_club_tactics(career_id: str, tactic_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    orch.tactics_engine.delete_tactics(meta["user_club_id"], tactic_id)
    return {"deleted": tactic_id}


@router.get("/tactics/feedback/{match_id}")
async def get_tactical_feedback(career_id: str, match_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return orch.tactics_engine.evaluate_tactical_feedback(match_id, meta["user_club_id"])


# --- Football Analytics ---

@router.get("/analytics/team/{club_id}")
async def team_analytics(career_id: str, club_id: str, seasonId: Optional[str] = None, venue: str = "all"):
    orch = SimulationOrchestrator(career_id)
    target_club = club_id
    if club_id == "user":
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        target_club = meta["user_club_id"]
    return orch.stats_agg.get_team_analytics(target_club, season_id=seasonId, venue=venue)


@router.get("/analytics/team/{club_id}/advanced")
async def team_advanced_analytics(career_id: str, club_id: str, seasonId: Optional[str] = None, venue: str = "all"):
    orch = SimulationOrchestrator(career_id)
    target_club = club_id
    if club_id == "user":
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        target_club = meta["user_club_id"]
    return orch.stats_agg.get_team_advanced_analytics(target_club, season_id=seasonId, venue=venue)


@router.get("/analytics/metrics")
async def get_analytics_metrics(career_id: str, category: Optional[str] = None):
    return {"metrics": list_metrics(category=category), "categories": list_categories()}


@router.get("/analytics/metrics/categories")
async def get_analytics_metric_categories(career_id: str):
    return {"categories": list_categories()}


@router.get("/analytics/metrics/{metric_id}")
async def get_analytics_metric_detail(career_id: str, metric_id: str):
    m = get_metric(metric_id)
    if not m:
        raise HTTPException(status_code=404, detail="Metric not found")
    return m.to_dict()


@router.get("/analytics/validate")
async def validate_analytics_integrity(career_id: str):
    db = get_career_db(career_id)
    return StatsIntegrityValidator(db).validate()


@router.get("/analytics/player/{player_id}")
async def player_analytics(career_id: str, player_id: str, seasonId: Optional[str] = None):
    try:
        orch = SimulationOrchestrator(career_id)
        return orch.stats_agg.get_player_analytics(player_id, season_id=seasonId)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/analytics/match/{match_id}")
async def match_analytics(career_id: str, match_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        return orch.stats_agg.get_match_analytics(match_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/analytics/compare/players")
async def compare_players_analytics(career_id: str, playerIds: str = Query(...), seasonId: Optional[str] = None):
    orch = SimulationOrchestrator(career_id)
    ids = [x.strip() for x in playerIds.split(",") if x.strip()]
    return {"players": orch.stats_agg.compare_players(ids, season_id=seasonId)}


@router.get("/analytics/competition/{competition_id}")
async def competition_analytics(career_id: str, competition_id: str, seasonId: Optional[str] = None):
    orch = SimulationOrchestrator(career_id)
    return orch.stats_agg.get_competition_analytics(competition_id, season_id=seasonId)
