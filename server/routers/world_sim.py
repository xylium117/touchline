"""World Simulation Health, AI Club Strategy, Inbox & Checkpoint endpoints."""

from pathlib import Path
import shutil
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.database import close_career_db, get_career_db
from core.invariants import WorldInvariantValidator
from engines.orchestrator import SimulationOrchestrator

router = APIRouter(prefix="/careers/{career_id}", tags=["world-simulation"])


@router.get("/world/health")
async def get_world_health(career_id: str):
    db = get_career_db(career_id)
    return WorldInvariantValidator(db).validate()


@router.get("/world/club-strategy/{club_id}")
async def get_club_strategy(career_id: str, club_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id, current_date FROM career_meta LIMIT 1")
    target = meta["user_club_id"] if club_id == "user" and meta else club_id
    orch.club_ai.ensure_club_strategies(meta["current_date"] if meta else "2024-07-01")
    strat = orch.db.fetch_one("SELECT * FROM club_strategies WHERE club_id = ?", (target,))
    if not strat:
        raise HTTPException(status_code=404, detail="Club strategy not found")
    needs = orch.club_ai.assess_squad_needs(target)
    return {"strategy": strat, "squadNeeds": needs}


@router.get("/inbox")
async def get_inbox(career_id: str):
    db = get_career_db(career_id)
    msgs = db.fetch_all("SELECT * FROM inbox_messages ORDER BY date DESC, rowid DESC LIMIT 50")
    unread = db.fetch_one("SELECT COUNT(*) as c FROM inbox_messages WHERE is_read = 0")["c"]
    return {"messages": msgs, "unreadCount": unread}


@router.post("/inbox/{msg_id}/read")
async def mark_inbox_read(career_id: str, msg_id: str):
    db = get_career_db(career_id)
    with db.transaction():
        db.execute("UPDATE inbox_messages SET is_read = 1 WHERE id = ?", (msg_id,))
    return {"read": msg_id}


@router.post("/simulation/checkpoint")
async def create_sim_checkpoint(career_id: str):
    orch = SimulationOrchestrator(career_id)
    return orch.create_checkpoint()


@router.get("/simulation/checkpoints")
async def list_sim_checkpoints(career_id: str):
    db = get_career_db(career_id)
    cps = db.fetch_all("SELECT * FROM simulation_checkpoints ORDER BY created_at DESC LIMIT 20")
    return {"checkpoints": cps}


@router.post("/simulation/checkpoints/{cp_id}/restore")
async def restore_sim_checkpoint(career_id: str, cp_id: str):
    db = get_career_db(career_id)
    cp = db.fetch_one("SELECT * FROM simulation_checkpoints WHERE id = ?", (cp_id,))
    if not cp:
        raise HTTPException(status_code=404, detail="Checkpoint not found")
    backup_path = Path(cp["backup_path"])
    if not backup_path.exists():
        raise HTTPException(status_code=404, detail="Checkpoint backup file missing on disk")
    target_db_path = db.db_path
    close_career_db(career_id)
    shutil.copyfile(backup_path, target_db_path)
    restored_db = get_career_db(career_id)
    meta = restored_db.fetch_one("SELECT current_date, current_season FROM career_meta LIMIT 1")
    return {
        "restored": True,
        "checkpointId": cp_id,
        "currentDate": meta["current_date"] if meta else cp["sim_date"],
        "currentSeason": meta["current_season"] if meta else cp["season_id"],
    }


class InterviewStartRequest(BaseModel):
    vacancyId: str


class InterviewRespondRequest(BaseModel):
    score: float = 80.0


@router.post("/manager/interviews/start")
async def start_manager_interview(career_id: str, req: InterviewStartRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date, user_manager_id FROM career_meta LIMIT 1")
        return orch.manager_ai.start_user_interview(req.vacancyId, meta["user_manager_id"], meta["current_date"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/manager/interviews/{interview_id}/respond")
async def respond_manager_interview(career_id: str, interview_id: str, req: InterviewRespondRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        return orch.manager_ai.respond_user_interview(interview_id, req.score, meta["current_date"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
