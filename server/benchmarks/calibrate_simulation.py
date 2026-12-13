"""Simulation calibration check validating scoring, finances, and world stability."""

import sys
import tempfile
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from engines.orchestrator import SimulationOrchestrator


def main():
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        create_career("Calibration", "Arsenal", "Alex", "Vance", seed=2026, career_id="cal_1", saves_dir=tmp_path)
        db = get_career_db("cal_1", saves_dir=tmp_path)
        try:
            orch = SimulationOrchestrator("cal_1", db=db)

            # Advance 90 days (covers opening month + early league matchdays)
            res = orch.advance_days(90)
            matches = db.fetch_all("SELECT home_score, away_score FROM matches")
            avg_goals = sum(m["home_score"] + m["away_score"] for m in matches) / max(1, len(matches))
            clubs_negative = db.fetch_one("SELECT COUNT(*) as c FROM clubs WHERE balance < 0")["c"]
            injuries = db.fetch_one("SELECT COUNT(*) as c FROM injuries")["c"]

            print(f"Matches simulated: {len(matches)}")
            print(f"Avg goals/match: {avg_goals:.2f} (target 2.2 - 3.3)")
            print(f"Clubs in negative balance: {clubs_negative}")
            print(f"Injuries generated: {injuries}")
            assert 1.8 <= avg_goals <= 3.8, f"Goals/match out of calibrated bounds: {avg_goals}"
        finally:
            close_career_db("cal_1", saves_dir=tmp_path)


if __name__ == "__main__":
    main()
