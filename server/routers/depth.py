"""Gameplay depth endpoints: Squad Ops, Training Schedules/Reports, Multi-stage Transfers, Board, Budget Split, News & Press."""

from typing import Optional
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from core.database import get_career_db
from engines.orchestrator import SimulationOrchestrator

router = APIRouter(prefix="/careers/{career_id}", tags=["depth"])


class CaptainRequest(BaseModel):
    playerId: str
    isVice: bool = False


class SquadNumberRequest(BaseModel):
    playerId: str
    number: int


class SquadRoleRequest(BaseModel):
    playerId: str
    role: str


class TrainingScheduleSlotRequest(BaseModel):
    dayOfWeek: str
    sessionSlot: str = "morning"
    category: str
    intensity: str = "medium"


class EnquireRequest(BaseModel):
    playerId: str


class CounterOfferRequest(BaseModel):
    fee: int


class PersonalTermsRequest(BaseModel):
    weeklyWage: int
    contractYears: int = 4
    squadRole: str = "First Team"
    signingBonus: int = 0
    agentFee: int = 0
    releaseClause: Optional[int] = None


class BoardRequestBody(BaseModel):
    requestType: str


class BudgetSplitRequest(BaseModel):
    transferToWageDelta: int  # positive moves funds from transfer_budget -> wage_budget


class AnswerInterviewRequest(BaseModel):
    optionId: str


@router.get("/squad/operations")
async def get_squad_operations(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    return {
        "diagnostics": orch.squad.get_squad_diagnostics(cid),
        "cohesion": orch.psychology.get_dressing_room_cohesion(cid),
    }


@router.post("/squad/captain")
async def set_squad_captain(career_id: str, req: CaptainRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return orch.squad.set_captain(meta["user_club_id"], req.playerId, req.isVice)


@router.post("/squad/number")
async def set_squad_number(career_id: str, req: SquadNumberRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        return orch.squad.set_squad_number(meta["user_club_id"], req.playerId, req.number)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/squad/role")
async def set_squad_role(career_id: str, req: SquadRoleRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return orch.squad.set_squad_role(meta["user_club_id"], req.playerId, req.role)


@router.get("/training/schedule")
async def get_training_schedule(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    schedule = db.fetch_all("SELECT * FROM training_schedules WHERE club_id = ?", (meta["user_club_id"],))
    plans = db.fetch_all("SELECT * FROM training_plans WHERE club_id = ?", (meta["user_club_id"],))
    return {"schedule": schedule, "plans": plans}


@router.post("/training/schedule")
async def update_training_schedule_slot(career_id: str, req: TrainingScheduleSlotRequest):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    wl = {"light": 0.7, "medium": 1.0, "heavy": 1.3}.get(req.intensity, 1.0)
    irm = {"light": 0.8, "medium": 1.0, "heavy": 1.25}.get(req.intensity, 1.0)
    with db.transaction():
        db.execute(
            """INSERT OR REPLACE INTO training_schedules
               (id, club_id, day_of_week, session_slot, category, intensity, workload, injury_risk_mod)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (f"ts_{cid}_{req.dayOfWeek}", cid, req.dayOfWeek, req.sessionSlot, req.category, req.intensity, wl, irm),
        )
    return {"updated": True, "dayOfWeek": req.dayOfWeek, "category": req.category, "intensity": req.intensity}


@router.get("/training/reports")
async def get_development_reports(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    reports = db.fetch_all(
        """SELECT dr.*, p.full_name as player_name, p.position, p.age
           FROM development_reports dr
           JOIN players p ON p.id = dr.player_id
           WHERE dr.club_id = ?
           ORDER BY dr.date DESC, dr.rowid DESC LIMIT 50""",
        (meta["user_club_id"],),
    )
    return {"reports": reports}


@router.post("/transfers/enquire")
async def enquire_player(career_id: str, req: EnquireRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        return orch.transfers.enquire(req.playerId, meta["user_club_id"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/transfers/{transfer_id}/counter")
async def counter_transfer_offer(career_id: str, transfer_id: str, req: CounterOfferRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        return orch.transfers.counter_offer(career_id, meta["current_date"], transfer_id, req.fee)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/transfers/{transfer_id}/personal-terms")
async def submit_personal_terms(career_id: str, transfer_id: str, req: PersonalTermsRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        return orch.transfers.submit_personal_terms(
            career_id, meta["current_date"], transfer_id, req.weeklyWage, req.contractYears, req.squadRole,
            signing_bonus=req.signingBonus, agent_fee=req.agentFee, release_clause=req.releaseClause,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/board")
async def get_board(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    return orch.board.get_board_overview(meta["user_club_id"])


@router.post("/board/request")
async def board_request(career_id: str, req: BoardRequestBody):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id, current_date FROM career_meta LIMIT 1")
        return orch.board.handle_board_request(meta["user_club_id"], req.requestType, meta["current_date"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/finances/budget-split")
async def adjust_budget_split(career_id: str, req: BudgetSplitRequest):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    club = db.fetch_one("SELECT transfer_budget, wage_budget FROM clubs WHERE id = ?", (cid,))
    if not club:
        raise HTTPException(status_code=404, detail="Club not found")
    delta = int(req.transferToWageDelta)
    if delta == 0:
        raise HTTPException(status_code=400, detail="Nothing to reallocate")
    weekly_wage_delta = int(round(delta / 52))
    if delta > 0 and delta > int(club["transfer_budget"]):
        raise HTTPException(status_code=400, detail="Insufficient transfer budget to move into wages")
    if delta < 0:
        committed = int(db.fetch_one("SELECT COALESCE(SUM(wage),0) AS w FROM players WHERE club_id = ?", (cid,))["w"])
        committed += int(db.fetch_one("SELECT COALESCE(SUM(wage),0) AS w FROM staff WHERE club_id = ?", (cid,))["w"])
        if int(club["wage_budget"]) + weekly_wage_delta < committed:
            raise HTTPException(
                status_code=400,
                detail=f"Cannot cut wage budget below committed wages ({committed:,}/wk). Release or sell players first.",
            )
    if int(club["wage_budget"]) + weekly_wage_delta < 10_000:
        raise HTTPException(status_code=400, detail="Wage budget cannot drop below 10,000/wk")
    with db.transaction():
        db.execute(
            "UPDATE clubs SET transfer_budget = transfer_budget - ?, wage_budget = wage_budget + ? WHERE id = ?",
            (delta, weekly_wage_delta, cid),
        )
    return db.fetch_one("SELECT balance, transfer_budget, wage_budget FROM clubs WHERE id = ?", (cid,))


@router.post("/friendlies/arrange")
async def arrange_friendly(career_id: str, opponentClubId: str, matchDate: Optional[str] = None):
    """Schedule a preseason or mid-season club friendly."""
    from datetime import date, timedelta
    import uuid

    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id, current_date, current_season FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    opp = db.fetch_one("SELECT id, name FROM clubs WHERE id = ?", (opponentClubId,))
    if not opp or opp["id"] == cid:
        raise HTTPException(status_code=400, detail="Select a valid opponent club")
    d = matchDate or (date.fromisoformat(meta["current_date"][:10]) + timedelta(days=4)).isoformat()
    fid = f"fix_friendly_{uuid.uuid4().hex[:8]}"
    with db.transaction():
        db.execute(
            """INSERT OR IGNORE INTO competitions (id, name, comp_type, nation, reputation, prize_pool)
               VALUES ('friendly', 'Club Friendly', 'friendly', 'International', 40, 0)"""
        )
        db.execute(
            """INSERT INTO fixtures
               (id, competition_id, season_id, round_name, matchday, date, home_club_id, away_club_id, status, leg)
               VALUES (?, 'friendly', ?, 'Preseason Friendly', 0, ?, ?, ?, 'scheduled', 1)""",
            (fid, meta["current_season"], d, cid, opp["id"]),
        )
    return {"fixtureId": fid, "opponent": opp["name"], "date": d, "competition": "Club Friendly"}


class ScoutDemandRequest(BaseModel):
    scoutId: str
    position: str = "all"
    maxAge: Optional[int] = None
    minOvr: Optional[int] = None
    maxValue: Optional[int] = None
    nationality: Optional[str] = None


@router.get("/scouting/assignments")
async def get_scouting_assignments(career_id: str):
    import json
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    staff = orch.staff.get_club_staff(cid)
    scouts = [s for s in staff if s["role"] in ("scout", "chief_scout", "analyst")]
    rows = orch.db.fetch_all(
        "SELECT * FROM scouting_assignments WHERE club_id = ? ORDER BY started_date DESC LIMIT 25",
        (cid,),
    )
    for r in rows:
        try:
            r["report"] = json.loads(r.get("report_json") or "{}")
        except Exception:
            r["report"] = {}
    return {"scouts": scouts, "assignments": rows}


@router.post("/scouting/assignments")
async def create_scouting_assignment(career_id: str, req: ScoutDemandRequest):
    import json
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT user_club_id, current_date FROM career_meta LIMIT 1")
    demands = {
        "position": req.position,
        "maxAge": req.maxAge,
        "minOvr": req.minOvr,
        "maxValue": req.maxValue,
        "nationality": req.nationality,
    }
    return orch.scouting.create_assignment(
        meta["user_club_id"], req.scoutId, "demands", json.dumps(demands), meta["current_date"]
    )


@router.get("/news")
async def get_news_feed(career_id: str):
    db = get_career_db(career_id)
    articles = db.fetch_all("SELECT * FROM news_articles ORDER BY date DESC, rowid DESC LIMIT 40")
    interviews = db.fetch_all("SELECT * FROM press_interviews ORDER BY date DESC, rowid DESC LIMIT 15")
    return {"articles": articles, "interviews": interviews}


@router.post("/news/{news_id}/read")
async def mark_news_read(career_id: str, news_id: str):
    db = get_career_db(career_id)
    with db.transaction():
        db.execute("UPDATE news_articles SET is_read = 1 WHERE id = ?", (news_id,))
    return {"read": news_id}


@router.post("/media/interviews/{interview_id}/answer")
async def answer_press_interview(career_id: str, interview_id: str, req: AnswerInterviewRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        return orch.media.answer_interview(interview_id, req.optionId)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
