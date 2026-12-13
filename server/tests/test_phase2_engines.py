"""Phase 2 verification tests for core simulation engines."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from core.events import EventBus
from core.rng import CareerRNG
from engines.analytics import MatchAnalyticsEngine
from engines.compute import get_compute_backend
from engines.contracts import ContractEngine
from engines.development import PlayerDevelopmentEngine
from engines.finances import ClubFinanceEngine
from engines.match_sim import MatchSimulationEngine
from engines.medical import MedicalEngine
from engines.scouting import ScoutingEngine
from engines.staff import StaffEngine
from engines.tactics_analysis import TacticalAnalysisEngine
from engines.transfers import TransferMarketEngine


def test_compute_and_analytics_fallback(tmp_path):
    compute = get_compute_backend()
    caps = compute.capabilities()
    assert caps["numpy"] is True
    bench = compute.benchmark(num_fixtures=10, runs=100)
    assert bench["totalSimulatedMatches"] == 1000

    create_career("AnalyticsTest", "Arsenal", "Alex", "Vance", seed=101, career_id="c_p2", saves_dir=tmp_path)
    db = get_career_db("c_p2", saves_dir=tmp_path)
    analytics = MatchAnalyticsEngine(db, EventBus())
    pred = analytics.predict_match("Arsenal", "Chelsea", runs=200)
    assert abs((pred["homeWinProb"] + pred["drawProb"] + pred["awayWinProb"]) - 100.0) < 0.5
    close_career_db("c_p2", saves_dir=tmp_path)


def test_match_medical_development_transfer_finance_integration(tmp_path):
    summary = create_career("IntTest", "Arsenal", "Alex", "Vance", seed=202, career_id="c_int", saves_dir=tmp_path)
    db = get_career_db("c_int", saves_dir=tmp_path)
    bus = EventBus()
    rng = CareerRNG(202)
    club_id = summary["user_club_id"]

    # 1. Match simulation -> condition drain -> recovery
    fix = db.fetch_one("SELECT * FROM fixtures WHERE home_club_id = ? AND status = 'scheduled' LIMIT 1", (club_id,))
    assert fix is not None
    match_sim = MatchSimulationEngine(db, bus, rng)
    mres = match_sim.simulate_fixture(fix["id"], "c_int", fix["date"], detail="standard")
    assert mres["home_score"] >= 0

    medical = MedicalEngine(db, bus, rng)
    med_res = medical.apply_match_workload(club_id, "c_int", fix["date"])
    assert med_res["fatigued"] > 0
    medical.process_daily_recovery("c_int", fix["date"])

    # 2. Player development tick
    dev = PlayerDevelopmentEngine(db, bus, rng)
    dev.set_training_plan(club_id, "attacking", "heavy", "2024-08-19")
    dev_res = dev.process_weekly_development("c_int", "2024-08-19", club_id=club_id)
    assert dev_res["evaluated"] > 0

    # 3. Transfer + Contract + Finance ledger consistency
    finances = ClubFinanceEngine(db, bus)
    contracts = ContractEngine(db, bus)
    transfers = TransferMarketEngine(db, bus, rng, contracts, finances)

    before_bal = db.fetch_one("SELECT balance FROM clubs WHERE id = ?", (club_id,))["balance"]
    target = db.fetch_one(
        "SELECT * FROM players WHERE club_id IS NOT NULL AND club_id != ? AND value <= 5000000 AND overall >= 65 LIMIT 1",
        (club_id,),
    )
    assert target is not None
    tr = transfers.make_offer(
        career_id="c_int",
        sim_date="2024-08-20",
        player_id=target["id"],
        to_club_id=club_id,
        fee=int(target["value"] * 1.1),
        wage_offer=int(target["wage"] * 1.2),
    )
    assert tr["status"] == "completed"
    after_bal = db.fetch_one("SELECT balance FROM clubs WHERE id = ?", (club_id,))["balance"]
    assert after_bal == before_bal - tr["fee"]

    # 4. Staff & Scouting & Tactical Analysis
    staff_eng = StaffEngine(db, bus, contracts)
    avail = staff_eng.get_available_staff(limit=1)
    if avail:
        hired = staff_eng.hire_staff("c_int", "2024-08-20", avail[0]["id"], club_id, 12000)
        assert hired["club_id"] == club_id

    scouting = ScoutingEngine(db, bus, rng)
    scouts = staff_eng.get_club_staff(club_id)
    if scouts:
        asgn = scouting.create_assignment(club_id, scouts[0]["id"], "nation", "England", "2024-08-20")
        assert asgn["status"] == "active"
        scouting.process_daily_scouting("2024-08-21")

    tac = TacticalAnalysisEngine(db, bus)
    analysis = tac.analyze_club_tactics(club_id)
    assert analysis["attackRating"] > 0

    close_career_db("c_int", saves_dir=tmp_path)
