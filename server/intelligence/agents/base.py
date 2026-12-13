"""Base Agent contracts and persistent 12-dimensional AI Club Personalities."""

from dataclasses import dataclass, field
import hashlib
from typing import Any, Dict, List
import random

from core.database import CareerDatabase


@dataclass
class AgentDecision:
    agent_name: str
    club_id: str
    decision_type: str
    recommendation: Dict[str, Any]
    reasons: List[str]
    risks: List[str]
    confidence: float
    uncertainty: float
    constraints_checked: List[str] = field(default_factory=list)
    approved: bool = True


class BaseFootballAgent:
    name: str = "base_agent"
    role_description: str = ""

    def __init__(self, db: CareerDatabase):
        self.db = db

    def decide(self, club_id: str, context: Dict[str, Any]) -> AgentDecision:
        raise NotImplementedError


def ensure_club_personalities(db: CareerDatabase, sim_date: str) -> int:
    """Seed deterministic, distinct 12-d personality profiles for every club."""
    missing = db.fetch_all(
        """SELECT c.id, c.reputation, c.balance, c.transfer_budget
           FROM clubs c LEFT JOIN club_personalities cp ON cp.club_id = c.id
           WHERE cp.club_id IS NULL"""
    )
    if not missing:
        return 0
    rows = []
    for c in missing:
        h = int(hashlib.sha256(c["id"].encode("utf-8")).hexdigest()[:8], 16)
        r = random.Random(h)
        rep = int(c.get("reputation") or 70)
        amb = min(0.95, max(0.25, rep / 100.0 + r.uniform(-0.12, 0.12)))
        rows.append((
            c["id"],
            round(r.uniform(0.2, 0.85), 3),          # risk_tolerance
            round(r.uniform(0.2, 0.90), 3),          # youth_preference
            round(r.uniform(21.5, 27.5), 1),         # recruitment_age_pref
            round(r.uniform(0.25, 0.88), 3),         # transfer_aggressiveness
            round(r.uniform(0.30, 0.90), 3),         # wage_discipline
            round(r.uniform(0.25, 0.85), 3),         # tactical_conservatism
            round(r.uniform(0.25, 0.88), 3),         # managerial_patience
            round(r.uniform(0.30, 0.90), 3),         # development_philosophy
            round(r.uniform(0.25, 0.85), 3),         # domestic_pref
            round(r.uniform(0.25, 0.85), 3),         # intl_pref
            round(amb, 3),                           # short_term_ambition
            round(min(0.95, max(0.30, amb + r.uniform(-0.15, 0.15))), 3),  # long_term_ambition
            sim_date,
        ))
    with db.transaction():
        db.executemany(
            """INSERT OR IGNORE INTO club_personalities
               (club_id, risk_tolerance, youth_preference, recruitment_age_pref, transfer_aggressiveness,
                wage_discipline, tactical_conservatism, managerial_patience, development_philosophy,
                domestic_pref, intl_pref, short_term_ambition, long_term_ambition, updated_date)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            rows,
        )
    return len(rows)
