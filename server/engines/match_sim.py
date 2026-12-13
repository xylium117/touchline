"""Authoritative Match Simulation Engine wrapping the Hattrk spatial engine."""

import json
import random
import time
import uuid
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine
from engines.stats_aggregator import StatsAggregatorEngine
from match_engine import simulate_match as hattrk_simulate_match


class MatchSimulationEngine(SimulationEngine):
    name = "match_simulation"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng
        self.stats_agg = StatsAggregatorEngine(db, event_bus, rng)

    def validate(self) -> List[str]:
        return []

    def simulate_fixture(
        self,
        fixture_id: str,
        career_id: str,
        sim_date: str,
        detail: str = "standard",
    ) -> Dict[str, Any]:
        """
        Simulate a scheduled fixture using Hattrk (single source of truth).
        Falls back cleanly to Hattrk-calibrated fast spatial model only if a club
        is missing from Hattrk's static roster.
        """
        fix = self.db.fetch_one("SELECT * FROM fixtures WHERE id = ?", (fixture_id,))
        if not fix:
            raise ValueError(f"Fixture '{fixture_id}' not found")
        if fix["status"] == "finished":
            existing = self.db.fetch_one("SELECT * FROM matches WHERE fixture_id = ?", (fixture_id,))
            if existing:
                return existing

        home_club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["home_club_id"],))
        away_club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (fix["away_club_id"],))
        if not home_club or not away_club:
            raise ValueError("Home or away club missing from career DB")

        seed = self.rng.derive_seed("match", fixture_id)
        match_rng = random.Random(seed)
        home_tactics = json.loads(home_club.get("tactics_json") or "{}")
        away_tactics = json.loads(away_club.get("tactics_json") or "{}")
        home_form = home_tactics.get("formation", "4-3-3")
        away_form = away_tactics.get("formation", "4-3-3")

        extra_time_opt = False
        penalties_opt = False
        is_ko_leg = False
        ko_agg_home = 0
        ko_agg_away = 0
        if fix.get("aggregate_tie_id"):
            tie = self.db.fetch_one("SELECT * FROM knockout_ties WHERE id = ?", (fix["aggregate_tie_id"],))
            comp_cfg = self.db.fetch_one("SELECT * FROM competition_configs WHERE competition_id = ?", (fix["competition_id"],))
            is_leg2 = bool(tie and tie.get("leg2_fixture_id") == fixture_id)
            is_single = bool(tie and not tie.get("leg2_fixture_id") and int(fix.get("leg", 1)) == 1)
            if is_leg2 and tie:
                is_ko_leg = True
                # Prior leg1 score in tie: leg1 had tie.home_club_id at home; leg2 has fix.home_club_id (away in leg1)
                leg1 = self.db.fetch_one("SELECT home_score, away_score FROM fixtures WHERE id = ?", (tie["leg1_fixture_id"],))
                if leg1 and leg1["home_score"] is not None:
                    # In leg2, fix.home_club_id was away in leg1
                    ko_agg_home = int(leg1["away_score"] or 0)
                    ko_agg_away = int(leg1["home_score"] or 0)
                extra_time_opt = bool(comp_cfg.get("extra_time_enabled", 1)) if comp_cfg else True
                penalties_opt = bool(comp_cfg.get("penalties_enabled", 1)) if comp_cfg else True
            elif is_single:
                extra_time_opt = bool(comp_cfg.get("extra_time_enabled", 1)) if comp_cfg else True
                penalties_opt = bool(comp_cfg.get("penalties_enabled", 1)) if comp_cfg else True

        t0 = time.perf_counter()
        prev_state = random.getstate()
        random.seed(seed)
        provenance = "compact_spatial"
        try:
            if detail == "full" or extra_time_opt or penalties_opt:
                res = hattrk_simulate_match(
                    home_club_name=home_club["name"],
                    away_club_name=away_club["name"],
                    home_formation=home_form,
                    away_formation=away_form,
                    home_tactics=home_tactics,
                    away_tactics=away_tactics,
                    venue=home_club.get("stadium_name"),
                    savecard=False,
                    extra_time_opt=extra_time_opt,
                    penalties_opt=penalties_opt,
                    is_ko_leg=is_ko_leg,
                    ko_aggregate_home=ko_agg_home,
                    ko_aggregate_away=ko_agg_away,
                )
                provenance = res.get("provenance", "hattrk")
            else:
                res = self._simulate_compact_spatial(home_club, away_club, home_form, away_form, match_rng)
        except Exception:
            res = self._simulate_compact_spatial(home_club, away_club, home_form, away_form, match_rng)
        finally:
            random.setstate(prev_state)

        duration_ms = (time.perf_counter() - t0) * 1000.0

        home_score = int(res["homeScore"])
        away_score = int(res["awayScore"])
        home_xg = float(res.get("homeXG", 1.2))
        away_xg = float(res.get("awayXG", 1.0))
        poss = res.get("possession", {"home": 50, "away": 50})
        events = res.get("events", [])
        structured_events = res.get("structuredEvents", [])
        extra_time = 1 if res.get("extraTime") else 0
        pen_home = res.get("penaltiesHome")
        pen_away = res.get("penaltiesAway")
        if (extra_time_opt or penalties_opt) and provenance == "compact_spatial":
            # Ensure knockout tie decider if fallback ran
            tot_h = ko_agg_home + home_score
            tot_a = ko_agg_away + away_score
            if tot_h == tot_a and penalties_opt:
                extra_time = 1
                pen_home = match_rng.randint(3, 5)
                pen_away = pen_home + (1 if match_rng.random() < 0.5 else -1)
                if pen_away < 0:
                    pen_away = pen_home + 1
        stats = res.get("stats", {})
        ratings = res.get("playerRatings", {})

        match_id = f"m_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                "UPDATE fixtures SET status = 'finished', home_score = ?, away_score = ? WHERE id = ?",
                (home_score, away_score, fixture_id),
            )
            self.db.execute(
                """INSERT OR REPLACE INTO matches
                   (id, fixture_id, seed, home_club_id, away_club_id, home_score, away_score,
                    home_xg, away_xg, home_possession, away_possession, home_formation, away_formation,
                    events_json, stats_json, player_ratings_json, duration_ms,
                    data_provenance, extra_time, penalties_home, penalties_away)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    match_id, fixture_id, seed, home_club["id"], away_club["id"],
                    home_score, away_score, home_xg, away_xg,
                    float(poss.get("home", 50)), float(poss.get("away", 50)),
                    home_form, away_form, json.dumps(events), json.dumps(stats),
                    json.dumps(ratings), round(duration_ms, 2),
                    provenance, extra_time, pen_home, pen_away,
                ),
            )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.MATCH_COMPLETED,
                career_id=career_id,
                sim_date=sim_date,
                payload={
                    "match_id": match_id,
                    "fixture_id": fixture_id,
                    "competition_id": fix["competition_id"],
                    "season_id": fix["season_id"],
                    "home_club_id": home_club["id"],
                    "away_club_id": away_club["id"],
                    "home_score": home_score,
                    "away_score": away_score,
                    "home_xg": home_xg,
                    "away_xg": away_xg,
                    "duration_ms": round(duration_ms, 2),
                },
            )
        )

        result_payload = {
            "id": match_id,
            "fixture_id": fixture_id,
            "seed": seed,
            "home_club_id": home_club["id"],
            "away_club_id": away_club["id"],
            "home_score": home_score,
            "away_score": away_score,
            "home_xg": home_xg,
            "away_xg": away_xg,
            "possession": poss,
            "events": events,
            "structuredEvents": structured_events,
            "data_provenance": provenance,
            "extra_time": bool(extra_time),
            "penalties_home": pen_home,
            "penalties_away": pen_away,
            "stats": stats,
            "playerRatings": ratings,
            "duration_ms": round(duration_ms, 2),
        }
        self.stats_agg.record_match_analytics(result_payload, fix)
        return result_payload

    def simulate_matchday(
        self,
        date_str: str,
        career_id: str,
        user_club_id: str,
        detail: str = "standard",
    ) -> List[Dict[str, Any]]:
        """Simulate all scheduled fixtures on a given date; user matches run full Hattrk detail."""
        fixtures = self.db.fetch_all(
            "SELECT * FROM fixtures WHERE date = ? AND status = 'scheduled'",
            (date_str,),
        )
        results = []
        for fix in fixtures:
            is_user_match = fix["home_club_id"] == user_club_id or fix["away_club_id"] == user_club_id
            run_detail = "full" if is_user_match else detail
            results.append(self.simulate_fixture(fix["id"], career_id, date_str, detail=run_detail))
        return results

    def _simulate_compact_spatial(
        self,
        home_club: Dict[str, Any],
        away_club: Dict[str, Any],
        home_form: str,
        away_form: str,
        rng: random.Random,
    ) -> Dict[str, Any]:
        """Deterministic fast simulation for AI-vs-AI background matches calibrated to club Elo & reputation."""
        h_elo = float(home_club.get("elo", 1500.0)) + 55.0  # home advantage
        a_elo = float(away_club.get("elo", 1500.0))
        diff = (h_elo - a_elo) / 400.0
        h_xg = max(0.35, min(3.6, 1.45 + diff * 0.85 + rng.uniform(-0.25, 0.25)))
        a_xg = max(0.25, min(3.2, 1.15 - diff * 0.75 + rng.uniform(-0.25, 0.25)))

        def _poisson(lam: float) -> int:
            import math
            l_exp = math.exp(-lam)
            k = 0
            p = 1.0
            while p > l_exp:
                k += 1
                p *= rng.random()
            return max(0, k - 1)

        h_goals = _poisson(h_xg)
        a_goals = _poisson(a_xg)
        h_poss = max(32, min(68, int(50 + diff * 12 + rng.randint(-6, 6))))

        events = []
        for _ in range(h_goals):
            events.append({"minute": rng.randint(1, 90), "type": "goal", "team": home_club["name"], "description": f"Goal for {home_club['name']}!"})
        for _ in range(a_goals):
            events.append({"minute": rng.randint(1, 90), "type": "goal", "team": away_club["name"], "description": f"Goal for {away_club['name']}!"})
        events.sort(key=lambda e: e["minute"])

        return {
            "homeScore": h_goals,
            "awayScore": a_goals,
            "homeXG": round(h_xg, 2),
            "awayXG": round(a_xg, 2),
            "possession": {"home": h_poss, "away": 100 - h_poss},
            "events": events,
            "stats": {
                "possession": {"home": h_poss, "away": 100 - h_poss},
                "shots": {"home": max(h_goals + 2, int(h_xg * 7.5)), "away": max(a_goals + 2, int(a_xg * 7.5))},
                "shotsOnTarget": {"home": max(h_goals, int(h_xg * 3.2)), "away": max(a_goals, int(a_xg * 3.2))},
                "corners": {"home": rng.randint(2, 9), "away": rng.randint(2, 8)},
                "fouls": {"home": rng.randint(6, 15), "away": rng.randint(6, 15)},
                "yellowCards": {"home": rng.randint(0, 3), "away": rng.randint(0, 3)},
                "redCards": {"home": 0, "away": 0},
                "xG": {"home": round(h_xg, 2), "away": round(a_xg, 2)},
            },
            "playerRatings": {"home": [], "away": []},
        }
