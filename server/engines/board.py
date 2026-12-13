"""Board & Ownership Engine — expectations, confidence tracking, and budget requests."""

from typing import Any, Dict, List

from core.balancing import BALANCING
from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine


class BoardEngine(SimulationEngine):
    name = "board"

    def validate(self) -> List[str]:
        return []

    def get_board_overview(self, club_id: str) -> Dict[str, Any]:
        state = self.db.fetch_one("SELECT * FROM board_state WHERE club_id = ?", (club_id,))
        objectives = self.db.fetch_all("SELECT * FROM board_objectives WHERE club_id = ? ORDER BY priority DESC", (club_id,))
        club = self.db.fetch_one("SELECT balance, transfer_budget, wage_budget, reputation FROM clubs WHERE id = ?", (club_id,))
        return {
            "state": state,
            "objectives": objectives,
            "finances": club,
        }

    def update_confidence_after_match(self, club_id: str, sim_date: str, goals_for: int, goals_against: int) -> None:
        delta = BALANCING.board_win_confidence_delta if goals_for > goals_against else (
            BALANCING.board_loss_confidence_delta if goals_for < goals_against else BALANCING.board_draw_confidence_delta
        )
        if delta == 0:
            return
        with self.db.transaction():
            self.db.execute(
                "UPDATE board_state SET confidence = MAX(5, MIN(100, confidence + ?)), updated_date = ? WHERE club_id = ?",
                (delta, sim_date, club_id),
            )

    def handle_board_request(self, club_id: str, request_type: str, sim_date: str) -> Dict[str, Any]:
        state = self.db.fetch_one("SELECT * FROM board_state WHERE club_id = ?", (club_id,))
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        if not state or not club:
            raise ValueError("Board state not found")
        conf = int(state["confidence"])
        bal = int(club["balance"])

        if request_type == "increase_transfer_budget":
            if conf < 60 or bal < 5_000_000:
                return {"approved": False, "reason": "Board requires higher confidence (60+) and stronger cash reserves."}
            boost = min(int(bal * 0.2), 15_000_000)
            with self.db.transaction():
                self.db.execute("UPDATE clubs SET transfer_budget = transfer_budget + ? WHERE id = ?", (boost, club_id))
            return {"approved": True, "amount": boost, "message": f"Board approved an extra {boost:,} transfer budget."}

        if request_type == "increase_wage_budget":
            if conf < 55:
                return {"approved": False, "reason": "Board confidence is currently too low to expand wage structure."}
            boost = max(25_000, int(club["wage_budget"] * 0.1))
            with self.db.transaction():
                self.db.execute("UPDATE clubs SET wage_budget = wage_budget + ? WHERE id = ?", (boost, club_id))
            return {"approved": True, "amount": boost, "message": f"Board increased weekly wage budget by {boost:,}."}

        raise ValueError(f"Unknown board request type: {request_type}")
