"""Youth Academy Engine — annual youth intake and academy promotions."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


FIRST_NAMES = ["Lucas", "Noah", "Liam", "Mateo", "Leo", "Oliver", "Ethan", "Hugo", "Julian", "Theo", "Kai", "Nico"]
LAST_NAMES = ["Silva", "Wright", "Moreau", "Becker", "Rossi", "Taylor", "Vargas", "Lindqvist", "Bauer", "Costa", "Brooks", "Khan"]
POSITIONS = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"]


class YouthAcademyEngine(SimulationEngine):
    name = "youth_academy"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def generate_annual_intake(self, career_id: str, sim_date: str, club_id: str, count: int = 4) -> List[Dict[str, Any]]:
        r = self.rng.stream("youth_intake", sim_date, club_id)
        club = self.db.fetch_one("SELECT nation, reputation FROM clubs WHERE id = ?", (club_id,))
        acad = self.db.fetch_one(
            "SELECT level FROM facilities WHERE club_id = ? AND facility_type = 'academy'",
            (club_id,),
        )
        fac_level = int(acad["level"]) if acad else 5
        nation = club["nation"] if club else "England"

        generated = []
        player_rows = []
        contract_rows = []
        year = int(sim_date[:4])

        for _ in range(count):
            pid = f"yth_{uuid.uuid4().hex[:10]}"
            fn = r.choice(FIRST_NAMES)
            ln = r.choice(LAST_NAMES)
            full = f"{fn} {ln}"
            pos = r.choice(POSITIONS)
            age = r.randint(15, 17)
            ovr = max(48, min(68, 50 + fac_level + r.randint(-3, 5)))
            pot = max(ovr + 8, min(94, 65 + fac_level * 2 + r.randint(0, 12)))
            val = int(max(150_000, ((ovr / 65.0) ** 3.8) * 1_500_000))
            wage = 1_000
            dob = f"{year - age}-03-15"
            end_date = f"{year + 3}-06-30"
            attrs = {
                "technical": ovr, "mental": max(40, ovr - 3), "physical": ovr + 2,
                "pace": ovr + 4, "shooting": ovr, "passing": ovr,
                "dribbling": ovr, "defending": ovr - 4 if pos != "CB" else ovr + 2,
                "physicality": ovr, "goalkeeping": ovr if pos == "GK" else 18,
            }
            player_rows.append((
                pid, None, fn, ln, full, f"{fn[0]}. {ln}", nation, dob, age, pos,
                json.dumps([pos]), club_id, ovr, pot, val, wage, end_date,
                80, 100, 75, "Youth", 1, 0, json.dumps(attrs),
                json.dumps({"appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "minutes": 0}),
            ))
            contract_rows.append((
                f"con_{pid}", "player", pid, club_id, wage, sim_date, end_date,
                0, 0, 0, 0, 0, None, 0, "active"
            ))
            generated.append({"id": pid, "full_name": full, "position": pos, "age": age, "overall": ovr, "potential": pot})

        with self.db.transaction():
            self.db.executemany(
                """INSERT INTO players
                   (id, ea_id, first_name, last_name, full_name, short_name, nationality, date_of_birth,
                    age, position, all_positions_json, club_id, overall, potential, value, wage, contract_until,
                    morale, condition, sharpness, squad_role, is_youth, retired, attributes_json, career_stats_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                player_rows,
            )
            self.db.executemany(
                """INSERT INTO contracts
                   (id, entity_type, entity_id, club_id, weekly_wage, start_date, end_date,
                    signing_bonus, appearance_bonus, goal_bonus, clean_sheet_bonus, loyalty_bonus,
                    release_clause, optional_extension_years, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                contract_rows,
            )

        self.event_bus.publish(
            DomainEvent(
                type=EventType.YOUTH_INTAKE,
                career_id=career_id,
                sim_date=sim_date,
                payload={"club_id": club_id, "count": len(generated)},
            )
        )
        return generated

    def promote_player(self, player_id: str, club_id: str) -> Dict[str, Any]:
        with self.db.transaction():
            self.db.execute(
                "UPDATE players SET is_youth = 0, squad_role = 'Prospect' WHERE id = ? AND club_id = ?",
                (player_id, club_id),
            )
        return self.db.fetch_one("SELECT * FROM players WHERE id = ?", (player_id,))
