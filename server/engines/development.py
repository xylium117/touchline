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

        med_rows = self.db.fetch_all(
            "SELECT club_id, AVG(reputation) as avg_rep FROM staff WHERE club_id IS NOT NULL AND role IN ('medical', 'fitness') GROUP BY club_id"
        )
        med_rep = {row["club_id"]: float(row["avg_rep"] or 65.0) for row in med_rows}

        condition_updates: List[tuple] = []

        for p in players:
            pid = p["id"]
            if pid in injured_ids:
                continue
            cid = p["club_id"]
            age = int(p["age"])
            ovr = int(p["overall"])
            pot = int(p["potential"])
            morale = int(p["morale"])
            cond = int(p.get("condition") or 90)
            sharp = int(p.get("sharpness") or 80)

            attrs = json.loads(p.get("attributes_json") or "{}")
            pers = json.loads(p.get("personality_json") or "{}")
            prof = int(pers.get("professionalism", 12))
            determination = int(pers.get("determination", attrs.get("mental", 65) // 5))
            work_rate = int(pers.get("work_rate", 12))
            mental_rating = float(attrs.get("mental", ovr))
            mental_mult = 0.65 + (mental_rating / 100.0) * 0.45 + ((prof + determination + work_rate - 36) / 60.0) * 0.35

            plan = player_plans.get(pid) or team_plans.get(cid) or {"focus": "balanced", "intensity": "medium"}
            intensity = plan.get("intensity", "medium")
            intensity_mult = {"light": 0.72, "medium": 1.0, "heavy": 1.28}.get(intensity, 1.0)
            sched_mult = sched_mult_map.get(cid, 1.0)
            fac_mult = 0.7 + (fac_level.get(cid, 5) / 10.0) * 0.55
            staff_mult = 0.70 + (coach_rep.get(cid, 65.0) / 100.0) * 0.60
            med_recovery = (med_rep.get(cid, 65.0) - 55.0) / 15.0  # bonus condition recovery from medical staff
            morale_mult = 0.8 + (morale / 100.0) * 0.35

            # Training workload directly affects fatigue (condition) & match sharpness
            cond_delta = {"light": 5, "medium": -1, "heavy": -6}.get(intensity, -1) + int(round(med_recovery))
            sharp_delta = {"light": -2, "medium": 2, "heavy": 5}.get(intensity, 2)
            new_cond = max(35, min(100, cond + cond_delta))
            new_sharp = max(40, min(100, sharp + sharp_delta))

            # Gradual XP accumulation (requires 100 XP for +1 OVR — never instant in 1 week)
            dev_xp = float(attrs.get("dev_xp", 0.0))
            delta = 0
            if age <= BALANCING.dev_peak_age_end and ovr < pot:
                gap = max(1, pot - ovr)
                age_curve = 1.25 if age <= 20 else (1.0 if age <= 24 else 0.55)
                fatigue_penalty = 0.65 if new_cond < 60 else 1.0
                weekly_xp = (
                    (4.5 + min(6.0, gap * 0.6))
                    * age_curve
                    * intensity_mult
                    * sched_mult
                    * fac_mult
                    * staff_mult
                    * morale_mult
                    * mental_mult
                    * fatigue_penalty
                    * (0.85 + r.random() * 0.3)
                )
                # Cap weekly XP so 1 week of training can never grant +1 OVR instantly
                dev_xp += min(18.0, weekly_xp)
                if dev_xp >= 100.0:
                    delta = 1
                    dev_xp -= 100.0
            elif age >= BALANCING.dev_decline_age_start:
                decline_xp = (age - 30) * 2.4 * (1.2 - fac_mult * 0.25) * (0.85 + r.random() * 0.3)
                dev_xp -= decline_xp
                if dev_xp <= -100.0:
                    delta = -1
                    dev_xp += 100.0

            attrs["dev_xp"] = round(dev_xp, 1)

            if delta != 0:
                new_ovr = max(40, min(99, ovr + delta))
                target_keys = FOCUS_ATTRIBUTE_MAP.get(plan["focus"], ["technical", "mental", "physical"])
                attr_deltas = {}
                for k in target_keys:
                    if k in attrs and isinstance(attrs[k], (int, float)):
                        attrs[k] = max(20, min(99, int(attrs[k]) + delta))
                        attr_deltas[k] = delta

                age_factor = max(0.35, 1.45 - max(0, age - 22) * 0.06)
                new_val = int(max(100_000, ((new_ovr / 65.0) ** BALANCING.valuation_ovr_exponent) * BALANCING.valuation_base_scalar * age_factor))
                updates.append((new_ovr, new_val, new_cond, new_sharp, json.dumps(attrs), pid))
                history_rows.append((
                    f"prog_{uuid.uuid4().hex[:10]}", pid, sim_date, new_ovr, delta, json.dumps(attr_deltas)
                ))
                explanation = (
                    f"Gradual +{delta} OVR milestone under {plan['focus']} ({intensity}) training — mental mult {mental_mult:.2f}x, coaching {coach_rep.get(cid, 65.0):.0f}."
                    if delta > 0
                    else f"Declined {delta} OVR due to aging at age {age}."
                )
                report_rows.append((
                    f"dr_{uuid.uuid4().hex[:10]}", pid, cid, sim_date, "weekly", ovr, new_ovr, explanation,
                    json.dumps({"facilityMult": round(fac_mult, 2), "staffMult": round(staff_mult, 2), "mentalMult": round(mental_mult, 2)}),
                ))
                if delta > 0:
                    progressed += 1
                else:
                    declined += 1
            else:
                condition_updates.append((new_cond, new_sharp, json.dumps(attrs), pid))

        if updates or condition_updates:
            with self.db.transaction():
                if updates:
                    self.db.executemany(
                        "UPDATE players SET overall = ?, value = ?, condition = ?, sharpness = ?, attributes_json = ? WHERE id = ?",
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
                if condition_updates:
                    self.db.executemany(
                        "UPDATE players SET condition = ?, sharpness = ?, attributes_json = ? WHERE id = ?",
                        condition_updates,
                    )

        return {"progressed": progressed, "declined": declined, "evaluated": len(players)}
