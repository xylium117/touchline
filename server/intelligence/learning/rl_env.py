"""Tactical RL Environment wrapping real Hattrk LiveMatchSession."""

from typing import Any, Dict, Tuple
import numpy as np

from engines.live_match import LiveMatchSession


RL_ACTIONS = [
    {"name": "keep_current", "patch": {}},
    {"name": "balanced", "patch": {"mentality": "balanced"}},
    {"name": "high_press", "patch": {"mentality": "high_press", "pressingTrigger": "counterpress"}},
    {"name": "low_block", "patch": {"mentality": "low_block", "pressingTrigger": "regroup"}},
    {"name": "attacking_overload", "patch": {"mentality": "attacking_overload", "formation": "4-2-3-1"}},
    {"name": "defensive_532", "patch": {"mentality": "low_block", "formation": "5-3-2"}},
]


class TacticalMatchEnv:
    """15-minute decision-interval RL environment backed by Hattrk PossessionEngine."""

    state_dim = 10
    action_dim = len(RL_ACTIONS)

    def __init__(self, home_club: Dict[str, Any], away_club: Dict[str, Any], seed: int = 2026):
        self.home_club = home_club
        self.away_club = away_club
        self.seed = seed
        self.session: LiveMatchSession | None = None
        self._prev_gd = 0.0
        self._prev_xgd = 0.0

    def reset(self, seed: int | None = None) -> np.ndarray:
        s = seed if seed is not None else self.seed
        self.session = LiveMatchSession("rl_env", "rl_career", "rl_fix", self.home_club, self.away_club, s)
        self._prev_gd = 0.0
        self._prev_xgd = 0.0
        return self._get_state(self.session.snapshot())

    def _get_state(self, snap: Dict[str, Any]) -> np.ndarray:
        h_xi = snap.get("homeXI") or []
        a_xi = snap.get("awayXI") or []
        avg_fit_h = sum(p.get("fitness", 90) for p in h_xi) / max(1, len(h_xi)) / 100.0
        avg_fit_a = sum(p.get("fitness", 90) for p in a_xi) / max(1, len(a_xi)) / 100.0
        return np.array([
            float(snap["minute"]) / 90.0,
            float(snap["homeScore"] - snap["awayScore"]) / 4.0,
            float(snap["homeXG"] - snap["awayXG"]) / 3.0,
            float(snap["possession"]["home"]) / 100.0,
            avg_fit_h,
            avg_fit_a,
            1.0 if snap["homeClub"]["formation"] == "4-3-3" else 0.0,
            1.0 if snap["homeClub"]["formation"] == "4-2-3-1" else 0.0,
            1.0 if snap["homeClub"]["formation"] == "5-3-2" else 0.0,
            1.0 if snap["homeScore"] < snap["awayScore"] else 0.0,
        ], dtype=np.float64)

    def step(self, action_idx: int) -> Tuple[np.ndarray, float, bool, Dict[str, Any]]:
        assert self.session is not None
        act = RL_ACTIONS[int(action_idx) % len(RL_ACTIONS)]
        if act["patch"]:
            self.session.apply_tactical_change("home", act["patch"])
        snap = self.session.step_minutes(15)

        gd = float(snap["homeScore"] - snap["awayScore"])
        xgd = float(snap["homeXG"] - snap["awayXG"])
        h_xi = snap.get("homeXI") or []
        avg_fit_h = sum(p.get("fitness", 90) for p in h_xi) / max(1, len(h_xi)) / 100.0
        fatigue_pen = max(0.0, 0.72 - avg_fit_h) * 0.5

        reward = (gd - self._prev_gd) + 0.6 * (xgd - self._prev_xgd) - 0.15 * fatigue_pen
        self._prev_gd = gd
        self._prev_xgd = xgd
        done = bool(snap["finished"])
        return self._get_state(snap), round(float(reward), 4), done, {"action": act["name"], "minute": snap["minute"]}


def documented_baseline_policy(state: np.ndarray) -> int:
    """Deterministic documented baseline policy: defend lead late, press when trailing."""
    minute_norm = state[0]
    goal_diff_norm = state[1]
    if minute_norm >= 0.65 and goal_diff_norm > 0.1:
        return 5  # defensive_532
    if minute_norm >= 0.65 and goal_diff_norm < -0.1:
        return 4  # attacking_overload
    if goal_diff_norm < 0.0:
        return 2  # high_press
    return 1      # balanced
