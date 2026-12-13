"""Domains 8, 9, 10, 11: Tactical, Spatial, Set-Piece & Granular Match Breakdowns."""

import json
from collections import defaultdict
from typing import Any, Dict, List
from core.database import CareerDatabase


def compute_tactical_and_formation_stats(db: CareerDatabase, club_id: str, season_id: str) -> Dict[str, Any]:
    matches = db.fetch_all(
        """SELECT m.*, f.competition_id FROM matches m JOIN fixtures f ON f.id = m.fixture_id
           WHERE (m.home_club_id = ? OR m.away_club_id = ?) AND f.season_id = ?""",
        (club_id, club_id, season_id),
    )
    by_formation: Dict[str, Dict[str, Any]] = {}
    for m in matches:
        is_home = m["home_club_id"] == club_id
        form = m["home_formation"] if is_home else m["away_formation"]
        gf = int(m["home_score"] if is_home else m["away_score"])
        ga = int(m["away_score"] if is_home else m["home_score"])
        xg = float(m["home_xg"] if is_home else m["away_xg"])
        xga = float(m["away_xg"] if is_home else m["home_xg"])
        poss = float(m["home_possession"] if is_home else m["away_possession"])
        entry = by_formation.setdefault(form, {"formation": form, "played": 0, "wins": 0, "gf": 0, "ga": 0, "xg": 0.0, "xga": 0.0, "possSum": 0.0})
        entry["played"] += 1
        if gf > ga:
            entry["wins"] += 1
        entry["gf"] += gf
        entry["ga"] += ga
        entry["xg"] += xg
        entry["xga"] += xga
        entry["possSum"] += poss

    formations = []
    for f, d in by_formation.items():
        p = max(1, d["played"])
        formations.append({
            "formation": f,
            "played": d["played"],
            "winPct": round((d["wins"] / p) * 100, 1),
            "goalsFor": d["gf"],
            "goalsAgainst": d["ga"],
            "xg": round(d["xg"], 2),
            "xga": round(d["xga"], 2),
            "xgd": round(d["xg"] - d["xga"], 2),
            "avgPossession": round(d["possSum"] / p, 1),
        })
    return {"formations": formations}


def compute_match_granular_breakdown(db: CareerDatabase, match_id: str) -> Dict[str, Any]:
    events = db.fetch_all("SELECT * FROM match_events WHERE match_id = ? ORDER BY minute ASC", (match_id,))
    m = db.fetch_one("SELECT * FROM matches WHERE id = ?", (match_id,))
    if not m:
        return {}

    halves = {"firstHalf": {"shots": 0, "xg": 0.0, "goals": 0, "passes": 0}, "secondHalf": {"shots": 0, "xg": 0.0, "goals": 0, "passes": 0}}
    intervals = {f"{i}-{i+15}": {"shots": 0, "xg": 0.0, "goals": 0} for i in range(0, 90, 15)}
    set_pieces = {"corners": 0, "shortCorners": 0, "directCorners": 0, "setPieceShots": 0, "setPieceXG": 0.0}
    zones = {"defensiveThird": 0, "middleThird": 0, "attackingThird": 0, "halfSpacePasses": 0, "widePasses": 0}

    for ev in events:
        min_v = max(1, min(90, int(ev["minute"])))
        half_key = "firstHalf" if min_v <= 45 else "secondHalf"
        bucket = f"{min(75, ((min_v - 1) // 15) * 15)}-{min(75, ((min_v - 1) // 15) * 15) + 15}"

        if ev["event_type"] == "shot":
            halves[half_key]["shots"] += 1
            halves[half_key]["xg"] = round(halves[half_key]["xg"] + float(ev["xg"]), 3)
            intervals[bucket]["shots"] += 1
            intervals[bucket]["xg"] = round(intervals[bucket]["xg"] + float(ev["xg"]), 3)
            if ev["outcome"] == "goal":
                halves[half_key]["goals"] += 1
                intervals[bucket]["goals"] += 1
            if ev.get("subtype") in ("set_piece", "corner", "free_kick", "penalty"):
                set_pieces["setPieceShots"] += 1
                set_pieces["setPieceXG"] = round(set_pieces["setPieceXG"] + float(ev["xg"]), 3)
        elif ev["event_type"] == "pass":
            halves[half_key]["passes"] += 1
            if ev["x"] < 35.0:
                zones["defensiveThird"] += 1
            elif ev["x"] < 70.0:
                zones["middleThird"] += 1
            else:
                zones["attackingThird"] += 1
            y = float(ev["y"])
            if 14.0 <= y <= 24.0 or 44.0 <= y <= 54.0:
                zones["halfSpacePasses"] += 1
            elif y < 14.0 or y > 54.0:
                zones["widePasses"] += 1
        elif ev["event_type"] == "corner":
            set_pieces["corners"] += 1
            if ev.get("subtype") == "short":
                set_pieces["shortCorners"] += 1
            else:
                set_pieces["directCorners"] += 1

    return {
        "matchId": match_id,
        "halves": halves,
        "intervals15m": intervals,
        "setPieces": set_pieces,
        "spatialZones": zones,
    }
