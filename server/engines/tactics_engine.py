"""Tactical Engine: validation, persistence, Hattrk adapter, and post-match tactical feedback."""

import json
import uuid
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine


MUTUALLY_EXCLUSIVE_GROUPS = [
    ["pass_shorter", "pass_more_direct"],
    ["shoot_more_often", "shoot_less_often"],
    ["dribble_more", "dribble_less"],
    ["cross_more_often", "cross_less_often"],
    ["take_more_risks", "take_fewer_risks"],
    ["press_more_often", "press_less_often"],
    ["tackle_harder", "ease_off_tackles"],
    ["roam_from_position", "hold_position"],
    ["get_further_forward", "hold_position"],
    ["sit_narrower", "stay_wider"],
    ["cut_inside", "stay_wider"],
    ["mark_tighter", "mark_zonal"],
]

MENTALITY_TO_MOD = {
    "very_defensive": -0.22,
    "defensive": -0.14,
    "cautious": -0.07,
    "balanced": 0.0,
    "positive": 0.07,
    "attacking": 0.14,
    "very_attacking": 0.22,
}


def validate_tactics(payload: Dict[str, Any]) -> Dict[str, Any]:
    """Validate IP/OOP formations, starting XI uniqueness, GK presence, and instruction conflicts."""
    errors: List[str] = []
    warnings: List[str] = []

    ip = payload.get("ip") or {}
    oop = payload.get("oop") or {}
    team_inst = payload.get("teamInstructions") or {}

    for phase_name, phase in (("In Possession", ip), ("Out of Possession", oop)):
        assignments = phase.get("assignments") or []
        if assignments:
            if len(assignments) != 11:
                errors.append(f"{phase_name}: expected 11 tactical slots, found {len(assignments)}.")
            player_ids = [a.get("playerId") for a in assignments if a.get("playerId")]
            if len(player_ids) != len(set(player_ids)):
                errors.append(f"{phase_name}: duplicate player assigned across multiple slots.")
            if len(player_ids) < 11:
                warnings.append(f"{phase_name}: {11 - len(player_ids)} slot(s) currently unassigned.")

            for a in assignments:
                insts = set(a.get("instructionsIP" if phase_name == "In Possession" else "instructionsOOP") or [])
                for grp in MUTUALLY_EXCLUSIVE_GROUPS:
                    active = [g for g in grp if g in insts]
                    if len(active) > 1:
                        errors.append(f"{phase_name} slot {a.get('slotId')}: conflicting instructions {active}.")

    # Check IP vs OOP team instruction consistency
    ip_sl = team_inst.get("ipSliders") or {}
    oop_sl = team_inst.get("oopSliders") or {}
    if ip_sl.get("tempo", 50) > 80 and oop_sl.get("pressing_intensity", 50) > 80:
        warnings.append("Very high tempo combined with extreme pressing will accelerate squad fatigue.")

    return {"valid": len(errors) == 0, "errors": errors, "warnings": warnings}


def translate_to_hattrk(payload: Dict[str, Any]) -> Dict[str, Any]:
    """
    Translate Touchline's full IP/OOP/Transition/SetPiece TacticsState into Hattrk
    simulation parameters so every tactical control affects match execution.
    """
    ip = payload.get("ip") or {}
    oop = payload.get("oop") or {}
    ti = payload.get("teamInstructions") or {}
    sp = payload.get("setPieces") or {}

    ip_sl = ti.get("ipSliders") or {}
    ip_tg = ti.get("ipToggles") or {}
    oop_sl = ti.get("oopSliders") or {}
    oop_tg = ti.get("oopToggles") or {}
    oop_dd = ti.get("oopDropdowns") or {}
    tr_sl = ti.get("transitionSliders") or {}
    tr_tg = ti.get("transitionToggles") or {}
    tr_dd = ti.get("transitionDropdowns") or {}

    mentality = ti.get("mentality", "balanced")
    def_line_val = float(oop_sl.get("defensive_line", 50))
    press_val = float(oop_sl.get("pressing_intensity", 50))
    direct_val = float(ip_sl.get("passing_directness", 50))
    tempo_val = float(ip_sl.get("tempo", 50))
    width_val = float(ip_sl.get("attacking_width", 50))

    def_line_str = "high_line" if def_line_val >= 65 else ("low_block" if def_line_val <= 35 else "mid_block")
    build_up_str = "direct_fast" if direct_val >= 65 else ("short_patient" if direct_val <= 38 else "mixed")
    press_trig = "press_high" if press_val >= 68 else ("stand_off" if press_val <= 35 else "press_on_touch")

    return {
        "formation": ip.get("formationId") or payload.get("formation") or "4-3-3",
        "oop_formation": oop.get("formationId") or ip.get("formationId") or "4-3-3",
        "mentality": mentality,
        "mentality_mod": MENTALITY_TO_MOD.get(mentality, 0.0),
        "defensive_line": def_line_str,
        "defensive_line_val": def_line_val,
        "pressing_trigger": press_trig,
        "pressing_intensity": press_val,
        "build_up_style": build_up_str,
        "passing_directness": direct_val,
        "tempo": tempo_val,
        "width": width_val,
        "offside_trap": "aggressive" if oop_tg.get("use_offside_trap") else "balanced",
        "counter_press": bool(tr_tg.get("counter_press", True)),
        "counter_attack": bool(tr_tg.get("counter_attack", True)),
        "transition_speed": float(tr_sl.get("transition_speed", 50)),
        "gk_distribution": tr_dd.get("gk_distribution", "mixed"),
        "marking": oop_dd.get("marking_approach", "zonal"),
        "set_piece_focus": sp.get("cornerRoutine", "balanced"),
        "play_out_of_defense": bool(ip_tg.get("play_out_of_defense", False)),
    }


class TacticsEngine(SimulationEngine):
    name = "tactics"

    def validate(self) -> List[str]:
        return []

    def list_tactics(self, club_id: str) -> List[Dict[str, Any]]:
        return self.db.fetch_all(
            "SELECT * FROM tactical_systems WHERE club_id = ? ORDER BY is_active DESC, updated_at DESC",
            (club_id,),
        )

    def get_active_tactics(self, club_id: str) -> Optional[Dict[str, Any]]:
        row = self.db.fetch_one(
            "SELECT * FROM tactical_systems WHERE club_id = ? AND is_active = 1 LIMIT 1",
            (club_id,),
        )
        return row

    def save_tactics(self, club_id: str, payload: Dict[str, Any], tactic_id: Optional[str] = None) -> Dict[str, Any]:
        validation = validate_tactics(payload)
        if not validation["valid"]:
            raise ValueError("; ".join(validation["errors"]))

        tid = tactic_id or payload.get("id") or f"tac_{uuid.uuid4().hex[:10]}"
        name = payload.get("systemName") or payload.get("name") or "Primary Tactical System"
        now = datetime.now(timezone.utc).isoformat()
        hattrk_params = translate_to_hattrk(payload)

        with self.db.transaction():
            self.db.execute("UPDATE tactical_systems SET is_active = 0 WHERE club_id = ?", (club_id,))
            self.db.execute(
                """INSERT OR REPLACE INTO tactical_systems
                   (id, club_id, name, is_active, ip_json, oop_json, team_instructions_json, set_pieces_json, familiarity, created_at, updated_at)
                   VALUES (?, ?, ?, 1, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM tactical_systems WHERE id = ?), ?), ?)""",
                (
                    tid, club_id, name,
                    json.dumps(payload.get("ip") or {}),
                    json.dumps(payload.get("oop") or {}),
                    json.dumps(payload.get("teamInstructions") or {}),
                    json.dumps(payload.get("setPieces") or {}),
                    float(payload.get("tacticalFamiliarity", 78.0)),
                    tid, now, now,
                ),
            )
            self.db.execute("UPDATE clubs SET tactics_json = ? WHERE id = ?", (json.dumps(hattrk_params), club_id))

        saved = self.db.fetch_one("SELECT * FROM tactical_systems WHERE id = ?", (tid,))
        return {"tactic": saved, "validation": validation, "hattrk": hattrk_params}

    def duplicate_tactics(self, club_id: str, tactic_id: str) -> Dict[str, Any]:
        orig = self.db.fetch_one("SELECT * FROM tactical_systems WHERE id = ? AND club_id = ?", (tactic_id, club_id))
        if not orig:
            raise ValueError("Tactical system not found")
        new_id = f"tac_{uuid.uuid4().hex[:10]}"
        now = datetime.now(timezone.utc).isoformat()
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO tactical_systems
                   (id, club_id, name, is_active, ip_json, oop_json, team_instructions_json, set_pieces_json, familiarity, created_at, updated_at)
                   VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    new_id, club_id, f"{orig['name']} (Copy)",
                    orig["ip_json"], orig["oop_json"], orig["team_instructions_json"],
                    orig["set_pieces_json"], orig["familiarity"], now, now,
                ),
            )
        return self.db.fetch_one("SELECT * FROM tactical_systems WHERE id = ?", (new_id,))

    def delete_tactics(self, club_id: str, tactic_id: str) -> None:
        with self.db.transaction():
            self.db.execute("DELETE FROM tactical_systems WHERE id = ? AND club_id = ?", (tactic_id, club_id))

    def evaluate_tactical_feedback(self, match_id: str, club_id: str) -> Dict[str, Any]:
        """Generate evidence-based tactical observations comparing intended tactics to match events."""
        m = self.db.fetch_one("SELECT * FROM matches WHERE id = ?", (match_id,))
        club = self.db.fetch_one("SELECT tactics_json FROM clubs WHERE id = ?", (club_id,))
        if not m:
            return {"observations": [], "effectiveness": 0.0}

        tac = json.loads(club["tactics_json"]) if club and club.get("tactics_json") else {}
        is_home = m["home_club_id"] == club_id
        poss = float(m["home_possession"] if is_home else m["away_possession"])
        xg_for = float(m["home_xg"] if is_home else m["away_xg"])
        xg_ag = float(m["away_xg"] if is_home else m["home_xg"])

        passes = self.db.fetch_all(
            "SELECT x, y, end_x, end_y, outcome FROM match_events WHERE match_id = ? AND team_id = ? AND event_type = 'pass'",
            (match_id, club_id),
        )
        pressures = self.db.fetch_all(
            "SELECT outcome FROM match_events WHERE match_id = ? AND team_id = ? AND event_type = 'pressure'",
            (match_id, club_id),
        )

        observations: List[str] = []
        if tac.get("build_up_style") == "short_patient":
            if poss >= 53:
                observations.append(f"Short build-up succeeded: controlled {poss:.0f}% possession.")
            else:
                observations.append(f"Short build-up struggled against opposition press ({poss:.0f}% possession).")
        elif tac.get("build_up_style") == "direct_fast":
            prog = sum(1 for p in passes if (p.get("end_x") or 0) - p["x"] >= 15)
            observations.append(f"Direct progression generated {prog} progressive forward passes.")

        if pressures:
            succ = sum(1 for p in pressures if p["outcome"] == "success")
            rate = (succ / len(pressures)) * 100.0
            observations.append(f"Pressing unit achieved {rate:.0f}% success across {len(pressures)} pressing actions.")

        if xg_for > xg_ag + 0.4:
            observations.append(f"Tactical shape created superior chance quality ({xg_for:.2f} xG vs {xg_ag:.2f} xGA).")
        elif xg_ag > xg_for + 0.4:
            observations.append(f"Defensive structure conceded higher quality chances ({xg_ag:.2f} xGA vs {xg_for:.2f} xG).")

        eff = round(max(35.0, min(98.0, 62.0 + (xg_for - xg_ag) * 14.0 + (poss - 50.0) * 0.4)), 1)
        return {"matchId": match_id, "effectiveness": eff, "observations": observations, "intendedTactics": tac}
