"""Domains 5, 6, 7: Defensive, Pressing, Goalkeeping & Physical Statistics."""

from typing import Any, Dict, List, Optional
from analytics.advanced_models import compute_ppda, compute_psxg


def compute_defensive_gk_physical(
    events: List[Dict[str, Any]],
    player_stats_rows: List[Dict[str, Any]],
    entity_team_id: Optional[str] = None,
    minutes_played: int = 90,
) -> Dict[str, Any]:
    per90 = 90.0 / max(1, minutes_played)
    team_ev = [e for e in events if not entity_team_id or e["team_id"] == entity_team_id]
    opp_ev = [e for e in events if entity_team_id and e["team_id"] != entity_team_id]

    tackles = [e for e in team_ev if e["event_type"] == "tackle"]
    tk_won = sum(1 for t in tackles if t["outcome"] == "success")
    interceptions = sum(1 for e in team_ev if e["event_type"] == "interception")
    blocks = sum(1 for e in team_ev if e["event_type"] == "block")
    clearances = sum(1 for e in team_ev if e["event_type"] == "clearance")
    aerials = [e for e in team_ev if e["event_type"] == "aerial_duel"]
    aer_won = sum(1 for a in aerials if a["outcome"] == "success")
    recoveries = [e for e in team_ev if e["event_type"] == "recovery"]
    rec_5s = sum(1 for r in recoveries if r.get("subtype") == "within_5s")
    high_rec = sum(1 for r in recoveries if r["x"] >= 52.5)
    pressures = [e for e in team_ev if e["event_type"] == "pressure"]
    press_succ = sum(1 for p in pressures if p["outcome"] == "success")

    opp_passes_att60 = sum(1 for e in opp_ev if e["event_type"] == "pass" and e["x"] <= 63.0)
    team_def_att60 = sum(1 for e in team_ev if e["event_type"] in ("tackle", "interception", "pressure") and e["x"] >= 42.0)

    # Goalkeeper
    saves = sum(int(r.get("saves") or 0) for r in player_stats_rows)
    gc = sum(int(r.get("goals_conceded") or 0) for r in player_stats_rows)
    psxg_faced = round(sum(compute_psxg(e["xg"], e["outcome"]) for e in opp_ev if e["event_type"] == "shot"), 2)

    # Physical
    dist_km = round(sum(float(r.get("distance_km") or 0.0) for r in player_stats_rows), 2)

    return {
        "defensive": {
            "tacklesAttempted": len(tackles),
            "tacklesWon": tk_won,
            "tacklesLost": len(tackles) - tk_won,
            "tackleSuccessPct": round((tk_won / max(1, len(tackles))) * 100, 1),
            "tacklesPer90": round(len(tackles) * per90, 2),
            "slidingTackles": sum(1 for t in tackles if t.get("subtype") == "sliding"),
            "interceptions": interceptions,
            "interceptionsPer90": round(interceptions * per90, 2),
            "blocks": blocks,
            "clearances": clearances,
            "recoveries": len(recoveries),
            "highRecoveries": high_rec,
            "aerialDuels": len(aerials),
            "aerialDuelsWon": aer_won,
            "aerialDuelPct": round((aer_won / max(1, len(aerials))) * 100, 1),
            "defensiveActions": len(tackles) + interceptions + blocks + clearances,
        },
        "pressing": {
            "pressures": len(pressures),
            "pressuresPer90": round(len(pressures) * per90, 2),
            "successfulPressures": press_succ,
            "pressureSuccessRate": round((press_succ / max(1, len(pressures))) * 100, 1),
            "recoveriesWithin5s": rec_5s,
            "ppda": compute_ppda(opp_passes_att60, team_def_att60),
        },
        "goalkeeping": {
            "saves": saves,
            "savesPer90": round(saves * per90, 2),
            "goalsConceded": gc,
            "savePct": round((saves / max(1, saves + gc)) * 100, 1),
            "psxgFaced": psxg_faced,
            "goalsPrevented": round(psxg_faced - gc, 2),
        },
        "physical": {
            "totalDistanceKm": dist_km,
            "distancePer90Km": round(dist_km * per90, 2),
            "highIntensityKm": round(dist_km * 0.24, 2),
            "sprintKm": round(dist_km * 0.08, 2),
            "estimatedSprints": int(dist_km * 14),
            "minutesPlayed": minutes_played,
        },
    }
