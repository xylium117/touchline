"""Advanced Tactical Intelligence: state encoding, suitability, opponent analysis & recommendations."""

import json
from typing import Any, Dict, List, Optional
import numpy as np

from core.database import CareerDatabase
from intelligence.core.feature_store import FORMATION_LIST, FeatureStore


FORMATION_PROFILES = {
    "4-3-3": {"GK": 1, "DEF": 4, "MID": 3, "ATT": 3},
    "4-2-3-1": {"GK": 1, "DEF": 4, "MID": 5, "ATT": 1},
    "4-4-2": {"GK": 1, "DEF": 4, "MID": 4, "ATT": 2},
    "3-5-2": {"GK": 1, "DEF": 3, "MID": 5, "ATT": 2},
    "5-3-2": {"GK": 1, "DEF": 5, "MID": 3, "ATT": 2},
    "3-4-3": {"GK": 1, "DEF": 3, "MID": 4, "ATT": 3},
    "4-1-4-1": {"GK": 1, "DEF": 4, "MID": 5, "ATT": 1},
}


class TacticalIntelligenceEngine:
    """Connects directly to Touchline's existing tactics_json schema (IP/OP/transition/formation)."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.fs = FeatureStore(db)

    def evaluate_tactics(self, club_id: str, tactics: Optional[Dict[str, Any]] = None) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        if not club:
            raise ValueError(f"Club '{club_id}' not found")
        tac = tactics or json.loads(club.get("tactics_json") or "{}")
        form = tac.get("formation", "4-3-3")
        t_vec = self.fs.extract_tactical_state_vector(tac)

        squad = self.db.fetch_all(
            "SELECT position, overall, attributes_json FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 22",
            (club_id,),
        )
        req = FORMATION_PROFILES.get(form, FORMATION_PROFILES["4-3-3"])
        have = {"GK": 0, "DEF": 0, "MID": 0, "ATT": 0}
        paces, stams = [], []
        for p in squad:
            pos = str(p["position"]).upper()
            if pos == "GK":
                have["GK"] += 1
            elif pos in ("CB", "LB", "RB", "LWB", "RWB"):
                have["DEF"] += 1
            elif pos in ("CDM", "CM", "LM", "RM", "CAM"):
                have["MID"] += 1
            else:
                have["ATT"] += 1
            attrs = json.loads(p.get("attributes_json") or "{}")
            paces.append(float(attrs.get("pace", p.get("overall", 68))))
            stams.append(float(attrs.get("physical", p.get("overall", 68))))

        coverage_ratios = [min(1.0, have[k] / max(1, req[k])) for k in ("GK", "DEF", "MID", "ATT")]
        formation_fit = sum(coverage_ratios) / 4.0

        avg_pace = float(np.mean(paces)) if paces else 70.0
        avg_phys = float(np.mean(stams)) if stams else 70.0
        pressing = float(t_vec[11])
        def_line = float(t_vec[12])
        tempo = float(t_vec[8])

        risks: List[str] = []
        strengths: List[str] = []
        coherence = 0.88
        if pressing >= 0.75 and avg_phys < 68.0:
            coherence -= 0.16
            risks.append("High pressing intensity exceeds squad physical stamina baseline (fatigue & late-goal risk).")
        if def_line >= 0.75 and avg_pace < 68.0:
            coherence -= 0.15
            risks.append("High defensive line exposes slow recovery pace against balls in behind.")
        if formation_fit < 0.85:
            coherence -= 0.12
            risks.append(f"Squad lacks natural positional depth for {form}.")
        if not risks:
            strengths.append(f"Squad physical profile aligns cleanly with {form} and current pressing/tempo balance.")
        if tempo >= 0.65 and avg_pace >= 72.0:
            strengths.append("Squad pace supports rapid vertical transitions.")

        suitability = round(max(35.0, min(98.0, (formation_fit * 0.5 + coherence * 0.5) * 100.0)), 1)
        return {
            "clubId": club_id,
            "formation": form,
            "suitabilityScore": suitability,
            "formationFit": round(formation_fit * 100.0, 1),
            "coherenceScore": round(coherence * 100.0, 1),
            "confidence": 0.82,
            "strengths": strengths,
            "weaknesses": risks,
            "tacticalVectorDim": int(len(t_vec)),
        }

    def analyze_opponent(self, opponent_club_id: str) -> Dict[str, Any]:
        opp = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (opponent_club_id,))
        if not opp:
            raise ValueError(f"Opponent club '{opponent_club_id}' not found")
        tac = json.loads(opp.get("tactics_json") or "{}")
        matches = self.db.fetch_all(
            """SELECT home_club_id, away_club_id, home_score, away_score, home_xg, away_xg, home_possession, away_possession
               FROM matches WHERE home_club_id = ? OR away_club_id = ? ORDER BY rowid DESC LIMIT 10""",
            (opponent_club_id, opponent_club_id),
        )
        n = max(1, len(matches))
        avg_ga = sum(int(m["away_score"] if m["home_club_id"] == opponent_club_id else m["home_score"]) for m in matches) / n if matches else 1.2
        avg_poss = sum(float(m["home_possession"] if m["home_club_id"] == opponent_club_id else m["away_possession"]) for m in matches) / n if matches else 50.0
        weak_zones: List[str] = []
        if avg_ga >= 1.5:
            weak_zones.append("High xGA / central box concession vulnerability")
        if avg_poss >= 56.0:
            weak_zones.append("Space behind fullbacks during high-possession build-up")
        if not weak_zones:
            weak_zones.append("Compact mid-block; patient wide overloads recommended")

        return {
            "opponentId": opponent_club_id,
            "opponentName": opp["name"],
            "observedMatches": len(matches),
            "preferredFormation": tac.get("formation", "4-3-3"),
            "avgPossession": round(avg_poss, 1),
            "avgGoalsConceded": round(avg_ga, 2),
            "weakZones": weak_zones,
            "labelType": "historical_observation" if matches else "baseline_prior",
        }

    def recommend_tactics(self, club_id: str, opponent_club_id: Optional[str] = None) -> Dict[str, Any]:
        """Generate reviewable, schema-compatible tactical recommendations (never mutates silently)."""
        eval_cur = self.evaluate_tactics(club_id)
        opp_info = self.analyze_opponent(opponent_club_id) if opponent_club_id else None

        squad = self.db.fetch_all("SELECT position, overall FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 18", (club_id,))
        best_form = eval_cur["formation"]
        best_score = eval_cur["suitabilityScore"]
        for cand_form in ("4-3-3", "4-2-3-1", "3-5-2", "4-4-2"):
            ev = self.evaluate_tactics(club_id, {"formation": cand_form})
            if ev["suitabilityScore"] > best_score + 2.0:
                best_form = cand_form
                best_score = ev["suitabilityScore"]

        recommended_patch: Dict[str, Any] = {
            "formation": best_form,
            "teamInstructions": {
                "mentality": "positive" if (opp_info and opp_info["avgGoalsConceded"] >= 1.4) else "balanced",
                "tempo": "fast" if (opp_info and opp_info["avgPossession"] >= 55.0) else "normal",
                "width": "wide" if (opp_info and opp_info["avgPossession"] >= 55.0) else "normal",
            },
            "op": {
                "pressingIntensity": "balanced" if any("fatigue" in w.lower() for w in eval_cur["weaknesses"]) else "high",
                "defensiveLine": "normal" if any("pace" in w.lower() for w in eval_cur["weaknesses"]) else "high",
            },
        }
        reasons = [
            f"Best squad positional fit is {best_form} ({best_score}/100 suitability).",
        ]
        if opp_info:
            reasons.append(f"Adjusted for {opp_info['opponentName']} (avg poss {opp_info['avgPossession']}%, conceded {opp_info['avgGoalsConceded']}/match).")

        return {
            "clubId": club_id,
            "opponentId": opponent_club_id,
            "currentSuitability": eval_cur["suitabilityScore"],
            "recommendedPatch": recommended_patch,
            "reasons": reasons,
            "risks": eval_cur["weaknesses"],
            "confidence": 0.80,
            "labelType": "advisory_recommendation",
        }
