"""Domains 2, 3, 4: Attacking, Shooting, Chance Creation, Dribbling, Passing, Crossing & Possession."""

import json
import math
from typing import Any, Dict, List, Optional


def compute_attacking_passing_possession(
    events: List[Dict[str, Any]],
    player_stats_rows: List[Dict[str, Any]],
    entity_team_id: Optional[str] = None,
    minutes_played: int = 90,
) -> Dict[str, Any]:
    per90 = 90.0 / max(1, minutes_played)
    shots = [e for e in events if e["event_type"] == "shot" and (not entity_team_id or e["team_id"] == entity_team_id)]
    passes = [e for e in events if e["event_type"] == "pass" and (not entity_team_id or e["team_id"] == entity_team_id)]
    dribbles = [e for e in events if e["event_type"] == "dribble" and (not entity_team_id or e["team_id"] == entity_team_id)]
    carries = [e for e in events if e["event_type"] == "carry" and (not entity_team_id or e["team_id"] == entity_team_id)]

    # Shooting
    total_shots = len(shots)
    goals = sum(1 for s in shots if s["outcome"] == "goal")
    sot = sum(1 for s in shots if s["outcome"] in ("goal", "saved"))
    blocked = sum(1 for s in shots if s["outcome"] == "blocked")
    off_target = max(0, total_shots - sot - blocked)
    xg = round(sum(float(s["xg"]) for s in shots), 2)
    npxg = round(sum(float(s["xg"]) for s in shots if s.get("subtype") != "penalty"), 2)
    pen_xg = round(xg - npxg, 2)
    big_chances = sum(1 for s in shots if float(s["xg"]) >= 0.30)
    big_missed = sum(1 for s in shots if float(s["xg"]) >= 0.30 and s["outcome"] != "goal")
    inside_box = sum(1 for s in shots if s["x"] >= 88.5)
    six_yard = sum(1 for s in shots if s["x"] >= 99.5)
    outside_box = total_shots - inside_box
    headers = sum(1 for s in shots if s.get("subtype") == "header" or s.get("body_part") == "head")
    header_goals = sum(1 for s in shots if (s.get("subtype") == "header" or s.get("body_part") == "head") and s["outcome"] == "goal")
    volleys = sum(1 for s in shots if s.get("subtype") == "volley")
    counter_shots = sum(1 for s in shots if s.get("subtype") == "counterattack")
    sp_shots = sum(1 for s in shots if s.get("subtype") in ("set_piece", "corner", "free_kick", "penalty"))

    # Chance creation & Passing
    assists = sum(int(r.get("assists") or 0) for r in player_stats_rows)
    xa = round(sum(float(r.get("xa") or 0.0) for r in player_stats_rows), 2)
    key_passes = sum(int(r.get("key_passes") or 0) for r in player_stats_rows)
    tot_passes = sum(int(r.get("passes") or 0) for r in player_stats_rows) or len(passes)
    comp_passes = sum(int(r.get("passes_completed") or 0) for r in player_stats_rows) or sum(1 for p in passes if p["outcome"] == "success")
    prog_passes = sum(int(r.get("progressive_passes") or 0) for r in player_stats_rows)

    short_p = sum(1 for p in passes if p.get("subtype") == "short")
    med_p = sum(1 for p in passes if p.get("subtype") == "medium")
    long_p = sum(1 for p in passes if p.get("subtype") == "long")
    through_balls = sum(1 for p in passes if p.get("subtype") == "through_ball")
    switches = sum(1 for p in passes if p.get("subtype") == "switch")
    crosses = [p for p in passes if p.get("subtype") == "cross"]
    cross_comp = sum(1 for c in crosses if c["outcome"] == "success")
    into_box_p = sum(1 for p in passes if (p.get("end_x") or 0) >= 88.5 and 13.8 <= (p.get("end_y") or 34) <= 54.2)
    f3_passes = sum(1 for p in passes if (p.get("end_x") or 0) >= 70.0)
    forward_p = sum(1 for p in passes if (p.get("end_x") or 0) > p["x"])
    backward_p = sum(1 for p in passes if (p.get("end_x") or 0) < p["x"])
    lateral_p = max(0, len(passes) - forward_p - backward_p)
    xt_passes = round(sum(float(p.get("xt_added") or 0.0) for p in passes), 3)
    epv_passes = round(sum(float(p.get("epv_added") or 0.0) for p in passes), 3)

    # Dribbling & Carries
    drib_att = len(dribbles)
    drib_succ = sum(1 for d in dribbles if d["outcome"] == "success")
    carry_dists = [math.hypot((c.get("end_x") or c["x"]) - c["x"], (c.get("end_y") or c["y"]) - c["y"]) for c in carries]
    prog_carries = sum(1 for c in carries if ((c.get("end_x") or c["x"]) - c["x"]) >= 10.0)
    carries_f3 = sum(1 for c in carries if (c.get("end_x") or 0) >= 70.0)
    carries_box = sum(1 for c in carries if (c.get("end_x") or 0) >= 88.5)

    # Possession & Build-up
    all_f3 = sum(1 for e in events if e["event_type"] == "pass" and e["x"] >= 70.0)
    team_f3 = sum(1 for p in passes if p["x"] >= 70.0)

    return {
        "shooting": {
            "shots": total_shots,
            "shotsPer90": round(total_shots * per90, 2),
            "shotsOnTarget": sot,
            "shotsOffTarget": off_target,
            "blockedShots": blocked,
            "shotAccuracy": round((sot / max(1, total_shots)) * 100, 1),
            "shotConversion": round((goals / max(1, total_shots)) * 100, 1),
            "goals": goals,
            "goalsPer90": round(goals * per90, 2),
            "xg": xg,
            "xgPer90": round(xg * per90, 2),
            "npxg": npxg,
            "penaltyXG": pen_xg,
            "xgPerShot": round(xg / max(1, total_shots), 3),
            "goalsMinusXG": round(goals - xg, 2),
            "bigChances": big_chances,
            "bigChancesMissed": big_missed,
            "shotsInsideBox": inside_box,
            "shotsOutsideBox": outside_box,
            "shotsSixYardBox": six_yard,
            "headersAttempted": headers,
            "headerGoals": header_goals,
            "volleys": volleys,
            "counterattackShots": counter_shots,
            "setPieceShots": sp_shots,
        },
        "chanceCreation": {
            "assists": assists,
            "assistsPer90": round(assists * per90, 2),
            "xa": xa,
            "xaPer90": round(xa * per90, 2),
            "keyPasses": key_passes,
            "keyPassesPer90": round(key_passes * per90, 2),
            "bigChancesCreated": big_chances,
            "sca": key_passes + drib_succ,
            "gca": assists + goals,
            "throughBalls": through_balls,
            "crosses": len(crosses),
            "accurateCrosses": cross_comp,
            "crossCompletionPct": round((cross_comp / max(1, len(crosses))) * 100, 1),
            "passesIntoBox": into_box_p,
            "finalThirdPasses": f3_passes,
            "progressivePasses": prog_passes,
        },
        "dribbling": {
            "dribblesAttempted": drib_att,
            "successfulDribbles": drib_succ,
            "failedDribbles": drib_att - drib_succ,
            "dribbleSuccessPct": round((drib_succ / max(1, drib_att)) * 100, 1),
            "carries": len(carries),
            "progressiveCarries": prog_carries,
            "carriesIntoFinalThird": carries_f3,
            "carriesIntoBox": carries_box,
            "distanceCarriedM": round(sum(carry_dists), 1),
            "avgCarryDistanceM": round(sum(carry_dists) / max(1, len(carry_dists)), 1),
            "longestCarryM": round(max(carry_dists), 1) if carry_dists else 0.0,
        },
        "passing": {
            "passesAttempted": tot_passes,
            "passesCompleted": comp_passes,
            "passesFailed": max(0, tot_passes - comp_passes),
            "passCompletionPct": round((comp_passes / max(1, tot_passes)) * 100, 1),
            "passesPer90": round(tot_passes * per90, 1),
            "shortPasses": short_p,
            "mediumPasses": med_p,
            "longPasses": long_p,
            "forwardPasses": forward_p,
            "backwardPasses": backward_p,
            "lateralPasses": lateral_p,
            "switchesOfPlay": switches,
            "xtFromPasses": xt_passes,
            "epvFromPasses": epv_passes,
        },
        "possession": {
            "fieldTiltPct": round((team_f3 / max(1, all_f3)) * 100, 1),
            "finalThirdEntries": f3_passes + carries_f3,
            "penaltyBoxEntries": into_box_p + carries_box,
            "defensiveThirdPasses": sum(1 for p in passes if p["x"] < 35.0),
            "middleThirdPasses": sum(1 for p in passes if 35.0 <= p["x"] < 70.0),
            "attackingThirdPasses": sum(1 for p in passes if p["x"] >= 70.0),
        },
    }
