"""Singleton loader for static reference datasets in server/data/."""

import csv
import json
from functools import lru_cache
from pathlib import Path
from typing import Any, Dict, List, Optional

DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def _slugify(value: str) -> str:
    return "".join(c if c.isalnum() else "_" for c in value.lower()).strip("_")


def _safe_int(val: Any, default: int = 0) -> int:
    if val is None or val == "":
        return default
    try:
        return int(float(str(val).replace(",", "").strip()))
    except (ValueError, TypeError):
        return default


class StaticDataRepository:
    """Read-only reference datasets loaded once and cached in memory."""

    def __init__(self, data_dir: Path = DATA_DIR):
        self.data_dir = data_dir
        self._clubs: Optional[Dict[str, Any]] = None
        self._leagues: Optional[Dict[str, Any]] = None
        self._stadiums: Optional[Dict[str, str]] = None
        self._aliases: Optional[Dict[str, str]] = None
        self._elo: Optional[Dict[str, float]] = None
        self._club_managers: Optional[Dict[str, Any]] = None
        self._players: Optional[List[Dict[str, Any]]] = None
        self._staff: Optional[List[Dict[str, Any]]] = None

    @property
    def aliases(self) -> Dict[str, str]:
        if self._aliases is None:
            p = self.data_dir / "club_name_aliases.json"
            self._aliases = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._aliases

    def normalize_club_name(self, name: str) -> str:
        return self.aliases.get(name, name)

    @property
    def clubs(self) -> Dict[str, Any]:
        if self._clubs is None:
            p = self.data_dir / "clubs.json"
            self._clubs = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._clubs

    @property
    def leagues(self) -> Dict[str, Any]:
        if self._leagues is None:
            p = self.data_dir / "leagues.json"
            self._leagues = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._leagues

    @property
    def stadiums(self) -> Dict[str, str]:
        if self._stadiums is None:
            p = self.data_dir / "stadiums.json"
            self._stadiums = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._stadiums

    @property
    def elo(self) -> Dict[str, float]:
        if self._elo is None:
            p = self.data_dir / "elo.json"
            self._elo = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._elo

    @property
    def club_managers(self) -> Dict[str, Any]:
        if self._club_managers is None:
            p = self.data_dir / "club_managers.json"
            self._club_managers = json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}
        return self._club_managers

    @property
    def players(self) -> List[Dict[str, Any]]:
        if self._players is None:
            p = self.data_dir / "database.csv"
            rows: List[Dict[str, Any]] = []
            if p.exists():
                with p.open("r", encoding="utf-8-sig", errors="replace") as f:
                    reader = csv.DictReader(f)
                    seen_players: set = set()
                    special_tokens = (
                        "icon", "hero", "legend", "toty", "tots", "fut ", "promo",
                        "special", "flashback", "centurion", "trailblazer", "winter wildcard",
                        "thunderstruck", "future stars", "immortal", "dreamchaser", "grassroot",
                    )
                    for idx, row in enumerate(reader):
                        if row.get("gender", "Male") != "Male":
                            continue
                        rarity = str(row.get("rarity") or row.get("card_type") or row.get("version") or "").lower()
                        club_raw = str(row.get("club") or row.get("club_name") or "").lower()
                        league_raw = str(row.get("league") or row.get("league_name") or "").lower()
                        if any(tok in rarity or tok in club_raw or tok in league_raw for tok in special_tokens):
                            continue
                        full_name = (row.get("full_name") or row.get("player_name") or f"Player {idx}").strip()
                        short_name = (row.get("player_name") or full_name).strip()
                        nat_key = (row.get("nationality") or "").strip().lower()
                        dedup_key = (full_name.lower(), nat_key)
                        if dedup_key in seen_players:
                            continue
                        seen_players.add(dedup_key)
                        parts = full_name.split(" ", 1)
                        first_name = parts[0]
                        last_name = parts[1] if len(parts) > 1 else ""
                        positions_raw = [x.strip() for x in (row.get("positions") or "CM").split(",") if x.strip()]
                        primary_pos = positions_raw[0] if positions_raw else "CM"
                        ovr = _safe_int(row.get("overall"), 68)
                        age = _safe_int(row.get("age"), 24)
                        ea_id = _safe_int(row.get("eaId"), idx + 1)
                        # Estimate potential realistically from age & current overall
                        if age <= 21:
                            pot = min(96, ovr + max(4, (23 - age) * 2))
                        elif age <= 25:
                            pot = min(94, ovr + 3)
                        else:
                            pot = ovr
                        pace = _safe_int(row.get("face_pace"), ovr)
                        shooting = _safe_int(row.get("face_shooting"), ovr)
                        passing = _safe_int(row.get("face_passing"), ovr)
                        dribbling = _safe_int(row.get("face_dribbling"), ovr)
                        defending = _safe_int(row.get("face_defending"), ovr)
                        physicality = _safe_int(row.get("face_physicality"), ovr)
                        # Market value & wage
                        age_factor = max(0.35, 1.45 - max(0, age - 22) * 0.06)
                        value = int(max(100_000, ((ovr / 65.0) ** 4.2) * 2_500_000 * age_factor))
                        wage = int(max(1_500, ((ovr / 65.0) ** 3.8) * 12_000))
                        rows.append({
                            "id": f"p_{ea_id}_{idx}",
                            "ea_id": ea_id,
                            "first_name": first_name,
                            "last_name": last_name,
                            "full_name": full_name,
                            "short_name": short_name,
                            "nationality": (row.get("nation") or "England").strip(),
                            "age": age,
                            "position": primary_pos,
                            "all_positions": positions_raw,
                            "club_name": self.normalize_club_name((row.get("club") or "").strip()),
                            "league_name": (row.get("league") or "").strip(),
                            "overall": ovr,
                            "potential": pot,
                            "value": value,
                            "wage": wage,
                            "attributes": {
                                "technical": int((passing + dribbling + shooting) / 3),
                                "mental": int((ovr * 0.6 + passing * 0.2 + defending * 0.2)),
                                "physical": physicality,
                                "pace": pace,
                                "shooting": shooting,
                                "passing": passing,
                                "dribbling": dribbling,
                                "defending": defending,
                                "physicality": physicality,
                                "goalkeeping": ovr if primary_pos == "GK" else 20,
                            },
                        })
            self._players = rows
        return self._players

    @property
    def staff(self) -> List[Dict[str, Any]]:
        if self._staff is None:
            p = self.data_dir / "staff.csv"
            rows: List[Dict[str, Any]] = []
            role_map = {
                "manager": "assistant",
                "assistant manager": "assistant",
                "coach": "coach",
                "first team coach": "coach",
                "goalkeeping coach": "gk_coach",
                "fitness coach": "fitness",
                "head of physio": "medical",
                "physio": "medical",
                "sports scientist": "sports_science",
                "chief scout": "chief_scout",
                "scout": "scout",
                "director of football": "director",
                "technical director": "director",
                "head of youth development": "youth",
                "performance analyst": "analyst",
                "recruitment analyst": "analyst",
            }
            if p.exists():
                with p.open("r", encoding="utf-8-sig", errors="replace") as f:
                    reader = csv.DictReader(f)
                    for idx, row in enumerate(reader):
                        if idx >= 6000:
                            # Cap in-memory staff import to 6000 highest-relevance rows for fast bootstrap
                            break
                        name = (row.get("Name") or f"Staff {idx}").strip()
                        parts = name.split(" ", 1)
                        raw_job = (row.get("Club Job") or "Coach").strip().lower()
                        mapped_role = "coach"
                        for k, v in role_map.items():
                            if k in raw_job:
                                mapped_role = v
                                break
                        rating = _safe_int(row.get("Rating"), 65)
                        age = _safe_int(row.get("Age"), 42)
                        uid = _safe_int(row.get("UID"), idx + 1)
                        salary_raw = (row.get("Salary") or "").replace("£", "").replace("€", "").replace(",", "").replace("p/w", "").strip()
                        wage = _safe_int(salary_raw, max(3000, rating * 250))
                        rows.append({
                            "id": f"st_{uid}_{idx}",
                            "uid": uid,
                            "first_name": parts[0],
                            "last_name": parts[1] if len(parts) > 1 else "",
                            "full_name": name,
                            "role": mapped_role,
                            "nationality": (row.get("Nat") or "ENG").strip(),
                            "age": age,
                            "club_name": self.normalize_club_name((row.get("Club") or "").strip()),
                            "wage": wage,
                            "reputation": min(99, max(35, rating)),
                            "attributes": {
                                "tactical": max(1, min(20, _safe_int(row.get("Tac"), 11))),
                                "technical": max(1, min(20, _safe_int(row.get("Tec"), 11))),
                                "mental": max(1, min(20, _safe_int(row.get("Men"), 11))),
                                "fitness": max(1, min(20, _safe_int(row.get("Fit"), 11))),
                                "goalkeeping": max(1, min(20, _safe_int(row.get("Gk"), 10))),
                                "judgingAbility": max(1, min(20, _safe_int(row.get("Jpa"), 11))),
                                "judgingPotential": max(1, min(20, _safe_int(row.get("Jpp"), 11))),
                                "motivating": max(1, min(20, _safe_int(row.get("Mot"), 11))),
                                "discipline": max(1, min(20, _safe_int(row.get("Dis"), 11))),
                                "manManagement": max(1, min(20, _safe_int(row.get("Mgm"), 11))),
                                "workingWithYoungsters": max(1, min(20, _safe_int(row.get("Youth"), 11))),
                            },
                        })
            self._staff = rows
        return self._staff


@lru_cache(maxsize=1)
def get_static_data() -> StaticDataRepository:
    return StaticDataRepository()
