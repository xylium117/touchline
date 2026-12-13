"""Integration tests for Pre-AI Foundation Systems (Phases 1-7)."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.live_match import LIVE_MATCH_MANAGER
from engines.orchestrator import SimulationOrchestrator


def test_hattrk_tick_events_bounds_and_provenance(tmp_path):
    create_career("PreAI_Hattrk", "Arsenal", "Alex", "Vance", seed=4242, career_id="c_pre_1", saves_dir=tmp_path)
    db = get_career_db("c_pre_1", saves_dir=tmp_path)
    try:
        orch = SimulationOrchestrator("c_pre_1", db=db)
        user_id = orch.meta["user_club_id"]
        fix = db.fetch_one(
            "SELECT * FROM fixtures WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' ORDER BY date ASC LIMIT 1",
            (user_id, user_id),
        )
        assert fix is not None
        res = orch.match_sim.simulate_fixture(fix["id"], "c_pre_1", fix["date"], detail="full")
        assert res["data_provenance"] == "hattrk"
        evs = db.fetch_all("SELECT * FROM match_events WHERE match_id = ?", (res["id"],))
        assert len(evs) > 10
        assert all(e["source_engine"] == "hattrk" for e in evs)
        assert all(0.0 <= float(e["x"]) <= 105.0 and 0.0 <= float(e["y"]) <= 68.0 for e in evs)
        # Idempotency: re-running stats_agg does not duplicate rows
        orch.stats_agg.record_match_analytics(res, fix)
        evs_after = db.fetch_all("SELECT * FROM match_events WHERE match_id = ?", (res["id"],))
        assert len(evs_after) == len(evs)
    finally:
        close_career_db("c_pre_1", saves_dir=tmp_path)


def test_cups_continental_and_international_windows(tmp_path):
    create_career("PreAI_Comps", "Arsenal", "Alex", "Vance", seed=5151, career_id="c_pre_2", saves_dir=tmp_path)
    db = get_career_db("c_pre_2", saves_dir=tmp_path)
    try:
        orch = SimulationOrchestrator("c_pre_2", db=db)
        cup_ties = orch.competitions.get_bracket("cup_england", orch.meta["current_season"])
        ucl_groups = orch.competitions.get_groups("cont_ucl", orch.meta["current_season"])
        assert len(cup_ties) >= 4
        assert len(ucl_groups) >= 2

        # Simulate all leg1 ties of FA Cup and verify next round generates cleanly
        for t in cup_ties:
            fix = db.fetch_one("SELECT * FROM fixtures WHERE id = ?", (t["leg1_fixture_id"],))
            m = orch.match_sim.simulate_fixture(fix["id"], "c_pre_2", fix["date"], detail="full")
            orch.competitions.apply_match_result(
                fix["competition_id"], fix["season_id"],
                m["home_club_id"], m["away_club_id"],
                m["home_score"], m["away_score"],
                fixture_id=fix["id"], sim_date=fix["date"], career_id="c_pre_2",
            )
        next_ties = orch.competitions.get_bracket("cup_england", orch.meta["current_season"])
        assert len(next_ties) > len(cup_ties)

        # International window reuses existing player IDs without duplicating players
        before_players = db.fetch_one("SELECT COUNT(*) as c FROM players")["c"]
        intl_res = orch.international.process_international_window("c_pre_2", "2024-09-04", orch.meta["user_club_id"])
        after_players = db.fetch_one("SELECT COUNT(*) as c FROM players")["c"]
        assert intl_res["inWindow"] is True
        assert intl_res["callups"] > 0
        assert after_players == before_players
    finally:
        close_career_db("c_pre_2", saves_dir=tmp_path)


def test_loans_exchanges_discipline_and_registration(tmp_path):
    create_career("PreAI_Ops", "Arsenal", "Alex", "Vance", seed=6262, career_id="c_pre_3", saves_dir=tmp_path)
    db = get_career_db("c_pre_3", saves_dir=tmp_path)
    try:
        orch = SimulationOrchestrator("c_pre_3", db=db)
        uid = orch.meta["user_club_id"]
        other = db.fetch_one("SELECT id FROM clubs WHERE id != ? ORDER BY reputation DESC LIMIT 1", (uid,))["id"]
        target_p = db.fetch_one("SELECT id, value FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall ASC LIMIT 1", (other,))
        own_p = db.fetch_one("SELECT id FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall ASC LIMIT 1", (uid,))

        # Loan lifecycle + recall
        loan = orch.transfers.propose_loan("c_pre_3", "2024-07-10", target_p["id"], uid, end_date="2025-05-30", loan_fee=100_000, buy_option_fee=int(target_p["value"]))
        assert loan["status"] == "ACTIVE"
        assert db.fetch_one("SELECT club_id FROM players WHERE id = ?", (target_p["id"],))["club_id"] == uid
        recalled = orch.transfers.recall_loan("c_pre_3", "2024-08-01", loan["id"])
        assert recalled["status"] == "TERMINATED"
        assert db.fetch_one("SELECT club_id FROM players WHERE id = ?", (target_p["id"],))["club_id"] == other

        # Atomic player exchange
        ex = orch.transfers.execute_player_exchange("c_pre_3", "2024-08-02", uid, own_p["id"], other, target_p["id"], cash_from_a_to_b=0)
        assert ex["status"] == "completed"
        assert db.fetch_one("SELECT club_id FROM players WHERE id = ?", (own_p["id"],))["club_id"] == other
        assert db.fetch_one("SELECT club_id FROM players WHERE id = ?", (target_p["id"],))["club_id"] == uid

        # Discipline: 5 yellows -> 1 match ban; direct red -> 3 match ban
        for i in range(5):
            rec = orch.squad.record_disciplinary_event(target_p["id"], uid, "eng_1", orch.meta["current_season"], "yellow_card", "2024-09-01")
        assert rec["suspended_matches"] == 1
        assert orch.squad.is_player_suspended(target_p["id"], "eng_1", orch.meta["current_season"]) is True
        orch.squad.decrement_suspensions_after_match(uid, "eng_1", orch.meta["current_season"], "2024-09-08")
        assert orch.squad.is_player_suspended(target_p["id"], "eng_1", orch.meta["current_season"]) is False

        # Squad registration
        squad_ids = [r["id"] for r in db.fetch_all("SELECT id FROM players WHERE club_id = ? AND retired = 0 LIMIT 20", (uid,))]
        reg = orch.squad.register_squad(uid, "eng_1", orch.meta["current_season"], squad_ids, "2024-08-15")
        assert reg["registered"] == len(squad_ids)
    finally:
        close_career_db("c_pre_3", saves_dir=tmp_path)


def test_ai_manager_hiring_and_live_match(tmp_path):
    create_career("PreAI_MgrLive", "Arsenal", "Alex", "Vance", seed=7373, career_id="c_pre_4", saves_dir=tmp_path)
    db = get_career_db("c_pre_4", saves_dir=tmp_path)
    try:
        orch = SimulationOrchestrator("c_pre_4", db=db)
        uid = orch.meta["user_club_id"]
        other = db.fetch_one("SELECT id, league_id FROM clubs WHERE id != ? ORDER BY reputation DESC LIMIT 1", (uid,))
        with db.transaction():
            db.execute(
                "INSERT INTO job_vacancies (id, club_id, league_id, reputation_required, wage_offer, expectations, status, posted_date) VALUES ('vac_test', ?, ?, 70, 50000, 'Top 6', 'open', '2024-07-01')",
                (other["id"], other["league_id"]),
            )
        hired = orch.manager_ai.fill_open_vacancies("c_pre_4", "2024-07-10", uid, min_age_days=3)
        assert hired["appointments"] >= 1
        assert db.fetch_one("SELECT status FROM job_vacancies WHERE id = 'vac_test'")["status"] == "filled"

        # User 3-round interview flow
        with db.transaction():
            db.execute(
                "INSERT INTO job_vacancies (id, club_id, league_id, reputation_required, wage_offer, expectations, status, posted_date) VALUES ('vac_user', ?, ?, 60, 40000, 'Top Half', 'open', '2024-07-10')",
                (other["id"], other["league_id"]),
            )
        iv = orch.manager_ai.start_user_interview("vac_user", orch.meta["user_manager_id"], "2024-07-11")
        iv = orch.manager_ai.respond_user_interview(iv["id"], 85.0, "2024-07-11")
        iv = orch.manager_ai.respond_user_interview(iv["id"], 82.0, "2024-07-11")
        iv = orch.manager_ai.respond_user_interview(iv["id"], 88.0, "2024-07-11")
        assert iv["status"] == "accepted"

        # Live match session stepping, tactics, and substitution
        fix = db.fetch_one("SELECT * FROM fixtures WHERE (home_club_id = ? OR away_club_id = ?) AND status = 'scheduled' LIMIT 1", (uid, uid))
        hc = db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["home_club_id"],))
        ac = db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["away_club_id"],))
        sess = LIVE_MATCH_MANAGER.start_session("c_pre_4", fix["id"], hc, ac, 999)
        s1 = sess.step_minutes(15)
        assert s1["minute"] == 15
        s2 = sess.apply_tactical_change("home", {"mentality": "high_press", "formation": "4-2-3-1"})
        assert s2["homeClub"]["formation"] == "4-2-3-1"
        p_out = s2["homeXI"][-1]["name"]
        p_in = s2["homeBench"][0]["name"]
        s3 = sess.make_substitution("home", p_out, p_in)
        assert any(p["name"] == p_in for p in s3["homeXI"])
        s4 = sess.step_minutes(75)
        assert s4["finished"] is True
        assert s4["allEventsCount"] > 20
    finally:
        close_career_db("c_pre_4", saves_dir=tmp_path)
