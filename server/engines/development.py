"""Player Development & Training Engine."""

import json
import uuid
from typing import Any, Dict, List, Optional

from core.balancing import BALANCING
from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


FOCUS_ATTRIBUTE_MAP = {
    "balanced": ["technical", "mental", "physical"],
    "attacking": ["shooting", "dribbling", "passing"],
    "defending": ["defending", "physicality", "mental"],
    "tactical": ["mental", "passing", "defending"],
    "physical": ["physical", "pace", "physicality"],
    "technical": ["technical", "dribbling", "passing"],
    "goalkeeping": ["goalkeeping", "mental"],
}


class PlayerDevelopmentEngine(SimulationEngine):
    name = "player_development"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def set_training_plan(
        self,
        club_id: str,
        focus: str,
        intensity: str,
        sim_date: str,
        player_id: Optional[str] = None,
    ) -> Dict[str, Any]:
        plan_id = f"tp_{club_id}_{player_id or 'team'}"
        with self.db.transaction():
            self.db.execute(
                """INSERT OR REPLACE INTO training_plans
                   (id, club_id, player_id, focus, intensity, schedule_json, updated_date)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (plan_id, club_id, player_id, focus, intensity, "{}", sim_date),
            )
        return {"id": plan_id, "club_id": club_id, "player_id": player_id, "focus": focus, "intensity": intensity}

    def process_weekly_development(self, career_id: str, sim_date: str, club_id: Optional[str] = None) -> Dict[str, Any]:
        """
        Advance weekly player progression & aging decline.
        Development is probabilistic and modulated by age, potential ceiling,
        training facility level, coaching staff quality, morale, and active injuries.
        """
        r = self.rng.stream("development", sim_date)

        # Gather club facility & coaching multipliers
        fac_rows = self.db.fetch_all("SELECT club_id, level FROM facilities WHERE facility_type = 'training'")
        fac_level = {row["club_id"]: int(row["level"]) for row in fac_rows}

        coach_rows = self.db.fetch_all(
            "SELECT club_id, AVG(reputation) as avg_rep FROM staff WHERE club_id IS NOT NULL AND role IN ('coach', 'assistant', 'fitness', 'gk_coach') GROUP BY club_id"
        )
        coach_rep = {row["club_id"]: float(row["avg_rep"] or 65.0) for row in coach_rows}

        plans = self.db.fetch_all("SELECT * FROM training_plans")
        team_plans = {p["club_id"]: p for p in plans if not p["player_id"]}
        player_plans = {p["player_id"]: p for p in plans if p["player_id"]}

        injured_ids = {
            row["player_id"]
            for row in self.db.fetch_all("SELECT player_id FROM injuries WHERE is_active = 1")
        }

        where = "WHERE retired = 0 AND club_id IS NOT NULL"
        params: tuple = ()
        if club_id:
            where += " AND club_id = ?"
            params = (club_id,)
        players = self.db.fetch_all(f"SELECT * FROM players {where}", params)

        progressed = 0
        declined = 0
        updates: List[tuple] = []
        history_rows: List[tuple] = []
        report_rows: List[tuple] = []

        sched_rows = self.db.fetch_all("SELECT club_id, AVG(workload) as avg_wl FROM training_schedules GROUP BY club_id")
        sched_mult_map = {row["club_id"]: float(row["avg_wl"] or 1.0) for row in sched_rows}

        for p in players:
            pid = p["id"]
            if pid in injured_ids:
                continue
            cid = p["club_id"]
            age = int(p["age"])
            ovr = int(p["overall"])
            pot = int(p["potential"])
            morale = int(p["morale"])

            pers = json.loads(p.get("personality_json") or "{}")
            prof = int(pers.get("professionalism", 12))
            prof_mult = 1.0 + ((prof - 12) / 20.0) * BALANCING.dev_professionalism_weight

            plan = player_plans.get(pid) or team_plans.get(cid) or {"focus": "balanced", "intensity": "medium"}
            intensity_mult = {
                "light": BALANCING.intensity_light_mult,
                "medium": BALANCING.intensity_medium_mult,
                "heavy": BALANCING.intensity_heavy_mult,
            }.get(plan["intensity"], 1.0)
            sched_mult = sched_mult_map.get(cid, 1.0)
            fac_mult = 0.7 + (fac_level.get(cid, 5) / 10.0) * 0.6
            staff_mult = 0.75 + (coach_rep.get(cid, 65.0) / 100.0) * 0.5
            morale_mult = 0.8 + (morale / 100.0) * 0.4

            delta = 0
            if age <= BALANCING.dev_peak_age_end and ovr < pot:
                gap = pot - ovr
                prob = min(
                    BALANCING.dev_max_weekly_prob,
                    BALANCING.dev_base_weekly_prob * (gap / 5.0) * intensity_mult * sched_mult * fac_mult * staff_mult * morale_mult * prof_mult,
                )
                if r.random() < prob:
                    delta = 1
            elif age >= BALANCING.dev_decline_age_start:
                decline_prob = min(
                    BALANCING.dev_decline_max_prob,
                    BALANCING.dev_decline_base_prob * (age - 30) * (1.15 - fac_mult * 0.2),
                )
                if r.random() < decline_prob:
                    delta = -1

            if delta != 0:
                new_ovr = max(40, min(99, ovr + delta))
                attrs = json.loads(p.get("attributes_json") or "{}")
                target_keys = FOCUS_ATTRIBUTE_MAP.get(plan["focus"], ["technical", "mental", "physical"])
                attr_deltas = {}
                for k in target_keys:
                    if k in attrs and isinstance(attrs[k], (int, float)):
                        attrs[k] = max(20, min(99, int(attrs[k]) + delta))
                        attr_deltas[k] = delta

                age_factor = max(0.35, 1.45 - max(0, age - 22) * 0.06)
                new_val = int(max(100_000, ((new_ovr / 65.0) ** BALANCING.valuation_ovr_exponent) * BALANCING.valuation_base_scalar * age_factor))
                updates.append((new_ovr, new_val, json.dumps(attrs), pid))
                history_rows.append((
                    f"prog_{uuid.uuid4().hex[:10]}", pid, sim_date, new_ovr, delta, json.dumps(attr_deltas)
                ))
                explanation = (
                    f"Improved +{delta} OVR under {plan['focus']} ({plan['intensity']}) training with professionalism {prof}/20."
                    if delta > 0
                    else f"Declined {delta} OVR due to natural aging at age {age}."
                )
                report_rows.append((
                    f"dr_{uuid.uuid4().hex[:10]}", pid, cid, sim_date, "weekly", ovr, new_ovr, explanation,
                    json.dumps({"facilityMult": round(fac_mult, 2), "staffMult": round(staff_mult, 2), "profMult": round(prof_mult, 2)}),
                ))
                if delta > 0:
                    progressed += 1
                else:
                    declined += 1

        if updates:
            with self.db.transaction():
                self.db.executemany(
                    "UPDATE players SET overall = ?, value = ?, attributes_json = ? WHERE id = ?",
                    updates,
                )
                self.db.executemany(
                    "INSERT INTO player_progression_history (id, player_id, date, overall, delta, attributes_delta_json) VALUES (?, ?, ?, ?, ?, ?)",
                    history_rows,
                )
                self.db.executemany(
                    "INSERT INTO development_reports (id, player_id, club_id, date, period, overall_before, overall_after, explanation, factors_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                    report_rows,
                )

        return {"progressed": progressed, "declined": declined, "evaluated": len(players)}
