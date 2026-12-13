"""Transfer Market Engine — valuations, offers, negotiations, loans, free agents, AI transfers."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from core.balancing import BALANCING
from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine
from engines.contracts import ContractEngine
from engines.finances import ClubFinanceEngine


class TransferMarketEngine(SimulationEngine):
    name = "transfers"

    def __init__(
        self,
        db: CareerDatabase,
        event_bus: EventBus,
        rng: CareerRNG,
        contracts: ContractEngine,
        finances: ClubFinanceEngine,
    ):
        super().__init__(db, event_bus)
        self.rng = rng
        self.contracts = contracts
        self.finances = finances

    def validate(self) -> List[str]:
        return []

    def is_window_open(self, sim_date: str) -> bool:
        dt = datetime.fromisoformat(sim_date)
        return dt.month in (1, 7, 8)

    def make_offer(
        self,
        career_id: str,
        sim_date: str,
        player_id: str,
        to_club_id: str,
        fee: int,
        wage_offer: int,
        transfer_type: str = "permanent",
        contract_years: int = 4,
        sell_on_pct: float = 0.0,
        is_user_involved: bool = True,
    ) -> Dict[str, Any]:
        player = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND retired = 0", (player_id,))
        if not player:
            raise ValueError("Player not found")
        if player["club_id"] == to_club_id:
            raise ValueError("Player is already at the buying club")

        buyer = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (to_club_id,))
        if not buyer:
            raise ValueError("Buying club not found")

        effective_fee = 0 if (not player["club_id"] or transfer_type == "free") else int(fee)
        # Enforce Summer (Jul-Aug) and Winter (Jan) transfer windows for club-to-club transfers
        if effective_fee > 0 and transfer_type != "free":
            month = int(sim_date[5:7]) if len(sim_date) >= 7 else 7
            if month not in (1, 7, 8):
                raise ValueError("Transfer window is currently closed (open July–August and January). Only free agents can be signed now.")
        if effective_fee > int(buyer["transfer_budget"]):
            raise ValueError("Insufficient transfer budget for this offer")

        # Prevent duplicate active negotiations for same player & buyer
        dup = self.db.fetch_one(
            "SELECT id FROM transfers WHERE player_id = ? AND to_club_id = ? AND status IN ('pending', 'negotiating', 'agreed')",
            (player_id, to_club_id),
        )
        if dup:
            raise ValueError("An active negotiation already exists for this player")

        tid = f"tr_{uuid.uuid4().hex[:10]}"
        from_club_id = player["club_id"]
        status = "agreed" if not from_club_id else "negotiating"

        with self.db.transaction():
            self.db.execute(
                """INSERT INTO transfers
                   (id, player_id, from_club_id, to_club_id, transfer_type, fee, installments_json,
                    sell_on_pct, wage_offer, contract_years, status, is_user_involved, created_date, completed_date, notes)
                   VALUES (?, ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, ?, ?, NULL, '')""",
                (
                    tid, player_id, from_club_id, to_club_id, transfer_type,
                    effective_fee, sell_on_pct, wage_offer, contract_years,
                    status, 1 if is_user_involved else 0, sim_date,
                ),
            )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.TRANSFER_OFFER_MADE,
                career_id=career_id,
                sim_date=sim_date,
                payload={"transfer_id": tid, "player_id": player_id, "to_club_id": to_club_id, "fee": effective_fee},
            )
        )

        # Free agent or immediate evaluation if AI club
        if status == "agreed":
            return self.complete_transfer(career_id, sim_date, tid)
        return self.evaluate_offer(career_id, sim_date, tid)

    def evaluate_offer(self, career_id: str, sim_date: str, transfer_id: str) -> Dict[str, Any]:
        tr = self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))
        if not tr:
            raise ValueError("Transfer not found")
        if tr["status"] in ("completed", "rejected", "cancelled"):
            return tr

        player = self.db.fetch_one("SELECT * FROM players WHERE id = ?", (tr["player_id"],))
        if not player:
            raise ValueError("Player not found")

        val = int(player["value"])
        fee = int(tr["fee"])
        wage = int(tr["wage_offer"])
        min_acceptable = int(val * 0.92)
        min_wage = int(player["wage"] * 0.95)

        if fee >= min_acceptable and wage >= min_wage:
            return self.complete_transfer(career_id, sim_date, transfer_id)
        elif fee >= int(val * 0.75):
            counter_note = f"Counter-valuation: {int(val * 1.05):,}"
            with self.db.transaction():
                self.db.execute(
                    "UPDATE transfers SET status = 'negotiating', notes = ? WHERE id = ?",
                    (counter_note, transfer_id),
                )
            return self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))
        else:
            with self.db.transaction():
                self.db.execute(
                    "UPDATE transfers SET status = 'rejected', notes = 'Offer below club valuation' WHERE id = ?",
                    (transfer_id,),
                )
            return self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))

    def complete_transfer(self, career_id: str, sim_date: str, transfer_id: str) -> Dict[str, Any]:
        tr = self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))
        if not tr:
            raise ValueError("Transfer not found")
        if tr["status"] == "completed":
            return tr

        fee = int(tr["fee"])
        to_club = tr["to_club_id"]
        from_club = tr["from_club_id"]
        player_id = tr["player_id"]

        if fee > 0:
            self.finances.record_transaction(
                career_id, to_club, sim_date, "transfer_out", -fee,
                f"Transfer fee for player {player_id}", reference_id=transfer_id, adjust_transfer_budget=True,
            )
            if from_club:
                self.finances.record_transaction(
                    career_id, from_club, sim_date, "transfer_in", fee,
                    f"Transfer sale of player {player_id}", reference_id=transfer_id, adjust_transfer_budget=True,
                )

        self.contracts.sign_contract(
            career_id=career_id,
            sim_date=sim_date,
            entity_type="player",
            entity_id=player_id,
            club_id=to_club,
            weekly_wage=int(tr["wage_offer"]),
            years=int(tr["contract_years"]),
        )

        with self.db.transaction():
            self.db.execute(
                "UPDATE transfers SET status = 'completed', completed_date = ? WHERE id = ?",
                (sim_date, transfer_id),
            )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.TRANSFER_COMPLETED,
                career_id=career_id,
                sim_date=sim_date,
                payload={"transfer_id": transfer_id, "player_id": player_id, "from_club_id": from_club, "to_club_id": to_club, "fee": fee},
            )
        )
        return self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))

    def process_ai_market_day(self, career_id: str, sim_date: str, user_club_id: str, max_deals: int = 3) -> Dict[str, Any]:
        """Allow AI clubs to execute realistic transfers within their budgets during open windows."""
        if not self.is_window_open(sim_date):
            return {"completed": 0, "windowOpen": False}

        r = self.rng.stream("ai_transfers", sim_date)
        ai_clubs = self.db.fetch_all(
            "SELECT * FROM clubs WHERE id != ? AND transfer_budget > 3000000 ORDER BY reputation DESC LIMIT 40",
            (user_club_id,),
        )
        if not ai_clubs:
            return {"completed": 0, "windowOpen": True}

        completed = 0
        for _ in range(max_deals):
            buyer = r.choice(ai_clubs)
            budget = int(buyer["transfer_budget"])
            candidates = self.db.fetch_all(
                """SELECT * FROM players
                   WHERE retired = 0 AND club_id IS NOT NULL AND club_id != ? AND club_id != ?
                     AND value <= ? AND overall BETWEEN 68 AND 88
                   ORDER BY RANDOM() LIMIT 5""",
                (buyer["id"], user_club_id, int(budget * 0.75)),
            )
            if not candidates:
                continue
            target = candidates[0]
            try:
                res = self.make_offer(
                    career_id=career_id,
                    sim_date=sim_date,
                    player_id=target["id"],
                    to_club_id=buyer["id"],
                    fee=int(target["value"] * 1.02),
                    wage_offer=int(target["wage"] * 1.15),
                    is_user_involved=False,
                )
                if res["status"] == "completed":
                    completed += 1
            except Exception:
                continue
        return {"completed": completed, "windowOpen": True}

    def enquire(self, player_id: str, buying_club_id: str) -> Dict[str, Any]:
        """Stage 1: Initial enquiry returning asking price and player interest assessment."""
        player = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND retired = 0", (player_id,))
        if not player:
            raise ValueError("Player not found")
        buyer = self.db.fetch_one("SELECT reputation FROM clubs WHERE id = ?", (buying_club_id,))
        buyer_rep = int(buyer["reputation"]) if buyer else 70
        asking = 0 if not player["club_id"] else int(int(player["value"]) * BALANCING.transfer_asking_markup)
        interested = buyer_rep + 12 >= int(player["overall"])
        return {
            "playerId": player_id,
            "playerName": player["full_name"],
            "estimatedValue": int(player["value"]),
            "askingPrice": asking,
            "currentWage": int(player["wage"]),
            "playerInterested": interested,
            "stance": "Free Agent" if not player["club_id"] else ("Willing to sell" if interested else "Reluctant to sell"),
        }

    def counter_offer(self, career_id: str, sim_date: str, transfer_id: str, new_fee: int) -> Dict[str, Any]:
        """Stage 2: Submit a revised club-to-club fee for an active negotiation."""
        tr = self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))
        if not tr:
            raise ValueError("Transfer not found")
        with self.db.transaction():
            self.db.execute("UPDATE transfers SET fee = ? WHERE id = ?", (int(new_fee), transfer_id))
        return self.evaluate_offer(career_id, sim_date, transfer_id)

    def submit_personal_terms(
        self,
        career_id: str,
        sim_date: str,
        transfer_id: str,
        weekly_wage: int,
        contract_years: int = 4,
        squad_role: str = "First Team",
        signing_bonus: int = 0,
        agent_fee: int = 0,
        release_clause: Optional[int] = None,
    ) -> Dict[str, Any]:
        """Stage 3: Stricter personal terms — wage, squad role, agent fee, signing bonus, and release clause demands."""
        tr = self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))
        if not tr:
            raise ValueError("Transfer not found")
        player = self.db.fetch_one("SELECT * FROM players WHERE id = ?", (tr["player_id"],))
        buyer = self.db.fetch_one("SELECT reputation, balance FROM clubs WHERE id = ?", (tr["to_club_id"],))
        if not player or not buyer:
            raise ValueError("Player or buyer missing")

        ovr = int(player["overall"])
        base_wage = int(player["wage"])
        rep_gap = max(0, ovr - int(buyer["reputation"]))
        min_wage = int(base_wage * max(1.15, BALANCING.personal_terms_wage_ratio + rep_gap * 0.015))
        min_agent_fee = int(max(50_000, int(tr["fee"] or player["value"] or 500_000) * 0.05))
        min_signing_bonus = int(min_wage * 6)
        role_rank = {"Prospect": 1, "Impact Sub": 2, "Rotation": 3, "First Team": 4, "Key Player": 5}
        required_role = "Key Player" if ovr >= 84 else ("First Team" if ovr >= 76 else "Rotation")

        rejections = []
        if weekly_wage < min_wage:
            rejections.append(f"Wage too low (demands at least {min_wage:,}/wk)")
        if role_rank.get(squad_role, 3) < role_rank[required_role]:
            rejections.append(f"Demands at least '{required_role}' squad status")
        if agent_fee < int(min_agent_fee * 0.8) and tr["fee"] and int(tr["fee"]) > 0:
            rejections.append(f"Agent demands at least {min_agent_fee:,} agent fee")
        if signing_bonus < int(min_signing_bonus * 0.5) and ovr >= 78:
            rejections.append(f"Player demands at least {min_signing_bonus:,} signing-on bonus")
        if ovr >= 82 and rep_gap >= 5 and (not release_clause or release_clause > int(player["value"]) * 3):
            rejections.append("Agent insists on a reasonable release clause")

        if rejections:
            with self.db.transaction():
                self.db.execute(
                    "UPDATE transfers SET stage = 'personal_terms', wage_offer = ?, player_decision_reason = ? WHERE id = ?",
                    (weekly_wage, " · ".join(rejections), transfer_id),
                )
            return self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (transfer_id,))

        with self.db.transaction():
            self.db.execute(
                "UPDATE transfers SET stage = 'completed', wage_offer = ?, contract_years = ?, player_decision_reason = 'Personal terms & agent demands agreed' WHERE id = ?",
                (weekly_wage, contract_years, transfer_id),
            )
            total_fees = int(signing_bonus) + int(agent_fee)
            if total_fees > 0:
                self.db.execute("UPDATE clubs SET balance = balance - ? WHERE id = ?", (total_fees, tr["to_club_id"]))
        completed = self.complete_transfer(career_id, sim_date, transfer_id)
        with self.db.transaction():
            self.db.execute("UPDATE players SET squad_role = ? WHERE id = ?", (squad_role, player["id"]))
        return completed

    def _log_ai_decision(self, sim_date: str, actor_id: str, decision_type: str, context: Dict[str, Any], action: Dict[str, Any], outcome: Dict[str, Any]) -> None:
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO ai_decision_logs (id, sim_date, domain, actor_id, decision_type, context_json, action_json, outcome_json, created_at)
                   VALUES (?, ?, 'transfers', ?, ?, ?, ?, ?, ?)""",
                (
                    f"adl_{uuid.uuid4().hex[:10]}", sim_date, actor_id, decision_type,
                    json.dumps(context), json.dumps(action), json.dumps(outcome),
                    datetime.now(timezone.utc).isoformat(),
                ),
            )

    def propose_loan(
        self,
        career_id: str,
        sim_date: str,
        player_id: str,
        loan_club_id: str,
        end_date: str,
        loan_fee: int = 0,
        wage_share_pct: float = 1.0,
        recall_allowed: bool = True,
        recall_fee: int = 0,
        buy_option_fee: Optional[int] = None,
        buy_obligation: bool = False,
        obligation_apps: int = 0,
        buy_back_fee: Optional[int] = None,
        auto_evaluate: bool = True,
    ) -> Dict[str, Any]:
        player = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND retired = 0", (player_id,))
        if not player or not player.get("club_id"):
            raise ValueError("Player not found or is a free agent")
        if player["club_id"] == loan_club_id:
            raise ValueError("Player already belongs to this club")
        active_loan = self.db.fetch_one(
            "SELECT id FROM loan_agreements WHERE player_id = ? AND status IN ('PROPOSED','NEGOTIATING','AGREED','ACTIVE','EXTENSION_PENDING','RECALL_PENDING')",
            (player_id,),
        )
        if active_loan:
            raise ValueError("Player already has an active or pending loan agreement")

        lid = f"loan_{uuid.uuid4().hex[:10]}"
        parent_id = player["club_id"]
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO loan_agreements
                   (id, player_id, parent_club_id, loan_club_id, start_date, end_date, loan_fee,
                    wage_share_pct, recall_allowed, recall_fee, buy_option_fee, buy_obligation,
                    obligation_apps, buy_back_fee, status, created_date, updated_date)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PROPOSED', ?, ?)""",
                (
                    lid, player_id, parent_id, loan_club_id, sim_date, end_date, int(loan_fee),
                    float(max(0.0, min(1.0, wage_share_pct))), 1 if recall_allowed else 0, int(recall_fee),
                    int(buy_option_fee) if buy_option_fee is not None else None,
                    1 if buy_obligation else 0, int(obligation_apps),
                    int(buy_back_fee) if buy_back_fee is not None else None,
                    sim_date, sim_date,
                ),
            )
        if auto_evaluate:
            return self.activate_loan(career_id, sim_date, lid)
        return self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (lid,))

    def activate_loan(self, career_id: str, sim_date: str, loan_id: str) -> Dict[str, Any]:
        loan = self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))
        if not loan:
            raise ValueError("Loan agreement not found")
        if loan["status"] not in ("PROPOSED", "NEGOTIATING", "AGREED"):
            raise ValueError(f"Cannot activate loan from state {loan['status']}")
        if int(loan["loan_fee"]) > 0:
            self.finances.record_transaction(career_id, loan["loan_club_id"], sim_date, "loan_fee_out", -int(loan["loan_fee"]), f"Loan fee for {loan['player_id']}", reference_id=loan_id, adjust_transfer_budget=True)
            self.finances.record_transaction(career_id, loan["parent_club_id"], sim_date, "loan_fee_in", int(loan["loan_fee"]), f"Loan fee received for {loan['player_id']}", reference_id=loan_id, adjust_transfer_budget=True)
        with self.db.transaction():
            self.db.execute("UPDATE loan_agreements SET status = 'ACTIVE', updated_date = ? WHERE id = ?", (sim_date, loan_id))
            self.db.execute("UPDATE players SET club_id = ?, squad_role = 'Loaned In' WHERE id = ?", (loan["loan_club_id"], loan["player_id"]))
        return self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))

    def recall_loan(self, career_id: str, sim_date: str, loan_id: str) -> Dict[str, Any]:
        loan = self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))
        if not loan or loan["status"] != "ACTIVE":
            raise ValueError("Active loan not found")
        if not loan["recall_allowed"]:
            raise ValueError("Loan agreement does not permit recall")
        if int(loan["recall_fee"]) > 0:
            self.finances.record_transaction(career_id, loan["parent_club_id"], sim_date, "loan_recall_fee", -int(loan["recall_fee"]), f"Loan recall fee for {loan['player_id']}", reference_id=loan_id)
            self.finances.record_transaction(career_id, loan["loan_club_id"], sim_date, "loan_recall_comp", int(loan["recall_fee"]), f"Loan recall compensation for {loan['player_id']}", reference_id=loan_id)
        with self.db.transaction():
            self.db.execute("UPDATE loan_agreements SET status = 'TERMINATED', updated_date = ? WHERE id = ?", (sim_date, loan_id))
            self.db.execute("UPDATE players SET club_id = ?, squad_role = 'First Team' WHERE id = ?", (loan["parent_club_id"], loan["player_id"]))
        return self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))

    def extend_loan(self, career_id: str, sim_date: str, loan_id: str, new_end_date: str) -> Dict[str, Any]:
        loan = self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))
        if not loan or loan["status"] != "ACTIVE":
            raise ValueError("Active loan not found")
        if new_end_date <= loan["end_date"]:
            raise ValueError("New end date must be after current loan end date")
        with self.db.transaction():
            self.db.execute("UPDATE loan_agreements SET end_date = ?, status = 'ACTIVE', updated_date = ? WHERE id = ?", (new_end_date, sim_date, loan_id))
        return self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))

    def trigger_loan_buy_option(self, career_id: str, sim_date: str, loan_id: str) -> Dict[str, Any]:
        loan = self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))
        if not loan or loan["status"] != "ACTIVE":
            raise ValueError("Active loan not found")
        fee = loan.get("buy_option_fee")
        if fee is None:
            raise ValueError("No buy option clause exists on this loan")
        fee = int(fee)
        buyer = self.db.fetch_one("SELECT transfer_budget FROM clubs WHERE id = ?", (loan["loan_club_id"],))
        if not buyer or int(buyer["transfer_budget"]) < fee:
            raise ValueError("Insufficient transfer budget to trigger buy option")
        if fee > 0:
            self.finances.record_transaction(career_id, loan["loan_club_id"], sim_date, "transfer_out", -fee, f"Loan buy-option exercised for {loan['player_id']}", reference_id=loan_id, adjust_transfer_budget=True)
            self.finances.record_transaction(career_id, loan["parent_club_id"], sim_date, "transfer_in", fee, f"Loan buy-option sale of {loan['player_id']}", reference_id=loan_id, adjust_transfer_budget=True)
        with self.db.transaction():
            self.db.execute("UPDATE loan_agreements SET status = 'COMPLETED', updated_date = ? WHERE id = ?", (sim_date, loan_id))
            self.db.execute("UPDATE players SET club_id = ?, squad_role = 'First Team' WHERE id = ?", (loan["loan_club_id"], loan["player_id"]))
        return self.db.fetch_one("SELECT * FROM loan_agreements WHERE id = ?", (loan_id,))

    def process_daily_loans(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        due = self.db.fetch_all("SELECT * FROM loan_agreements WHERE status = 'ACTIVE' AND end_date <= ?", (sim_date,))
        returned = 0
        converted = 0
        for loan in due:
            if loan.get("buy_obligation") and loan.get("buy_option_fee") is not None:
                try:
                    self.trigger_loan_buy_option(career_id, sim_date, loan["id"])
                    converted += 1
                    continue
                except Exception:
                    pass
            with self.db.transaction():
                self.db.execute("UPDATE loan_agreements SET status = 'COMPLETED', updated_date = ? WHERE id = ?", (sim_date, loan["id"]))
                self.db.execute("UPDATE players SET club_id = ?, squad_role = 'First Team' WHERE id = ?", (loan["parent_club_id"], loan["player_id"]))
            returned += 1
        return {"returned": returned, "converted": converted}

    def execute_player_exchange(
        self,
        career_id: str,
        sim_date: str,
        club_a_id: str,
        player_a_id: str,
        club_b_id: str,
        player_b_id: str,
        cash_from_a_to_b: int = 0,
    ) -> Dict[str, Any]:
        """Atomic player-plus-cash swap between two clubs."""
        pa = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND club_id = ? AND retired = 0", (player_a_id, club_a_id))
        pb = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND club_id = ? AND retired = 0", (player_b_id, club_b_id))
        if not pa or not pb:
            raise ValueError("One or both players do not belong to the specified clubs")
        ca = self.db.fetch_one("SELECT transfer_budget FROM clubs WHERE id = ?", (club_a_id,))
        cb = self.db.fetch_one("SELECT transfer_budget FROM clubs WHERE id = ?", (club_b_id,))
        if not ca or not cb:
            raise ValueError("Club not found")
        if cash_from_a_to_b > 0 and int(ca["transfer_budget"]) < cash_from_a_to_b:
            raise ValueError("Club A has insufficient transfer budget for cash component")
        if cash_from_a_to_b < 0 and int(cb["transfer_budget"]) < abs(cash_from_a_to_b):
            raise ValueError("Club B has insufficient transfer budget for cash component")

        ex_id = f"ex_{uuid.uuid4().hex[:8]}"
        with self.db.transaction():
            self.db.execute("UPDATE players SET club_id = ? WHERE id = ?", (club_b_id, player_a_id))
            self.db.execute("UPDATE players SET club_id = ? WHERE id = ?", (club_a_id, player_b_id))
            self.db.execute("UPDATE contracts SET club_id = ? WHERE entity_type = 'player' AND entity_id = ? AND status = 'active'", (club_b_id, player_a_id))
            self.db.execute("UPDATE contracts SET club_id = ? WHERE entity_type = 'player' AND entity_id = ? AND status = 'active'", (club_a_id, player_b_id))
        if cash_from_a_to_b != 0:
            self.finances.record_transaction(career_id, club_a_id, sim_date, "transfer_out" if cash_from_a_to_b > 0 else "transfer_in", -cash_from_a_to_b, f"Player exchange {ex_id}", reference_id=ex_id, adjust_transfer_budget=True)
            self.finances.record_transaction(career_id, club_b_id, sim_date, "transfer_in" if cash_from_a_to_b > 0 else "transfer_out", cash_from_a_to_b, f"Player exchange {ex_id}", reference_id=ex_id, adjust_transfer_budget=True)
        return {"exchangeId": ex_id, "playerA": player_a_id, "playerB": player_b_id, "cashFromAToB": cash_from_a_to_b, "status": "completed"}

    def sign_pre_contract(
        self,
        career_id: str,
        sim_date: str,
        player_id: str,
        to_club_id: str,
        weekly_wage: int,
        contract_years: int = 3,
    ) -> Dict[str, Any]:
        """Sign a Bosman pre-contract for a player within 6 months of contract expiry."""
        player = self.db.fetch_one("SELECT * FROM players WHERE id = ? AND retired = 0", (player_id,))
        if not player:
            raise ValueError("Player not found")
        if player["club_id"] == to_club_id:
            raise ValueError("Player is already at your club")
        exp_dt = datetime.fromisoformat(str(player["contract_until"])[:10])
        cur_dt = datetime.fromisoformat(sim_date[:10])
        if (exp_dt - cur_dt).days > 185:
            raise ValueError("Pre-contract only available when <= 6 months remain on current contract")
        tid = f"pre_{uuid.uuid4().hex[:8]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO transfers
                   (id, player_id, from_club_id, to_club_id, transfer_type, fee, installments_json,
                    sell_on_pct, wage_offer, contract_years, status, is_user_involved, created_date, completed_date, notes)
                   VALUES (?, ?, ?, ?, 'pre_contract', 0, '{}', 0, ?, ?, 'agreed', 1, ?, NULL, ?)""",
                (tid, player_id, player["club_id"], to_club_id, int(weekly_wage), int(contract_years), sim_date, f"Pre-contract effective {player['contract_until']}"),
            )
        return self.db.fetch_one("SELECT * FROM transfers WHERE id = ?", (tid,))
