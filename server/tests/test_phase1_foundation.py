"""Phase 1 verification tests: RNG, EventBus, SQLite migrations, static data, career creation."""

import sys
from pathlib import Path

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.rng import CareerRNG
from core.events import DomainEvent, EventBus, EventType
from core.database import close_career_db, get_career_db, list_career_saves
from core.static_data import get_static_data
from core.career_factory import create_career


def test_rng_determinism():
    r1 = CareerRNG(42)
    r2 = CareerRNG(42)
    assert [r1.stream("match", "fix_1").random() for _ in range(5)] == [
        r2.stream("match", "fix_1").random() for _ in range(5)
    ]
    assert r1.derive_seed("match", "fix_1") != r1.derive_seed("match", "fix_2")


def test_event_bus():
    bus = EventBus()
    received = []
    bus.subscribe(EventType.MATCH_COMPLETED, lambda e: received.append(e.payload["score"]))
    bus.publish(DomainEvent(type=EventType.MATCH_COMPLETED, career_id="c1", sim_date="2024-08-17", payload={"score": "2-1"}))
    assert received == ["2-1"]
    assert len(bus.recent_events()) == 1


def test_static_data_loads():
    static = get_static_data()
    assert len(static.clubs) > 100
    assert len(static.leagues) > 5
    assert len(static.players) > 1000
    assert len(static.staff) > 100


def test_career_bootstrap_and_reload(tmp_path):
    summary = create_career(
        name="Test Career",
        user_club_name="Arsenal",
        manager_first_name="Alex",
        manager_last_name="Vance",
        seed=12345,
        career_id="test_career_1",
        saves_dir=tmp_path,
    )
    assert summary["clubs_count"] > 100
    assert summary["players_count"] > 1000
    assert summary["staff_count"] > 100
    assert summary["fixtures_count"] > 100

    close_career_db("test_career_1", saves_dir=tmp_path)
    db = get_career_db("test_career_1", saves_dir=tmp_path)
    meta = db.fetch_one("SELECT * FROM career_meta")
    assert meta is not None
    assert meta["seed"] == 12345
    assert meta["current_season"] == "2024/25"

    saves = list_career_saves(saves_dir=tmp_path)
    assert len(saves) == 1
    assert saves[0]["id"] == "test_career_1"
    close_career_db("test_career_1", saves_dir=tmp_path)
