"""Board & Ownership Engine â€” expectations, confidence tracking, and budget requests."""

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

    REQUEST_COOLDOWN_DAYS = 120
    MAX_APPROVED_PER_YEAR = 2

    def _ensure_request_log(self) -> None:
        self.db.execute(
            """CREATE TABLE IF NOT EXISTS board_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                club_id TEXT NOT NULL,
                request_type TEXT NOT NULL,
                sim_date TEXT NOT NULL,
                approved INTEGER NOT NULL,
                amount INTEGER NOT NULL DEFAULT 0,
                reason TEXT
            )"""
        )

    def _log_request(self, club_id: str, request_type: str, sim_date: str, approved: bool, amount: int, reason: str) -> None:
        with self.db.transaction():
            self.db.execute(
                "INSERT INTO board_requests (club_id, request_type, sim_date, approved, amount, reason) VALUES (?, ?, ?, ?, ?, ?)",
                (club_id, request_type, sim_date, 1 if approved else 0, amount, reason),
            )

    def _reject(self, club_id: str, request_type: str, sim_date: str, reason: str, confidence_penalty: int = 0) -> Dict[str, Any]:
        self._log_request(club_id, request_type, sim_date, False, 0, reason)
        if confidence_penalty:
            with self.db.transaction():
                self.db.execute(
                    "UPDATE board_state SET confidence = MAX(5, confidence - ?) WHERE club_id = ?",
                    (confidence_penalty, club_id),
                )
        return {"approved": False, "reason": reason}

    def handle_board_request(self, club_id: str, request_type: str, sim_date: str) -> Dict[str, Any]:
        from datetime import date, timedelta

        if request_type not in ("increase_transfer_budget", "increase_wage_budget"):
            raise ValueError(f"Unknown board request type: {request_type}")
        state = self.db.fetch_one("SELECT * FROM board_state WHERE club_id = ?", (club_id,))
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        if not state or not club:
            raise ValueError("Board state not found")
        self._ensure_request_log()
        conf = int(state["confidence"])
        bal = int(club["balance"])
        today = date.fromisoformat(sim_date[:10])

        last = self.db.fetch_one(
            "SELECT sim_date FROM board_requests WHERE club_id = ? AND request_type = ? ORDER BY id DESC LIMIT 1",
            (club_id, request_type),
        )
        if last:
            days = (today - date.fromisoformat(last["sim_date"][:10])).days
            if days < self.REQUEST_COOLDOWN_DAYS:
                return self._reject(
                    club_id, request_type, sim_date,
                    f"The board has already considered this recently. Come back in {self.REQUEST_COOLDOWN_DAYS - days} days.",
                    confidence_penalty=1,
                )
        year_ago = (today - timedelta(days=365)).isoformat()
        approved_recently = self.db.fetch_one(
            "SELECT COUNT(*) AS n FROM board_requests WHERE club_id = ? AND approved = 1 AND sim_date >= ?",
            (club_id, year_ago),
        )["n"]
        if approved_recently >= self.MAX_APPROVED_PER_YEAR:
            return self._reject(club_id, request_type, sim_date, "The board will not release further funds this year.", 2)

        ownership = (state["ownership_type"] or "").lower()
        strictness = 8 if "sugar" in ownership or "investor" in ownership else 0
        if "consortium" in ownership:
            strictness = 3

        if request_type == "increase_transfer_budget":
            need = 80 - strictness
            if conf < need:
                return self._reject(club_id, request_type, sim_date, f"The board does not have enough faith in your project yet (needs {need}+ confidence).", 2)
            if bal < 20_000_000:
                return self._reject(club_id, request_type, sim_date, "The club's cash reserves are too thin to underwrite more transfer spending.", 1)
            if int(club["transfer_budget"]) > bal * 0.35:
                return self._reject(club_id, request_type, sim_date, "You already hold a large unspent transfer budget. Spend it first.", 1)
            boost = min(int(bal * 0.08), 8_000_000)
            with self.db.transaction():
                self.db.execute("UPDATE clubs SET transfer_budget = transfer_budget + ? WHERE id = ?", (boost, club_id))
            self._log_request(club_id, request_type, sim_date, True, boost, "approved")
            return {"approved": True, "amount": boost, "message": f"Board reluctantly released an extra {boost:,} for transfers."}

        need = 75 - strictness
        if conf < need:
            return self._reject(club_id, request_type, sim_date, f"The board will not expand the wage structure at this confidence level (needs {need}+).", 2)
        committed = int(self.db.fetch_one("SELECT COALESCE(SUM(wage),0) AS w FROM players WHERE club_id = ?", (club_id,))["w"])
        if committed < int(club["wage_budget"]) * 0.85:
            return self._reject(club_id, request_type, sim_date, "You are not using your current wage budget; the board sees no need to raise it.", 1)
        if bal < 15_000_000:
            return self._reject(club_id, request_type, sim_date, "The finance director cannot sustain a bigger wage bill.", 1)
        boost = max(10_000, min(int(club["wage_budget"] * 0.05), 60_000))
        with self.db.transaction():
            self.db.execute("UPDATE clubs SET wage_budget = wage_budget + ? WHERE id = ?", (boost, club_id))
        self._log_request(club_id, request_type, sim_date, True, boost, "approved")
        return {"approved": True, "amount": boost, "message": f"Board grudgingly raised the weekly wage budget by {boost:,}."}
