"""Headless Multi-Season World Simulation Runner & Long-Term Balance Reporter."""

import argparse
import sys
import tempfile
import time
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from analytics.validator import StatsIntegrityValidator
from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from core.invariants import WorldInvariantValidator
from engines.orchestrator import SimulationOrchestrator


def run_multi_season(seasons: int = 2, seed: int = 2026, detail: str = "compact") -> dict:
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        create_career("MultiSeason", "Arsenal", "Alex", "Vance", seed=seed, career_id="ms_1", saves_dir=tmp_path)
        db = get_career_db("ms_1", saves_dir=tmp_path)
        if detail == "compact":
            # Use compact spatial simulation for headless multi-season speed while running full orchestrator
            db.execute("UPDATE career_meta SET simulation_detail = 'compact'")
        orch = SimulationOrchestrator("ms_1", db=db)

        try:
            t0 = time.perf_counter()
            res = orch.advance_days(365 * seasons)
            elapsed_s = time.perf_counter() - t0

            world_val = WorldInvariantValidator(db).validate()
            stats_val = StatsIntegrityValidator(db).validate()

            avg_age = db.fetch_one("SELECT ROUND(AVG(age), 2) as a FROM players WHERE retired = 0")["a"]
            avg_ovr = db.fetch_one("SELECT ROUND(AVG(overall), 2) as o FROM players WHERE retired = 0")["o"]
            retired_cnt = db.fetch_one("SELECT COUNT(*) as c FROM players WHERE retired = 1")["c"]
            transfers_cnt = db.fetch_one("SELECT COUNT(*) as c FROM transfers WHERE status = 'completed'")["c"]
            matches_cnt = db.fetch_one("SELECT COUNT(*) as c FROM matches")["c"]
            neg_clubs = db.fetch_one("SELECT COUNT(*) as c FROM clubs WHERE balance < 0")["c"]

            return {
                "seasonsSimulated": len(res["seasonsCompleted"]),
                "elapsedSeconds": round(elapsed_s, 2),
                "matchesSimulated": matches_cnt,
                "completedTransfers": transfers_cnt,
                "retiredPlayers": retired_cnt,
                "avgActiveAge": avg_age,
                "avgActiveOverall": avg_ovr,
                "negativeBalanceClubs": neg_clubs,
                "worldInvariants": world_val,
                "statsIntegrity": stats_val,
            }
        finally:
            close_career_db("ms_1", saves_dir=tmp_path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--seasons", type=int, default=2)
    parser.add_argument("--seed", type=int, default=2026)
    args = parser.parse_args()
    print(run_multi_season(seasons=args.seasons, seed=args.seed))
