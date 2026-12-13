"""Adaptive compute acceleration layer with NumPy vectorization, optional GPU/Numba, and CPU fallback."""

import importlib.util
import time
from typing import Any, Dict, Tuple
import numpy as np


class ComputeBackend:
    """Detects available hardware acceleration and provides vectorized simulation primitives."""

    def __init__(self):
        self.has_numpy = True
        self.has_numba = importlib.util.find_spec("numba") is not None
        self.has_torch = importlib.util.find_spec("torch") is not None
        self.has_cuda = False
        if self.has_torch:
            try:
                import torch
                self.has_cuda = bool(torch.cuda.is_available())
            except Exception:
                self.has_cuda = False

        self.active_backend = "cuda_torch" if self.has_cuda else ("numba_cpu" if self.has_numba else "numpy_cpu")

    def capabilities(self) -> Dict[str, Any]:
        return {
            "activeBackend": self.active_backend,
            "numpy": self.has_numpy,
            "numba": self.has_numba,
            "torch": self.has_torch,
            "cuda": self.has_cuda,
        }

    def monte_carlo_matches(
        self,
        home_xg: np.ndarray,
        away_xg: np.ndarray,
        runs: int = 1000,
        seed: int = 42,
    ) -> Dict[str, np.ndarray]:
        """
        Vectorized Monte Carlo Poisson match outcome simulator for N fixtures x R runs.
        Uses CUDA PyTorch if available & beneficial, otherwise NumPy vectorized CPU.
        """
        rng = np.random.default_rng(seed)
        h_xg = np.asarray(home_xg, dtype=np.float64)[:, None]  # (N, 1)
        a_xg = np.asarray(away_xg, dtype=np.float64)[:, None]  # (N, 1)

        if self.has_cuda and len(home_xg) * runs >= 50_000:
            try:
                import torch
                gen = torch.Generator(device="cuda").manual_seed(seed)
                th = torch.tensor(h_xg, device="cuda", dtype=torch.float32).expand(-1, runs)
                ta = torch.tensor(a_xg, device="cuda", dtype=torch.float32).expand(-1, runs)
                h_goals = torch.poisson(th, generator=gen)
                a_goals = torch.poisson(ta, generator=gen)
                home_win = (h_goals > a_goals).float().mean(dim=1).cpu().numpy()
                draw = (h_goals == a_goals).float().mean(dim=1).cpu().numpy()
                away_win = (h_goals < a_goals).float().mean(dim=1).cpu().numpy()
                return {"homeWinProb": home_win, "drawProb": draw, "awayWinProb": away_win}
            except Exception:
                pass  # Fall back to CPU NumPy

        h_goals = rng.poisson(np.broadcast_to(h_xg, (len(h_xg), runs)))
        a_goals = rng.poisson(np.broadcast_to(a_xg, (len(a_xg), runs)))
        home_win = (h_goals > a_goals).mean(axis=1)
        draw = (h_goals == a_goals).mean(axis=1)
        away_win = (h_goals < a_goals).mean(axis=1)
        return {"homeWinProb": home_win, "drawProb": draw, "awayWinProb": away_win}

    def benchmark(self, num_fixtures: int = 100, runs: int = 1000) -> Dict[str, Any]:
        h = np.full(num_fixtures, 1.55)
        a = np.full(num_fixtures, 1.20)
        t0 = time.perf_counter()
        self.monte_carlo_matches(h, a, runs=runs, seed=7)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        return {
            "backend": self.active_backend,
            "fixtures": num_fixtures,
            "runsPerFixture": runs,
            "totalSimulatedMatches": num_fixtures * runs,
            "elapsedMs": round(elapsed_ms, 2),
        }


_COMPUTE_SINGLETON = ComputeBackend()


def get_compute_backend() -> ComputeBackend:
    return _COMPUTE_SINGLETON
