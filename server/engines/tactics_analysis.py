"""Tactical Analysis Engine — evaluates formations, instructions, and opposition matchups."""

import json
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import EventBus
from engines.base import SimulationEngine


class TacticalAnalysisEngine(SimulationEngine):
    name = "tactical_analysis"

    def validate(self) -> List[str]:
        return []

    def analyze_club_tactics(self, club_id: str, opponent_id: str | None = None) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        if not club:
            raise ValueError("Club not found")
        tactics = json.loads(club.get("tactics_json") or "{}")
        formation = tactics.get("formation", "4-3-3")
        mentality = tactics.get("mentality", "Balanced")
        pressing = tactics.get("pressing", "Medium")

        squad = self.db.fetch_all(
            "SELECT position, overall, condition FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 18",
            (club_id,),
        )
        avg_ovr = sum(p["overall"] for p in squad) / max(1, len(squad))
        avg_cond = sum(p["condition"] for p in squad) / max(1, len(squad))

        attack_score = round(avg_ovr * (1.06 if mentality in ("Attacking", "Positive") else 0.98), 1)
        defense_score = round(avg_ovr * (1.06 if mentality in ("Defensive", "Cautious") else 0.99), 1)
        pressing_sustainability = round(avg_cond * (0.85 if pressing == "High" else 1.0), 1)

        matchup_notes = [f"Formation {formation} with {mentality} mentality."]
        if opponent_id:
            opp = self.db.fetch_one("SELECT name, elo, tactics_json FROM clubs WHERE id = ?", (opponent_id,))
            if opp:
                opp_tac = json.loads(opp.get("tactics_json") or "{}")
                matchup_notes.append(
                    f"Opponent {opp['name']} favors {opp_tac.get('formation', '4-3-3')} ({opp_tac.get('mentality', 'Balanced')})."
                )

        return {
            "clubId": club_id,
            "formation": formation,
            "mentality": mentality,
            "pressing": pressing,
            "attackRating": attack_score,
            "defenseRating": defense_score,
            "pressingSustainability": pressing_sustainability,
            "notes": matchup_notes,
        }
