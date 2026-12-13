"""Advanced Football Analytics Models: xT, EPV, VAEP, OBV, xOVA, PSxG, xPTS, PPDA, Field Tilt, xG Chain & xG Buildup."""

import math
from typing import Any, Dict, List

XT_MODEL_VERSION = "xt-grid-12x8-v1.0"
EPV_MODEL_VERSION = "epv-grid-v1.0"
VAEP_MODEL_VERSION = "vaep-v1.0"
OBV_MODEL_VERSION = "obv-v1.0"
XOVA_MODEL_VERSION = "xova-v1.0"
PSXG_MODEL_VERSION = "psxg-v1.0"
XPTS_MODEL_VERSION = "xpts-poisson-v1.0"

XT_GRID_12X8 = [
    [0.006, 0.007, 0.008, 0.010, 0.012, 0.016, 0.022, 0.030, 0.042, 0.062, 0.088, 0.110],
    [0.007, 0.008, 0.010, 0.012, 0.015, 0.020, 0.028, 0.040, 0.058, 0.088, 0.130, 0.165],
    [0.008, 0.010, 0.012, 0.015, 0.019, 0.026, 0.038, 0.055, 0.082, 0.128, 0.195, 0.255],
    [0.009, 0.011, 0.014, 0.017, 0.022, 0.030, 0.045, 0.068, 0.105, 0.168, 0.265, 0.360],
    [0.009, 0.011, 0.014, 0.017, 0.022, 0.030, 0.045, 0.068, 0.105, 0.168, 0.265, 0.360],
    [0.008, 0.010, 0.012, 0.015, 0.019, 0.026, 0.038, 0.055, 0.082, 0.128, 0.195, 0.255],
    [0.007, 0.008, 0.010, 0.012, 0.015, 0.020, 0.028, 0.040, 0.058, 0.088, 0.130, 0.165],
    [0.006, 0.007, 0.008, 0.010, 0.012, 0.016, 0.022, 0.030, 0.042, 0.062, 0.088, 0.110],
]


def _xt_cell(x: float, y: float) -> float:
    col = max(0, min(11, int((max(0.0, min(105.0, float(x))) / 105.0) * 12)))
    row = max(0, min(7, int((max(0.0, min(68.0, float(y))) / 68.0) * 8)))
    return XT_GRID_12X8[row][col]


def compute_xt_added(x: float, y: float, end_x: float, end_y: float, outcome: str = "success") -> float:
    if outcome != "success":
        return 0.0
    return round(_xt_cell(end_x, end_y) - _xt_cell(x, y), 4)


def compute_epv_added(x: float, y: float, end_x: float, end_y: float, outcome: str = "success") -> float:
    """Expected Possession Value: xT delta weighted by possession retention probability."""
    if outcome != "success":
        return round(-0.015 * (1.0 - float(x) / 105.0), 4)
    retention_prob = 0.92 - 0.18 * (float(end_x) / 105.0)
    return round((_xt_cell(end_x, end_y) - _xt_cell(x, y)) * retention_prob + 0.004, 4)


def compute_vaep_added(event_type: str, x: float, y: float, end_x: float | None, end_y: float | None, outcome: str, xg: float = 0.0) -> float:
    """Valuing Actions by Estimating Probabilities: ΔP(score) - ΔP(concede)."""
    if event_type == "shot":
        return round((1.0 - xg) * 0.55 if outcome == "goal" else xg * 0.35, 4)
    if event_type in ("pass", "carry", "dribble") and end_x is not None and end_y is not None:
        if outcome == "success":
            return round((_xt_cell(end_x, end_y) - _xt_cell(x, y)) * 0.9, 4)
        return round(-0.02 * (1.0 - float(x) / 105.0), 4)
    if event_type in ("tackle", "interception", "clearance", "block", "recovery"):
        if outcome == "success":
            danger_prevented = 0.04 * (1.0 - float(x) / 105.0) + 0.01
            return round(danger_prevented, 4)
        return -0.015
    if event_type == "save":
        return round(max(0.05, float(xg) * 0.8), 4)
    return 0.0


def compute_obv(event_type: str, x: float, y: float, end_x: float | None, end_y: float | None, outcome: str, xg: float = 0.0) -> float:
    """On-Ball Value combining offensive threat gain and defensive risk reduction."""
    return round(compute_vaep_added(event_type, x, y, end_x, end_y, outcome, xg) * 1.05, 4)


def compute_xova(xt_val: float, xg_val: float, xa_val: float) -> float:
    """Expected Offensive Value Added across progression & chance creation."""
    return round(float(xt_val) * 0.65 + float(xg_val) * 0.25 + float(xa_val) * 0.25, 4)


def compute_psxg(shot_xg: float, outcome: str) -> float:
    if outcome not in ("goal", "saved"):
        return 0.0
    base = max(0.01, min(0.98, float(shot_xg)))
    if outcome == "goal":
        return round(min(0.99, base * 1.25 + 0.12), 4)
    return round(min(0.90, base * 0.92), 4)


def compute_xpts(home_xg: float, away_xg: float, max_goals: int = 10) -> Dict[str, float]:
    hx = max(0.05, float(home_xg))
    ax = max(0.05, float(away_xg))

    def _poisson_pmf(lam: float, k: int) -> float:
        return math.exp(-lam) * (lam ** k) / math.factorial(k)

    hp = [_poisson_pmf(hx, k) for k in range(max_goals + 1)]
    ap = [_poisson_pmf(ax, k) for k in range(max_goals + 1)]

    hw = dr = aw = 0.0
    for i in range(max_goals + 1):
        for j in range(max_goals + 1):
            p = hp[i] * ap[j]
            if i > j:
                hw += p
            elif i == j:
                dr += p
            else:
                aw += p

    return {
        "homeXPTS": round(hw * 3.0 + dr * 1.0, 3),
        "awayXPTS": round(aw * 3.0 + dr * 1.0, 3),
        "homeWinProb": round(hw * 100.0, 1),
        "drawProb": round(dr * 100.0, 1),
        "awayWinProb": round(aw * 100.0, 1),
    }


def compute_ppda(opp_passes_att60: int, team_def_actions_att60: int) -> float:
    return round(float(opp_passes_att60) / max(1, int(team_def_actions_att60)), 2)


def compute_field_tilt(team_f3_passes: int, total_f3_passes: int) -> float:
    if total_f3_passes <= 0:
        return 50.0
    return round((float(team_f3_passes) / float(total_f3_passes)) * 100.0, 1)


def compute_xg_chain(events: List[Dict[str, Any]]) -> Dict[str, float]:
    poss_xg: Dict[int, float] = {}
    poss_players: Dict[int, set] = {}
    for ev in events:
        pid = int(ev.get("possession_id") or 0)
        if pid <= 0:
            continue
        if ev.get("event_type") == "shot":
            poss_xg[pid] = poss_xg.get(pid, 0.0) + float(ev.get("xg") or 0.0)
        if ev.get("player_id"):
            poss_players.setdefault(pid, set()).add(ev["player_id"])

    chain: Dict[str, float] = {}
    for pid, xg_val in poss_xg.items():
        for player_id in poss_players.get(pid, ()):
            chain[player_id] = round(chain.get(player_id, 0.0) + xg_val, 4)
    return chain


def compute_xg_buildup(events: List[Dict[str, Any]]) -> Dict[str, float]:
    """xG Chain excluding the final shooter and final key-pass assister."""
    poss_xg: Dict[int, float] = {}
    poss_excluded: Dict[int, set] = {}
    poss_players: Dict[int, set] = {}
    for ev in events:
        pid = int(ev.get("possession_id") or 0)
        if pid <= 0:
            continue
        if ev.get("event_type") == "shot":
            poss_xg[pid] = poss_xg.get(pid, 0.0) + float(ev.get("xg") or 0.0)
            if ev.get("player_id"):
                poss_excluded.setdefault(pid, set()).add(ev["player_id"])
            meta = ev.get("meta") or {}
            if meta.get("assisterId"):
                poss_excluded.setdefault(pid, set()).add(meta["assisterId"])
        elif ev.get("player_id"):
            poss_players.setdefault(pid, set()).add(ev["player_id"])

    buildup: Dict[str, float] = {}
    for pid, xg_val in poss_xg.items():
        excl = poss_excluded.get(pid, set())
        for player_id in poss_players.get(pid, ()):
            if player_id not in excl:
                buildup[player_id] = round(buildup.get(player_id, 0.0) + xg_val, 4)
    return buildup
