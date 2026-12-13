"""Tests for Metric Registry, Advanced Models (xT, PSxG, xPTS, PPDA, Field Tilt), Venue Splits & Integrity Validator."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from analytics.advanced_models import (
    compute_field_tilt,
    compute_ppda,
    compute_psxg,
    compute_xg_chain,
    compute_xpts,
    compute_xt_added,
)
from analytics.metrics.registry import get_metric, list_categories, list_metrics
from analytics.validator import StatsIntegrityValidator
from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator


def test_metric_registry_and_categories():
    cats = list_categories()
    assert len(cats) == 20
    all_m = list_metrics()
    assert len(all_m) >= 20
    xg_def = get_metric("xg")
    assert xg_def is not None and xg_def.status == "implemented"
    gps_def = get_metric("gps_decelerations")
    assert gps_def is not None and gps_def.status == "unsupported_by_simulation_data"


def test_advanced_models():
    # xT increases when progressing from own half into opponent box
    xt = compute_xt_added(30.0, 34.0, 95.0, 34.0, "success")
    assert xt > 0.1
    assert compute_xt_added(30.0, 34.0, 95.0, 34.0, "incomplete") == 0.0

    # PSxG is 0 for off_target, >0 for goal/saved
    assert compute_psxg(0.25, "off_target") == 0.0
    assert compute_psxg(0.25, "goal") > compute_psxg(0.25, "saved") > 0.0

    # xPTS sums to ~3.0 for symmetric win+loss+draw
    xp = compute_xpts(2.2, 0.8)
    assert xp["homeXPTS"] > xp["awayXPTS"]
    assert abs((xp["homeWinProb"] + xp["drawProb"] + xp["awayWinProb"]) - 100.0) < 0.5

    assert compute_ppda(45, 5) == 9.0
    assert compute_field_tilt(60, 100) == 60.0

    chain = compute_xg_chain([
        {"possession_id": 1, "event_type": "pass", "player_id": "p1"},
        {"possession_id": 1, "event_type": "shot", "player_id": "p2", "xg": 0.35},
    ])
    assert chain["p1"] == 0.35 and chain["p2"] == 0.35


def test_venue_splits_advanced_analytics_and_integrity_validator(tmp_path):
    summary = create_career("StatsTest", "Arsenal", "Alex", "Vance", seed=444, career_id="c_stats", saves_dir=tmp_path)
    db = get_career_db("c_stats", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_stats", db=db)
    club_id = summary["user_club_id"]

    fixtures = db.fetch_all(
        "SELECT * FROM fixtures WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' ORDER BY date ASC LIMIT 3",
        (club_id, club_id),
    )
    for f in fixtures:
        orch.match_sim.simulate_fixture(f["id"], "c_stats", f["date"], detail="standard")

    all_t = orch.stats_agg.get_team_analytics(club_id, venue="all")
    home_t = orch.stats_agg.get_team_analytics(club_id, venue="home")
    away_t = orch.stats_agg.get_team_analytics(club_id, venue="away")
    assert all_t["core"]["played"] == home_t["core"]["played"] + away_t["core"]["played"]

    adv = orch.stats_agg.get_team_advanced_analytics(club_id, venue="all")
    assert adv["xpts"] >= 0.0
    assert adv["ppda"] > 0.0
    assert 0.0 <= adv["fieldTilt"] <= 100.0
    assert adv["rolling5"]["matches"] == 3

    # Integrity cross-checker must pass 100%
    report = StatsIntegrityValidator(db).validate()
    assert report["valid"] is True, f"Integrity errors: {report['errors']}"
    assert report["checksRun"] >= 5

    close_career_db("c_stats", saves_dir=tmp_path)
