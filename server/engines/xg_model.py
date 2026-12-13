"""Calibrated Logistic Regression Expected Goals (xG) & Expected Assists (xA) model."""

import math
from typing import Any, Dict

XG_MODEL_VERSION = "xg-logistic-v1.0"

PITCH_LENGTH = 105.0
PITCH_WIDTH = 68.0
GOAL_X = 105.0
GOAL_Y = 34.0
GOAL_HALF_WIDTH = 3.66


def compute_shot_xg(
    x: float,
    y: float,
    shot_type: str = "open_play",
    defenders_in_lane: int = 1,
    is_one_on_one: bool = False,
    is_rebound: bool = False,
    finishing_attr: int = 75,
) -> Dict[str, Any]:
    """
    Compute calibrated shot xG on a 105x68m pitch attacking towards x = 105.0, y = 34.0.
    Returns xG bounded strictly in [0.01, 0.98] plus recorded input features.
    """
    cx = max(0.0, min(PITCH_LENGTH, float(x)))
    cy = max(0.0, min(PITCH_WIDTH, float(y)))

    if shot_type == "penalty":
        return {
            "xg": 0.76,
            "modelVersion": XG_MODEL_VERSION,
            "features": {"distance": 11.0, "angleRad": 0.64, "shotType": "penalty"},
        }

    dx = max(0.5, GOAL_X - cx)
    dy = abs(cy - GOAL_Y)
    distance = math.hypot(dx, dy)

    # Visible goal mouth angle
    y_top = GOAL_Y - GOAL_HALF_WIDTH
    y_bot = GOAL_Y + GOAL_HALF_WIDTH
    a1 = math.atan2(y_top - cy, dx)
    a2 = math.atan2(y_bot - cy, dx)
    angle = abs(a2 - a1)

    # Logistic linear predictor calibrated to football shot distributions
    z = -0.35 - 0.115 * distance + 1.45 * angle
    if shot_type == "header":
        z -= 0.45
    elif shot_type == "free_kick":
        z -= 0.30
    elif shot_type == "counter":
        z += 0.25

    if is_one_on_one:
        z += 0.75
    if is_rebound:
        z += 0.45

    z -= max(0, int(defenders_in_lane) - 1) * 0.22
    z += ((max(40, min(99, int(finishing_attr))) - 75) / 25.0) * 0.18

    prob = 1.0 / (1.0 + math.exp(-z))
    xg = round(max(0.01, min(0.98, prob)), 4)

    return {
        "xg": xg,
        "modelVersion": XG_MODEL_VERSION,
        "features": {
            "distance": round(distance, 2),
            "angleRad": round(angle, 3),
            "shotType": shot_type,
            "defendersInLane": defenders_in_lane,
            "isOneOnOne": is_one_on_one,
            "isRebound": is_rebound,
        },
    }


def compute_xa(shot_xg: float, assist_type: str = "open_play") -> float:
    """Attribute shot xG to the pass that created the chance."""
    if assist_type == "none":
        return 0.0
    mult = 0.92 if assist_type == "set_piece" else 1.0
    return round(max(0.0, min(0.98, float(shot_xg) * mult)), 4)
