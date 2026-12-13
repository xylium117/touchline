"""Complete 16-Domain Football Statistics FastAPI Router."""

from typing import Optional
from fastapi import APIRouter, HTTPException

from analytics.calculators.attacking_passing_possession import compute_attacking_passing_possession
from analytics.calculators.club_career_leaderboards import (
    compute_all_time_records,
    compute_club_operations_analytics,
    compute_competition_leaderboards,
)
from analytics.calculators.defensive_gk_physical import compute_defensive_gk_physical
from analytics.calculators.tactical_spatial_match import (
    compute_match_granular_breakdown,
    compute_tactical_and_formation_stats,
)
from analytics.calculators.team_domain import compute_team_domain
from core.database import get_career_db

router = APIRouter(prefix="/careers/{career_id}/stats", tags=["full-statistics"])


@router.get("/team/{club_id}")
async def get_full_team_stats(career_id: str, club_id: str, seasonId: Optional[str] = None, venue: str = "all"):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id, current_season FROM career_meta LIMIT 1")
    target = meta["user_club_id"] if club_id == "user" and meta else club_id
    sid = seasonId or (meta["current_season"] if meta else "2024/25")

    domain1 = compute_team_domain(db, target, season_id=sid, venue=venue)
    mids = domain1["matchIds"]
    events = []
    mps = []
    if mids:
        ph = ",".join("?" for _ in mids)
        events = db.fetch_all(f"SELECT * FROM match_events WHERE match_id IN ({ph})", tuple(mids))
        mps = db.fetch_all(f"SELECT * FROM match_player_stats WHERE match_id IN ({ph}) AND club_id = ?", tuple(mids + [target]))

    mins = max(90, len(mids) * 90)
    app_res = compute_attacking_passing_possession(events, mps, entity_team_id=target, minutes_played=mins)
    def_res = compute_defensive_gk_physical(events, mps, entity_team_id=target, minutes_played=mins)
    tac_res = compute_tactical_and_formation_stats(db, target, sid)

    return {
        "clubId": target,
        "seasonId": sid,
        "venue": venue,
        "overall": domain1["overall"],
        "expected": domain1["expected"],
        "shooting": app_res["shooting"],
        "chanceCreation": app_res["chanceCreation"],
        "dribbling": app_res["dribbling"],
        "passing": app_res["passing"],
        "possession": app_res["possession"],
        "defensive": def_res["defensive"],
        "pressing": def_res["pressing"],
        "goalkeeping": def_res["goalkeeping"],
        "physical": def_res["physical"],
        "tactical": tac_res,
    }


@router.get("/player/{player_id}")
async def get_full_player_stats(career_id: str, player_id: str, seasonId: Optional[str] = None):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = seasonId or (meta["current_season"] if meta else "2024/25")
    p = db.fetch_one("SELECT * FROM players WHERE id = ?", (player_id,))
    if not p:
        raise HTTPException(status_code=404, detail="Player not found")

    mps = db.fetch_all("SELECT * FROM match_player_stats WHERE player_id = ? AND season_id = ?", (player_id, sid))
    events = db.fetch_all("SELECT * FROM match_events WHERE player_id = ?", (player_id,))
    mins = sum(int(r.get("minutes") or 0) for r in mps) or 90
    app_res = compute_attacking_passing_possession(events, mps, minutes_played=mins)
    def_res = compute_defensive_gk_physical(events, mps, minutes_played=mins)
    prog_history = db.fetch_all("SELECT * FROM player_progression_history WHERE player_id = ? ORDER BY date DESC LIMIT 20", (player_id,))
    injuries = db.fetch_all("SELECT * FROM injuries WHERE player_id = ?", (player_id,))

    return {
        "player": p,
        "seasonId": sid,
        "appearances": len(mps),
        "minutes": sum(int(r.get("minutes") or 0) for r in mps),
        "shooting": app_res["shooting"],
        "chanceCreation": app_res["chanceCreation"],
        "dribbling": app_res["dribbling"],
        "passing": app_res["passing"],
        "defensive": def_res["defensive"],
        "pressing": def_res["pressing"],
        "goalkeeping": def_res["goalkeeping"],
        "physical": def_res["physical"],
        "development": {"progressionHistory": prog_history, "injuryCount": len(injuries), "totalInjuryDays": sum(int(i.get("days_remaining") or 0) for i in injuries)},
    }


@router.get("/match/{match_id}")
async def get_full_match_stats(career_id: str, match_id: str):
    db = get_career_db(career_id)
    res = compute_match_granular_breakdown(db, match_id)
    if not res:
        raise HTTPException(status_code=404, detail="Match not found")
    return res


@router.get("/competition/{competition_id}/leaderboards")
async def get_full_competition_leaderboards(career_id: str, competition_id: str, seasonId: Optional[str] = None):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = seasonId or (meta["current_season"] if meta else "2024/25")
    return compute_competition_leaderboards(db, competition_id, sid)


@router.get("/club/{club_id}/operations")
async def get_full_club_operations_stats(career_id: str, club_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
    target = meta["user_club_id"] if club_id == "user" and meta else club_id
    return compute_club_operations_analytics(db, target)


@router.get("/records")
async def get_full_all_time_records(career_id: str):
    db = get_career_db(career_id)
    return compute_all_time_records(db)
