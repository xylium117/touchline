"""Scouting Engine — assignments, knowledge/confidence, shortlists, and player discovery."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import EventBus
from core.rng import CareerRNG
from engines.base import SimulationEngine


class ScoutingEngine(SimulationEngine):
    name = "scouting"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def create_assignment(
        self,
        club_id: str,
        scout_id: str,
        scope: str,
        target: str,
        sim_date: str,
    ) -> Dict[str, Any]:
        aid = f"sct_{uuid.uuid4().hex[:10]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO scouting_assignments
                   (id, club_id, scout_id, scope, target, progress, confidence, knowledge, status, started_date, report_json)
                   VALUES (?, ?, ?, ?, ?, 10.0, 20.0, 15.0, 'active', ?, '{}')""",
                (aid, club_id, scout_id, scope, target, sim_date),
            )
        return self.db.fetch_one("SELECT * FROM scouting_assignments WHERE id = ?", (aid,))

    def process_daily_scouting(self, sim_date: str) -> Dict[str, Any]:
        assignments = self.db.fetch_all("SELECT * FROM scouting_assignments WHERE status = 'active'")
        completed = 0
        for a in assignments:
            scout = self.db.fetch_one("SELECT attributes_json FROM staff WHERE id = ?", (a["scout_id"],))
            attrs = json.loads(scout["attributes_json"]) if scout and scout.get("attributes_json") else {}
            jpa = int(attrs.get("judgingAbility", 12))
            step = 8.0 + (jpa / 20.0) * 10.0
            new_prog = min(100.0, float(a["progress"]) + step)
            new_conf = min(99.0, 30.0 + (new_prog * 0.65) * (jpa / 16.0))
            status = "completed" if new_prog >= 100.0 else "active"
            report = self._build_report(a["scope"], a["target"]) if status == "completed" else json.loads(a.get("report_json") or "{}")
            with self.db.transaction():
                self.db.execute(
                    "UPDATE scouting_assignments SET progress = ?, confidence = ?, knowledge = ?, status = ?, report_json = ? WHERE id = ?",
                    (new_prog, round(new_conf, 1), round(new_prog, 1), status, json.dumps(report), a["id"]),
                )
            if status == "completed":
                completed += 1
        return {"processed": len(assignments), "completed": completed}

    def _build_report(self, scope: str, target: str) -> Dict[str, Any]:
        if scope == "player":
            p = self.db.fetch_one("SELECT id, full_name, position, age, overall, potential, value FROM players WHERE id = ? OR full_name LIKE ?", (target, f"%{target}%"))
            if p:
                return {"recommended": p["overall"] >= 72, "player": p}
        # Support structured JSON demands (position, maxAge, minOvr, maxValue, nationality)
        if scope == "demands":
            try:
                d = json.loads(target) if isinstance(target, str) and target.strip().startswith("{") else {}
            except Exception:
                d = {}
            where = ["retired = 0"]
            params: List[Any] = []
            if d.get("position") and d["position"] != "all":
                where.append("position = ?")
                params.append(d["position"])
            if d.get("maxAge"):
                where.append("age <= ?")
                params.append(int(d["maxAge"]))
            if d.get("minOvr"):
                where.append("overall >= ?")
                params.append(int(d["minOvr"]))
            if d.get("maxValue"):
                where.append("value <= ?")
                params.append(int(d["maxValue"]))
            if d.get("nationality"):
                where.append("nationality LIKE ?")
                params.append(f"%{d['nationality']}%")
            sql = f"SELECT id, full_name, nationality, position, age, overall, potential, value FROM players WHERE {' AND '.join(where)} ORDER BY potential DESC, overall DESC LIMIT 12"
            players = self.db.fetch_all(sql, tuple(params))
            return {"candidates": players, "demands": d, "summary": f"Scout network found {len(players)} matching players"}

        players = self.db.fetch_all(
            "SELECT id, full_name, nationality, position, age, overall, potential, value FROM players WHERE retired = 0 AND (nationality LIKE ? OR position = ?) ORDER BY overall DESC LIMIT 8",
            (f"%{target}%", target),
        )
        return {"candidates": players, "summary": f"Found {len(players)} notable targets for {target}"}

    def add_to_shortlist(self, club_id: str, player_id: str, sim_date: str, priority: str = "medium", notes: str = "") -> Dict[str, Any]:
        with self.db.transaction():
            self.db.execute(
                "INSERT OR REPLACE INTO shortlist (club_id, player_id, priority, added_date, notes) VALUES (?, ?, ?, ?, ?)",
                (club_id, player_id, priority, sim_date, notes),
            )
        return {"club_id": club_id, "player_id": player_id, "priority": priority}

    def remove_from_shortlist(self, club_id: str, player_id: str) -> None:
        with self.db.transaction():
            self.db.execute("DELETE FROM shortlist WHERE club_id = ? AND player_id = ?", (club_id, player_id))
