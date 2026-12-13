"""Touchline Simulation Performance Benchmarks."""

import sys
import tempfile
import time
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.compute import get_compute_backend
from engines.orchestrator import SimulationOrchestrator


def main():
    cb = get_compute_backend()
    print("=== Compute Capabilities ===")
    print(cb.capabilities())
    print("\n=== Vectorized Monte Carlo Benchmark (100 fixtures x 1000 runs = 100,000 sims) ===")
    print(cb.benchmark(num_fixtures=100, runs=1000))

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        t0 = time.perf_counter()
        create_career("Bench", "Arsenal", "Alex", "Vance", seed=42, career_id="bench_1", saves_dir=tmp_path)
        t_boot = (time.perf_counter() - t0) * 1000.0
        print(f"\nCareer Bootstrap (SQLite + CSVs): {t_boot:.2f} ms")

        db = get_career_db("bench_1", saves_dir=tmp_path)
        orch = SimulationOrchestrator("bench_1", db=db)

        t1 = time.perf_counter()
        orch.development.process_weekly_development("bench_1", "2024-08-19")
        print(f"Weekly Development Tick (All Players): {(time.perf_counter() - t1) * 1000.0:.2f} ms")

        t2 = time.perf_counter()
        res_30 = orch.advance_days(30)
        print(f"30-Day World Advance ({res_30['matchesSimulated']} matches): {(time.perf_counter() - t2) * 1000.0:.2f} ms")

        close_career_db("bench_1", saves_dir=tmp_path)


if __name__ == "__main__":
    main()
