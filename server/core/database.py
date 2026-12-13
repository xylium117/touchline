"""SQLite career database manager with WAL, foreign keys, and transaction safety."""

import shutil
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Dict, Iterator, List, Optional

from core.migrations import apply_migrations

SAVES_DIR = Path(__file__).resolve().parent.parent / "saves"


class CareerDatabase:
    """Manages a single career SQLite database file."""

    def __init__(self, db_path: Path):
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn = sqlite3.connect(str(self.db_path), check_same_thread=False)
        self._conn.row_factory = sqlite3.Row
        self._conn.execute("PRAGMA foreign_keys = ON;")
        self._conn.execute("PRAGMA journal_mode = WAL;")
        self._conn.execute("PRAGMA synchronous = NORMAL;")
        self.schema_version = apply_migrations(self._conn)

    @property
    def conn(self) -> sqlite3.Connection:
        return self._conn

    @contextmanager
    def transaction(self) -> Iterator[sqlite3.Connection]:
        """Execute a block atomically; commits on success, rolls back on exception."""
        if self._conn.in_transaction:
            yield self._conn
            return
        try:
            self._conn.execute("BEGIN")
            yield self._conn
            self._conn.commit()
        except Exception:
            self._conn.rollback()
            raise

    def fetch_one(self, sql: str, params: tuple = ()) -> Optional[Dict[str, Any]]:
        row = self._conn.execute(sql, params).fetchone()
        return dict(row) if row else None

    def fetch_all(self, sql: str, params: tuple = ()) -> List[Dict[str, Any]]:
        rows = self._conn.execute(sql, params).fetchall()
        return [dict(r) for r in rows]

    def execute(self, sql: str, params: tuple = ()) -> sqlite3.Cursor:
        cur = self._conn.execute(sql, params)
        if not self._conn.in_transaction:
            self._conn.commit()
        return cur

    def executemany(self, sql: str, seq_of_params: List[tuple]) -> None:
        self._conn.executemany(sql, seq_of_params)
        if not self._conn.in_transaction:
            self._conn.commit()

    def backup(self, dest_path: Path) -> Path:
        dest_path.parent.mkdir(parents=True, exist_ok=True)
        self._conn.commit()
        shutil.copy2(self.db_path, dest_path)
        return dest_path

    def close(self) -> None:
        self._conn.close()


_DB_CACHE: Dict[str, CareerDatabase] = {}


def get_career_db(career_id: str, saves_dir: Path = SAVES_DIR) -> CareerDatabase:
    key = f"{saves_dir}:{career_id}"
    if key not in _DB_CACHE:
        db_path = saves_dir / f"{career_id}.db"
        _DB_CACHE[key] = CareerDatabase(db_path)
    return _DB_CACHE[key]


def close_career_db(career_id: str, saves_dir: Path = SAVES_DIR) -> None:
    key = f"{saves_dir}:{career_id}"
    db = _DB_CACHE.pop(key, None)
    if db:
        db.close()


def list_career_saves(saves_dir: Path = SAVES_DIR) -> List[Dict[str, Any]]:
    if not saves_dir.exists():
        return []
    saves: List[Dict[str, Any]] = []
    for db_file in sorted(saves_dir.glob("*.db"), key=lambda p: p.stat().st_mtime, reverse=True):
        career_id = db_file.stem
        try:
            db = get_career_db(career_id, saves_dir=saves_dir)
            meta = db.fetch_one("SELECT * FROM career_meta LIMIT 1")
            if meta:
                saves.append(meta)
        except Exception:
            continue
    return saves
