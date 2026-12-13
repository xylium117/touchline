"""Records, History, Hall of Fame & Event-Driven Achievements Engine."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from engines.base import SimulationEngine


class RecordsEngine(SimulationEngine):
    name = "records"

    def validate(self) -> List[str]:
        return []

    def handle_event(self, event: DomainEvent) -> None:
        """Process achievements & record checks in response to domain events."""
        if event.type == EventType.MATCH_COMPLETED:
            p = event.payload
            meta = self.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
            if not meta:
                return
            uclub = meta["user_club_id"]
            if p.get("home_club_id") == uclub or p.get("away_club_id") == uclub:
                won = (p.get("home_club_id") == uclub and p["home_score"] > p["away_score"]) or (
                    p.get("away_club_id") == uclub and p["away_score"] > p["home_score"]
                )
                if won:
                    self._increment_achievement("first_win", 1, event.sim_date, event.career_id)
                    self._increment_achievement("ten_wins", 1, event.sim_date, event.career_id)
        elif event.type == EventType.TRANSFER_COMPLETED:
            meta = self.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
            if meta and event.payload.get("to_club_id") == meta["user_club_id"]:
                self._increment_achievement("first_signing", 1, event.sim_date, event.career_id)
        elif event.type == EventType.FACILITY_UPGRADE_STARTED:
            meta = self.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
            if meta and event.payload.get("club_id") == meta["user_club_id"]:
                self._increment_achievement("facility_upgrade", 1, event.sim_date, event.career_id)

    def _increment_achievement(self, key: str, delta: int, sim_date: str, career_id: str) -> None:
        ach = self.db.fetch_one("SELECT * FROM achievements WHERE key = ?", (key,))
        if not ach or ach["unlocked_at"] is not None:
            return
        new_prog = min(int(ach["target"]), int(ach["progress"]) + delta)
        unlocked = sim_date if new_prog >= int(ach["target"]) else None
        with self.db.transaction():
            self.db.execute(
                "UPDATE achievements SET progress = ?, unlocked_at = ? WHERE id = ?",
                (new_prog, unlocked, ach["id"]),
            )
        if unlocked:
            self.event_bus.publish(
                DomainEvent(
                    type=EventType.ACHEMENT_UNLOCKED if hasattr(EventType, "ACHEMENT_UNLOCKED") else EventType.ACHIEVEMENT_UNLOCKED,
                    career_id=career_id,
                    sim_date=sim_date,
                    payload={"key": key, "title": ach["title"]},
                )
            )

    def archive_season(self, season_id: str, champions: List[Dict[str, Any]]) -> None:
        rows = []
        for ch in champions:
            rows.append((
                f"rec_{uuid.uuid4().hex[:10]}",
                "competition",
                "League Champion",
                season_id,
                ch["champion_id"],
                ch["champion_name"],
                float(ch["points"]),
                f"{ch['champion_name']} ({ch['points']} pts)",
                json.dumps({"league": ch["league"], "league_id": ch["league_id"]}),
            ))
        if rows:
            with self.db.transaction():
                self.db.executemany(
                    "INSERT INTO historical_records (id, scope, category, season_id, holder_id, holder_name, value, display_value, metadata_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    rows,
                )

    def get_hall_of_fame(self) -> Dict[str, Any]:
        top_managers = self.db.fetch_all(
            "SELECT id, full_name, nationality, reputation, stats_json, is_user FROM managers ORDER BY reputation DESC LIMIT 10"
        )
        top_players = self.db.fetch_all(
            "SELECT id, full_name, nationality, position, overall, age, club_id FROM players ORDER BY overall DESC LIMIT 15"
        )
        top_clubs = self.db.fetch_all(
            "SELECT id, name, nation, reputation, elo FROM clubs ORDER BY reputation DESC, elo DESC LIMIT 15"
        )
        records = self.db.fetch_all("SELECT * FROM historical_records ORDER BY season_id DESC, value DESC LIMIT 30")
        return {
            "managers": top_managers,
            "players": top_players,
            "clubs": top_clubs,
            "records": records,
        }
