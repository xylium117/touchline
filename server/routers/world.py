"""World, Leagues, Competitions, Clubs, Nations, Manager Career, History, Achievements & Analytics endpoints."""

from typing import Optional
from fastapi import APIRouter, HTTPException, Query

from core.database import get_career_db
from engines.orchestrator import SimulationOrchestrator

router = APIRouter(prefix="/careers/{career_id}", tags=["world"])


@router.get("/world/leagues")
async def list_career_leagues(career_id: str):
    db = get_career_db(career_id)
    leagues = db.fetch_all("SELECT * FROM leagues ORDER BY country, tier")
    return {"leagues": leagues}


@router.get("/world/leagues/{league_id}/standings")
async def get_league_standings(career_id: str, league_id: str, season_id: Optional[str] = None):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = season_id or meta["current_season"]
    standings = orch.competitions.get_standings(league_id, sid)
    fixtures = orch.db.fetch_all(
        """SELECT f.*, hc.name as home_club_name, ac.name as away_club_name
           FROM fixtures f
           JOIN clubs hc ON hc.id = f.home_club_id
           JOIN clubs ac ON ac.id = f.away_club_id
           WHERE f.competition_id = ? AND f.season_id = ?
           ORDER BY f.date ASC LIMIT 60""",
        (league_id, sid),
    )
    top_scorers = orch.db.fetch_all(
        """SELECT p.id, p.full_name, p.position, c.name as club_name, p.overall
           FROM players p JOIN clubs c ON c.id = p.club_id
           WHERE c.league_id = ? AND p.retired = 0
           ORDER BY p.overall DESC LIMIT 10""",
        (league_id,),
    )
    return {"leagueId": league_id, "seasonId": sid, "standings": standings, "fixtures": fixtures, "topPlayers": top_scorers}


@router.get("/world/competitions")
async def list_career_competitions(career_id: str):
    db = get_career_db(career_id)
    comps = db.fetch_all("SELECT * FROM competitions ORDER BY reputation DESC")
    records = db.fetch_all("SELECT * FROM historical_records WHERE scope = 'competition' ORDER BY season_id DESC LIMIT 20")
    return {"competitions": comps, "winners": records}


@router.get("/competitions/{comp_id}/bracket")
async def get_competition_bracket(career_id: str, comp_id: str, season_id: Optional[str] = None):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = season_id or meta["current_season"]
    return {
        "competitionId": comp_id,
        "seasonId": sid,
        "ties": orch.competitions.get_bracket(comp_id, sid),
    }


@router.get("/competitions/{comp_id}/groups")
async def get_competition_groups(career_id: str, comp_id: str, season_id: Optional[str] = None):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
    sid = season_id or meta["current_season"]
    return {
        "competitionId": comp_id,
        "seasonId": sid,
        "groups": orch.competitions.get_groups(comp_id, sid),
    }


@router.get("/world/clubs")
async def list_career_clubs(
    career_id: str,
    q: str = "",
    nation: str = "all",
    leagueId: str = "all",
    page: int = Query(1, ge=1),
    pageSize: int = Query(25, ge=1, le=100),
):
    db = get_career_db(career_id)
    clauses = ["1=1"]
    params = []
    if q.strip():
        clauses.append("c.name LIKE ?")
        params.append(f"%{q.strip()}%")
    if nation != "all":
        clauses.append("c.nation = ?")
        params.append(nation)
    if leagueId != "all":
        clauses.append("c.league_id = ?")
        params.append(leagueId)
    where_sql = " AND ".join(clauses)
    total = db.fetch_one(f"SELECT COUNT(*) as cnt FROM clubs c WHERE {where_sql}", tuple(params))["cnt"]
    items = db.fetch_all(
        f"""SELECT c.*, l.name as league_name
            FROM clubs c LEFT JOIN leagues l ON l.id = c.league_id
            WHERE {where_sql}
            ORDER BY c.reputation DESC, c.elo DESC
            LIMIT ? OFFSET ?""",
        tuple(params + [pageSize, (page - 1) * pageSize]),
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.get("/world/clubs/{club_id}")
async def get_career_club_detail(career_id: str, club_id: str):
    db = get_career_db(career_id)
    club = db.fetch_one("SELECT c.*, l.name as league_name FROM clubs c LEFT JOIN leagues l ON l.id = c.league_id WHERE c.id = ?", (club_id,))
    if not club:
        raise HTTPException(status_code=404, detail="Club not found")
    squad = db.fetch_all("SELECT * FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC", (club_id,))
    facilities = db.fetch_all("SELECT * FROM facilities WHERE club_id = ?", (club_id,))
    staff = db.fetch_all("SELECT * FROM staff WHERE club_id = ?", (club_id,))
    recent_fixtures = db.fetch_all(
        """SELECT f.*, hc.name as home_club_name, ac.name as away_club_name
           FROM fixtures f
           JOIN clubs hc ON hc.id = f.home_club_id
           JOIN clubs ac ON ac.id = f.away_club_id
           WHERE (f.home_club_id = ? OR f.away_club_id = ?) AND f.status = 'finished'
           ORDER BY f.date DESC LIMIT 10""",
        (club_id, club_id),
    )
    return {"club": club, "squad": squad, "facilities": facilities, "staff": staff, "recentResults": recent_fixtures}


@router.get("/world/nations")
async def list_nations(career_id: str):
    db = get_career_db(career_id)
    nations = db.fetch_all(
        """SELECT n.*, COUNT(DISTINCT c.id) as club_count, COUNT(DISTINCT l.id) as league_count
           FROM nations n
           LEFT JOIN clubs c ON c.nation = n.name
           LEFT JOIN leagues l ON l.country = n.name
           GROUP BY n.id
           ORDER BY n.ranking_points DESC, n.name ASC"""
    )
    return {"nations": nations}


@router.get("/world/national-teams")
async def list_national_teams(career_id: str):
    orch = SimulationOrchestrator(career_id)
    return {"nationalTeams": orch.international.get_national_teams()}


@router.get("/world/national-teams/{nation_id}")
async def get_national_team_detail(career_id: str, nation_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        return orch.international.get_national_team_detail(nation_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))


@router.get("/world/hall-of-fame")
async def get_hall_of_fame(career_id: str):
    orch = SimulationOrchestrator(career_id)
    return orch.records.get_hall_of_fame()


@router.get("/career/profile")
async def get_manager_profile(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    mgr = db.fetch_one("SELECT * FROM managers WHERE id = ?", (meta["user_manager_id"],))
    club = db.fetch_one("SELECT * FROM clubs WHERE id = ?", (meta["user_club_id"],))
    contract = db.fetch_one("SELECT * FROM contracts WHERE entity_type = 'manager' AND entity_id = ? AND status = 'active'", (meta["user_manager_id"],))
    return {"manager": mgr, "club": club, "contract": contract, "meta": meta}


@router.get("/career/history")
async def get_career_history(career_id: str):
    db = get_career_db(career_id)
    meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    history = db.fetch_all("SELECT * FROM manager_career_history WHERE manager_id = ? ORDER BY start_date DESC", (meta["user_manager_id"],))
    seasons = db.fetch_all("SELECT * FROM seasons ORDER BY id DESC")
    records = db.fetch_all("SELECT * FROM historical_records ORDER BY season_id DESC LIMIT 30")
    return {"history": history, "seasons": seasons, "records": records}


@router.get("/career/achievements")
async def get_achievements(career_id: str):
    db = get_career_db(career_id)
    achievements = db.fetch_all("SELECT * FROM achievements ORDER BY unlocked_at DESC, category ASC")
    return {"achievements": achievements}


@router.get("/career/offers")
async def get_job_offers(career_id: str):
    orch = SimulationOrchestrator(career_id)
    meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
    vacancies = orch.manager_career.refresh_job_vacancies(meta["current_date"], meta["user_club_id"])
    mgr = orch.db.fetch_one("SELECT reputation FROM managers WHERE id = ?", (meta["user_manager_id"],))
    return {"vacancies": vacancies, "managerReputation": mgr["reputation"] if mgr else 60}


@router.post("/career/offers/{vacancy_id}/apply")
async def apply_for_job(career_id: str, vacancy_id: str):
    try:
        orch = SimulationOrchestrator(career_id)
        meta = orch.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        return orch.manager_career.apply_and_accept_job(career_id, meta["current_date"], meta["user_manager_id"], vacancy_id)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/analytics/predict")
async def predict_career_match(career_id: str, homeClubId: str, awayClubId: str, runs: int = 500):
    orch = SimulationOrchestrator(career_id)
    return orch.analytics.predict_match(homeClubId, awayClubId, runs=runs)
