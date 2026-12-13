"""Injury & Medical Engine."""

import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


INJURY_CATALOG = [
    ("Hamstring Strain", "minor", 7, 14),
    ("Ankle Sprain", "minor", 10, 21),
    ("Groin Pull", "moderate", 14, 28),
    ("Calf Tear", "moderate", 21, 42),
    ("Knee Ligament Damage", "severe", 45, 90),
    ("ACL Rupture", "severe", 120, 210),
]


class MedicalEngine(SimulationEngine):
    name = "medical"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def apply_match_workload(self, club_id: str, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Reduce condition after a match and evaluate match injury risk."""
        r = self.rng.stream("medical_match", sim_date, club_id)
        med_fac = self.db.fetch_one(
            "SELECT level FROM facilities WHERE club_id = ? AND facility_type = 'medical'",
            (club_id,),
        )
        fac_level = int(med_fac["level"]) if med_fac else 5
        players = self.db.fetch_all(
            "SELECT id, full_name, condition, age FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 16",
            (club_id,),
        )
        new_injuries = []
        updates = []
        for idx, p in enumerate(players):
            drain = r.randint(12, 24) if idx < 11 else r.randint(4, 10)
            new_cond = max(35, int(p["condition"]) - drain)
            updates.append((new_cond, p["id"]))

            # Injury risk rises when condition is low and decreases with medical facility level
            fatigue_risk = max(0.0, (70 - new_cond) / 100.0) * 0.03
            base_risk = 0.008 * (1.25 - fac_level * 0.05) + fatigue_risk
            if r.random() < base_risk:
                inj = self._create_injury(p["id"], club_id, career_id, sim_date, r)
                new_injuries.append(inj)

        if updates:
            with self.db.transaction():
                self.db.executemany("UPDATE players SET condition = ? WHERE id = ?", updates)

        return {"fatigued": len(updates), "injuries": new_injuries}

    def _create_injury(self, player_id: str, club_id: str, career_id: str, sim_date: str, r) -> Dict[str, Any]:
        name, severity, min_d, max_d = r.choice(INJURY_CATALOG)
        days = r.randint(min_d, max_d)
        ret_date = (datetime.fromisoformat(sim_date) + timedelta(days=days)).date().isoformat()
        inj_id = f"inj_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO injuries (id, player_id, club_id, name, severity, start_date, expected_return_date, days_remaining, is_active)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)""",
                (inj_id, player_id, club_id, name, severity, sim_date, ret_date, days),
            )
        self.event_bus.publish(
            DomainEvent(
                type=EventType.PLAYER_INJURED,
                career_id=career_id,
                sim_date=sim_date,
                payload={"injury_id": inj_id, "player_id": player_id, "club_id": club_id, "name": name, "days": days},
            )
        )
        return {"id": inj_id, "player_id": player_id, "name": name, "days": days}

    def process_daily_recovery(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Recover player condition daily and tick down active injuries."""
        with self.db.transaction():
            self.db.execute(
                "UPDATE players SET condition = MIN(100, condition + 6) WHERE retired = 0 AND condition < 100"
            )
            self.db.execute(
                "UPDATE injuries SET days_remaining = MAX(0, days_remaining - 1) WHERE is_active = 1"
            )
            recovered = self.db.fetch_all(
                "SELECT id, player_id, club_id FROM injuries WHERE is_active = 1 AND days_remaining <= 0"
            )
            if recovered:
                self.db.execute(
                    "UPDATE injuries SET is_active = 0 WHERE is_active = 1 AND days_remaining <= 0"
                )
        for row in recovered:
            self.event_bus.publish(
                DomainEvent(
                    type=EventType.PLAYER_RECOVERED,
                    career_id=career_id,
                    sim_date=sim_date,
                    payload={"injury_id": row["id"], "player_id": row["player_id"], "club_id": row["club_id"]},
                )
            )
        return {"recovered": len(recovered)}
