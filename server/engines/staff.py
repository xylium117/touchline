"""Staff & Coaching Engine backed by staff.csv & career database."""

from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine
from engines.contracts import ContractEngine


class StaffEngine(SimulationEngine):
    name = "staff"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, contracts: ContractEngine):
        super().__init__(db, event_bus)
        self.contracts = contracts

    def validate(self) -> List[str]:
        return []

    def get_club_staff(self, club_id: str) -> List[Dict[str, Any]]:
        return self.db.fetch_all(
            "SELECT * FROM staff WHERE club_id = ? ORDER BY reputation DESC",
            (club_id,),
        )

    def get_available_staff(self, role: Optional[str] = None, limit: int = 50) -> List[Dict[str, Any]]:
        if role and role != "all":
            return self.db.fetch_all(
                "SELECT * FROM staff WHERE club_id IS NULL AND role = ? ORDER BY reputation DESC LIMIT ?",
                (role, limit),
            )
        return self.db.fetch_all(
            "SELECT * FROM staff WHERE club_id IS NULL ORDER BY reputation DESC LIMIT ?",
            (limit,),
        )

    def hire_staff(self, career_id: str, sim_date: str, staff_id: str, club_id: str, weekly_wage: int, years: int = 3) -> Dict[str, Any]:
        member = self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,))
        if not member:
            raise ValueError("Staff member not found")
        self.contracts.sign_contract(
            career_id=career_id,
            sim_date=sim_date,
            entity_type="staff",
            entity_id=staff_id,
            club_id=club_id,
            weekly_wage=weekly_wage,
            years=years,
        )
        return self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,))

    def release_staff(self, staff_id: str, club_id: str) -> Dict[str, Any]:
        with self.db.transaction():
            self.db.execute(
                "UPDATE staff SET club_id = NULL, assignment = NULL WHERE id = ? AND club_id = ?",
                (staff_id, club_id),
            )
            self.db.execute(
                "UPDATE contracts SET status = 'terminated' WHERE entity_type = 'staff' AND entity_id = ? AND status = 'active'",
                (staff_id,),
            )
        return {"released": staff_id}

    def assign_staff(self, staff_id: str, club_id: str, assignment: str) -> Dict[str, Any]:
        with self.db.transaction():
            self.db.execute(
                "UPDATE staff SET assignment = ? WHERE id = ? AND club_id = ?",
                (assignment, staff_id, club_id),
            )
        return self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,))
