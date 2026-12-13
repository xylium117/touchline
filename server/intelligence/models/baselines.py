"""Statistical Baselines: Closed-form Ridge Regression, L-BFGS-B Logistic Regression, Poisson Model."""

import json
import math
from pathlib import Path
from typing import Any, Dict, Optional, Tuple
import numpy as np
from scipy.optimize import minimize


class RidgeBaseline:
    """Closed-form L2-regularized linear regression baseline."""

    def __init__(self, alpha: float = 1.0):
        self.alpha = float(alpha)
        self.weights: Optional[np.ndarray] = None
        self.bias: float = 0.0
        self.x_mean: Optional[np.ndarray] = None
        self.x_std: Optional[np.ndarray] = None

    def fit(self, X: np.ndarray, y: np.ndarray) -> "RidgeBaseline":
        self.x_mean = np.mean(X, axis=0, keepdims=True)
        self.x_std = np.std(X, axis=0, keepdims=True)
        self.x_std = np.where(self.x_std < 1e-6, 1.0, self.x_std)
        xn = (X - self.x_mean) / self.x_std
        self.bias = float(np.mean(y))
        yc = y.ravel() - self.bias
        d = xn.shape[1]
        gram = xn.T @ xn + self.alpha * np.eye(d)
        self.weights = np.linalg.solve(gram, xn.T @ yc)
        return self

    def predict(self, X: np.ndarray) -> np.ndarray:
        assert self.weights is not None and self.x_mean is not None and self.x_std is not None
        xn = (X - self.x_mean) / self.x_std
        return xn @ self.weights + self.bias

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        np.savez(str(path), weights=self.weights, bias=np.array([self.bias]), x_mean=self.x_mean, x_std=self.x_std)

    @classmethod
    def load(cls, path: Path) -> "RidgeBaseline":
        d = np.load(str(path))
        m = cls()
        m.weights = d["weights"]
        m.bias = float(d["bias"][0])
        m.x_mean = d["x_mean"]
        m.x_std = d["x_std"]
        return m


class LogisticBaseline:
    """L2-regularized Multinomial/Binary Logistic Regression via SciPy L-BFGS-B."""

    def __init__(self, reg: float = 1e-2):
        self.reg = reg
        self.w: Optional[np.ndarray] = None
        self.b: float = 0.0
        self.x_mean: Optional[np.ndarray] = None
        self.x_std: Optional[np.ndarray] = None

    def fit(self, X: np.ndarray, y: np.ndarray) -> "LogisticBaseline":
        self.x_mean = np.mean(X, axis=0, keepdims=True)
        self.x_std = np.std(X, axis=0, keepdims=True)
        self.x_std = np.where(self.x_std < 1e-6, 1.0, self.x_std)
        xn = (X - self.x_mean) / self.x_std
        yv = y.ravel().astype(np.float64)
        d = xn.shape[1]

        def obj(params: np.ndarray) -> Tuple[float, np.ndarray]:
            w, b = params[:d], params[d]
            z = np.clip(xn @ w + b, -30.0, 30.0)
            p = 1.0 / (1.0 + np.exp(-z))
            loss = -np.mean(yv * np.log(np.clip(p, 1e-9, 1.0)) + (1.0 - yv) * np.log(np.clip(1.0 - p, 1e-9, 1.0)))
            loss += 0.5 * self.reg * float(np.sum(w * w))
            err = (p - yv) / len(yv)
            gw = xn.T @ err + self.reg * w
            gb = float(np.sum(err))
            return float(loss), np.append(gw, gb)

        res = minimize(obj, np.zeros(d + 1), jac=True, method="L-BFGS-B")
        self.w = res.x[:d]
        self.b = float(res.x[d])
        return self

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        assert self.w is not None and self.x_mean is not None and self.x_std is not None
        xn = (X - self.x_mean) / self.x_std
        z = np.clip(xn @ self.w + self.b, -30.0, 30.0)
        return 1.0 / (1.0 + np.exp(-z))


class PoissonMatchModel:
    """Calibrated Poisson goal distribution model for match outcome probabilities."""

    @staticmethod
    def predict_outcome_probs(lambda_home: float, lambda_away: float, max_goals: int = 8) -> Dict[str, float]:
        lh = max(0.15, min(4.5, float(lambda_home)))
        la = max(0.15, min(4.5, float(lambda_away)))
        p_h = [math.exp(-lh) * (lh ** k) / math.factorial(k) for k in range(max_goals + 1)]
        p_a = [math.exp(-la) * (la ** k) / math.factorial(k) for k in range(max_goals + 1)]
        win_h = draw = win_a = 0.0
        for i, ph in enumerate(p_h):
            for j, pa in enumerate(p_a):
                if i > j:
                    win_h += ph * pa
                elif i == j:
                    draw += ph * pa
                else:
                    win_a += ph * pa
        tot = max(1e-9, win_h + draw + win_a)
        return {
            "homeWin": round(win_h / tot, 4),
            "draw": round(draw / tot, 4),
            "awayWin": round(win_a / tot, 4),
            "expectedHomeGoals": round(lh, 2),
            "expectedAwayGoals": round(la, 2),
        }
