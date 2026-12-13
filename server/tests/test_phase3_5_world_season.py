"""Phase 3-5 verification tests: facilities, youth, manager career, orchestrator & full-season simulation."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator


def test_facilities_youth_manager_and_full_season_orchestration(tmp_path):
    summary = create_career("SeasonSim", "Arsenal", "Alex", "Vance", seed=999, career_id="c_season", saves_dir=tmp_path)
    db = get_career_db("c_season", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_season", db=db)
    club_id = summary["user_club_id"]
    mgr_id = summary["user_manager_id"]

    # 1. Start a facility upgrade
    fac = orch.facilities.start_upgrade("c_season", club_id, "training", "2024-07-01")
    assert fac["upgrading_to_level"] is not None

    # 2. Advance 60 days (covers daily recovery, facility completion, scouting, AI transfers, kickoff matchdays)
    res_60 = orch.advance_days(60)
    assert res_60["daysAdvanced"] == 60
    assert res_60["matchesSimulated"] > 0

    # Verify facility upgrade is progressing
    fac_after = db.fetch_one("SELECT * FROM facilities WHERE club_id = ? AND facility_type = 'training'", (club_id,))
    assert fac_after["upgrade_days_remaining"] < fac["upgrade_days_remaining"]

    # 3. Advance remaining 305 days to cross June 30 season boundary
    res_end = orch.advance_days(305)
    assert "2024/25" in res_end["seasonsCompleted"]
    assert res_end["currentSeason"] == "2025/26"

    fac_end = db.fetch_one("SELECT * FROM facilities WHERE club_id = ? AND facility_type = 'training'", (club_id,))
    assert fac_end["upgrading_to_level"] is None

    # 4. Verify historical records, Hall of Fame, achievements, and youth intake
    hof = orch.records.get_hall_of_fame()
    assert len(hof["records"]) > 0
    assert len(hof["managers"]) > 0

    youth_players = db.fetch_all("SELECT * FROM players WHERE club_id = ? AND is_youth = 1", (club_id,))
    assert len(youth_players) >= 4

    # 5. Verify job vacancies & manager career history
    vacancies = orch.manager_career.list_vacancies()
    assert len(vacancies) > 0
    history = db.fetch_all("SELECT * FROM manager_career_history WHERE manager_id = ?", (mgr_id,))
    assert len(history) == 1
    assert history[0]["matches"] > 0

    close_career_db("c_season", saves_dir=tmp_path)
