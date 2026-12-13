"""End-to-end verification tests for all 16 Touchline Football Statistical Domains."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from analytics.advanced_models import (
    compute_epv_added,
    compute_obv,
    compute_vaep_added,
    compute_xg_buildup,
    compute_xova,
)
from analytics.calculators.attacking_passing_possession import compute_attacking_passing_possession
from analytics.calculators.club_career_leaderboards import (
    compute_all_time_records,
    compute_club_operations_analytics,
    compute_competition_leaderboards,
)
from analytics.calculators.defensive_gk_physical import compute_defensive_gk_physical
from analytics.calculators.tactical_spatial_match import (
    compute_match_granular_breakdown,
    compute_tactical_and_formation_stats,
)
from analytics.calculators.team_domain import compute_team_domain
from analytics.validator import StatsIntegrityValidator
from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator


def test_advanced_epv_vaep_obv_xova_xg_buildup():
    epv = compute_epv_added(30.0, 34.0, 92.0, 34.0, "success")
    vaep = compute_vaep_added("pass", 30.0, 34.0, 92.0, 34.0, "success")
    obv = compute_obv("pass", 30.0, 34.0, 92.0, 34.0, "success")
    xova = compute_xova(0.25, 0.30, 0.15)
    assert epv > 0 and vaep > 0 and obv > 0 and xova > 0

    buildup = compute_xg_buildup([
        {"possession_id": 1, "event_type": "pass", "player_id": "p_mid"},
        {"possession_id": 1, "event_type": "shot", "player_id": "p_st", "xg": 0.40, "meta": {"assisterId": "p_cam"}},
    ])
    assert buildup.get("p_mid") == 0.40
    assert "p_st" not in buildup and "p_cam" not in buildup


def test_all_16_domains_end_to_end(tmp_path):
    summary = create_career("Full16", "Arsenal", "Alex", "Vance", seed=314, career_id="c_16", saves_dir=tmp_path)
    db = get_career_db("c_16", saves_dir=tmp_path)
    orch = SimulationOrchestrator("c_16", db=db)
    club_id = summary["user_club_id"]

    fixtures = db.fetch_all(
        "SELECT * FROM fixtures WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' ORDER BY date ASC LIMIT 2",
        (club_id, club_id),
    )
    matches = [orch.match_sim.simulate_fixture(f["id"], "c_16", f["date"], detail="standard") for f in fixtures]
    mid = matches[0]["id"]

    # Domain 1: Team overall, expected, streaks, comebacks, venue splits
    d1 = compute_team_domain(db, club_id, "2024/25", venue="all")
    assert d1["overall"]["matchesPlayed"] == 2
    assert d1["expected"]["xpts"] >= 0

    # Domains 2-7: Shooting, Chance Creation, Dribbling, Passing, Possession, Defensive, Pressing, GK, Physical
    mids = d1["matchIds"]
    ph = ",".join("?" for _ in mids)
    events = db.fetch_all(f"SELECT * FROM match_events WHERE match_id IN ({ph})", tuple(mids))
    mps = db.fetch_all(f"SELECT * FROM match_player_stats WHERE match_id IN ({ph}) AND club_id = ?", tuple(mids + [club_id]))
    app_res = compute_attacking_passing_possession(events, mps, entity_team_id=club_id, minutes_played=180)
    def_res = compute_defensive_gk_physical(events, mps, entity_team_id=club_id, minutes_played=180)
    assert app_res["shooting"]["shots"] > 0
    assert app_res["passing"]["passesAttempted"] > 0
    assert app_res["dribbling"]["carries"] > 0
    assert def_res["defensive"]["defensiveActions"] > 0
    assert def_res["physical"]["totalDistanceKm"] > 0

    # Domains 8-11: Formations, Match 1st/2nd Half, 15-min intervals, Set Pieces, Spatial Zones
    tac_res = compute_tactical_and_formation_stats(db, club_id, "2024/25")
    assert len(tac_res["formations"]) >= 1
    gran = compute_match_granular_breakdown(db, mid)
    assert len(gran["intervals15m"]) == 6
    assert "firstHalf" in gran["halves"] and "secondHalf" in gran["halves"]

    # Domains 12, 15, 16: Leaderboards, Club Operations/ROI, All-Time Records
    lbs = compute_competition_leaderboards(db, fixtures[0]["competition_id"], "2024/25")
    assert len(lbs["playerLeaders"]) > 0
    ops = compute_club_operations_analytics(db, club_id)
    assert ops["squadComposition"]["squadSize"] > 11
    recs = compute_all_time_records(db)
    assert recs["highestScoringMatch"] is not None

    # Integrity cross-check
    val = StatsIntegrityValidator(db).validate()
    assert val["valid"] is True, val["errors"]
    close_career_db("c_16", saves_dir=tmp_path)
