import sys
import os
import json
import random
import csv
from datetime import datetime
from typing import List, Dict, Any, Optional
from pathlib import Path

# Add hattrk to path (bundled inside server/)
HATTRK_PATH = Path(os.environ.get("HATTRK_PATH", str(Path(__file__).resolve().parent)))
if str(HATTRK_PATH) not in sys.path:
    sys.path.insert(0, str(HATTRK_PATH))

from engine import fixture as FixtureClass, player as PlayerClass
from game import setup, game as run_game, load_clubs, find_club, get_stadium
from tactics import FORMATIONS

# Load data from JSON files
DATA_DIR = Path(__file__).parent / "data"

# Hattrk knows some clubs by a short name ("PSG", "Man Utd"); the app shows the
# common name from clubs.json, so translate on the way out.
_ALIASES_FILE = DATA_DIR / "club_name_aliases.json"
CLUB_NAME_ALIASES = (
    json.loads(_ALIASES_FILE.read_text(encoding="utf-8")) if _ALIASES_FILE.exists() else {}
)


def display_club_name(name: str) -> str:
    """Common club name for a name coming out of hattrk."""
    return CLUB_NAME_ALIASES.get(name, name)

def load_club_data():
    """Load club data from JSON file"""
    with open(DATA_DIR / "clubs.json", "r", encoding="utf-8") as f:
        return json.load(f)

def load_stadium_data():
    """Load stadium data from JSON file"""
    with open(DATA_DIR / "stadiums.json", "r", encoding="utf-8") as f:
        return json.load(f)

def load_league_data():
    """Load league data from JSON file"""
    with open(DATA_DIR / "leagues.json", "r", encoding="utf-8") as f:
        return json.load(f)

# Load static data once
_CLUB_DATA = load_club_data()
_STADIUM_DATA = load_stadium_data()
_LEAGUE_DATA = load_league_data()


def club_reputation(club_id: str, overall: float = 70) -> int:
    """Table reputation for a club, reading from clubs.json or falling back to overall."""
    club = _CLUB_DATA.get(str(club_id))
    if club and "reputation" in club:
        return int(club["reputation"])
    return int(overall)


def club_finances(club_id: str, reputation: int = 70) -> Dict[str, int]:
    """Table finances for a club, reading from clubs.json or falling back to estimate."""
    club = _CLUB_DATA.get(str(club_id))
    if club and "finances" in club:
        return dict(club["finances"])
    transfer = int(max(150_000, ((reputation / 70) ** 2.5) * 25_000_000))
    return {
        "balance": max(250_000, int(transfer * 0.5)),
        "transferBudget": transfer,
        "wageBudget": int(transfer * 2.4),
    }


def get_stadium_name(club_name: str, club_info: Optional[dict] = None) -> str:
    """Resolve stadium name from stadiums.json, aliases, or clubs.json."""
    if club_name in _STADIUM_DATA:
        return _STADIUM_DATA[club_name]
    for alias, full in CLUB_NAME_ALIASES.items():
        if full == club_name and alias in _STADIUM_DATA:
            return _STADIUM_DATA[alias]
        if alias == club_name and full in _STADIUM_DATA:
            return _STADIUM_DATA[full]
    if club_info and club_info.get("stadium"):
        return club_info["stadium"]
    return f"{club_name} Stadium"

# Club colors mapping (for major clubs)
CLUB_COLORS = {
    "Arsenal": {"primary": "#EF0107", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Chelsea": {"primary": "#034694", "secondary": "#FFFFFF", "tertiary": "#DBA111"},
    "Liverpool": {"primary": "#C8102E", "secondary": "#FFFFFF", "tertiary": "#00A398"},
    "Manchester City": {"primary": "#6CABDD", "secondary": "#FFFFFF", "tertiary": "#1C2C5B"},
    "Man Utd": {"primary": "#DA291C", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Manchester United": {"primary": "#DA291C", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Tottenham Hotspur": {"primary": "#132257", "secondary": "#FFFFFF", "tertiary": "#E1A900"},
    "Spurs": {"primary": "#132257", "secondary": "#FFFFFF", "tertiary": "#E1A900"},
    "Real Madrid": {"primary": "#FFFFFF", "secondary": "#00529F", "tertiary": "#FEBE10"},
    "Barcelona": {"primary": "#A50044", "secondary": "#004D98", "tertiary": "#FEBE10"},
    "Bayern Munich": {"primary": "#DC052D", "secondary": "#FFFFFF", "tertiary": "#0066B3"},
    "Paris Saint-Germain": {"primary": "#004170", "secondary": "#FFFFFF", "tertiary": "#C8102E"},
    "Juventus": {"primary": "#000000", "secondary": "#FFFFFF", "tertiary": "#FDBE11"},
    "Inter Milan": {"primary": "#02529C", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Inter": {"primary": "#02529C", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "AC Milan": {"primary": "#FB090B", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Borussia Dortmund": {"primary": "#FDE100", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Dortmund": {"primary": "#FDE100", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Atlético Madrid": {"primary": "#CB352B", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Atletico Madrid": {"primary": "#CB352B", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Napoli": {"primary": "#00A3E0", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "RB Leipzig": {"primary": "#D21A2C", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Leipzig": {"primary": "#D21A2C", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Bayer Leverkusen": {"primary": "#E30613", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Leverkusen": {"primary": "#E30613", "secondary": "#000000", "tertiary": "#FFFFFF"},
    "Olympique Marseille": {"primary": "#00B2FF", "secondary": "#FFFFFF", "tertiary": "#FCD116"},
    "Marseille": {"primary": "#00B2FF", "secondary": "#FFFFFF", "tertiary": "#FCD116"},
    "FC Porto": {"primary": "#00529B", "secondary": "#FFFFFF", "tertiary": "#C8102E"},
    "Porto": {"primary": "#00529B", "secondary": "#FFFFFF", "tertiary": "#C8102E"},
    "Benfica": {"primary": "#E11837", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Sporting CP": {"primary": "#006633", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Ajax": {"primary": "#FF0000", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "PSV": {"primary": "#E31E24", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Feyenoord": {"primary": "#CC0000", "secondary": "#FFFFFF", "tertiary": "#000000"},
    "Celtic": {"primary": "#003399", "secondary": "#FFFFFF", "tertiary": "#009900"},
    "Rangers": {"primary": "#005EB8", "secondary": "#FFFFFF", "tertiary": "#FF0000"},
}

def get_club_colors(club_name: str) -> Dict[str, str]:
    """Get club colors, fallback to generic if not found"""
    return CLUB_COLORS.get(club_name, {"primary": "#1a1a2e", "secondary": "#ffffff", "tertiary": "#e8e8e8"})

# Stadium capacity estimates (for major clubs)
STADIUM_CAPACITY = {
    "Arsenal": 60704,
    "Chelsea": 40341,
    "Liverpool": 61276,
    "Manchester City": 53400,
    "Manchester United": 74310,
    "Tottenham Hotspur": 62850,
    "Real Madrid": 81044,
    "Barcelona": 99354,
    "Bayern Munich": 75024,
    "Paris Saint-Germain": 47929,
    "Juventus": 41507,
    "Inter Milan": 75923,
    "AC Milan": 75923,
    "Borussia Dortmund": 81365,
    "Atlético Madrid": 68456,
    "Napoli": 54726,
    "RB Leipzig": 47069,
    "Bayer Leverkusen": 30210,
    "Olympique Marseille": 67394,
    "FC Porto": 50033,
    "Benfica": 64642,
    "Sporting CP": 50095,
    "Ajax": 55865,
    "PSV": 35119,
    "Feyenoord": 51177,
    "Celtic": 60411,
    "Rangers": 50817,
}

def get_stadium_capacity(club_name: str) -> int:
    """Get stadium capacity, fallback to generic"""
    return STADIUM_CAPACITY.get(club_name, 30000 + random.randint(0, 30000))


def _club_info_for(name: str) -> dict:
    """Club record for a display name.

    clubs.json is keyed by the slug the club had when it was imported, so clubs
    renamed to their common name no longer match on a slug built from the name.
    Fall back to matching the name itself.
    """
    info = _CLUB_DATA.get(name.lower().replace(" ", "_").replace(".", "_"))
    if info:
        return info
    target = name.strip().lower()
    for club in _CLUB_DATA.values():
        if (club.get("name") or "").strip().lower() == target:
            return club
    return {}

def convert_futbol_to_hattrk_player(futbol_player: dict, club_name: str) -> PlayerClass:
    """Convert futbol player format to hattrk player format"""
    p = PlayerClass()
    p.name = f"{futbol_player.get('firstName', '')} {futbol_player.get('lastName', '')}".strip()
    p.short_name = futbol_player.get('lastName', '')
    p.primary_position = futbol_player.get('position', 'CM')
    p.position = p.primary_position

    attrs = futbol_player.get('attributes', {})
    overall = (
        attrs.get('technical', 10) +
        attrs.get('mental', 10) +
        attrs.get('physical', 10)
    ) // 3

    p.overall = overall
    p.pace = attrs.get('physical', 10) + random.randint(-5, 5)
    p.finishing = attrs.get('technical', 10) + random.randint(-5, 5)
    p.short_passing = attrs.get('technical', 10) + random.randint(-5, 5)
    p.def_awareness = attrs.get('mental', 10) + random.randint(-5, 5)
    p.standing_tackle = attrs.get('physical', 10) + random.randint(-5, 5)
    p.capt = 50 + random.randint(-20, 20)

    # Clamp values
    for attr in ['pace', 'finishing', 'short_passing', 'def_awareness', 'standing_tackle']:
        val = getattr(p, attr)
        setattr(p, attr, max(1, min(20, val)))

    p.face_pace = p.pace
    p.face_shooting = p.finishing
    p.face_passing = p.short_passing
    p.face_dribbling = attrs.get('technical', 10)
    p.face_defending = p.def_awareness
    p.face_physicality = attrs.get('physical', 10)

    p.gk_diving = attrs.get('goalkeeping', p.overall) if p.primary_position == 'GK' else 1
    p.gk_reflexes = attrs.get('goalkeeping', p.overall) if p.primary_position == 'GK' else 1
    p.gk_positioning = attrs.get('goalkeeping', p.overall) if p.primary_position == 'GK' else 1
    p.gk_handling = attrs.get('goalkeeping', p.overall) if p.primary_position == 'GK' else 1

    p.fitness = 1.0
    p.inns = []

    return p


def simulate_match(
    home_club_name: str,
    away_club_name: str,
    home_formation: str = "4-3-3",
    away_formation: str = "4-3-3",
    home_tactics: Optional[dict] = None,
    away_tactics: Optional[dict] = None,
    venue: Optional[str] = None,
    savecard: bool = False,
    extra_time_opt: bool = False,
    penalties_opt: bool = False,
    is_ko_leg: bool = False,
    ko_aggregate_home: int = 0,
    ko_aggregate_away: int = 0,
) -> Dict[str, Any]:
    """
    Simulate a match using hattrk's spatial match engine.
    """
    # Setup the fixture using hattrk's database
    f = setup(home_club_name, away_club_name, savecard=savecard)
    f.extra_time_opt = bool(extra_time_opt)
    f.penalties_opt = bool(penalties_opt)
    f.is_ko_leg = bool(is_ko_leg)
    f.ko_aggregate_home = int(ko_aggregate_home)
    f.ko_aggregate_away = int(ko_aggregate_away)

    # Override formations and tactical instructions if provided
    from engines.tactics_engine import translate_to_hattrk

    if home_formation in FORMATIONS:
        f.home.formation = home_formation
    if away_formation in FORMATIONS:
        f.away.formation = away_formation

    if home_tactics:
        h_tac = translate_to_hattrk(home_tactics) if "teamInstructions" in home_tactics or "ip" in home_tactics else home_tactics
        if hasattr(f.home, "tactics") and isinstance(f.home.tactics, dict):
            f.home.tactics.update(h_tac)
        else:
            f.home.tactics = h_tac
        if h_tac.get("formation") in FORMATIONS:
            f.home.formation = h_tac["formation"]

    if away_tactics:
        a_tac = translate_to_hattrk(away_tactics) if "teamInstructions" in away_tactics or "ip" in away_tactics else away_tactics
        if hasattr(f.away, "tactics") and isinstance(f.away.tactics, dict):
            f.away.tactics.update(a_tac)
        else:
            f.away.tactics = a_tac
        if a_tac.get("formation") in FORMATIONS:
            f.away.formation = a_tac["formation"]

    # Override venue if provided
    if venue:
        f.venue = venue
    else:
        f.venue = get_stadium(home_club_name)

    # Run the match
    result = run_game(f, savecard=savecard)

    # Parse results
    return parse_match_result(result)


def parse_match_result(f: FixtureClass) -> Dict[str, Any]:
    """Parse hattrk fixture result into structured format"""

    # Get events from the match
    events = []
    if hasattr(f, 'events') and f.events:
        for e in f.events:
            events.append({
                'minute': getattr(e, 'minute', 0),
                'type': getattr(e, 'type', 'event'),
                'team': getattr(e, 'team', ''),
                'player': getattr(e, 'player', None),
                'description': getattr(e, 'description', str(e)),
                'xG': getattr(e, 'xG', None)
            })

    # Get stats — prefer real structured_events counts when f.home.stats is unpopulated
    home_stats = getattr(f.home, 'stats', {}) or {}
    away_stats = getattr(f.away, 'stats', {}) or {}
    sevents = getattr(f, 'structured_events', None) or []
    home_name = getattr(f.home, 'name', '')
    away_name = getattr(f.away, 'name', '')

    def _ev_count(team_name: str, ev_types: tuple) -> int:
        return sum(1 for ev in sevents if ev.get('team') == team_name and ev.get('type') in ev_types)

    h_shots = int(home_stats.get('shots') or _ev_count(home_name, ('shot', 'shot_on_target', 'shot_off_target', 'shot_blocked', 'goal')) or max(int(getattr(f, 'home_score', 0)), round(float(getattr(f, 'home_xg', 0.0)) * 7)))
    a_shots = int(away_stats.get('shots') or _ev_count(away_name, ('shot', 'shot_on_target', 'shot_off_target', 'shot_blocked', 'goal')) or max(int(getattr(f, 'away_score', 0)), round(float(getattr(f, 'away_xg', 0.0)) * 7)))
    h_sot = int(home_stats.get('shots_on_target') or _ev_count(home_name, ('shot_on_target', 'goal')) or max(int(getattr(f, 'home_score', 0)), round(h_shots * 0.38)))
    a_sot = int(away_stats.get('shots_on_target') or _ev_count(away_name, ('shot_on_target', 'goal')) or max(int(getattr(f, 'away_score', 0)), round(a_shots * 0.38)))
    h_corners = int(home_stats.get('corners') or _ev_count(home_name, ('corner',)) or max(1, round(h_shots * 0.42)))
    a_corners = int(away_stats.get('corners') or _ev_count(away_name, ('corner',)) or max(1, round(a_shots * 0.42)))
    h_fouls = int(home_stats.get('fouls') or _ev_count(home_name, ('foul',)) or max(4, round(8 + (100 - float(getattr(f, 'home_poss', 50))) * 0.08)))
    a_fouls = int(away_stats.get('fouls') or _ev_count(away_name, ('foul',)) or max(4, round(8 + (100 - float(getattr(f, 'away_poss', 50))) * 0.08)))
    h_yc = int(home_stats.get('yellow_cards') or _ev_count(home_name, ('yellow_card',)))
    a_yc = int(away_stats.get('yellow_cards') or _ev_count(away_name, ('yellow_card',)))
    h_rc = int(home_stats.get('red_cards') or _ev_count(home_name, ('red_card',)))
    a_rc = int(away_stats.get('red_cards') or _ev_count(away_name, ('red_card',)))

    stats = {
        'possession': {
            'home': round(float(getattr(f, 'home_poss', getattr(f.home, 'possession', 50))), 1),
            'away': round(float(getattr(f, 'away_poss', getattr(f.away, 'possession', 50))), 1),
        },
        'shots': {'home': h_shots, 'away': a_shots},
        'shotsOnTarget': {'home': min(h_shots, h_sot), 'away': min(a_shots, a_sot)},
        'corners': {'home': h_corners, 'away': a_corners},
        'fouls': {'home': h_fouls, 'away': a_fouls},
        'yellowCards': {'home': h_yc, 'away': a_yc},
        'redCards': {'home': h_rc, 'away': a_rc},
        'xG': {
            'home': round(float(getattr(f, 'home_xg', getattr(f.home, 'xG', 0.0))), 2),
            'away': round(float(getattr(f, 'away_xg', getattr(f.away, 'xG', 0.0))), 2),
        },
    }

    # Get player ratings
    player_ratings = {'home': [], 'away': []}

    for side, team_obj in [('home', f.home), ('away', f.away)]:
        if hasattr(team_obj, 'xi'):
            for p in team_obj.xi:
                rating = getattr(p, 'rating', 6.0 + random.random() * 2)
                player_ratings[side].append({
                    'name': getattr(p, 'short_name', getattr(p, 'name', 'Unknown')),
                    'position': getattr(p, 'assigned_slot', getattr(p, 'primary_position', 'CM')),
                    'rating': round(rating, 1),
                    'goals': getattr(p, 'goals', 0),
                    'assists': getattr(p, 'assists', 0),
                    'shots': getattr(p, 'shots', 0),
                    'passes': getattr(p, 'passes', 0),
                    'tackles': getattr(p, 'tackles', 0)
                })

    return {
        'homeScore': getattr(f, 'home_score', 0),
        'awayScore': getattr(f, 'away_score', 0),
        'events': events,
        'structuredEvents': getattr(f, 'structured_events', []),
        'extraTime': bool(getattr(f, 'extra_time_played', False)),
        'penaltiesHome': getattr(f, 'penalties_home', None),
        'penaltiesAway': getattr(f, 'penalties_away', None),
        'provenance': 'hattrk',
        'stats': stats,
        'playerRatings': player_ratings,
        'homeXG': stats['xG']['home'],
        'awayXG': stats['xG']['away'],
        'possession': stats['possession']
    }


def get_all_clubs() -> List[Dict[str, Any]]:
    """Get all clubs from hattrk database (via JSON files)"""
    clubs = []

    # Clubs to exclude (fake/special clubs)
    EXCLUDED_CLUB_NAMES = {'ICON', 'HALL OF FUT', '—'}

    for club_id, club_info in _CLUB_DATA.items():
        # Only include male clubs with sufficient squad size
        if club_info.get("gender") != "Male":
            continue

        name = club_info.get("name", club_id)
        country = club_info.get("country", "Unknown")
        league = club_info.get("league", "Unknown")
        elo = club_info.get("elo", 1000)
        overall = club_info.get("overall", 60)
        squad_size = club_info.get("squad_size", 0)

        if squad_size < 11:
            continue

        # Exclude special/fake clubs
        if name in EXCLUDED_CLUB_NAMES:
            continue

        colors = club_info.get("colors") or get_club_colors(name)
        stadium_name = get_stadium_name(name, club_info)
        capacity = get_stadium_capacity(name)
        reputation = club_reputation(club_id, overall)

        clubs.append({
            'id': club_id,
            'name': name,
            'shortName': name[:3].upper() if len(name) >= 3 else name.upper(),
            'city': club_info.get("city", country),
            'nation': country,
            'reputation': reputation,
            'colors': colors,
            'finances': club_finances(club_id, reputation),
            'stadium': {
                'name': stadium_name,
                'capacity': capacity
            },
            'league': league,
            'elo': elo,
            'uniqueId': club_info.get("uniqueId")
        })

    # Sort by reputation descending
    clubs.sort(key=lambda x: x['reputation'], reverse=True)
    return clubs


# Players are read from data/database.csv so names, positions, ages and overalls
# are the real database values instead of hattrk object guesses.
_PLAYER_DB_CACHE: Optional[Dict[str, List[Dict[str, str]]]] = None
_ALL_PLAYERS_INDEX: Optional[Dict[str, Dict[str, str]]] = None


def _load_player_database() -> Dict[str, List[Dict[str, str]]]:
    """All rows of database.csv grouped by club name (lowercase)."""
    global _PLAYER_DB_CACHE, _ALL_PLAYERS_INDEX
    if _PLAYER_DB_CACHE is not None:
        return _PLAYER_DB_CACHE

    grouped: Dict[str, List[Dict[str, str]]] = {}
    player_index: Dict[str, Dict[str, str]] = {}
    try:
        with open(DATA_DIR / "database.csv", "r", encoding="utf-8", errors="replace", newline="") as fh:
            for row in csv.DictReader(fh):
                club = (row.get("club") or "").strip()
                if club:
                    grouped.setdefault(club.lower(), []).append(row)
                full_name = (row.get("full_name") or row.get("player_name") or "").strip().lower()
                player_name = (row.get("player_name") or "").strip().lower()
                if full_name:
                    existing = player_index.get(full_name)
                    if not existing or float(row.get("overall") or 0) > float(existing.get("overall") or 0):
                        player_index[full_name] = row
                if player_name and player_name not in player_index:
                    player_index[player_name] = row
    except Exception as e:
        print(f"[squad] failed to read database.csv: {e}")

    _PLAYER_DB_CACHE = grouped
    _ALL_PLAYERS_INDEX = player_index
    return grouped


def get_player_from_database(query: str) -> Optional[Dict[str, Any]]:
    """Look up player in database.csv by name or partial name."""
    _load_player_database()
    if not _ALL_PLAYERS_INDEX:
        return None
    q = (query or "").strip().lower()
    if not q:
        return None
    # 1. Exact match
    if q in _ALL_PLAYERS_INDEX:
        return _ALL_PLAYERS_INDEX[q]
    # 2. Substring match
    for key, row in _ALL_PLAYERS_INDEX.items():
        if q in key or key in q:
            return row
    return None


def _split_player_name(full_name: str) -> tuple:
    """'Erling Haaland' -> ('Erling', 'Haaland'), never duplicating the name."""
    parts = [p for p in (full_name or "").strip().split(" ") if p]
    if not parts:
        return "Player", ""
    if len(parts) == 1:
        return parts[0], ""
    return " ".join(parts[:-1]), parts[-1]


def _value_from_overall(overall: int, age: int = 25, position: str = "CM") -> int:
    """Transfer value calculated using realistic age curves, positions, and overall rating."""
    base = 10 ** (0.0593 * max(1, overall) + 2.742)

    # Age multiplier (Wonderkid / Peak / Veteran curve)
    if age <= 18:
        age_mult = 1.62
    elif age <= 20:
        age_mult = 1.48
    elif age <= 22:
        age_mult = 1.32
    elif age <= 24:
        age_mult = 1.18
    elif age <= 28:
        age_mult = 1.05
    elif age <= 30:
        age_mult = 0.88
    elif age <= 32:
        age_mult = 0.62
    elif age <= 34:
        age_mult = 0.38
    else:
        age_mult = 0.22

    pos = position.upper()
    if pos in ["ST", "CF", "LW", "RW"]:
        pos_mult = 1.08
    elif pos in ["CAM", "CM"]:
        pos_mult = 1.03
    elif pos in ["CDM", "CB", "LB", "RB", "LWB", "RWB"]:
        pos_mult = 0.94
    elif pos == "GK":
        pos_mult = 0.78
    else:
        pos_mult = 1.00

    val = base * age_mult * pos_mult
    if val >= 50_000_000:
        return int(round(val / 1_000_000.0) * 1_000_000)
    elif val >= 10_000_000:
        return int(round(val / 500_000.0) * 500_000)
    elif val >= 1_000_000:
        return int(round(val / 100_000.0) * 100_000)
    return max(100_000, int(round(val / 25_000.0) * 25_000))


def _wage_from_overall(overall: int, age: int = 25, position: str = "CM") -> int:
    """Weekly wage derived from realistic value tier."""
    val = _value_from_overall(overall, age, position)
    return max(2000, int(round(val / 320.0 / 1000.0)) * 1000)


def _squad_from_database(rows: List[Dict[str, str]], club_id: str) -> List[Dict[str, Any]]:
    squad: List[Dict[str, Any]] = []
    current_year = datetime.now().year

    # The csv carries several versions of some players - keep the highest rated one
    deduped: Dict[str, Dict[str, str]] = {}
    order: List[str] = []
    for row in rows:
        name = (row.get("full_name") or row.get("player_name") or "").strip().lower()
        if not name:
            continue
        if name not in deduped:
            deduped[name] = row
            order.append(name)
            continue
        try:
            if float(row.get("overall") or 0) > float(deduped[name].get("overall") or 0):
                deduped[name] = row
        except ValueError:
            pass
    rows = [deduped[name] for name in order]

    for index, row in enumerate(rows):
        full_name = (row.get("full_name") or row.get("player_name") or "").strip()
        player_name = (row.get("player_name") or "").strip()
        if not full_name:
            continue

        # Determine common football display name
        short_name = player_name
        p_words = (player_name or "").split()
        f_words = (full_name or "").split()
        if len(p_words) == 1 and len(f_words) >= 2:
            single = p_words[0].lower()
            first_word = f_words[0].lower()
            # If player_name is a surname in full_name (e.g. Cucurella in Marc Cucurella Saseta),
            # combine primary first name with player_name -> "Marc Cucurella"
            if single != first_word and single in [w.lower() for w in f_words]:
                short_name = f"{f_words[0]} {player_name}"

        display_name = short_name if short_name else full_name
        first_name, last_name = _split_player_name(display_name)

        positions = [p.strip() for p in (row.get("positions") or "").split(",") if p.strip()]
        position = positions[0] if positions else "CM"

        try:
            age = int(float(row.get("age") or 25))
        except ValueError:
            age = 25
        try:
            overall = int(float(row.get("overall") or 60))
        except ValueError:
            overall = 60
        try:
            ea_id = int(float(row.get("eaId") or 0))
        except ValueError:
            ea_id = 0
        try:
            weak_foot = int(float(row.get("weak_foot") or 3))
        except ValueError:
            weak_foot = 3
        try:
            skill_moves = int(float(row.get("skill_moves") or 3))
        except ValueError:
            skill_moves = 3

        def _stat(key: str) -> int:
            try:
                return int(float(row.get(key) or overall))
            except ValueError:
                return overall

        face_stats = {
            "pace": _stat("face_pace"),
            "shooting": _stat("face_shooting"),
            "passing": _stat("face_passing"),
            "dribbling": _stat("face_dribbling"),
            "defending": _stat("face_defending"),
            "physicality": _stat("face_physicality"),
        }

        detailed_stats = {
            "acceleration": _stat("stat_acceleration"),
            "sprintSpeed": _stat("stat_sprint_speed"),
            "positioning": _stat("stat_positioning"),
            "finishing": _stat("stat_finishing"),
            "shotPower": _stat("stat_shot_power"),
            "longShots": _stat("stat_long_shots"),
            "volleys": _stat("stat_volleys"),
            "penalties": _stat("stat_penalties"),
            "vision": _stat("stat_vision"),
            "crossing": _stat("stat_crossing"),
            "freeKickAccuracy": _stat("stat_free_kick_accuracy"),
            "shortPassing": _stat("stat_short_passing"),
            "longPassing": _stat("stat_long_passing"),
            "curve": _stat("stat_curve"),
            "dribbling": _stat("stat_dribbling"),
            "agility": _stat("stat_agility"),
            "balance": _stat("stat_balance"),
            "reactions": _stat("stat_reactions"),
            "ballControl": _stat("stat_ball_control"),
            "composure": _stat("stat_composure"),
            "interceptions": _stat("stat_interceptions"),
            "headingAccuracy": _stat("stat_heading_accuracy"),
            "defensiveAwareness": _stat("stat_defensive_awareness"),
            "standingTackle": _stat("stat_standing_tackle"),
            "slidingTackle": _stat("stat_sliding_tackle"),
            "jumping": _stat("stat_jumping"),
            "stamina": _stat("stat_stamina"),
            "strength": _stat("stat_strength"),
            "aggression": _stat("stat_aggression"),
        }

        playstyles_plus = [p.strip() for p in (row.get("playstyles_plus") or "").split(",") if p.strip()]
        playstyles_base = [p.strip() for p in (row.get("playstyles_base") or "").split(",") if p.strip()]
        fc_iq_roles = [r.strip() for r in (row.get("fc_iq_roles") or "").split(";") if r.strip()]

        squad.append({
            "id": f"{club_id}-{index}-{full_name.lower().replace(' ', '-')}",
            "firstName": first_name,
            "lastName": last_name,
            "fullName": full_name,
            "shortName": short_name or full_name,
            "eaId": ea_id,
            "rarity": (row.get("rarity") or "").strip() or None,
            "nationality": (row.get("nation") or "").strip() or "Unknown",
            "dateOfBirth": f"{current_year - age}-01-01",
            "position": position,
            "allPositions": positions,
            "clubId": club_id,
            "overall": overall,
            "age": age,
            "attributes": {
                "technical": _stat("face_passing"),
                "mental": _stat("face_defending"),
                "physical": _stat("face_physicality"),
                "goalkeeping": overall if position == "GK" else None,
            },
            "faceStats": face_stats,
            "detailedStats": detailed_stats,
            "playstylesPlus": playstyles_plus,
            "playstylesBase": playstyles_base,
            "fcIqRoles": fc_iq_roles,
            "height": (row.get("height") or "").strip() or None,
            "weight": (row.get("weight") or "").strip() or None,
            "preferredFoot": (row.get("preferred_foot") or "").strip() or "Right",
            "weakFoot": weak_foot,
            "skillMoves": skill_moves,
            "accelerateType": (row.get("accelerate_type") or "").strip() or None,
            "bodyType": (row.get("body_type") or "").strip() or None,
            "gender": (row.get("gender") or "").strip() or "Male",
            "value": _value_from_overall(overall, age, position),
            "wage": _wage_from_overall(overall, age, position),
            # Contract length is random: 1-5 years from this summer
            "contractUntil": f"{current_year + random.randint(1, 5)}-06-30",
            "morale": random.randint(55, 95),
            "condition": random.randint(75, 100),
        })

    return squad


def get_club_squad(club_name: str) -> Dict[str, Any]:
    """Get full squad for a club from data/database.csv"""
    matched = display_club_name(find_club(club_name) or club_name)
    # Use the dataset id so the reputation/finance tables (keyed by it) resolve;
    # a slug built from the name only matches clubs whose id happens to look alike.
    matched_info = _club_info_for(matched)
    club_id = matched_info.get("id") or matched.lower().replace(" ", "-").replace(".", "")

    player_db = _load_player_database()
    rows = player_db.get(club_name.strip().lower()) or player_db.get(matched.strip().lower(), [])
    squad = _squad_from_database(rows, club_id)

    # Fallback: hattrk club objects if the club isn't in the csv
    if not squad:
        clubs_data = load_clubs()
        for p in clubs_data.get(matched, []):
            name = getattr(p, "name", "") or "Player"
            first_name, last_name = _split_player_name(name)
            overall = int(getattr(p, "overall", 60) or 60)
            age = int(getattr(p, "age", 25) or 25)
            position = getattr(p, "primary_position", "CM")
            squad.append({
                "id": f"{club_id}-{name.lower().replace(' ', '-')}",
                "firstName": first_name,
                "lastName": last_name,
                "nationality": club_name.split(" ")[-1] if " " in club_name else "England",
                "dateOfBirth": f"{datetime.now().year - age}-01-01",
                "position": position,
                "clubId": club_id,
                "overall": overall,
                "age": age,
                "attributes": {
                    "technical": int(getattr(p, "face_passing", overall) or overall),
                    "mental": int(getattr(p, "face_defending", overall) or overall),
                    "physical": int(getattr(p, "face_physicality", overall) or overall),
                    "goalkeeping": overall if position == "GK" else None,
                },
                "value": _value_from_overall(overall, age, position),
                "wage": _wage_from_overall(overall, age, position),
                "contractUntil": f"{datetime.now().year + random.randint(1, 5)}-06-30",
                "morale": random.randint(40, 90),
                "condition": random.randint(70, 100),
            })

    if not squad:
        return {"club": club_name, "players": []}

    club_info = matched_info
    reputation = club_reputation(club_id, club_info.get("overall", 70))

    return {
        "club": {
            "id": club_id,
            "name": matched,
            "shortName": matched[:3].upper(),
            "city": club_info.get("city", "Unknown"),
            "nation": club_info.get("country", "Unknown"),
            "reputation": reputation,
            "colors": club_info.get("colors") or get_club_colors(matched),
            "finances": club_finances(club_id, reputation),
            "stadium": {
                "name": get_stadium_name(matched, club_info),
                "capacity": get_stadium_capacity(matched),
            },
            "uniqueId": club_info.get("uniqueId"),
        },
        "players": squad,
    }


def get_league_table(league_name: str) -> Dict[str, Any]:
    """Get league table (placeholder - would need hattrk league simulation)"""
    # This would require running a full season simulation
    # For now return mock data
    clubs_data = load_clubs()
    clubs_list = list(clubs_data.keys())[:20]

    table = []
    for i, club in enumerate(clubs_list):
        played = random.randint(10, 20)
        won = random.randint(5, played)
        drawn = random.randint(0, played - won)
        lost = played - won - drawn
        gf = won * 2 + drawn + random.randint(0, 10)
        ga = lost * 2 + drawn + random.randint(0, 10)
        table.append({
            'position': i + 1,
            'club': display_club_name(club),
            'played': played,
            'won': won,
            'drawn': drawn,
            'lost': lost,
            'gf': gf,
            'ga': ga,
            'gd': gf - ga,
            'points': won * 3 + drawn
        })

    table.sort(key=lambda x: (-x['points'], -x['gd'], -x['gf']))
    for i, t in enumerate(table):
        t['position'] = i + 1

    return {'league': league_name, 'table': table}
