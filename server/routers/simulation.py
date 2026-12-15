"""Simulation orchestration, background jobs, and compute backend endpoints."""

import asyncio
import json
import uuid
from typing import Any, Dict, Optional
from fastapi import APIRouter, BackgroundTasks, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from core.database import get_career_db
from engines.compute import get_compute_backend
from engines.live_match import LIVE_MATCH_MANAGER
from engines.orchestrator import SimulationOrchestrator

router = APIRouter(prefix="/sim", tags=["simulation"])

_JOBS: Dict[str, Dict] = {}


class AdvanceRequest(BaseModel):
    days: int = 1


@router.get("/compute")
async def compute_capabilities():
    cb = get_compute_backend()
    return {"capabilities": cb.capabilities()}


@router.post("/compute/benchmark")
async def compute_benchmark(fixtures: int = 100, runs: int = 1000):
    cb = get_compute_backend()
    return cb.benchmark(num_fixtures=fixtures, runs=runs)


@router.post("/{career_id}/advance")
async def advance_career(career_id: str, req: AdvanceRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        return orch.advance_days(max(1, min(365, req.days)))
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _run_background_advance(job_id: str, career_id: str, days: int):
    try:
        _JOBS[job_id]["status"] = "running"
        orch = SimulationOrchestrator(career_id)
        res = orch.advance_days(days)
        _JOBS[job_id]["status"] = "completed"
        _JOBS[job_id]["result"] = res
    except Exception as e:
        _JOBS[job_id]["status"] = "failed"
        _JOBS[job_id]["error"] = str(e)


@router.post("/{career_id}/advance-async")
async def advance_career_async(career_id: str, req: AdvanceRequest, background_tasks: BackgroundTasks):
    job_id = f"job_{uuid.uuid4().hex[:10]}"
    _JOBS[job_id] = {"jobId": job_id, "careerId": career_id, "status": "queued", "days": req.days}
    background_tasks.add_task(_run_background_advance, job_id, career_id, max(1, min(365, req.days)))
    return _JOBS[job_id]


@router.get("/jobs/{job_id}")
async def get_job_status(job_id: str):
    if job_id not in _JOBS:
        raise HTTPException(status_code=404, detail="Job not found")
    return _JOBS[job_id]


class LiveStartRequest(BaseModel):
    fixtureId: Optional[str] = None


class LiveStepRequest(BaseModel):
    minutes: int = 5
    until: Optional[str] = None  # 'ht' | 'ft'


class LiveTacticsRequest(BaseModel):
    side: str = "home"
    formation: Optional[str] = None
    mentality: Optional[str] = None
    pressingTrigger: Optional[str] = None
    passingDirectness: Optional[str] = None


class LiveSubRequest(BaseModel):
    side: str = "home"
    playerOut: str
    playerIn: str


def _persist_live_if_finished(career_id: str, sess: Any) -> None:
    if not sess.finished or sess.persisted:
        return
    orch = SimulationOrchestrator(career_id)
    fix = orch.db.fetch_one("SELECT * FROM fixtures WHERE id = ?", (sess.fixture_id,))
    if not fix:
        sess.persisted = True
        return
    res = sess.to_match_result()
    match_id = f"m_{uuid.uuid4().hex[:10]}"
    poss = res.get("possession", {"home": 50, "away": 50})
    with orch.db.transaction():
        orch.db.execute(
            "UPDATE fixtures SET status = 'finished', home_score = ?, away_score = ? WHERE id = ?",
            (int(res["homeScore"]), int(res["awayScore"]), sess.fixture_id),
        )
        orch.db.execute(
            """INSERT OR REPLACE INTO matches
               (id, fixture_id, seed, home_club_id, away_club_id, home_score, away_score,
                home_xg, away_xg, home_possession, away_possession, home_formation, away_formation,
                events_json, stats_json, player_ratings_json, duration_ms, data_provenance)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0.0, 'hattrk')""",
            (
                match_id, sess.fixture_id, sess.seed, sess.home_club["id"], sess.away_club["id"],
                int(res["homeScore"]), int(res["awayScore"]),
                float(res.get("homeXG", 0.0)), float(res.get("awayXG", 0.0)),
                float(poss.get("home", 50.0)), float(poss.get("away", 50.0)),
                sess.fixture.home.formation, sess.fixture.away.formation,
                json.dumps(res.get("events", [])), json.dumps(res.get("stats", {})),
                json.dumps(res.get("playerRatings", {})),
            ),
        )
    orch.stats_agg.record_match_analytics(
        {
            "id": match_id,
            "fixture_id": sess.fixture_id,
            "home_club_id": sess.home_club["id"],
            "away_club_id": sess.away_club["id"],
            "home_score": int(res["homeScore"]),
            "away_score": int(res["awayScore"]),
            "possession": poss,
            "stats": res.get("stats", {}),
            "structuredEvents": res.get("structuredEvents", []),
        },
        fix,
    )
    meta = orch.db.fetch_one("SELECT current_date, user_club_id FROM career_meta LIMIT 1")
    sim_date = meta["current_date"] if meta else fix["date"]
    orch.competitions.apply_match_result(
        fix["competition_id"], fix["season_id"],
        sess.home_club["id"], sess.away_club["id"],
        int(res["homeScore"]), int(res["awayScore"]),
        fixture_id=sess.fixture_id, sim_date=sim_date, career_id=career_id,
    )
    sess.persisted = True


def _resolve_user_fixture(orch: SimulationOrchestrator, fixture_id: Optional[str]) -> Optional[Dict[str, Any]]:
    meta = orch.db.fetch_one("SELECT user_club_id, current_date FROM career_meta LIMIT 1")
    today = (meta["current_date"] or "")[:10] if meta else ""
    fix = None
    if fixture_id:
        fix = orch.db.fetch_one("SELECT * FROM fixtures WHERE id = ? AND status = 'scheduled'", (fixture_id,))
        if not fix:
            raise HTTPException(status_code=404, detail=f"Scheduled fixture '{fixture_id}' not found in career database.")
    elif meta:
        fix = orch.db.fetch_one(
            """SELECT * FROM fixtures
               WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' AND date <= ?
               ORDER BY date ASC LIMIT 1""",
            (meta["user_club_id"], meta["user_club_id"], today),
        )
    if fix and today and str(fix.get("date") or "")[:10] > today:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot play or simulate a future match ({str(fix['date'])[:10]}). Advance to matchday first (today is {today}).",
        )
    return fix


@router.post("/{career_id}/matches/sim-next")
async def sim_next_match(career_id: str, req: LiveStartRequest):
    """Simulate a single scheduled fixture immediately through Hattrk with full team & player stats."""
    orch = SimulationOrchestrator(career_id)
    fix = _resolve_user_fixture(orch, req.fixtureId)
    if not fix:
        raise HTTPException(status_code=404, detail="No scheduled fixture found to simulate")
    hc = orch.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["home_club_id"],))
    ac = orch.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["away_club_id"],))
    seed = orch.rng.derive_seed("sim_next", fix["id"])
    sess = LIVE_MATCH_MANAGER.start_session(career_id, fix["id"], hc, ac, seed)
    snap = sess.step_until("ft")
    _persist_live_if_finished(career_id, sess)
    return snap


@router.post("/{career_id}/matches/live/start")
async def start_live_match(career_id: str, req: LiveStartRequest):
    orch = SimulationOrchestrator(career_id)
    fix = _resolve_user_fixture(orch, req.fixtureId)
    if not fix:
        raise HTTPException(status_code=404, detail="No scheduled fixture found to play live")
    hc = orch.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["home_club_id"],))
    ac = orch.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["away_club_id"],))
    seed = orch.rng.derive_seed("live_match", fix["id"])
    sess = LIVE_MATCH_MANAGER.start_session(career_id, fix["id"], hc, ac, seed)
    return sess.snapshot()


@router.post("/{career_id}/matches/live/{session_id}/step")
async def step_live_match(career_id: str, session_id: str, req: LiveStepRequest):
    try:
        sess = LIVE_MATCH_MANAGER.get(session_id)
        if req.until in ("ht", "ft"):
            snap = sess.step_until(req.until)
        else:
            snap = sess.step_minutes(max(1, min(45, req.minutes)))
        _persist_live_if_finished(career_id, sess)
        return snap
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/{career_id}/matches/live/{session_id}/stream")
async def stream_live_match(career_id: str, session_id: str, chunkMinutes: int = 3):
    try:
        sess = LIVE_MATCH_MANAGER.get(session_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))

    async def event_generator():
        while not sess.finished:
            snap = sess.step_minutes(max(1, min(15, chunkMinutes)))
            _persist_live_if_finished(career_id, sess)
            yield f"data: {json.dumps(snap)}\n\n"
            await asyncio.sleep(0.15)
        yield f"data: {json.dumps(sess.snapshot())}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@router.post("/{career_id}/matches/live/{session_id}/tactics")
async def live_tactical_change(career_id: str, session_id: str, req: LiveTacticsRequest):
    try:
        sess = LIVE_MATCH_MANAGER.get(session_id)
        patch = {k: v for k, v in req.model_dump().items() if k != "side" and v is not None}
        return sess.apply_tactical_change(req.side, patch)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{career_id}/matches/live/{session_id}/substitute")
async def live_substitution(career_id: str, session_id: str, req: LiveSubRequest):
    try:
        sess = LIVE_MATCH_MANAGER.get(session_id)
        return sess.make_substitution(req.side, req.playerOut, req.playerIn)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
