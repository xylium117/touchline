from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from typing import List, Optional
import os
import json
import sys
from pathlib import Path

from models import (
    Club, Competition,
    MatchSimulationRequest, MatchSimulationResponse,
    ClubSquadResponse,
    LeagueTableResponse
)
from match_engine import (
    simulate_match,
    get_all_clubs,
    get_club_squad,
    get_league_table,
    get_player_from_database,
    display_club_name,
    load_club_data,
    load_league_data
)

# Add hattrk path (bundled inside server/)
HATTRK_PATH = Path(os.environ.get("HATTRK_PATH", str(Path(__file__).resolve().parent)))
if str(HATTRK_PATH) not in sys.path:
    sys.path.insert(0, str(HATTRK_PATH))

def _env_value(name: str):
    """Read a value from the shared root .env (single source of truth for ports)."""
    value = os.environ.get(name)
    if value:
        return value
    env_file = Path(__file__).resolve().parent.parent / ".env"
    if env_file.exists():
        for line in env_file.read_text(encoding="utf-8").splitlines():
            line = line.strip()
            if line.startswith(f"{name}="):
                return line.split("=", 1)[1].strip() or None
    return None


# Reload trigger
FRONTEND_PORT = _env_value("FRONTEND_PORT") or "3000"

app = FastAPI(
    title="Futbol Match Engine API",
    description="FastAPI bridge to hattrk spatial football match engine",
    version="1.0.0"
)

# CORS for frontend (local + Vercel + custom ALLOWED_ORIGINS)
_extra_origins = [
    o.strip() for o in os.environ.get("ALLOWED_ORIGINS", "").split(",") if o.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        f"http://localhost:{FRONTEND_PORT}",
        f"http://127.0.0.1:{FRONTEND_PORT}",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        *_extra_origins,
    ],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from routers.careers import router as careers_router
from routers.simulation import router as simulation_router
from routers.management import router as management_router
from routers.world import router as world_router
from routers.depth import router as depth_router
from routers.tactics_analytics import router as tactics_analytics_router
from routers.full_stats import router as full_stats_router
from routers.world_sim import router as world_sim_router
from routers.intelligence import router as intelligence_router

app.include_router(careers_router)
app.include_router(simulation_router)
app.include_router(management_router)
app.include_router(world_router)
app.include_router(depth_router)
app.include_router(tactics_analytics_router)
app.include_router(full_stats_router)
app.include_router(world_sim_router)
app.include_router(intelligence_router)


@app.get("/health")
async def health_check():
    return {"status": "ok", "service": "futbol-match-engine"}


# Club endpoints
@app.get("/clubs", response_model=List[Club])
async def list_clubs():
    """Get all clubs from hattrk database"""
    try:
        clubs = get_all_clubs()
        return clubs
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/clubs/{club_name}/squad", response_model=ClubSquadResponse)
async def get_squad(club_name: str):
    """Get full squad for a club"""
    try:
        result = get_club_squad(club_name)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/players/{player_query}")
async def get_player_endpoint(player_query: str):
    """Get rich player stats directly from database.csv"""
    try:
        player_row = get_player_from_database(player_query)
        if not player_row:
            raise HTTPException(status_code=404, detail=f"Player '{player_query}' not found in database")
        return player_row
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# League endpoints
@app.get("/leagues", response_model=List[str])
async def list_leagues():
    """List available leagues"""
    league_data = load_league_data()
    return [league["name"] for league in league_data.values() if league.get("gender") == "Male"]


@app.get("/leagues/{league_name}/table", response_model=LeagueTableResponse)
async def league_table(league_name: str):
    """Get current league table"""
    try:
        return get_league_table(league_name)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Match simulation endpoints
@app.post("/match/simulate", response_model=MatchSimulationResponse)
async def simulate_match_endpoint(request: MatchSimulationRequest):
    """Simulate a match between two clubs using hattrk engine"""
    try:
        result = simulate_match(
            home_club_name=request.homeClub,
            away_club_name=request.awayClub,
            home_formation=request.homeFormation,
            away_formation=request.awayFormation,
            home_tactics=request.homeTactics,
            away_tactics=request.awayTactics,
            venue=request.venue,
            savecard=request.savecard
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Match simulation failed: {str(e)}")


@app.post("/match/simulate-fast")
async def simulate_match_fast(request: MatchSimulationRequest):
    """Fast Poisson-based match simulation (for season sim)"""
    # Simple Poisson-based simulation for quick results
    import random

    clubs = get_all_clubs()
    home_club = next((c for c in clubs if c['name'].lower() == request.homeClub.lower()), None)
    away_club = next((c for c in clubs if c['name'].lower() == request.awayClub.lower()), None)

    home_rep = home_club['reputation'] if home_club else 70
    away_rep = away_club['reputation'] if away_club else 70

    # Home advantage
    home_strength = (home_rep / 100) * 1.3
    away_strength = (away_rep / 100) * 1.0

    # Expected goals
    home_xg = max(0.3, min(4.0, home_strength * 2.5 + random.uniform(-0.5, 0.5)))
    away_xg = max(0.2, min(3.5, away_strength * 2.0 + random.uniform(-0.5, 0.5)))

    # Poisson distribution
    home_score = int(random.poisson(home_xg)) if hasattr(random, 'poisson') else int(home_xg + random.uniform(-0.5, 1.0))
    away_score = int(random.poisson(away_xg)) if hasattr(random, 'poisson') else int(away_xg + random.uniform(-0.5, 1.0))

    return {
        'homeScore': max(0, home_score),
        'awayScore': max(0, away_score),
        'homeXG': round(home_xg, 2),
        'awayXG': round(away_xg, 2),
        'possession': {'home': random.randint(40, 60), 'away': random.randint(40, 60)}
    }


@app.post("/season/simulate")
async def simulate_season(league: str = "Premier League", teams: Optional[List[str]] = None):
    """Simulate a full season (background job)"""
    # This would be a long-running job
    # For now return a job ID
    return {
        "jobId": "season-sim-" + str(int(__import__('time').time())),
        "status": "started",
        "message": "Season simulation started. Check /season/status/{jobId} for progress."
    }


# Competition endpoints
@app.get("/competitions", response_model=List[Competition])
async def list_competitions():
    """List available competitions"""
    return [
        Competition(id="league", name="Premier League", shortName="PL", color="bg-purple-500"),
        Competition(id="cup", name="FA Cup", shortName="FAC", color="bg-red-500"),
        Competition(id="europe", name="Champions League", shortName="UCL", color="bg-blue-500"),
        Competition(id="league_cup", name="League Cup", shortName="LC", color="bg-orange-500"),
    ]


# Match predictor endpoint (odds before simulation)
@app.post("/match/predict")
async def predict_match(request: MatchSimulationRequest):
    """Get match prediction odds using Monte Carlo simulation"""
    try:
        from predictor import run_monte_carlo
        result = run_monte_carlo(
            request.homeClub,
            request.awayClub,
            runs=200,
            home_formation=request.homeFormation,
            away_formation=request.awayFormation
        )
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Prediction failed: {str(e)}")


# Fixtures endpoint - get fixtures for a club (preseason, league, UCL, cups)
@app.get("/fixtures/{club_name}")
async def get_fixtures(club_name: str, season: str = "2024/25"):
    """Get all fixtures for a club including league, cups, UCL"""
    try:
        clubs_data = load_club_data()
        league_data = load_league_data()

        # Find the club
        club_key = None
        for key, info in clubs_data.items():
            if info.get("name", "").lower() == club_name.lower():
                club_key = key
                break

        if not club_key:
            raise HTTPException(status_code=404, detail=f"Club {club_name} not found")

        club_info = clubs_data[club_key]
        club_league = club_info.get("league", "Premier League")

        # Get league clubs
        league_clubs = []
        for key, info in clubs_data.items():
            if info.get("gender") == "Male" and info.get("league") == club_league:
                if info.get("squad_size", 0) >= 11:
                    league_clubs.append(info["name"])

        league_clubs.sort(key=lambda x: clubs_data.get(x.lower().replace(' ', '_').replace('.', '_'), {}).get("elo", 1000), reverse=True)
        league_clubs = league_clubs[:20]  # Top 20

        fixtures = []
        import random
        from datetime import datetime, timedelta

        # Preseason friendlies (July)
        base_date = datetime(2024, 7, 1)
        preseason_opponents = [c for c in league_clubs if c != club_name][:3]
        for i, opp in enumerate(preseason_opponents):
            fixtures.append({
                "id": f"friendly-{club_key}-{i}",
                "homeTeam": club_name,
                "awayTeam": opp,
                "date": (base_date + timedelta(days=i*5)).isoformat(),
                "competition": "Preseason",
                "competitionType": "friendly",
                "status": "scheduled",
                "round": f"Friendly {i+1}"
            })

        # League fixtures (Aug - May)
        base_date = datetime(2024, 8, 17)
        for i, opp in enumerate([c for c in league_clubs if c != club_name]):
            # Home fixture
            fixtures.append({
                "id": f"league-{club_key}-h-{i}",
                "homeTeam": club_name,
                "awayTeam": opp,
                "date": (base_date + timedelta(days=i*7)).isoformat(),
                "competition": club_league,
                "competitionType": "league",
                "status": "scheduled",
                "round": f"Matchday {i+1}"
            })
            # Away fixture
            fixtures.append({
                "id": f"league-{club_key}-a-{i}",
                "homeTeam": opp,
                "awayTeam": club_name,
                "date": (base_date + timedelta(days=(i+len(league_clubs)-1)*7)).isoformat(),
                "competition": club_league,
                "competitionType": "league",
                "status": "scheduled",
                "round": f"Matchday {i+1+len(league_clubs)-1}"
            })

        # Cup fixtures (random draw)
        cup_competitions = ["FA Cup", "League Cup"]
        for cup in cup_competitions:
            if random.random() > 0.3:  # 70% chance to be in cup
                opp = random.choice([c for c in league_clubs if c != club_name])
                is_home = random.random() > 0.5
                fixtures.append({
                    "id": f"{cup.lower().replace(' ', '-')}-{club_key}-1",
                    "homeTeam": club_name if is_home else opp,
                    "awayTeam": opp if is_home else club_name,
                    "date": (datetime(2024, 9, 1) + timedelta(days=random.randint(0, 60))).isoformat(),
                    "competition": cup,
                    "competitionType": "cup",
                    "status": "scheduled",
                    "round": "Round 3"
                })

        # UCL fixtures (if top 4 club)
        club_elo = club_info.get("elo", 1000)
        if club_elo > 1700:  # Top clubs
            ucl_opponents = ["Real Madrid", "FC Barcelona", "FC Bayern München", "Paris Saint-Germain", "Inter Milan", "AC Milan", "Borussia Dortmund", "Napoli"]
            ucl_opponents = [o for o in ucl_opponents if o != club_name][:6]
            base_date = datetime(2024, 9, 18)
            for i, opp in enumerate(ucl_opponents):
                is_home = i % 2 == 0
                fixtures.append({
                    "id": f"ucl-{club_key}-{i}",
                    "homeTeam": club_name if is_home else opp,
                    "awayTeam": opp if is_home else club_name,
                    "date": (base_date + timedelta(days=i*14)).isoformat(),
                    "competition": "UEFA Champions League",
                    "competitionType": "ucl",
                    "status": "scheduled",
                    "round": f"Matchday {i+1}" if i < 6 else "Knockout"
                })

        # Sort by date
        fixtures.sort(key=lambda x: x["date"])

        # Mark past fixtures as finished with random results for demo
        now = datetime.now()
        for f in fixtures:
            f_date = datetime.fromisoformat(f["date"].replace('Z', '+00:00'))
            if f_date < now and f["status"] == "scheduled":
                f["status"] = "finished"
                f["homeScore"] = random.randint(0, 4)
                f["awayScore"] = random.randint(0, 4)

        return {"club": club_name, "fixtures": fixtures}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# Scorecard download endpoint
@app.get("/match/scorecard/{home_club}/{away_club}")
async def download_scorecard(home_club: str, away_club: str, formation_home: str = "4-3-3", formation_away: str = "4-3-3"):
    """Download match scorecard as JSON"""
    try:
        from game import setup, game as run_game
        from tactics import FORMATIONS
        import engine

        # Enable scorecard generation
        engine.set_save_scorecard(True)

        f = setup(home_club, away_club, savecard=True)
        if formation_home in FORMATIONS:
            f.home.formation = formation_home
        if formation_away in FORMATIONS:
            f.away.formation = formation_away

        result = run_game(f, savecard=True)

        # Get scorecard path
        scorecard_path = getattr(f, 'scorecard_path', None)
        if scorecard_path and os.path.exists(scorecard_path):
            with open(scorecard_path, 'r', encoding='utf-8') as sf:
                scorecard = json.load(sf)
            return scorecard
        else:
            return {"error": "Scorecard not generated", "homeScore": getattr(f, 'home_score', 0), "awayScore": getattr(f, 'away_score', 0)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# League table with real data
@app.get("/leagues/{league_name}/table-real")
async def league_table_real(league_name: str):
    """Get league table by simulating season"""
    try:
        from league import get_league
        lg = get_league(league_name)
        if not lg:
            raise HTTPException(status_code=404, detail=f"League {league_name} not found")

        standings = lg.simulate_season(quiet=True)
        table = []
        for i, entry in enumerate(standings, 1):
            table.append({
                'position': i,
                'club': display_club_name(entry.club_name),
                'played': entry.played,
                'won': entry.won,
                'drawn': entry.drawn,
                'lost': entry.lost,
                'gf': entry.gf,
                'ga': entry.ga,
                'gd': entry.gd,
                'points': entry.points
            })

        return {'league': league_name, 'table': table}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn

    backend_port = _env_value("BACKEND_PORT")
    if not backend_port:
        raise SystemExit("BACKEND_PORT is not set. Add it to the .env file at the project root.")
    uvicorn.run(app, host="0.0.0.0", port=int(backend_port))