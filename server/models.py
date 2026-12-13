from typing import List, Optional, Dict, Any
from pydantic import BaseModel, Field


class Club(BaseModel):
    id: str
    name: str
    shortName: str
    city: str
    nation: str
    reputation: int
    colors: dict
    finances: dict
    stadium: dict
    league: Optional[str] = None
    elo: Optional[int] = None
    uniqueId: Optional[int] = None


class PlayerAttributes(BaseModel):
    technical: int
    mental: int
    physical: int
    goalkeeping: Optional[int] = None


class Player(BaseModel):
    id: str
    firstName: str
    lastName: str
    shortName: Optional[str] = None
    fullName: Optional[str] = None
    nationality: str
    dateOfBirth: str
    position: str
    clubId: str
    attributes: PlayerAttributes
    value: int
    wage: int
    contractUntil: str
    morale: int
    condition: int


class Staff(BaseModel):
    id: str
    firstName: str
    lastName: str
    role: str
    nationality: str
    attributes: dict
    contractUntil: str


class Fixture(BaseModel):
    id: str
    homeTeamId: str
    awayTeamId: str
    date: str
    competitionId: str
    status: str
    homeScore: Optional[int] = None
    awayScore: Optional[int] = None


class Competition(BaseModel):
    id: str
    name: str
    shortName: str
    color: str


class MatchSimulationRequest(BaseModel):
    homeClub: str
    awayClub: str
    homeFormation: str = "4-3-3"
    awayFormation: str = "4-3-3"
    homeTactics: dict = Field(default_factory=dict)
    awayTactics: dict = Field(default_factory=dict)
    venue: Optional[str] = None
    competition: str = "friendly"
    savecard: bool = False


class MatchEvent(BaseModel):
    minute: int
    type: str  # goal, card, substitution, etc.
    team: str
    player: Optional[str] = None
    description: str
    xG: Optional[float] = None


class PlayerRating(BaseModel):
    name: str
    position: str
    rating: float
    goals: int = 0
    assists: int = 0
    shots: int = 0
    passes: int = 0
    tackles: int = 0


class MatchStats(BaseModel):
    possession: dict
    shots: dict
    shotsOnTarget: dict
    corners: dict
    fouls: dict
    yellowCards: dict
    redCards: dict
    xG: dict


class MatchSimulationResponse(BaseModel):
    homeScore: int
    awayScore: int
    events: List[MatchEvent]
    stats: MatchStats
    playerRatings: dict  # home/away -> List[PlayerRating]
    homeXG: float
    awayXG: float
    possession: dict


class SquadPlayer(BaseModel):
    id: str
    firstName: str
    lastName: str
    shortName: Optional[str] = None
    fullName: Optional[str] = None
    eaId: Optional[int] = None
    rarity: Optional[str] = None
    nationality: str
    dateOfBirth: str
    position: str
    allPositions: Optional[List[str]] = None
    clubId: str
    attributes: dict
    faceStats: Optional[Dict[str, Any]] = None
    detailedStats: Optional[Dict[str, Any]] = None
    playstylesPlus: Optional[List[str]] = None
    playstylesBase: Optional[List[str]] = None
    fcIqRoles: Optional[List[str]] = None
    height: Optional[str] = None
    weight: Optional[str] = None
    preferredFoot: Optional[str] = None
    weakFoot: Optional[int] = None
    skillMoves: Optional[int] = None
    accelerateType: Optional[str] = None
    bodyType: Optional[str] = None
    gender: Optional[str] = None
    overall: Optional[int] = None
    age: Optional[int] = None
    value: int
    wage: int
    contractUntil: str
    morale: int
    condition: int


class ClubSquadResponse(BaseModel):
    club: Club
    players: List[SquadPlayer]


class LeagueTableEntry(BaseModel):
    position: int
    club: str
    played: int
    won: int
    drawn: int
    lost: int
    gf: int
    ga: int
    gd: int
    points: int


class LeagueTableResponse(BaseModel):
    league: str
    table: List[LeagueTableEntry]


class ErrorResponse(BaseModel):
    detail: str
