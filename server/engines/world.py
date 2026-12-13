"""World Simulation Engine — AI clubs, player aging, retirements, global progression."""

from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


class WorldSimulationEngine(SimulationEngine):
    name = "world"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def process_annual_aging_and_retirements(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Age all active players by 1 year and retire older players probabilistically."""
        r = self.rng.stream("aging", sim_date)
        with self.db.transaction():
            self.db.execute("UPDATE players SET age = age + 1 WHERE retired = 0")
            candidates = self.db.fetch_all("SELECT id, full_name, age, overall FROM players WHERE retired = 0 AND age >= 34")
            retired_ids = []
            for p in candidates:
                age = int(p["age"])
                prob = min(0.85, 0.15 + (age - 34) * 0.16)
                if r.random() < prob:
                    retired_ids.append((p["id"],))
            if retired_ids:
                self.db.executemany("UPDATE players SET retired = 1, club_id = NULL WHERE id = ?", retired_ids)

        for (pid,) in retired_ids:
            self.event_bus.publish(
                DomainEvent(
                    type=EventType.PLAYER_RETIRED,
                    career_id=career_id,
                    sim_date=sim_date,
                    payload={"player_id": pid},
                )
            )
        return {"retired": len(retired_ids)}
