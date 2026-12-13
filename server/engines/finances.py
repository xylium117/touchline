"""Club Finance Engine with auditable transaction ledger."""

from datetime import datetime
import uuid
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from engines.base import SimulationEngine


class ClubFinanceEngine(SimulationEngine):
    name = "finances"

    def validate(self) -> List[str]:
        return []

    def record_transaction(
        self,
        career_id: str,
        club_id: str,
        sim_date: str,
        category: str,
        amount: int,
        description: str,
        reference_id: Optional[str] = None,
        adjust_transfer_budget: bool = False,
    ) -> Dict[str, Any]:
        tx_id = f"tx_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (tx_id, club_id, sim_date, category, int(amount), description, reference_id),
            )
            self.db.execute(
                "UPDATE clubs SET balance = balance + ? WHERE id = ?",
                (int(amount), club_id),
            )
            if adjust_transfer_budget:
                self.db.execute(
                    "UPDATE clubs SET transfer_budget = MAX(0, transfer_budget + ?) WHERE id = ?",
                    (int(amount), club_id),
                )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.FINANCE_TRANSACTION,
                career_id=career_id,
                sim_date=sim_date,
                payload={"transaction_id": tx_id, "club_id": club_id, "category": category, "amount": int(amount)},
            )
        )
        return {"id": tx_id, "club_id": club_id, "category": category, "amount": int(amount), "description": description}

    def process_weekly_wages(self, career_id: str, sim_date: str, club_id: Optional[str] = None) -> Dict[str, Any]:
        """Deduct weekly player + staff + manager wages for clubs."""
        where = "WHERE status = 'active'"
        params: tuple = ()
        if club_id:
            where += " AND club_id = ?"
            params = (club_id,)
        rows = self.db.fetch_all(
            f"SELECT club_id, SUM(weekly_wage) as total_wage FROM contracts {where} GROUP BY club_id",
            params,
        )
        tx_rows = []
        bal_updates = []
        for r in rows:
            wage = int(r["total_wage"] or 0)
            if wage <= 0:
                continue
            tx_rows.append((
                f"tx_{uuid.uuid4().hex[:10]}", r["club_id"], sim_date, "wages", -wage, "Weekly squad & staff wages", None
            ))
            bal_updates.append((-wage, r["club_id"]))
        if tx_rows:
            with self.db.transaction():
                self.db.executemany(
                    "INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    tx_rows,
                )
                self.db.executemany("UPDATE clubs SET balance = balance + ? WHERE id = ?", bal_updates)
        return {"clubs_processed": len(tx_rows)}

    def process_monthly_operations(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Record monthly sponsorship/merchandise income and facility maintenance costs."""
        clubs = self.db.fetch_all("SELECT id, reputation FROM clubs")
        fac_costs = self.db.fetch_all(
            "SELECT club_id, SUM(maintenance_cost) as maint FROM facilities GROUP BY club_id"
        )
        maint_map = {r["club_id"]: int(r["maint"] or 0) for r in fac_costs}
        tx_rows = []
        bal_updates = []
        for c in clubs:
            cid = c["id"]
            rep = int(c["reputation"])
            sponsor = int(((rep / 70.0) ** 2.2) * 1_200_000)
            maint = maint_map.get(cid, 150_000)
            net = sponsor - maint
            tx_rows.append((f"tx_{uuid.uuid4().hex[:10]}", cid, sim_date, "sponsorship", sponsor, "Monthly commercial & sponsorship revenue", None))
            tx_rows.append((f"tx_{uuid.uuid4().hex[:10]}", cid, sim_date, "facility_maintenance", -maint, "Monthly facility & stadium maintenance", None))
            bal_updates.append((net, cid))
        if tx_rows:
            with self.db.transaction():
                self.db.executemany(
                    "INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    tx_rows,
                )
                self.db.executemany("UPDATE clubs SET balance = balance + ? WHERE id = ?", bal_updates)
        return {"clubs_processed": len(clubs)}

    def record_matchday_gate_receipts(
        self,
        career_id: str,
        home_club_id: str,
        away_club_id: str,
        competition_id: str,
        sim_date: str,
        fixture_id: str,
    ) -> Dict[str, Any]:
        """Record net matchday general-admission & hospitality gate receipts (excluding season-ticket holders)."""
        home = self.db.fetch_one("SELECT id, name, reputation, stadium_capacity, league_id FROM clubs WHERE id = ?", (home_club_id,))
        away = self.db.fetch_one("SELECT reputation FROM clubs WHERE id = ?", (away_club_id,))
        if not home:
            return {"recorded": False}
        lg = self.db.fetch_one("SELECT tier FROM leagues WHERE id = ?", (home.get("league_id"),)) if home.get("league_id") else None
        tier = int(lg["tier"]) if lg else 1
        h_rep = int(home.get("reputation", 70))
        a_rep = int(away.get("reputation", 70)) if away else 70
        cap = max(8000, int(home.get("stadium_capacity") or 28000))

        util = max(0.45, min(0.98, 0.55 + ((h_rep + a_rep - 130) * 0.006)))
        attendance = int(cap * util)
        # Season-ticket holders (~55% of attendance) are billed annually; only matchday GA + hospitality here
        matchday_ga_attendance = int(attendance * 0.45)
        avg_ticket_price = max(22, int((38 if tier == 1 else 24) * (0.8 + h_rep / 120.0)))
        comp_mult = 1.25 if str(competition_id).startswith("cont_") else (1.1 if str(competition_id).startswith("cup_") else 1.0)

        gross_gate = int(matchday_ga_attendance * avg_ticket_price * comp_mult)
        ops_cost = int(gross_gate * 0.22)
        net_gate = gross_gate - ops_cost

        with self.db.transaction():
            self.db.execute(
                "INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, 'matchday_gate', ?, ?, ?)",
                (f"tx_{uuid.uuid4().hex[:10]}", home_club_id, sim_date, gross_gate, f"Matchday gate receipts ({attendance:,} att.)", fixture_id),
            )
            self.db.execute(
                "INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, 'matchday_ops', ?, ?, ?)",
                (f"tx_{uuid.uuid4().hex[:10]}", home_club_id, sim_date, -ops_cost, "Matchday stadium & stewarding operations", fixture_id),
            )
            self.db.execute("UPDATE clubs SET balance = balance + ? WHERE id = ?", (net_gate, home_club_id))
        return {"recorded": True, "attendance": attendance, "grossGate": gross_gate, "opsCost": ops_cost, "netGate": net_gate}

    def process_monthly_broadcast_distribution(self, career_id: str, sim_date: str) -> Dict[str, Any]:
        """Distribute competition-specific monthly TV/broadcast rights during active season (Aug-May)."""
        dt = datetime.fromisoformat(sim_date[:10])
        if dt.month in (6, 7):
            return {"clubs_processed": 0, "offseason": True}

        clubs = self.db.fetch_all(
            """SELECT c.id, c.reputation, COALESCE(l.tier, 1) as tier, COALESCE(l.reputation, 75) as league_rep
               FROM clubs c LEFT JOIN leagues l ON l.id = c.league_id"""
        )
        tx_rows = []
        bal_updates = []
        for c in clubs:
            tier = int(c["tier"])
            rep = int(c["reputation"])
            l_rep = int(c["league_rep"])
            base_tv = 5_800_000 if tier == 1 else 1_650_000
            tv_amount = int(base_tv * ((rep / 72.0) ** 1.35) * (l_rep / 80.0))
            tx_rows.append((f"tx_{uuid.uuid4().hex[:10]}", c["id"], sim_date, "broadcast_tv", tv_amount, "Monthly domestic & international TV broadcast distribution", None))
            bal_updates.append((tv_amount, c["id"]))

        if tx_rows:
            with self.db.transaction():
                self.db.executemany(
                    "INSERT INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    tx_rows,
                )
                self.db.executemany("UPDATE clubs SET balance = balance + ? WHERE id = ?", bal_updates)
        return {"clubs_processed": len(tx_rows), "offseason": False}

    def get_club_summary(self, club_id: str) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT balance, transfer_budget, wage_budget, debt FROM clubs WHERE id = ?", (club_id,))
        txs = self.db.fetch_all(
            "SELECT * FROM financial_transactions WHERE club_id = ? ORDER BY date DESC, rowid DESC LIMIT 50",
            (club_id,),
        )
        totals = self.db.fetch_one(
            """SELECT
                 COALESCE(SUM(CASE WHEN amount > 0 AND category != 'opening_balance' THEN amount ELSE 0 END), 0) as total_revenue,
                 COALESCE(SUM(CASE WHEN amount < 0 THEN -amount ELSE 0 END), 0) as total_expenses
               FROM financial_transactions WHERE club_id = ?""",
            (club_id,),
        )
        return {
            "balance": club["balance"] if club else 0,
            "transferBudget": club["transfer_budget"] if club else 0,
            "wageBudget": club["wage_budget"] if club else 0,
            "debt": club["debt"] if club else 0,
            "totalRevenue": totals["total_revenue"] if totals else 0,
            "totalExpenses": totals["total_expenses"] if totals else 0,
            "transactions": txs,
        }
