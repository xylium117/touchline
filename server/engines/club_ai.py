"""AI Club Intelligence: Strategic Profiles, Squad Needs Assessment, Recruitment Scoring & Installments."""

import uuid
from collections import Counter
from datetime import datetime, timedelta
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import EventBus
from core.rng import CareerRNG
from engines.base import SimulationEngine


IDEAL_DEPTH = {"GK": 2, "CB": 4, "LB": 2, "RB": 2, "CDM": 2, "CM": 4, "CAM": 2, "LW": 2, "RW": 2, "ST": 2}


class ClubAIEngine(SimulationEngine):
    name = "club_ai"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def ensure_club_strategies(self, sim_date: str) -> int:
        """Assign distinct strategic profiles to all clubs that lack one."""
        missing = self.db.fetch_all(
            """SELECT c.id, c.reputation, c.balance, l.tier
               FROM clubs c
               LEFT JOIN leagues l ON l.id = c.league_id
               LEFT JOIN club_strategies cs ON cs.club_id = c.id
               WHERE cs.club_id IS NULL"""
        )
        if not missing:
            return 0

        rows = []
        for c in missing:
            rep = int(c["reputation"])
            bal = int(c["balance"])
            tier = int(c["tier"] or 1)
            if rep >= 82 and bal >= 15_000_000:
                stype, yf, wd, ta, form, age_t, risk = ("elite_contender", 0.45, 0.35, 0.85, "4-3-3", 25.5, 0.75)
            elif tier >= 2 and rep >= 68:
                stype, yf, wd, ta, form, age_t, risk = ("promotion_chaser", 0.40, 0.65, 0.65, "4-2-3-1", 26.0, 0.60)
            elif bal < 4_000_000:
                stype, yf, wd, ta, form, age_t, risk = ("financially_prudent", 0.75, 0.90, 0.25, "4-4-2", 24.0, 0.25)
            elif rep >= 72:
                stype, yf, wd, ta, form, age_t, risk = ("youth_developer", 0.85, 0.60, 0.55, "4-3-3", 23.0, 0.50)
            else:
                stype, yf, wd, ta, form, age_t, risk = ("selling_club", 0.70, 0.75, 0.45, "4-4-2", 23.5, 0.45)

            rows.append((c["id"], stype, yf, wd, ta, form, age_t, risk, sim_date))

        with self.db.transaction():
            self.db.executemany(
                """INSERT OR IGNORE INTO club_strategies
                   (club_id, strategy_type, youth_focus, wage_discipline, transfer_aggressiveness,
                    preferred_formation, target_squad_age, risk_tolerance, updated_date)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                rows,
            )
        return len(rows)

    def assess_squad_needs(self, club_id: str) -> Dict[str, Any]:
        players = self.db.fetch_all(
            "SELECT id, position, age, overall, potential, contract_until FROM players WHERE club_id = ? AND retired = 0",
            (club_id,),
        )
        pos_counts = Counter(p["position"] for p in players)
        status: Dict[str, str] = {}
        priorities: List[str] = []

        for pos, ideal in IDEAL_DEPTH.items():
            cnt = pos_counts.get(pos, 0)
            if cnt == 0:
                status[pos] = "Immediate priority"
                priorities.insert(0, pos)
            elif cnt < ideal:
                status[pos] = "Weak depth"
                priorities.append(pos)
            else:
                status[pos] = "Strong"

        return {
            "clubId": club_id,
            "squadSize": len(players),
            "positionStatus": status,
            "priorities": priorities[:4],
        }

    def evaluate_candidate(self, strategy: Dict[str, Any], player: Dict[str, Any], needed_positions: List[str]) -> float:
        score = float(player["overall"]) * 1.1
        if player["position"] in needed_positions:
            score += 18.0
        age = int(player["age"])
        age_diff = abs(age - float(strategy.get("target_squad_age", 25.0)))
        score -= age_diff * 1.5
        if float(strategy.get("youth_focus", 0.5)) >= 0.7 and age <= 22:
            score += (int(player["potential"]) - int(player["overall"])) * 0.8
        return round(score, 2)

    def run_ai_transfer_round(
        self,
        career_id: str,
        sim_date: str,
        user_club_id: str,
        transfers_engine: Any,
        max_deals: int = 3,
    ) -> Dict[str, Any]:
        if not transfers_engine.is_window_open(sim_date):
            return {"completed": 0, "windowOpen": False}

        self.ensure_club_strategies(sim_date)
        r = self.rng.stream("club_ai_transfers", sim_date)
        clubs = self.db.fetch_all(
            """SELECT c.*, cs.strategy_type, cs.youth_focus, cs.wage_discipline, cs.transfer_aggressiveness, cs.target_squad_age
               FROM clubs c
               JOIN club_strategies cs ON cs.club_id = c.id
               WHERE c.id != ? AND c.balance > 1000000
               ORDER BY c.reputation DESC LIMIT 35""",
            (user_club_id,),
        )
        if not clubs:
            return {"completed": 0, "windowOpen": True}

        completed = 0
        for _ in range(max_deals):
            buyer = r.choice(clubs)
            needs = self.assess_squad_needs(buyer["id"])
            priorities = needs["priorities"] or ["CM", "CB", "ST"]
            budget = int(buyer["transfer_budget"])
            is_prudent = buyer["strategy_type"] == "financially_prudent" or budget < 2_500_000

            if is_prudent:
                candidates = self.db.fetch_all(
                    """SELECT * FROM players
                       WHERE retired = 0 AND club_id IS NULL AND position IN ({})
                       ORDER BY overall DESC LIMIT 6""".format(",".join("?" for _ in priorities)),
                    tuple(priorities),
                )
            else:
                candidates = self.db.fetch_all(
                    """SELECT * FROM players
                       WHERE retired = 0 AND club_id IS NOT NULL AND club_id != ? AND club_id != ?
                         AND value <= ? AND position IN ({})
                       ORDER BY overall DESC LIMIT 8""".format(",".join("?" for _ in priorities)),
                    tuple([buyer["id"], user_club_id, int(budget * 0.65)] + priorities),
                )
            if not candidates:
                continue

            ranked = sorted(candidates, key=lambda p: self.evaluate_candidate(buyer, p, priorities), reverse=True)
            target = ranked[0]
            try:
                fee = 0 if not target["club_id"] else int(target["value"] * 1.0)
                upfront = fee if fee < 5_000_000 else int(fee * 0.7)
                deferred = fee - upfront
                res = transfers_engine.make_offer(
                    career_id=career_id,
                    sim_date=sim_date,
                    player_id=target["id"],
                    to_club_id=buyer["id"],
                    fee=upfront,
                    wage_offer=int(max(2000, target["wage"] * 1.1)),
                    transfer_type="free" if fee == 0 else "permanent",
                    is_user_involved=False,
                )
                if res["status"] == "completed":
                    completed += 1
                    if deferred > 0:
                        due_dt = (datetime.fromisoformat(sim_date) + timedelta(days=90)).date().isoformat()
                        with self.db.transaction():
                            self.db.execute(
                                "INSERT INTO transfer_installments (id, transfer_id, from_club_id, to_club_id, amount, due_date, status) VALUES (?, ?, ?, ?, ?, ?, 'pending')",
                                (f"inst_{uuid.uuid4().hex[:10]}", res["id"], buyer["id"], target["club_id"], deferred, due_dt),
                            )
            except Exception:
                continue

        return {"completed": completed, "windowOpen": True}

    def process_due_installments(self, career_id: str, sim_date: str, finances_engine: Any) -> int:
        due = self.db.fetch_all(
            "SELECT * FROM transfer_installments WHERE status = 'pending' AND due_date <= ?",
            (sim_date,),
        )
        for inst in due:
            finances_engine.record_transaction(
                career_id, inst["from_club_id"], sim_date, "transfer_installment", -int(inst["amount"]),
                f"Transfer installment payment ({inst['transfer_id']})", reference_id=inst["id"],
            )
            if inst["to_club_id"]:
                finances_engine.record_transaction(
                    career_id, inst["to_club_id"], sim_date, "transfer_installment", int(inst["amount"]),
                    f"Transfer installment received ({inst['transfer_id']})", reference_id=inst["id"],
                )
            with self.db.transaction():
                self.db.execute("UPDATE transfer_installments SET status = 'settled' WHERE id = ?", (inst["id"],))
        return len(due)
