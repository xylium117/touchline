"""World Consistency & Invariant Validator."""

from typing import Any, Dict, List
from core.database import CareerDatabase


class WorldInvariantValidator:
    """Enforces world-level mathematical and domain invariants across a career DB."""

    def __init__(self, db: CareerDatabase):
        self.db = db

    def validate(self) -> Dict[str, Any]:
        violations: List[str] = []
        checks = 0

        # 1. No retired player assigned to an active club
        checks += 1
        bad_ret = self.db.fetch_one("SELECT COUNT(*) as c FROM players WHERE retired = 1 AND club_id IS NOT NULL")
        if bad_ret and bad_ret["c"] > 0:
            violations.append(f"{bad_ret['c']} retired players still assigned to active clubs")

        # 2. League standings math integrity
        checks += 1
        bad_standings = self.db.fetch_one(
            """SELECT COUNT(*) as c FROM league_standings
               WHERE played != (won + drawn + lost) OR points != (won * 3 + drawn)"""
        )
        if bad_standings and bad_standings["c"] > 0:
            violations.append(f"{bad_standings['c']} league_standings rows violate points/played math")

        # 3. Financial ledger reconciliation (club balance == sum of financial_transactions)
        checks += 1
        ledger_mismatches = self.db.fetch_all(
            """SELECT c.id, c.name, c.balance, COALESCE(SUM(ft.amount), 0) as ledger_sum
               FROM clubs c
               LEFT JOIN financial_transactions ft ON ft.club_id = c.id
               GROUP BY c.id
               HAVING c.balance != COALESCE(SUM(ft.amount), 0)
               LIMIT 10"""
        )
        for lm in ledger_mismatches:
            violations.append(
                f"Ledger mismatch for {lm['name']}: balance={lm['balance']} != ledger={lm['ledger_sum']}"
            )

        # 4. No manager simultaneously holding 2+ active club contracts
        checks += 1
        dup_mgrs = self.db.fetch_one(
            """SELECT COUNT(*) as c FROM (
                 SELECT entity_id FROM contracts
                 WHERE entity_type = 'manager' AND status = 'active'
                 GROUP BY entity_id HAVING COUNT(*) > 1
               )"""
        )
        if dup_mgrs and dup_mgrs["c"] > 0:
            violations.append(f"{dup_mgrs['c']} managers hold multiple active contracts")

        # 5. Simulation ticks uniqueness
        checks += 1
        dup_ticks = self.db.fetch_one(
            "SELECT COUNT(*) as c FROM (SELECT tick_key FROM simulation_ticks GROUP BY tick_key HAVING COUNT(*) > 1)"
        )
        if dup_ticks and dup_ticks["c"] > 0:
            violations.append(f"{dup_ticks['c']} duplicate simulation tick keys")

        return {"valid": len(violations) == 0, "checksRun": checks, "violations": violations}
