"""Verification tests for Tactics Integration, xG Model, Spatial Events & Analytics."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator
from engines.tactics_engine import translate_to_hattrk, validate_tactics
from engines.xg_model import XG_MODEL_VERSION, compute_shot_xg, compute_xa


def test_xg_model_calibration_and_bounds():
    pen = compute_shot_xg(94.0, 34.0, shot_type="penalty")
    assert pen["xg"] == 0.76
    assert pen["modelVersion"] == XG_MODEL_VERSION

    close_central = compute_shot_xg(98.0, 34.0, defenders_in_lane=0, is_one_on_one=True)["xg"]
    distant_wide = compute_shot_xg(78.0, 12.0, defenders_in_lane=3)["xg"]
    assert 0.01 <= distant_wide < close_central <= 0.98
    assert compute_xa(close_central) == close_central


def test_tactical_validation_persistence_and_hattrk_translation(tmp_path):
    bad_payload = {
        "ip": {"formationId": "4-3-3", "assignments": [{"slotId": "GK", "playerId": "p1", "instructionsIP": ["pass_shorter", "pass_more_direct"]}]},
    }
    val = validate_tactics(bad_payload)
    assert val["valid"] is False
    assert len(val["errors"]) >= 2

    good_payload = {
        "systemName": "Gegenpress 4-3-3",
        "ip": {"formationId": "4-3-3", "assignments": []},
        "oop": {"formationId": "4-4-2", "assignments": []},
        "teamInstructions": {
            "mentality": "positive",
            "ipSliders": {"tempo": 75, "passing_directness": 68, "attacking_width": 65},
            "ipToggles": {"play_out_of_defense": True},
            "oopSliders": {"defensive_line": 72, "pressing_intensity": 80},
            "oopToggles": {"use_offside_trap": True},
            "oopDropdowns": {"marking_approach": "zonal"},
            "transitionSliders": {"transition_speed": 75},
            "transitionToggles": {"counter_press": True, "counter_attack": True},
            "transitionDropdowns": {"gk_distribution": "short"},
        },
        "setPieces": {"cornerRoutine": "near_post"},
    }
    assert validate_tactics(good_payload)["valid"] is True
    hattrk = translate_to_hattrk(good_payload)
    assert hattrk["defensive_line"] == "high_line"
    assert hattrk["build_up_style"] == "direct_fast"
    assert hattrk["pressing_trigger"] == "press_high"

    summary = create_career("TacTest", "Arsenal", "Alex", "Vance", seed=555, career_id="c_tac", saves_dir=tmp_path)
    db = get_career_db("c_tac", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_tac", db=db)
    saved = orch.tactics_engine.save_tactics(summary["user_club_id"], good_payload)
    assert saved["tactic"]["is_active"] == 1
    close_career_db("c_tac", saves_dir=tmp_path)


def test_end_to_end_match_events_and_analytics_pipeline(tmp_path):
    summary = create_career("AnalyticsE2E", "Arsenal", "Alex", "Vance", seed=888, career_id="c_ana", saves_dir=tmp_path)
    db = get_career_db("c_ana", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_ana", db=db)
    club_id = summary["user_club_id"]

    # Simulate first 2 scheduled fixtures for user club
    fixtures = db.fetch_all(
        "SELECT * FROM fixtures WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' ORDER BY date ASC LIMIT 2",
        (club_id, club_id),
    )
    assert len(fixtures) == 2
    matches = [orch.match_sim.simulate_fixture(f["id"], "c_ana", f["date"], detail="standard") for f in fixtures]

    # Verify spatial events & player stats populated
    ev_cnt = db.fetch_one("SELECT COUNT(*) as c FROM match_events WHERE match_id = ?", (matches[0]["id"],))["c"]
    mps_cnt = db.fetch_one("SELECT COUNT(*) as c FROM match_player_stats WHERE match_id = ?", (matches[0]["id"],))["c"]
    assert ev_cnt > 20
    assert mps_cnt == 22

    # Team analytics
    team_ana = orch.stats_agg.get_team_analytics(club_id)
    assert team_ana["core"]["played"] == 2
    assert len(team_ana["trend"]) == 2

    # Match analytics (shot map + passing network + compactness)
    m_ana = orch.stats_agg.get_match_analytics(matches[0]["id"])
    assert len(m_ana["shots"]) > 0
    assert len(m_ana["passingNetworks"][matches[0]["home_club_id"]]["nodes"]) > 0
    assert m_ana["structure"][matches[0]["home_club_id"]]["teamLength"] > 0

    # Tactical feedback
    fb = orch.tactics_engine.evaluate_tactical_feedback(matches[0]["id"], club_id)
    assert fb["effectiveness"] > 0

    # Player analytics with percentiles
    one_player = db.fetch_one("SELECT player_id FROM match_player_stats WHERE club_id = ? LIMIT 1", (club_id,))["player_id"]
    p_ana = orch.stats_agg.get_player_analytics(one_player)
    assert p_ana["totals"]["minutes"] == 180
    assert p_ana["percentiles"]["progPassesPer90"] is not None

    # Competition xG table
    comp_id = fixtures[0]["competition_id"]
    c_ana = orch.stats_agg.get_competition_analytics(comp_id)
    assert len(c_ana["xgTable"]) > 0

    close_career_db("c_ana", saves_dir=tmp_path)
