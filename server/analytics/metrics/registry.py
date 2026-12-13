"""Centralized Metric Registry covering all 20 Touchline statistical categories."""

from dataclasses import asdict, dataclass
from typing import Any, Dict, List, Optional


@dataclass(frozen=True)
class MetricDefinition:
    id: str
    name: str
    description: str
    category: str
    unit: str
    formula: str
    source_events: List[str]
    aggregation: str  # sum | mean | ratio | rate_per90 | streak | model
    per90_compatible: bool
    entity_types: List[str]
    min_minutes: int
    version: str
    status: str  # implemented | unsupported_by_simulation_data
    limitations: str = ""

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


CATEGORIES = [
    "general", "attacking", "shooting", "chance_creation", "passing",
    "possession", "dribbling", "defensive", "pressing", "goalkeeping",
    "physical", "tactical", "spatial", "set_pieces", "advanced",
    "development", "squad", "transfers", "finance", "historical",
]

_METRICS: List[MetricDefinition] = [
    MetricDefinition("win_pct", "Win Percentage", "Share of matches won.", "general", "%", "(wins / played) * 100", ["match"], "ratio", False, ["team"], 0, "1.0", "implemented"),
    MetricDefinition("unbeaten_streak", "Unbeaten Streak", "Current consecutive matches without defeat.", "general", "matches", "count(consecutive W or D from latest)", ["match"], "streak", False, ["team"], 0, "1.0", "implemented"),
    MetricDefinition("goals", "Goals", "Total goals scored.", "attacking", "count", "sum(outcome == 'goal')", ["shot"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("xg", "Expected Goals (xG)", "Calibrated logistic probability of shot scoring.", "shooting", "xG", "sum(compute_shot_xg(shot))", ["shot"], "sum", True, ["player", "team", "match"], 0, "xg-logistic-v1.0", "implemented"),
    MetricDefinition("xa", "Expected Assists (xA)", "Shot xG attributed to the chance-creating pass.", "chance_creation", "xA", "sum(compute_xa(shot_xg))", ["shot", "pass"], "sum", True, ["player", "team"], 0, "xg-logistic-v1.0", "implemented"),
    MetricDefinition("pass_accuracy", "Pass Completion %", "Share of attempted passes completed.", "passing", "%", "(passes_completed / passes) * 100", ["pass"], "ratio", False, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("progressive_passes", "Progressive Passes", "Completed passes advancing >=12m toward opponent goal.", "passing", "count", "count(pass.end_x - pass.x >= 12 and success)", ["pass"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("possession_pct", "Possession %", "Share of match possession.", "possession", "%", "mean(match.possession)", ["match"], "mean", False, ["team", "match"], 0, "1.0", "implemented"),
    MetricDefinition("progressive_carries", "Progressive Carries", "Ball carries advancing significantly toward goal.", "dribbling", "count", "sum(match_player_stats.progressive_carries)", ["carry"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("tackles", "Tackles", "Total tackles executed.", "defensive", "count", "count(event_type == 'tackle')", ["tackle"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("interceptions", "Interceptions", "Total passes intercepted.", "defensive", "count", "count(event_type == 'interception')", ["interception"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("ppda", "PPDA", "Opponent passes allowed per defensive action in attacking 60%.", "pressing", "ratio", "opp_passes_att60 / max(1, def_actions_att60)", ["pass", "tackle", "interception", "pressure"], "ratio", False, ["team", "match"], 0, "1.0", "implemented"),
    MetricDefinition("psxg_faced", "Post-Shot xG Faced", "Post-shot expected goals on shots on target faced by GK.", "goalkeeping", "PSxG", "sum(compute_psxg(shot_xg, outcome))", ["shot"], "sum", True, ["player", "team"], 0, "psxg-v1.0", "implemented"),
    MetricDefinition("goals_prevented", "Goals Prevented", "Post-shot xG faced minus goals conceded.", "goalkeeping", "goals", "psxg_faced - goals_conceded", ["shot"], "sum", True, ["player", "team"], 0, "psxg-v1.0", "implemented"),
    MetricDefinition("distance_km", "Distance Covered", "Estimated match distance covered from Hattrk stamina model.", "physical", "km", "sum(match_player_stats.distance_km)", ["match"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("gps_decelerations", "High-Speed Decelerations", "10Hz GPS deceleration count.", "physical", "count", "N/A", [], "sum", True, ["player"], 0, "N/A", "unsupported_by_simulation_data", "Hattrk does not simulate 10Hz GPS biometric acceleration."),
    MetricDefinition("team_compactness", "Team Length & Width", "Spatial bounding box of average passing node positions.", "tactical", "meters", "max(x)-min(x), max(y)-min(y)", ["pass"], "model", False, ["team", "match"], 0, "1.0", "implemented"),
    MetricDefinition("xt_added", "Expected Threat (xT) Added", "Threat gained by moving ball across 12x8 pitch grid.", "spatial", "xT", "sum(grid[end] - grid[start])", ["pass", "carry"], "sum", True, ["player", "team"], 0, "xt-grid-12x8-v1.0", "implemented"),
    MetricDefinition("set_piece_xg", "Set-Piece xG", "Expected goals generated from set-piece shots.", "set_pieces", "xG", "sum(shot.xg where shot_type in ('corner','free_kick','penalty'))", ["shot"], "sum", True, ["player", "team"], 0, "1.0", "implemented"),
    MetricDefinition("xpts", "Expected Points (xPTS)", "Poisson-derived expected points from match xG & xGA.", "advanced", "pts", "sum(3*P(win) + 1*P(draw))", ["shot"], "model", False, ["team", "match"], 0, "xpts-poisson-v1.0", "implemented"),
    MetricDefinition("field_tilt", "Field Tilt %", "Share of final-third passes belonging to the team.", "advanced", "%", "(team_f3_passes / total_f3_passes) * 100", ["pass"], "ratio", False, ["team", "match"], 0, "1.0", "implemented"),
    MetricDefinition("xg_chain", "xG Chain", "Total xG of possessions a player participated in.", "advanced", "xG", "sum(possession_xg for player_possessions)", ["shot", "pass"], "sum", True, ["player"], 0, "1.0", "implemented"),
    MetricDefinition("ovr_growth", "Overall Development Delta", "Net OVR change over career/season.", "development", "OVR", "sum(player_progression_history.delta)", ["development"], "sum", False, ["player"], 0, "1.0", "implemented"),
    MetricDefinition("squad_avg_age", "Squad Average Age", "Mean age of active squad.", "squad", "years", "mean(players.age)", ["squad"], "mean", False, ["team"], 0, "1.0", "implemented"),
    MetricDefinition("net_transfer_spend", "Net Transfer Spend", "Transfer fees paid minus transfer fees received.", "transfers", "currency", "sum(transfer_out) - sum(transfer_in)", ["transfer"], "sum", False, ["team"], 0, "1.0", "implemented"),
    MetricDefinition("operating_net_cashflow", "Net Operating Cash Flow", "Total non-opening revenue minus total expenses.", "finance", "currency", "sum(revenue) - sum(expenses)", ["finance"], "sum", False, ["team"], 0, "1.0", "implemented"),
    MetricDefinition("season_records", "Historical Season Champions", "Persisted season-by-season title & record holders.", "historical", "records", "count(historical_records)", ["record"], "sum", False, ["competition", "club"], 0, "1.0", "implemented"),
]

METRIC_REGISTRY: Dict[str, MetricDefinition] = {m.id: m for m in _METRICS}


def get_metric(metric_id: str) -> Optional[MetricDefinition]:
    return METRIC_REGISTRY.get(metric_id)


def list_metrics(category: Optional[str] = None) -> List[Dict[str, Any]]:
    items = _METRICS if not category or category == "all" else [m for m in _METRICS if m.category == category]
    return [m.to_dict() for m in items]


def list_categories() -> List[str]:
    return list(CATEGORIES)
