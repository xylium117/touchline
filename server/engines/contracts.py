"""Contract & Wage Engine for players, staff, and managers."""

import uuid
from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from engines.base import SimulationEngine


class ContractEngine(SimulationEngine):
    name = "contracts"

    def validate(self) -> List[str]:
        return []

    def sign_contract(
        self,
        career_id: str,
        sim_date: str,
        entity_type: str,
        entity_id: str,
        club_id: str,
        weekly_wage: int,
        years: int = 3,
        signing_bonus: int = 0,
        release_clause: Optional[int] = None,
    ) -> Dict[str, Any]:
        start_dt = datetime.fromisoformat(sim_date)
        end_date = f"{start_dt.year + years}-06-30"
        contract_id = f"con_{entity_type}_{entity_id}_{uuid.uuid4().hex[:6]}"

        with self.db.transaction():
            self.db.execute(
                "UPDATE contracts SET status = 'terminated' WHERE entity_type = ? AND entity_id = ? AND status = 'active'",
                (entity_type, entity_id),
            )
            self.db.execute(
                """INSERT INTO contracts
                   (id, entity_type, entity_id, club_id, weekly_wage, start_date, end_date,
                    signing_bonus, appearance_bonus, goal_bonus, clean_sheet_bonus, loyalty_bonus,
                    release_clause, optional_extension_years, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, ?, 0, 'active')""",
                (contract_id, entity_type, entity_id, club_id, weekly_wage, sim_date, end_date, signing_bonus, release_clause),
            )
            table = {"player": "players", "staff": "staff", "manager": "managers"}[entity_type]
            self.db.execute(
                f"UPDATE {table} SET club_id = ?, wage = ?, contract_until = ? WHERE id = ?",
                (club_id, weekly_wage, end_date, entity_id),
            )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.CONTRACT_SIGNED,
                career_id=career_id,
                sim_date=sim_date,
                payload={"contract_id": contract_id, "entity_type": entity_type, "entity_id": entity_id, "club_id": club_id, "weekly_wage": weekly_wage},
            )
        )
        return {"id": contract_id, "entity_type": entity_type, "entity_id": entity_id, "club_id": club_id, "weekly_wage": weekly_wage, "end_date": end_date}

    def process_expiring_contracts(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Transition expired contracts to free agency at season end."""
        expired = self.db.fetch_all(
            "SELECT * FROM contracts WHERE status = 'active' AND end_date <= ?",
            (sim_date,),
        )
        with self.db.transaction():
            for c in expired:
                self.db.execute("UPDATE contracts SET status = 'expired' WHERE id = ?", (c["id"],))
                table = {"player": "players", "staff": "staff", "manager": "managers"}.get(c["entity_type"])
                if table:
                    self.db.execute(f"UPDATE {table} SET club_id = NULL WHERE id = ?", (c["entity_id"],))
        for c in expired:
            self.event_bus.publish(
                DomainEvent(
                    type=EventType.CONTRACT_EXPIRED,
                    career_id=career_id,
                    sim_date=sim_date,
                    payload={"contract_id": c["id"], "entity_type": c["entity_type"], "entity_id": c["entity_id"]},
                )
            )
        return {"expired": len(expired)}

    def get_club_wage_bill(self, club_id: str) -> int:
        row = self.db.fetch_one(
            "SELECT COALESCE(SUM(weekly_wage), 0) as total FROM contracts WHERE club_id = ? AND status = 'active'",
            (club_id,),
        )
        return int(row["total"]) if row else 0
