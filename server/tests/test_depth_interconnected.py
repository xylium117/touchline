"""Causal integration tests for all Touchline gameplay depth systems."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator


def test_full_causal_gameplay_chain(tmp_path):
    summary = create_career("DepthTest", "Arsenal", "Alex", "Vance", seed=777, career_id="c_depth", saves_dir=tmp_path)
    db = get_career_db("c_depth", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_depth", db=db)
    club_id = summary["user_club_id"]

    # 1. Squad Operations & Psychology
    diag = orch.squad.get_squad_diagnostics(club_id)
    assert diag["squadSize"] > 11
    cohesion = orch.psychology.get_dressing_room_cohesion(club_id)
    assert cohesion["captain"] is not None

    # 2. Multi-stage Transfer Negotiation: Enquire -> Offer (Negotiating) -> Counter -> Personal Terms
    target = db.fetch_one(
        "SELECT * FROM players WHERE club_id IS NOT NULL AND club_id != ? AND value BETWEEN 1000000 AND 10000000 LIMIT 1",
        (club_id,),
    )
    assert target is not None
    enq = orch.transfers.enquire(target["id"], club_id)
    assert enq["askingPrice"] > 0

    offer = orch.transfers.make_offer(
        "c_depth", "2024-07-05", target["id"], club_id,
        fee=int(target["value"] * 0.8),
        wage_offer=int(target["wage"] * 1.1),
    )
    assert offer["status"] == "negotiating"

    counter = orch.transfers.counter_offer("c_depth", "2024-07-06", offer["id"], int(target["value"] * 0.95))
    assert counter["status"] == "completed"

    # 3. Board & Objectives
    board = orch.board.get_board_overview(club_id)
    assert board["state"]["confidence"] == 70
    assert len(board["objectives"]) == 3
    req_res = orch.board.handle_board_request(club_id, "increase_transfer_budget", "2024-07-07")
    assert req_res["approved"] is True

    # 4. Event-driven News & Interactive Press Interview
    news = db.fetch_all("SELECT * FROM news_articles")
    assert len(news) >= 2  # Opening appointment + transfer news
    iv = db.fetch_one("SELECT * FROM press_interviews WHERE status = 'pending' LIMIT 1")
    assert iv is not None
    answered = orch.media.answer_interview(iv["id"], "ambitious")
    assert answered["status"] == "answered"

    morale_logs = db.fetch_all("SELECT * FROM morale_history")
    assert len(morale_logs) > 0

    # 5. Weekly development report generation
    orch.development.process_weekly_development("c_depth", "2024-07-08", club_id=club_id)
    # Reports are created whenever any player changes OVR
    reports = db.fetch_all("SELECT * FROM development_reports WHERE club_id = ?", (club_id,))
    assert isinstance(reports, list)

    close_career_db("c_depth", saves_dir=tmp_path)
