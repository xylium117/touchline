"""Player Psychology Engine — personality traits, multidimensional morale & dressing-room cohesion."""

import json
import uuid
from typing import Any, Dict, List

from core.balancing import BALANCING
from core.database import CareerDatabase
from core.events import EventBus
from core.rng import CareerRNG
from engines.base import SimulationEngine


class PlayerPsychologyEngine(SimulationEngine):
    name = "psychology"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def apply_club_morale_shift(self, club_id: str, sim_date: str, delta: int, cause: str, details: str = "") -> int:
        if delta == 0:
            return 0
        players = self.db.fetch_all("SELECT id, morale FROM players WHERE club_id = ? AND retired = 0", (club_id,))
        updates = []
        history = []
        for p in players:
            new_m = max(10, min(100, int(p["morale"]) + delta))
            updates.append((new_m, p["id"]))
            history.append((f"mor_{uuid.uuid4().hex[:10]}", p["id"], sim_date, delta, new_m, cause, details))
        if updates:
            with self.db.transaction():
                self.db.executemany("UPDATE players SET morale = ? WHERE id = ?", updates)
                self.db.executemany(
                    "INSERT INTO morale_history (id, player_id, date, delta, new_morale, cause, details) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    history,
                )
        return len(updates)

    def apply_match_result_morale(self, club_id: str, sim_date: str, goals_for: int, goals_against: int) -> None:
        if goals_for > goals_against:
            self.apply_club_morale_shift(club_id, sim_date, BALANCING.morale_win_delta, "match_win", f"Won {goals_for}-{goals_against}")
        elif goals_for < goals_against:
            self.apply_club_morale_shift(club_id, sim_date, BALANCING.morale_loss_delta, "match_loss", f"Lost {goals_for}-{goals_against}")

    def get_dressing_room_cohesion(self, club_id: str) -> Dict[str, Any]:
        players = self.db.fetch_all(
            "SELECT id, full_name, morale, is_captain, is_vice_captain, personality_json FROM players WHERE club_id = ? AND retired = 0",
            (club_id,),
        )
        if not players:
            return {"cohesion": 70, "avgMorale": 70, "unhappyCount": 0, "captain": None}
        avg_morale = sum(int(p["morale"]) for p in players) / len(players)
        unhappy = sum(1 for p in players if int(p["morale"]) < 45)
        captain = next((p["full_name"] for p in players if p.get("is_captain")), None)
        cohesion = max(20, min(99, int(avg_morale - unhappy * 3 + (4 if captain else 0))))
        return {
            "cohesion": cohesion,
            "avgMorale": round(avg_morale, 1),
            "unhappyCount": unhappy,
            "captain": captain,
        }
