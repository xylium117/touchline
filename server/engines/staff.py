"""Staff & Coaching Engine — multi-role staff, club-scaled backroom teams, and gameplay impact."""

import json
import uuid
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine
from engines.contracts import ContractEngine

ROLE_CAPABILITIES: Dict[str, List[str]] = {
    "assistant": ["assistant", "coach", "analyst"],
    "coach": ["coach", "assistant", "youth"],
    "gk_coach": ["gk_coach", "coach"],
    "fitness": ["fitness", "medical", "coach"],
    "medical": ["medical", "fitness"],
    "scout": ["scout", "chief_scout", "analyst"],
    "chief_scout": ["chief_scout", "scout", "analyst"],
    "analyst": ["analyst", "scout", "coach"],
    "youth": ["youth", "coach", "scout"],
}

STAFF_FIRST_NAMES = [
    "Marco", "David", "Carlos", "Thomas", "Antoine", "Matteo", "Paulo", "Sven",
    "Kieran", "Yuki", "Rafael", "Lukas", "Henrik", "Nabil", "Diego", "Stuart",
]
STAFF_LAST_NAMES = [
    "Mendes", "Clarke", "Moreno", "Weber", "Laurent", "Conti", "Almeida", "Berg",
    "O'Connor", "Sato", "Ramos", "Keller", "Lindholm", "Benali", "Navarro", "Reid",
]


def _enrich_staff(row: Dict[str, Any]) -> Dict[str, Any]:
    out = dict(row)
    role = out.get("role") or "coach"
    attrs = json.loads(out.get("attributes_json") or "{}") if isinstance(out.get("attributes_json"), str) else (out.get("attributes_json") or {})
    rep = int(out.get("reputation") or 65)
    base = max(6, min(20, int(round(rep / 5.0))))
    attrs.setdefault("coaching", base if role in ("assistant", "coach", "gk_coach", "youth") else max(5, base - 4))
    attrs.setdefault("scouting", base if role in ("scout", "chief_scout", "analyst") else max(5, base - 4))
    attrs.setdefault("medical", base if role in ("medical", "fitness") else max(5, base - 5))
    attrs.setdefault("judgingAbility", attrs["scouting"])
    out["attributes"] = attrs
    out["capable_roles"] = ROLE_CAPABILITIES.get(role, [role])
    return out


class StaffEngine(SimulationEngine):
    name = "staff"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, contracts: ContractEngine):
        super().__init__(db, event_bus)
        self.contracts = contracts

    def validate(self) -> List[str]:
        return []

    def ensure_club_staff(self, club_id: str) -> None:
        """Guarantee every club has a realistic reputation-scaled backroom team."""
        existing = self.db.fetch_all("SELECT id FROM staff WHERE club_id = ?", (club_id,))
        if len(existing) >= 4:
            return
        club = self.db.fetch_one("SELECT reputation, nation FROM clubs WHERE id = ?", (club_id,))
        rep = int(club["reputation"]) if club else 68
        nation = (club["nation"] if club else None) or "England"
        # Bigger clubs have larger, higher-rated backroom teams
        if rep >= 82:
            roles = ["assistant", "coach", "coach", "gk_coach", "fitness", "medical", "chief_scout", "scout", "analyst", "youth"]
        elif rep >= 72:
            roles = ["assistant", "coach", "gk_coach", "fitness", "medical", "scout", "youth"]
        else:
            roles = ["assistant", "coach", "fitness", "medical", "scout"]

        rows = []
        seed_num = sum(ord(c) for c in club_id)
        for idx, role in enumerate(roles):
            sid = f"stf_{club_id[:8]}_{role}_{idx}_{uuid.uuid4().hex[:4]}"
            fn = STAFF_FIRST_NAMES[(seed_num + idx * 3) % len(STAFF_FIRST_NAMES)]
            ln = STAFF_LAST_NAMES[(seed_num + idx * 5) % len(STAFF_LAST_NAMES)]
            s_rep = max(45, min(95, rep + ((idx * 7) % 11) - 5))
            wage = max(2_500, int((s_rep / 50.0) ** 3 * 4_000))
            base = max(6, min(20, int(round(s_rep / 5.0))))
            attrs = {
                "coaching": base if role in ("assistant", "coach", "gk_coach", "youth") else max(6, base - 4),
                "scouting": base if role in ("scout", "chief_scout", "analyst") else max(6, base - 4),
                "medical": base if role in ("medical", "fitness") else max(6, base - 5),
                "judgingAbility": base if role in ("scout", "chief_scout", "analyst") else max(6, base - 4),
            }
            rows.append((
                sid, None, fn, ln, f"{fn} {ln}", role, nation, 34 + (idx * 4) % 24,
                club_id, wage, "2027-06-30", s_rep, role, json.dumps(attrs),
            ))
        with self.db.transaction():
            self.db.executemany(
                """INSERT OR IGNORE INTO staff
                   (id, uid, first_name, last_name, full_name, role, nationality, age,
                    club_id, wage, contract_until, reputation, assignment, attributes_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                rows,
            )

    def get_club_staff_ratings(self, club_id: str) -> Dict[str, Any]:
        """Aggregate club staff impact across Coaching, Scouting, and Medical departments."""
        staff = self.get_club_staff(club_id)
        if not staff:
            return {"coaching": 50, "scouting": 50, "medical": 50, "count": 0}
        c_vals = [s["attributes"]["coaching"] for s in staff if s["role"] in ("assistant", "coach", "gk_coach", "youth")]
        s_vals = [s["attributes"]["scouting"] for s in staff if s["role"] in ("scout", "chief_scout", "analyst")]
        m_vals = [s["attributes"]["medical"] for s in staff if s["role"] in ("medical", "fitness")]
        to_pct = lambda vals: int(round((sum(vals) / len(vals)) * 5)) if vals else 45
        return {
            "coaching": min(99, to_pct(c_vals)),
            "scouting": min(99, to_pct(s_vals)),
            "medical": min(99, to_pct(m_vals)),
            "count": len(staff),
        }

    def get_club_staff(self, club_id: str) -> List[Dict[str, Any]]:
        self.ensure_club_staff(club_id)
        rows = self.db.fetch_all(
            "SELECT * FROM staff WHERE club_id = ? ORDER BY reputation DESC",
            (club_id,),
        )
        return [_enrich_staff(r) for r in rows]

    def get_available_staff(self, role: Optional[str] = None, limit: int = 60) -> List[Dict[str, Any]]:
        rows = self.db.fetch_all(
            "SELECT * FROM staff WHERE club_id IS NULL ORDER BY reputation DESC LIMIT ?",
            (limit * 2,),
        )
        enriched = [_enrich_staff(r) for r in rows]
        if role and role != "all":
            enriched = [s for s in enriched if role == s["role"] or role in s["capable_roles"]]
        return enriched[:limit]

    def hire_staff(
        self,
        career_id: str,
        sim_date: str,
        staff_id: str,
        club_id: str,
        weekly_wage: int,
        years: int = 3,
        offered_role: Optional[str] = None,
    ) -> Dict[str, Any]:
        member = self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,))
        if not member:
            raise ValueError("Staff member not found")
        enriched = _enrich_staff(member)
        target_role = offered_role or member["role"]
        if offered_role and offered_role not in enriched["capable_roles"]:
            raise ValueError(f"{member['full_name']} cannot perform the '{offered_role}' role (capable: {', '.join(enriched['capable_roles'])})")
        min_wage = int(member.get("wage") or 8_000)
        if weekly_wage < int(min_wage * 0.85):
            raise ValueError(f"{member['full_name']} rejected the wage offer (expects at least {min_wage:,}/wk)")

        self.contracts.sign_contract(
            career_id=career_id,
            sim_date=sim_date,
            entity_type="staff",
            entity_id=staff_id,
            club_id=club_id,
            weekly_wage=weekly_wage,
            years=years,
        )
        with self.db.transaction():
            self.db.execute(
                "UPDATE staff SET role = ?, assignment = ? WHERE id = ?",
                (target_role, target_role, staff_id),
            )
        return _enrich_staff(self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,)))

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
        return _enrich_staff(self.db.fetch_one("SELECT * FROM staff WHERE id = ?", (staff_id,)))
