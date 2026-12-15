"""Central Simulation Orchestrator coordinating all Touchline engines on a unified calendar."""

from datetime import datetime, timedelta, timezone
import json
from pathlib import Path
from typing import Any, Dict, List
import uuid

from core.database import CareerDatabase, SAVES_DIR, get_career_db
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.analytics import MatchAnalyticsEngine
from engines.board import BoardEngine
from engines.club_ai import ClubAIEngine
from engines.competitions import CompetitionEngine
from engines.contracts import ContractEngine
from engines.development import PlayerDevelopmentEngine
from engines.facilities import FacilitiesEngine
from engines.finances import ClubFinanceEngine
from engines.international import InternationalFootballEngine
from engines.manager_ai import ManagerAIEngine
from engines.manager_career import ManagerCareerEngine
from engines.match_sim import MatchSimulationEngine
from engines.media import MediaEngine
from engines.medical import MedicalEngine
from engines.psychology import PlayerPsychologyEngine
from engines.records import RecordsEngine
from engines.scouting import ScoutingEngine
from engines.squad import SquadOperationsEngine
from engines.staff import StaffEngine
from engines.stats_aggregator import StatsAggregatorEngine
from engines.tactics_analysis import TacticalAnalysisEngine
from engines.tactics_engine import TacticsEngine
from engines.transfers import TransferMarketEngine
from engines.world import WorldSimulationEngine
from engines.youth import YouthAcademyEngine


class SimulationOrchestrator:
    """Wires all engines together for a career database and executes calendar ticks."""

    def __init__(self, career_id: str, db: CareerDatabase | None = None):
        self.career_id = career_id
        self.db = db or get_career_db(career_id)
        meta = self.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        if not meta:
            raise ValueError(f"Career '{career_id}' does not exist")
        self.meta = meta
        self.rng = CareerRNG(int(meta["seed"]))
        self.event_bus = EventBus()

        # Instantiate engines
        self.finances = ClubFinanceEngine(self.db, self.event_bus)
        self.contracts = ContractEngine(self.db, self.event_bus)
        self.medical = MedicalEngine(self.db, self.event_bus, self.rng)
        self.development = PlayerDevelopmentEngine(self.db, self.event_bus, self.rng)
        self.staff = StaffEngine(self.db, self.event_bus, self.contracts)
        self.scouting = ScoutingEngine(self.db, self.event_bus, self.rng)
        self.transfers = TransferMarketEngine(self.db, self.event_bus, self.rng, self.contracts, self.finances)
        self.tactics = TacticalAnalysisEngine(self.db, self.event_bus)
        self.tactics_engine = TacticsEngine(self.db, self.event_bus)
        self.stats_agg = StatsAggregatorEngine(self.db, self.event_bus, self.rng)
        self.analytics = MatchAnalyticsEngine(self.db, self.event_bus)
        self.match_sim = MatchSimulationEngine(self.db, self.event_bus, self.rng)
        self.competitions = CompetitionEngine(self.db, self.event_bus, self.finances)
        self.youth = YouthAcademyEngine(self.db, self.event_bus, self.rng)
        self.facilities = FacilitiesEngine(self.db, self.event_bus, self.finances)
        self.manager_career = ManagerCareerEngine(self.db, self.event_bus, self.rng, self.contracts)
        self.records = RecordsEngine(self.db, self.event_bus)
        self.world = WorldSimulationEngine(self.db, self.event_bus, self.rng)
        self.psychology = PlayerPsychologyEngine(self.db, self.event_bus, self.rng)
        self.squad = SquadOperationsEngine(self.db, self.event_bus)
        self.board = BoardEngine(self.db, self.event_bus)
        self.media = MediaEngine(self.db, self.event_bus, self.psychology)
        self.club_ai = ClubAIEngine(self.db, self.event_bus, self.rng)
        self.manager_ai = ManagerAIEngine(self.db, self.event_bus, self.rng)
        self.international = InternationalFootballEngine(self.db, self.event_bus, self.rng)

        # Subscribe records & media engines to domain events
        self.event_bus.subscribe(None, self.records.handle_event)
        self.event_bus.subscribe(None, self.media.handle_event)

    def _tick_done(self, tick_key: str) -> bool:
        row = self.db.fetch_one("SELECT tick_key FROM simulation_ticks WHERE tick_key = ?", (tick_key,))
        return row is not None

    def _record_tick(self, tick_key: str, sim_date: str, tick_type: str, summary: Dict[str, Any] | None = None) -> None:
        now = datetime.now(timezone.utc).isoformat()
        with self.db.transaction():
            self.db.execute(
                "INSERT OR IGNORE INTO simulation_ticks (tick_key, sim_date, tick_type, status, started_at, completed_at, summary_json) VALUES (?, ?, ?, 'completed', ?, ?, ?)",
                (tick_key, sim_date, tick_type, now, now, json.dumps(summary or {})),
            )

    def create_checkpoint(self) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_date, current_season FROM career_meta LIMIT 1")
        cid_cp = f"cp_{uuid.uuid4().hex[:10]}"
        cp_dir = self.db.db_path.parent / "checkpoints"
        dest = cp_dir / f"{self.career_id}_{meta['current_date']}_{cid_cp}.db"
        self.db.backup(dest)
        now = datetime.now(timezone.utc).isoformat()
        with self.db.transaction():
            self.db.execute(
                "INSERT INTO simulation_checkpoints (id, sim_date, season_id, backup_path, created_at) VALUES (?, ?, ?, ?, ?)",
                (cid_cp, meta["current_date"], meta["current_season"], str(dest), now),
            )
        return {"id": cid_cp, "simDate": meta["current_date"], "seasonId": meta["current_season"], "backupPath": str(dest)}

    def advance_days(self, days: int = 1) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        cur_dt = datetime.fromisoformat(meta["current_date"])
        season_id = meta["current_season"]
        user_club_id = meta["user_club_id"]
        user_manager_id = meta["user_manager_id"]
        detail = meta.get("simulation_detail", "standard")

        matches_played: List[Dict[str, Any]] = []
        seasons_completed: List[str] = []

        for _ in range(max(1, days)):
            cur_dt = cur_dt + timedelta(days=1)
            sim_date = cur_dt.date().isoformat()
            daily_key = f"daily:{sim_date}"
            if self._tick_done(daily_key):
                continue

            # 1. Daily recovery, construction, scouting, loans, installments, international duty & strategy-driven AI transfers
            self.medical.process_daily_recovery(self.career_id, sim_date)
            self.facilities.process_daily_construction(self.career_id, sim_date)
            self.scouting.process_daily_scouting(sim_date)
            self.transfers.process_daily_loans(self.career_id, sim_date)
            self.international.process_international_window(self.career_id, sim_date, user_club_id)
            self.club_ai.process_due_installments(self.career_id, sim_date, self.finances)
            self.club_ai.run_ai_transfer_round(self.career_id, sim_date, user_club_id, self.transfers, max_deals=2)

            # 2. Matchday fixtures on this date
            day_matches = self.match_sim.simulate_matchday(sim_date, self.career_id, user_club_id, detail=detail)
            for m in day_matches:
                fix = self.db.fetch_one("SELECT competition_id, season_id FROM fixtures WHERE id = ?", (m["fixture_id"],))
                if fix:
                    self.competitions.apply_match_result(
                        fix["competition_id"], fix["season_id"],
                        m["home_club_id"], m["away_club_id"],
                        m["home_score"], m["away_score"],
                        fixture_id=m["fixture_id"],
                        sim_date=sim_date,
                        career_id=self.career_id,
                    )
                    self.finances.record_matchday_gate_receipts(
                        self.career_id, m["home_club_id"], m["away_club_id"],
                        fix["competition_id"], sim_date, m["fixture_id"],
                    )
                    # Serve existing suspensions and record new cards from match_events
                    self.squad.decrement_suspensions_after_match(m["home_club_id"], fix["competition_id"], fix["season_id"], sim_date)
                    self.squad.decrement_suspensions_after_match(m["away_club_id"], fix["competition_id"], fix["season_id"], sim_date)
                    card_evs = self.db.fetch_all(
                        "SELECT player_id, team_id, event_type, outcome FROM match_events WHERE match_id = ? AND event_type IN ('yellow_card', 'red_card')",
                        (m["id"],),
                    )
                    for cev in card_evs:
                        ctype = "second_yellow" if (cev["event_type"] == "red_card" and cev.get("outcome") == "second_yellow") else cev["event_type"]
                        self.squad.record_disciplinary_event(cev["player_id"], cev["team_id"], fix["competition_id"], fix["season_id"], ctype, sim_date)
                self.medical.apply_match_workload(m["home_club_id"], self.career_id, sim_date)
                self.medical.apply_match_workload(m["away_club_id"], self.career_id, sim_date)
                if m["home_club_id"] == user_club_id:
                    self.manager_career.record_match_outcome(user_manager_id, m["home_score"], m["away_score"])
                    self.psychology.apply_match_result_morale(user_club_id, sim_date, m["home_score"], m["away_score"])
                    self.board.update_confidence_after_match(user_club_id, sim_date, m["home_score"], m["away_score"])
                elif m["away_club_id"] == user_club_id:
                    self.manager_career.record_match_outcome(user_manager_id, m["away_score"], m["home_score"])
                    self.psychology.apply_match_result_morale(user_club_id, sim_date, m["away_score"], m["home_score"])
                    self.board.update_confidence_after_match(user_club_id, sim_date, m["away_score"], m["home_score"])
                matches_played.append(m)

            # 3. Weekly tick (Mondays)
            if cur_dt.weekday() == 0 and not self._tick_done(f"weekly:{sim_date}"):
                self.development.process_weekly_development(self.career_id, sim_date)
                self.finances.process_weekly_wages(self.career_id, sim_date)
                self.manager_career.refresh_job_vacancies(sim_date, user_club_id)
                self.manager_ai.evaluate_ai_managers(self.career_id, sim_date, user_club_id)
                self.manager_ai.fill_open_vacancies(self.career_id, sim_date, user_club_id)
                self._record_tick(f"weekly:{sim_date}", sim_date, "weekly")
                self.event_bus.publish(DomainEvent(type=EventType.WEEK_ADVANCED, career_id=self.career_id, sim_date=sim_date))

            # 4. Monthly tick (1st of month)
            if cur_dt.day == 1 and not self._tick_done(f"monthly:{sim_date}"):
                self.finances.process_monthly_operations(self.career_id, sim_date)
                self.finances.process_monthly_broadcast_distribution(self.career_id, sim_date)
                self._record_tick(f"monthly:{sim_date}", sim_date, "monthly")
                self.event_bus.publish(DomainEvent(type=EventType.MONTH_ADVANCED, career_id=self.career_id, sim_date=sim_date))

            # 5. Seasonal tick (June 30)
            if cur_dt.month == 6 and cur_dt.day == 30 and not self._tick_done(f"seasonal:{season_id}"):
                start_y = int(season_id.split("/")[0]) + 1
                new_season = f"{start_y}/{str(start_y + 1)[-2:]}"
                new_start = f"{start_y}-07-01"
                fin_res = self.competitions.finalize_season(self.career_id, season_id, new_season, sim_date, new_start)
                self.records.archive_season(season_id, fin_res["champions"])
                self.international.run_summer_tournament(self.career_id, sim_date, season_id)
                self.world.process_annual_aging_and_retirements(self.career_id, sim_date)
                self.contracts.process_expiring_contracts(self.career_id, sim_date)
                self.youth.generate_annual_intake(self.career_id, sim_date, user_club_id, count=4)
                with self.db.transaction():
                    self.db.execute(
                        "INSERT INTO inbox_messages (id, date, category, priority, title, body, related_entity_id, action_href, is_read) VALUES (?, ?, 'season', 'high', ?, ?, ?, '/career/history', 0)",
                        (f"inb_{uuid.uuid4().hex[:10]}", sim_date, f"{season_id} Season Completed", f"Season {season_id} has concluded and {new_season} fixtures are now scheduled.", user_club_id),
                    )
                self._record_tick(f"seasonal:{season_id}", sim_date, "seasonal", {"newSeason": new_season})
                seasons_completed.append(season_id)
                season_id = new_season
                self.event_bus.publish(DomainEvent(type=EventType.SEASON_ENDED, career_id=self.career_id, sim_date=sim_date, payload={"newSeason": new_season}))

            self._record_tick(daily_key, sim_date, "daily", {"matches": len(day_matches)})

            with self.db.transaction():
                self.db.execute(
                    "UPDATE career_meta SET current_date = ?, current_season = ?, updated_at = ? WHERE id = ?",
                    (sim_date, season_id, datetime.now(timezone.utc).isoformat(), self.career_id),
                )
            self.event_bus.publish(DomainEvent(type=EventType.DAY_ADVANCED, career_id=self.career_id, sim_date=sim_date))

        return {
            "careerId": self.career_id,
            "currentDate": cur_dt.date().isoformat(),
            "currentSeason": season_id,
            "daysAdvanced": days,
            "matchesSimulated": len(matches_played),
            "seasonsCompleted": seasons_completed,
            "recentEvents": [e.model_dump() for e in self.event_bus.recent_events(20)],
        }
