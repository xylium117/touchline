"""Club management endpoints: transfers, market, shortlist, contracts, staff, facilities, finances, scouting, training, youth."""

from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel

from core.database import get_career_db
from engines.orchestrator import SimulationOrchestrator

router = APIRouter(prefix="/careers/{career_id}", tags=["management"])


class TransferOfferRequest(BaseModel):
    playerId: str
    fee: int = 0
    wageOffer: int = 10000
    transferType: str = "permanent"
    contractYears: int = 4
    sellOnPct: float = 0.0


class ShortlistRequest(BaseModel):
    playerId: str
    priority: str = "medium"
    notes: str = ""


class HireStaffRequest(BaseModel):
    staffId: str
    weeklyWage: int = 15000
    years: int = 3
    offeredRole: Optional[str] = None


class AssignStaffRequest(BaseModel):
    assignment: str


class RenewContractRequest(BaseModel):
    entityType: str = "player"
    entityId: str
    weeklyWage: int
    years: int = 3


class TrainingPlanRequest(BaseModel):
    focus: str = "balanced"
    intensity: str = "medium"
    playerId: Optional[str] = None


class ScoutingRequest(BaseModel):
    scoutId: str
    scope: str = "nation"
    target: str = "England"


@router.get("/transfers")
async def get_transfers_overview(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    if not meta:
        raise HTTPException(status_code=404, detail="Career not found")
    club_id = meta["user_club_id"]
    club = db.fetch_one("SELECT transfer_budget, wage_budget, balance FROM clubs WHERE id = ?", (club_id,))
    transfers = db.fetch_all(
        """SELECT t.*, p.full_name as player_name, p.position, p.overall, p.age,
                  fc.name as from_club_name, tc.name as to_club_name
           FROM transfers t
           JOIN players p ON p.id = t.player_id
           LEFT JOIN clubs fc ON fc.id = t.from_club_id
           LEFT JOIN clubs tc ON tc.id = t.to_club_id
           ORDER BY t.created_date DESC, t.rowid DESC LIMIT 60"""
    )
    shortlist = db.fetch_all(
        """SELECT s.*, p.full_name, p.position, p.age, p.overall, p.potential, p.value, p.wage, c.name as club_name
           FROM shortlist s
           JOIN players p ON p.id = s.player_id
           LEFT JOIN clubs c ON c.id = p.club_id
           WHERE s.club_id = ?""",
        (club_id,),
    )
    free_agents = db.fetch_all(
        "SELECT id, full_name, position, age, nationality, overall, potential, value, wage FROM players WHERE club_id IS NULL AND retired = 0 ORDER BY overall DESC LIMIT 30"
    )
    expiring = db.fetch_all(
        "SELECT id, full_name, position, age, overall, wage, contract_until FROM players WHERE club_id = ? AND retired = 0 ORDER BY contract_until ASC LIMIT 20",
        (club_id,),
    )
    return {
        "clubId": club_id,
        "finances": club,
        "transfers": transfers,
        "shortlist": shortlist,
        "freeAgents": free_agents,
        "expiringContracts": expiring,
    }


@router.post("/transfers/offer")
async def make_transfer_offer(career_id: str, req: TransferOfferRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        return orch.transfers.make_offer(
            career_id=career_id,
            sim_date=meta["current_date"],
            player_id=req.playerId,
            to_club_id=meta["user_club_id"],
            fee=req.fee,
            wage_offer=req.wageOffer,
            transfer_type=req.transferType,
            contract_years=req.contractYears,
            sell_on_pct=req.sellOnPct,
            is_user_involved=True,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/shortlist")
async def add_shortlist(career_id: str, req: ShortlistRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.scouting.add_to_shortlist(meta["user_club_id"], req.playerId, meta["current_date"], req.priority, req.notes)


@router.delete("/shortlist/{player_id}")
async def remove_shortlist(career_id: str, player_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    orch.scouting.remove_from_shortlist(meta["user_club_id"], player_id)
    return {"removed": player_id}


@router.get("/market/players")
async def search_market_players(
    career_id: str,
    q: str = "",
    position: str = "all",
    nationality: str = "all",
    minAge: int = 15,
    maxAge: int = 45,
    minOverall: int = 40,
    maxValue: Optional[int] = None,
    freeAgentsOnly: bool = False,
    page: int = Query(1, ge=1),
    pageSize: int = Query(25, ge=1, le=100),
):
    db = get_career_db(career_id)
    clauses = ["p.retired = 0", "p.age BETWEEN ? AND ?", "p.overall >= ?"]
    params = [minAge, maxAge, minOverall]

    if q.strip():
        clauses.append("(p.full_name LIKE ? OR c.name LIKE ?)")
        params.extend([f"%{q.strip()}%", f"%{q.strip()}%"])
    if position and position != "all":
        clauses.append("p.position = ?")
        params.append(position)
    if nationality and nationality != "all":
        clauses.append("p.nationality = ?")
        params.append(nationality)
    if maxValue is not None:
        clauses.append("p.value <= ?")
        params.append(maxValue)
    if freeAgentsOnly:
        clauses.append("p.club_id IS NULL")

    where_sql = " AND ".join(clauses)
    total = db.fetch_one(
        f"SELECT COUNT(*) as cnt FROM players p LEFT JOIN clubs c ON c.id = p.club_id WHERE {where_sql}",
        tuple(params),
    )["cnt"]

    offset = (page - 1) * pageSize
    items = db.fetch_all(
        f"""SELECT p.*, c.name as club_name, l.name as league_name
            FROM players p
            LEFT JOIN clubs c ON c.id = p.club_id
            LEFT JOIN leagues l ON l.id = c.league_id
            WHERE {where_sql}
            ORDER BY p.overall DESC, p.value DESC
            LIMIT ? OFFSET ?""",
        tuple(params + [pageSize, offset]),
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.get("/players/{player_id}/profile")
async def get_player_full_profile(career_id: str, player_id: str):
    db = get_career_db(career_id)
    p = db.fetch_one(
        """SELECT p.*, c.name as club_name FROM players p
           LEFT JOIN clubs c ON c.id = p.club_id
           WHERE p.id = ? OR p.full_name = ?""",
        (player_id, player_id),
    )
    if not p:
        raise HTTPException(status_code=404, detail="Player not found")
    pid = p["id"]
    contract = db.fetch_one("SELECT * FROM contracts WHERE entity_type = 'player' AND entity_id = ? AND status = 'active'", (pid,))
    injuries = db.fetch_all("SELECT * FROM injuries WHERE player_id = ? ORDER BY start_date DESC LIMIT 10", (pid,))
    progression = db.fetch_all("SELECT * FROM player_progression_history WHERE player_id = ? ORDER BY date DESC LIMIT 20", (pid,))
    transfers = db.fetch_all(
        """SELECT t.*, fc.name as from_club_name, tc.name as to_club_name
           FROM transfers t
           LEFT JOIN clubs fc ON fc.id = t.from_club_id
           LEFT JOIN clubs tc ON tc.id = t.to_club_id
           WHERE t.player_id = ? ORDER BY t.created_date DESC""",
        (pid,),
    )
    return {
        "player": p,
        "contract": contract,
        "injuries": injuries,
        "progression": progression,
        "transfers": transfers,
    }


@router.get("/staff")
async def get_staff_overview(career_id: str, role: str = "all"):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    club_id = meta["user_club_id"]
    return {
        "currentStaff": orch.staff.get_club_staff(club_id),
        "availableStaff": orch.staff.get_available_staff(role=role, limit=50),
        "clubRatings": orch.staff.get_club_staff_ratings(club_id),
    }


@router.post("/staff/hire")
async def hire_staff_member(career_id: str, req: HireStaffRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        return orch.staff.hire_staff(
            career_id, meta["current_date"], req.staffId, meta["user_club_id"],
            req.weeklyWage, req.years, offered_role=req.offeredRole,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.delete("/staff/{staff_id}")
async def release_staff_member(career_id: str, staff_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.staff.release_staff(staff_id, meta["user_club_id"])


@router.post("/staff/{staff_id}/assign")
async def assign_staff_member(career_id: str, staff_id: str, req: AssignStaffRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.staff.assign_staff(staff_id, meta["user_club_id"], req.assignment)


@router.get("/facilities")
async def get_facilities(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return {"facilities": orch.facilities.get_club_facilities(meta["user_club_id"])}


@router.post("/facilities/{facility_type}/upgrade")
async def upgrade_facility(career_id: str, facility_type: str):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        return orch.facilities.start_upgrade(career_id, meta["user_club_id"], facility_type, meta["current_date"])
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/finances")
async def get_finances(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.finances.get_club_summary(meta["user_club_id"])


@router.get("/contracts")
async def get_contracts(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    club_id = meta["user_club_id"]
    player_contracts = db.fetch_all(
        """SELECT c.*, p.full_name as entity_name, p.position, p.overall, p.age
           FROM contracts c JOIN players p ON p.id = c.entity_id
           WHERE c.club_id = ? AND c.entity_type = 'player' AND c.status = 'active'
           ORDER BY c.weekly_wage DESC""",
        (club_id,),
    )
    staff_contracts = db.fetch_all(
        """SELECT c.*, s.full_name as entity_name, s.role
           FROM contracts c JOIN staff s ON s.id = c.entity_id
           WHERE c.club_id = ? AND c.entity_type = 'staff' AND c.status = 'active'""",
        (club_id,),
    )
    manager_contract = db.fetch_one(
        """SELECT c.*, m.full_name as entity_name
           FROM contracts c JOIN managers m ON m.id = c.entity_id
           WHERE c.entity_id = ? AND c.entity_type = 'manager' AND c.status = 'active'""",
        (meta["user_manager_id"],),
    )
    return {
        "playerContracts": player_contracts,
        "staffContracts": staff_contracts,
        "managerContract": manager_contract,
    }


@router.post("/contracts/renew")
async def renew_contract(career_id: str, req: RenewContractRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.contracts.sign_contract(
        career_id=career_id,
        sim_date=meta["current_date"],
        entity_type=req.entityType,
        entity_id=req.entityId,
        club_id=meta["user_club_id"],
        weekly_wage=req.weeklyWage,
        years=req.years,
    )


@router.get("/training")
async def get_training(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    plans = db.fetch_all("SELECT * FROM training_plans WHERE club_id = ?", (meta["user_club_id"],))
    return {"plans": plans}


@router.post("/training")
async def update_training(career_id: str, req: TrainingPlanRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.development.set_training_plan(meta["user_club_id"], req.focus, req.intensity, meta["current_date"], req.playerId)


@router.get("/scouting")
async def get_scouting(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    assignments = db.fetch_all(
        """SELECT sa.*, s.full_name as scout_name FROM scouting_assignments sa
           LEFT JOIN staff s ON s.id = sa.scout_id
           WHERE sa.club_id = ? ORDER BY sa.started_date DESC""",
        (meta["user_club_id"],),
    )
    return {"assignments": assignments}


@router.post("/scouting")
async def create_scouting(career_id: str, req: ScoutingRequest):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.scouting.create_assignment(meta["user_club_id"], req.scoutId, req.scope, req.target, meta["current_date"])


@router.get("/youth")
async def get_youth(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    players = db.fetch_all("SELECT * FROM players WHERE club_id = ? AND is_youth = 1 ORDER BY potential DESC", (meta["user_club_id"],))
    return {"youthPlayers": players}


@router.post("/youth/{player_id}/promote")
async def promote_youth(career_id: str, player_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    return orch.youth.promote_player(player_id, meta["user_club_id"])


class LoanProposeRequest(BaseModel):
    playerId: str
    endDate: str = "2025-06-30"
    loanFee: int = 0
    wageSharePct: float = 1.0
    recallAllowed: bool = True
    recallFee: int = 0
    buyOptionFee: Optional[int] = None
    buyObligation: bool = False
    buyBackFee: Optional[int] = None


class PlayerExchangeRequest(BaseModel):
    playerOutId: str
    targetClubId: str
    playerInId: str
    cashDelta: int = 0


class PreContractRequest(BaseModel):
    playerId: str
    weeklyWage: int
    contractYears: int = 3


class SquadRegistrationRequest(BaseModel):
    competitionId: str
    playerIds: List[str]


@router.get("/loans")
async def list_loans(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    cid = meta["user_club_id"]
    loans = db.fetch_all(
        """SELECT la.*, p.full_name as player_name, p.position, p.overall,
                  pc.name as parent_club_name, lc.name as loan_club_name
           FROM loan_agreements la
           JOIN players p ON p.id = la.player_id
           JOIN clubs pc ON pc.id = la.parent_club_id
           JOIN clubs lc ON lc.id = la.loan_club_id
           WHERE la.parent_club_id = ? OR la.loan_club_id = ?
           ORDER BY la.updated_date DESC""",
        (cid, cid),
    )
    return {"loans": loans}


@router.post("/loans")
async def propose_loan(career_id: str, req: LoanProposeRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        return orch.transfers.propose_loan(
            career_id=career_id,
            sim_date=meta["current_date"],
            player_id=req.playerId,
            loan_club_id=meta["user_club_id"],
            end_date=req.endDate,
            loan_fee=req.loanFee,
            wage_share_pct=req.wageSharePct,
            recall_allowed=req.recallAllowed,
            recall_fee=req.recallFee,
            buy_option_fee=req.buyOptionFee,
            buy_obligation=req.buyObligation,
            buy_back_fee=req.buyBackFee,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/loans/{loan_id}/recall")
async def recall_loan(career_id: str, loan_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        return orch.transfers.recall_loan(career_id, meta["current_date"], loan_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/loans/{loan_id}/buy-option")
async def exercise_loan_buy_option(career_id: str, loan_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        return orch.transfers.trigger_loan_buy_option(career_id, meta["current_date"], loan_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/transfers/exchange")
async def execute_player_exchange(career_id: str, req: PlayerExchangeRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date, user_club_id FROM career_meta LIMIT 1")
        return orch.transfers.execute_player_exchange(
            career_id, meta["current_date"],
            meta["user_club_id"], req.playerOutId,
            req.targetClubId, req.playerInId,
            cash_from_a_to_b=req.cashDelta,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/transfers/pre-contract")
async def sign_pre_contract(career_id: str, req: PreContractRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT current_date, user_club_id FROM career_meta LIMIT 1")
        return orch.transfers.sign_pre_contract(
            career_id, meta["current_date"], req.playerId, meta["user_club_id"], req.weeklyWage, req.contractYears
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/squad/discipline")
async def get_squad_discipline(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id, current_season FROM career_meta LIMIT 1")
    rows = db.fetch_all(
        """SELECT dr.*, p.full_name, p.position
           FROM disciplinary_records dr
           JOIN players p ON p.id = dr.player_id
           WHERE dr.club_id = ? AND dr.season_id = ?
           ORDER BY dr.suspended_matches DESC, dr.yellow_cards DESC""",
        (meta["user_club_id"], meta["current_season"]),
    )
    return {"records": rows}


@router.post("/squad/registration")
async def register_club_squad(career_id: str, req: SquadRegistrationRequest):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT user_club_id, current_season, current_date FROM career_meta LIMIT 1")
        return orch.squad.register_squad(
            meta["user_club_id"], req.competitionId, meta["current_season"], req.playerIds, meta["current_date"]
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
