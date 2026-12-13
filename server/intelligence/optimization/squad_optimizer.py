"""Exact Mixed-Integer Linear Programming (MILP) Squad & Recruitment Optimizer via SciPy."""

from typing import Any, Dict, List, Optional
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp

from core.database import CareerDatabase


class SquadOptimizer:
    """Selects optimal transfer targets or starting XI under hard financial & positional constraints."""

    def __init__(self, db: CareerDatabase):
        self.db = db

    def optimize_recruitment(
        self,
        club_id: str,
        budget_limit: int,
        target_positions: Optional[List[str]] = None,
        max_signings: int = 3,
        max_age: int = 31,
    ) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT transfer_budget, wage_budget FROM clubs WHERE id = ?", (club_id,))
        if not club:
            raise ValueError("Club not found")
        cap = max(0, min(int(budget_limit), int(club["transfer_budget"])))

        pos_clause = ""
        params: List[Any] = [club_id, cap, max_age]
        if target_positions:
            placeholders = ",".join("?" for _ in target_positions)
            pos_clause = f"AND position IN ({placeholders})"
            params.extend(target_positions)

        cands = self.db.fetch_all(
            f"""SELECT id, full_name, position, age, overall, potential, value, wage
                FROM players
                WHERE (club_id IS NULL OR club_id != ?) AND retired = 0
                  AND value <= ? AND age <= ? {pos_clause}
                ORDER BY (overall * 0.65 + potential * 0.35) DESC
                LIMIT 40""",
            tuple(params),
        )
        if not cands or cap <= 0:
            return {"selectedPlayers": [], "totalCost": 0, "totalWeeklyWage": 0, "solver": "milp_empty"}

        n = len(cands)
        # Maximize composite utility: overall + 0.4 * potential - small fee tie-breaker
        utilities = np.array([
            -(float(c["overall"]) + 0.4 * float(c["potential"]) - float(c["value"]) / 1e8)
            for c in cands
        ], dtype=np.float64)
        costs = np.array([float(c["value"]) for c in cands], dtype=np.float64)
        ones = np.ones(n, dtype=np.float64)

        A = np.vstack([costs, ones])
        ub = np.array([float(cap), float(max_signings)], dtype=np.float64)
        lb = np.array([-np.inf, 0.0], dtype=np.float64)

        res = milp(
            c=utilities,
            integrality=np.ones(n),
            bounds=Bounds(0, 1),
            constraints=LinearConstraint(A, lb, ub),
        )
        selected: List[Dict[str, Any]] = []
        if res.success and res.x is not None:
            for i, val in enumerate(res.x):
                if val > 0.5:
                    selected.append(cands[i])

        return {
            "selectedPlayers": selected,
            "totalCost": sum(int(p["value"]) for p in selected),
            "totalWeeklyWage": sum(int(p["wage"]) for p in selected),
            "budgetCap": cap,
            "solver": "scipy_milp" if res.success else "scipy_milp_infeasible",
        }
