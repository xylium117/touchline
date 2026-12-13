"""Unified shared domain models for all Touchline engines and APIs."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class CareerSave(BaseModel):
    id: str
    name: str
    seed: int
    current_date: str
    current_season: str
    user_club_id: str
    user_manager_id: str
    schema_version: int = 1
    simulation_detail: str = "standard"
    created_at: str
    updated_at: str


class Nation(BaseModel):
    id: str
    name: str
    confederation: str = "UEFA"
    ranking_points: float = 1000.0
    youth_rating: int = 70
    league_ids: List[str] = Field(default_factory=list)


class League(BaseModel):
    id: str
    name: str
    country: str
    continent: str = "Europe"
    tier: int = 1
    reputation: int = 75
    ucl_spots: int = 4
    uel_spots: int = 2
    uecl_spots: int = 1
    relegation_spots: int = 3
    promotion_spots: int = 0
    rules: Dict[str, Any] = Field(default_factory=dict)


class Competition(BaseModel):
    id: str
    name: str
    short_name: str
    comp_type: str  # league | cup | continental | international
    nation: Optional[str] = None
    reputation: int = 80
    prize_pool: int = 50_000_000
    rules: Dict[str, Any] = Field(default_factory=dict)


class Season(BaseModel):
    id: str  # e.g. "2024/25"
    start_date: str
    end_date: str
    is_active: bool = True
    summary: Dict[str, Any] = Field(default_factory=dict)


class Club(BaseModel):
    id: str
    name: str
    short_name: str
    city: str = ""
    nation: str
    league_id: Optional[str] = None
    reputation: int = 70
    elo: float = 1500.0
    balance: int = 10_000_000
    transfer_budget: int = 10_000_000
    wage_budget: int = 500_000
    debt: int = 0
    stadium_name: str = ""
    stadium_capacity: int = 25000
    colors: Dict[str, str] = Field(default_factory=dict)
    unique_id: Optional[int] = None
    tactics: Dict[str, Any] = Field(default_factory=dict)


class Player(BaseModel):
    id: str
    ea_id: Optional[int] = None
    first_name: str
    last_name: str
    full_name: str
    short_name: str
    nationality: str
    date_of_birth: str
    age: int
    position: str
    all_positions: List[str] = Field(default_factory=list)
    club_id: Optional[str] = None
    overall: int = 70
    potential: int = 75
    value: int = 1_000_000
    wage: int = 10_000
    contract_until: str = "2027-06-30"
    morale: int = 75
    condition: int = 100
    sharpness: int = 80
    squad_role: str = "Rotation"
    is_youth: bool = False
    retired: bool = False
    attributes: Dict[str, Any] = Field(default_factory=dict)
    career_stats: Dict[str, int] = Field(default_factory=lambda: {
        "appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0,
        "yellowCards": 0, "redCards": 0, "minutes": 0
    })


class Staff(BaseModel):
    id: str
    uid: Optional[int] = None
    first_name: str
    last_name: str
    full_name: str
    role: str  # assistant, coach, gk_coach, fitness, medical, scout, chief_scout, analyst, youth, director
    nationality: str
    age: int = 42
    club_id: Optional[str] = None
    wage: int = 15_000
    contract_until: str = "2027-06-30"
    reputation: int = 65
    assignment: Optional[str] = None
    attributes: Dict[str, int] = Field(default_factory=dict)


class Manager(BaseModel):
    id: str
    first_name: str
    last_name: str
    full_name: str
    nationality: str
    age: int = 40
    club_id: Optional[str] = None
    reputation: int = 60
    experience: int = 0
    tactical_style: str = "Balanced"
    preferred_formation: str = "4-3-3"
    coaching_license: str = "Continental Pro"
    is_user: bool = False
    wage: int = 25_000
    contract_until: str = "2027-06-30"
    attributes: Dict[str, int] = Field(default_factory=dict)
    stats: Dict[str, Any] = Field(default_factory=lambda: {
        "matches": 0, "wins": 0, "draws": 0, "losses": 0,
        "goalsFor": 0, "goalsAgainst": 0, "trophies": 0
    })


class Contract(BaseModel):
    id: str
    entity_type: str  # player | staff | manager
    entity_id: str
    club_id: str
    weekly_wage: int
    start_date: str
    end_date: str
    signing_bonus: int = 0
    appearance_bonus: int = 0
    goal_bonus: int = 0
    clean_sheet_bonus: int = 0
    loyalty_bonus: int = 0
    release_clause: Optional[int] = None
    optional_extension_years: int = 0
    status: str = "active"  # active | expiring | expired | terminated


class Fixture(BaseModel):
    id: str
    competition_id: str
    season_id: str
    round_name: str
    matchday: int = 1
    date: str
    home_club_id: str
    away_club_id: str
    status: str = "scheduled"  # scheduled | finished | postponed
    home_score: Optional[int] = None
    away_score: Optional[int] = None
    leg: int = 1
    aggregate_tie_id: Optional[str] = None


class Match(BaseModel):
    id: str
    fixture_id: str
    seed: int
    home_club_id: str
    away_club_id: str
    home_score: int
    away_score: int
    home_xg: float
    away_xg: float
    home_possession: float
    away_possession: float
    home_formation: str = "4-3-3"
    away_formation: str = "4-3-3"
    events: List[Dict[str, Any]] = Field(default_factory=list)
    stats: Dict[str, Any] = Field(default_factory=dict)
    player_ratings: Dict[str, Any] = Field(default_factory=dict)
    duration_ms: float = 0.0


class Transfer(BaseModel):
    id: str
    player_id: str
    from_club_id: Optional[str] = None
    to_club_id: str
    transfer_type: str = "permanent"  # permanent | loan | free | pre_contract
    fee: int = 0
    installments: Dict[str, Any] = Field(default_factory=dict)
    sell_on_pct: float = 0.0
    wage_offer: int = 0
    contract_years: int = 4
    status: str = "pending"  # pending | negotiating | agreed | completed | rejected | cancelled
    is_user_involved: bool = False
    created_date: str
    completed_date: Optional[str] = None
    notes: str = ""


class TrainingPlan(BaseModel):
    id: str
    club_id: str
    player_id: Optional[str] = None  # None => team-wide plan
    focus: str = "balanced"  # balanced | attacking | defending | tactical | physical | technical | goalkeeping
    intensity: str = "medium"  # light | medium | heavy
    schedule: Dict[str, str] = Field(default_factory=dict)
    updated_date: str


class Facility(BaseModel):
    id: str
    club_id: str
    facility_type: str  # training | academy | stadium | medical | sports_science | scouting | hq
    name: str
    level: int = 5
    max_level: int = 10
    quality: float = 50.0
    capacity: Optional[int] = None
    maintenance_cost: int = 25_000
    upgrading_to_level: Optional[int] = None
    upgrade_cost: int = 0
    upgrade_days_remaining: int = 0


class Injury(BaseModel):
    id: str
    player_id: str
    club_id: Optional[str] = None
    name: str
    severity: str  # minor | moderate | severe
    start_date: str
    expected_return_date: str
    days_remaining: int
    is_active: bool = True


class FinancialTransaction(BaseModel):
    id: str
    club_id: str
    date: str
    category: str  # gate_receipts | broadcast | prize_money | sponsorship | merchandise | transfer_in | transfer_out | wages | bonus | facility_maintenance | facility_upgrade | scouting | debt_interest | opening_balance
    amount: int  # positive = revenue, negative = expense
    description: str
    reference_id: Optional[str] = None


class ScoutingAssignment(BaseModel):
    id: str
    club_id: str
    scout_id: str
    scope: str  # region | nation | player | youth | opposition
    target: str
    progress: float = 0.0
    confidence: float = 0.0
    knowledge: float = 0.0
    status: str = "active"  # active | completed | cancelled
    started_date: str
    report: Dict[str, Any] = Field(default_factory=dict)


class Achievement(BaseModel):
    id: str
    key: str
    title: str
    category: str
    description: str
    progress: int = 0
    target: int = 1
    unlocked_at: Optional[str] = None


class HistoricalRecord(BaseModel):
    id: str
    scope: str  # club | league | competition | manager | player | transfer
    category: str
    season_id: str
    holder_id: str
    holder_name: str
    value: float
    display_value: str
    metadata: Dict[str, Any] = Field(default_factory=dict)
