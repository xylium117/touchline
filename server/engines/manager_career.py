"""Manager Career Engine — profile, reputation, job vacancies, applications, and offers."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine
from engines.contracts import ContractEngine


class ManagerCareerEngine(SimulationEngine):
    name = "manager_career"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG, contracts: ContractEngine):
        super().__init__(db, event_bus)
        self.rng = rng
        self.contracts = contracts

    def validate(self) -> List[str]:
        return []

    def record_match_outcome(self, manager_id: str, goals_for: int, goals_against: int) -> None:
        mgr = self.db.fetch_one("SELECT * FROM managers WHERE id = ?", (manager_id,))
        if not mgr:
            return
        stats = json.loads(mgr.get("stats_json") or "{}")
        stats["matches"] = int(stats.get("matches", 0)) + 1
        stats["goalsFor"] = int(stats.get("goalsFor", 0)) + goals_for
        stats["goalsAgainst"] = int(stats.get("goalsAgainst", 0)) + goals_against
        rep_delta = 0
        if goals_for > goals_against:
            stats["wins"] = int(stats.get("wins", 0)) + 1
            rep_delta = 1
        elif goals_for == goals_against:
            stats["draws"] = int(stats.get("draws", 0)) + 1
        else:
            stats["losses"] = int(stats.get("losses", 0)) + 1
            rep_delta = -1

        new_rep = max(10, min(99, int(mgr["reputation"]) + rep_delta))
        with self.db.transaction():
            self.db.execute(
                "UPDATE managers SET reputation = ?, experience = experience + 1, stats_json = ? WHERE id = ?",
                (new_rep, json.dumps(stats), manager_id),
            )
            self.db.execute(
                """UPDATE manager_career_history SET
                     matches = matches + 1,
                     wins = wins + ?,
                     draws = draws + ?,
                     losses = losses + ?
                   WHERE manager_id = ? AND end_date IS NULL""",
                (1 if goals_for > goals_against else 0, 1 if goals_for == goals_against else 0, 1 if goals_for < goals_against else 0, manager_id),
            )

    def refresh_job_vacancies(self, sim_date: str, user_club_id: str) -> List[Dict[str, Any]]:
        r = self.rng.stream("job_market", sim_date)
        open_count = self.db.fetch_one("SELECT COUNT(*) as c FROM job_vacancies WHERE status = 'open'")["c"]
        if open_count < 6:
            clubs = self.db.fetch_all(
                "SELECT * FROM clubs WHERE id != ? ORDER BY RANDOM() LIMIT 8",
                (user_club_id,),
            )
            with self.db.transaction():
                for c in clubs[: 6 - open_count]:
                    vid = f"job_{uuid.uuid4().hex[:8]}"
                    rep = int(c["reputation"])
                    exp = "Title Challenge" if rep >= 82 else ("Top Half Finish" if rep >= 70 else "Avoid Relegation")
                    self.db.execute(
                        """INSERT INTO job_vacancies (id, club_id, league_id, reputation_required, wage_offer, expectations, status, posted_date)
                           VALUES (?, ?, ?, ?, ?, ?, 'open', ?)""",
                        (vid, c["id"], c["league_id"], max(35, rep - 15), max(12_000, rep * 600), exp, sim_date),
                    )
        return self.list_vacancies()

    def list_vacancies(self) -> List[Dict[str, Any]]:
        return self.db.fetch_all(
            """SELECT jv.*, c.name as club_name, c.nation, c.reputation as club_reputation, l.name as league_name
               FROM job_vacancies jv
               JOIN clubs c ON c.id = jv.club_id
               LEFT JOIN leagues l ON l.id = jv.league_id
               WHERE jv.status = 'open'
               ORDER BY c.reputation DESC"""
        )

    def apply_and_accept_job(self, career_id: str, sim_date: str, manager_id: str, vacancy_id: str) -> Dict[str, Any]:
        vac = self.db.fetch_one("SELECT * FROM job_vacancies WHERE id = ? AND status = 'open'", (vacancy_id,))
        if not vac:
            raise ValueError("Job vacancy not found or closed")
        mgr = self.db.fetch_one("SELECT * FROM managers WHERE id = ?", (manager_id,))
        if not mgr:
            raise ValueError("Manager not found")
        if int(mgr["reputation"]) + 10 < int(vac["reputation_required"]):
            raise ValueError("Manager reputation too low for this club")

        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (vac["club_id"],))
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        season_id = meta["current_season"] if meta else "2024/25"

        with self.db.transaction():
            self.db.execute(
                "UPDATE manager_career_history SET end_date = ? WHERE manager_id = ? AND end_date IS NULL",
                (sim_date, manager_id),
            )
            self.db.execute(
                "INSERT INTO manager_career_history (id, manager_id, club_id, club_name, season_id, start_date, end_date, matches, wins, draws, losses, league_position, trophies_json) VALUES (?, ?, ?, ?, ?, ?, NULL, 0, 0, 0, 0, NULL, '[]')",
                (f"mch_{uuid.uuid4().hex[:8]}", manager_id, club["id"], club["name"], season_id, sim_date),
            )
            self.db.execute("UPDATE job_vacancies SET status = 'filled' WHERE id = ?", (vacancy_id,))
            self.db.execute("UPDATE career_meta SET user_club_id = ? WHERE id = ?", (club["id"], career_id))

        self.contracts.sign_contract(career_id, sim_date, "manager", manager_id, club["id"], int(vac["wage_offer"]), years=3)
        self.event_bus.publish(
            DomainEvent(
                type=EventType.MANAGER_HIRED,
                career_id=career_id,
                sim_date=sim_date,
                payload={"manager_id": manager_id, "club_id": club["id"], "club_name": club["name"]},
            )
        )
        return {"club_id": club["id"], "club_name": club["name"], "wage": vac["wage_offer"]}
