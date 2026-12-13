"""Facilities & Infrastructure Engine."""

from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from engines.base import SimulationEngine
from engines.finances import ClubFinanceEngine


class FacilitiesEngine(SimulationEngine):
    name = "facilities"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, finances: ClubFinanceEngine):
        super().__init__(db, event_bus)
        self.finances = finances

    def validate(self) -> List[str]:
        return []

    def get_club_facilities(self, club_id: str) -> List[Dict[str, Any]]:
        rows = self.db.fetch_all("SELECT * FROM facilities WHERE club_id = ? ORDER BY facility_type", (club_id,))
        for r in rows:
            lvl = int(r["level"])
            r["nextUpgradeCost"] = int(((lvl + 1) ** 2) * 350_000) if lvl < int(r["max_level"]) else 0
            r["nextUpgradeDays"] = 30 + lvl * 10
        return rows

    def start_upgrade(self, career_id: str, club_id: str, facility_type: str, sim_date: str) -> Dict[str, Any]:
        fac = self.db.fetch_one(
            "SELECT * FROM facilities WHERE club_id = ? AND facility_type = ?",
            (club_id, facility_type),
        )
        if not fac:
            raise ValueError("Facility not found")
        if fac["upgrading_to_level"] is not None:
            raise ValueError("Facility upgrade already in progress")
        lvl = int(fac["level"])
        if lvl >= int(fac["max_level"]):
            raise ValueError("Facility is already at maximum level")

        cost = int(((lvl + 1) ** 2) * 350_000)
        days = 30 + lvl * 10
        club = self.db.fetch_one("SELECT balance FROM clubs WHERE id = ?", (club_id,))
        if not club or int(club["balance"]) < cost:
            raise ValueError("Insufficient club balance for facility upgrade")

        self.finances.record_transaction(
            career_id, club_id, sim_date, "facility_upgrade", -cost,
            f"Upgrade {fac['name']} to Level {lvl + 1}", reference_id=fac["id"],
        )
        with self.db.transaction():
            self.db.execute(
                "UPDATE facilities SET upgrading_to_level = ?, upgrade_cost = ?, upgrade_days_remaining = ? WHERE id = ?",
                (lvl + 1, cost, days, fac["id"]),
            )
        self.event_bus.publish(
            DomainEvent(
                type=EventType.FACILITY_UPGRADE_STARTED,
                career_id=career_id,
                sim_date=sim_date,
                payload={"club_id": club_id, "facility_type": facility_type, "target_level": lvl + 1, "cost": cost},
            )
        )
        return self.db.fetch_one("SELECT * FROM facilities WHERE id = ?", (fac["id"],))

    def process_daily_construction(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        in_prog = self.db.fetch_all("SELECT * FROM facilities WHERE upgrading_to_level IS NOT NULL")
        completed = 0
        with self.db.transaction():
            for f in in_prog:
                rem = int(f["upgrade_days_remaining"]) - 1
                if rem <= 0:
                    new_lvl = int(f["upgrading_to_level"])
                    new_cap = int(f["capacity"] + 4500) if f["facility_type"] == "stadium" and f["capacity"] else f["capacity"]
                    self.db.execute(
                        """UPDATE facilities SET
                             level = ?, quality = ?, capacity = ?,
                             maintenance_cost = CAST(maintenance_cost * 1.15 AS INTEGER),
                             upgrading_to_level = NULL, upgrade_cost = 0, upgrade_days_remaining = 0
                           WHERE id = ?""",
                        (new_lvl, float(new_lvl * 10), new_cap, f["id"]),
                    )
                    if f["facility_type"] == "stadium" and new_cap:
                        self.db.execute("UPDATE clubs SET stadium_capacity = ? WHERE id = ?", (new_cap, f["club_id"]))
                    completed += 1
                else:
                    self.db.execute("UPDATE facilities SET upgrade_days_remaining = ? WHERE id = ?", (rem, f["id"]))

        for f in in_prog:
            if int(f["upgrade_days_remaining"]) - 1 <= 0:
                self.event_bus.publish(
                    DomainEvent(
                        type=EventType.FACILITY_UPGRADE_COMPLETED,
                        career_id=career_id,
                        sim_date=sim_date,
                        payload={"club_id": f["club_id"], "facility_type": f["facility_type"], "new_level": f["upgrading_to_level"]},
                    )
                )
        return {"in_progress": len(in_prog), "completed": completed}
