"""Verification tests for World Simulation, AI Club/Manager Intelligence, Installments & Multi-Season Invariants."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from benchmarks.multi_season_runner import run_multi_season
from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from core.invariants import WorldInvariantValidator
from engines.orchestrator import SimulationOrchestrator


def test_ai_club_strategies_installments_and_checkpoints(tmp_path):
    summary = create_career("WorldAI", "Arsenal", "Alex", "Vance", seed=404, career_id="c_wai", saves_dir=tmp_path)
    db = get_career_db("c_wai", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_wai", db=db)
    club_id = summary["user_club_id"]

    # 1. Club strategies & squad needs
    created = orch.club_ai.ensure_club_strategies("2024-07-01")
    assert created > 50
    needs = orch.club_ai.assess_squad_needs(club_id)
    assert needs["squadSize"] > 11

    # 2. Installment creation & settlement
    with db.transaction():
        db.execute(
            "INSERT INTO transfer_installments (id, transfer_id, from_club_id, to_club_id, amount, due_date, status) VALUES ('inst_1', 'tr_test', ?, NULL, 500000, '2024-07-02', 'pending')",
            (club_id,),
        )
    before_bal = db.fetch_one("SELECT balance FROM clubs WHERE id = ?", (club_id,))["balance"]
    orch.advance_days(2)
    after_bal = db.fetch_one("SELECT balance FROM clubs WHERE id = ?", (club_id,))["balance"]
    assert after_bal <= before_bal - 500000

    # 3. Idempotent tick & checkpoint
    tick_cnt = db.fetch_one("SELECT COUNT(*) as c FROM simulation_ticks")["c"]
    assert tick_cnt >= 2
    cp = orch.create_checkpoint()
    assert Path(cp["backupPath"]).exists()

    # 4. World invariants
    val = WorldInvariantValidator(db).validate()
    assert val["valid"] is True, val["violations"]
    close_career_db("c_wai", saves_dir=tmp_path)


def test_multi_season_2_year_world_simulation():
    report = run_multi_season(seasons=2, seed=2026, detail="compact")
    assert report["seasonsSimulated"] == 2
    assert report["matchesSimulated"] > 100
    assert report["worldInvariants"]["valid"] is True, report["worldInvariants"]["violations"]
    assert report["statsIntegrity"]["valid"] is True, report["statsIntegrity"]["errors"]
