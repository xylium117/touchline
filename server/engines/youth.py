"""Youth Academy Engine — annual season-start youth intake (Season 2+) with culturally realistic names."""

import json
import uuid
from typing import Any, Dict, List, Tuple

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine

NATION_NAME_POOLS: Dict[str, Tuple[List[str], List[str]]] = {
    "England": (["Jude", "Bukayo", "Cole", "Kobbie", "Oliver", "Ethan", "Alfie", "Marcus", "Callum", "Declan"], ["Wright", "Taylor", "Bellingham", "Saka", "Brooks", "Palmer", "Sterling", "Ward", "Fletcher", "Bennett"]),
    "Spain": (["Lamine", "Pedri", "Pablo", "Alejandro", "Hugo", "Iker", "Álvaro", "Mateo", "Gavi", "Marc"], ["García", "Martínez", "López", "Fernández", "Navarro", "Sánchez", "Ruiz", "Torres", "Vázquez", "Molina"]),
    "Germany": (["Florian", "Jamal", "Lukas", "Jonas", "Maximilian", "Leon", "Tim", "Paul", "Felix", "Finn"], ["Müller", "Weber", "Becker", "Wagner", "Hoffmann", "Schäfer", "Koch", "Richter", "Bauer", "Klein"]),
    "France": (["Kylian", "Warren", "Mathys", "Théo", "Lény", "Rayan", "Enzo", "Lucas", "Moussa", "Ibrahima"], ["Moreau", "Laurent", "Diallo", "Camara", "Konaté", "Fofana", "Bernard", "Dubois", "Traoré", "Chevalier"]),
    "Italy": (["Alessandro", "Lorenzo", "Matteo", "Federico", "Niccolò", "Davide", "Samuele", "Francesco", "Luca", "Giorgio"], ["Rossi", "Russo", "Ferrari", "Esposito", "Bianchi", "Romano", "Conti", "Moretti", "Ricci", "Lombardi"]),
    "Brazil": (["Endrick", "Estêvão", "Gabriel", "Vinícius", "Lucas", "Matheus", "Pedro", "Rafael", "Cauã", "João"], ["Silva", "Santos", "Oliveira", "Souza", "Pereira", "Costa", "Rodrigues", "Almeida", "Nascimento", "Lima"]),
    "Argentina": (["Franco", "Claudio", "Valentín", "Thiago", "Julián", "Lautaro", "Enzo", "Nicolás", "Bautista", "Mateo"], ["González", "Rodríguez", "Gómez", "Fernández", "Romero", "Álvarez", "Medina", "Sosa", "Benítez", "Acosta"]),
    "Portugal": (["João", "Rodrigo", "Diogo", "Gonçalo", "Rafael", "Tiago", "Martim", "Nuno", "Francisco", "Vasco"], ["Silva", "Ferreira", "Pereira", "Costa", "Oliveira", "Martins", "Sousa", "Mendes", "Neves", "Carvalho"]),
    "Netherlands": (["Jorrel", "Xavi", "Daan", "Sem", "Milan", "Bram", "Kees", "Tijjani", "Ryan", "Noah"], ["de Jong", "van Dijk", "Jansen", "Bakker", "Visser", "de Vries", "Koster", "Meijer", "Vermeer", "Timber"]),
    "Japan": (["Takefusa", "Kaoru", "Haruto", "Ren", "Sora", "Yuto", "Riku", "Kaito", "Daichi", "Takumi"], ["Sato", "Suzuki", "Takahashi", "Tanaka", "Watanabe", "Ito", "Yamamoto", "Nakamura", "Kobayashi", "Kubo"]),
    "South Korea": (["Min-Jae", "Kang-In", "Ji-Hoon", "Hyun-Woo", "Seo-Jun", "Do-Yun", "Jae-Min", "Tae-Hyun", "Jun-Ho", "Si-Woo"], ["Kim", "Lee", "Park", "Choi", "Jung", "Kang", "Cho", "Yoon", "Jang", "Lim"]),
    "Nigeria": (["Victor", "Samuel", "Chukwudi", "Ibrahim", "Tunde", "Kelechi", "Ademola", "Emeka", "Sadiq", "Femi"], ["Osimhen", "Okafor", "Adeyemi", "Balogun", "Ndidi", "Chukwueze", "Iwobi", "Eze", "Afolabi", "Ogunleye"]),
    "Morocco": (["Achraf", "Bilal", "Youssef", "Amine", "Sofyan", "Brahim", "Hamza", "Ismael", "Ayoub", "Walid"], ["Hakimi", "El Khannouss", "Benali", "En-Nesyri", "Amrabat", "Ziyech", "Bounou", "Saiss", "Ounahi", "El Azzouzi"]),
    "Turkey": (["Arda", "Kenan", "Semih", "Kerem", "Emre", "Yusuf", "Barış", "Orkun", "Mert", "Can"], ["Yılmaz", "Kaya", "Demir", "Çelik", "Şahin", "Yıldız", "Aydın", "Öztürk", "Arslan", "Güler"]),
    "Croatia": (["Luka", "Joško", "Mateo", "Lovro", "Petar", "Ivan", "Martin", "Ante", "Borna", "Fran"], ["Modrić", "Kovačić", "Gvardiol", "Babić", "Horvat", "Kovač", "Novak", "Jurić", "Baturina", "Sučić"]),
    "USA": (["Christian", "Weston", "Tyler", "Giovanni", "Caleb", "Paxten", "Malik", "Brenden", "Noah", "Diego"], ["Pulisic", "McKennie", "Adams", "Reyna", "Aaronson", "Tillman", "Sullivan", "Carter", "Brooks", "Luna"]),
}

POSITIONS = ["GK", "CB", "LB", "RB", "CDM", "CM", "CAM", "LW", "RW", "ST"]


class YouthAcademyEngine(SimulationEngine):
    name = "youth_academy"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def generate_annual_intake(self, career_id: str, sim_date: str, club_id: str, count: int = 5) -> List[Dict[str, Any]]:
        r = self.rng.stream("youth_intake", sim_date, club_id)
        club = self.db.fetch_one("SELECT nation, reputation FROM clubs WHERE id = ?", (club_id,))
        acad = self.db.fetch_one(
            "SELECT level FROM facilities WHERE club_id = ? AND facility_type = 'academy'",
            (club_id,),
        )
        youth_staff = self.db.fetch_one(
            "SELECT AVG(reputation) as rep FROM staff WHERE club_id = ? AND role IN ('youth', 'coach')",
            (club_id,),
        )
        fac_level = int(acad["level"]) if acad else 5
        staff_bonus = int(round(((float(youth_staff["rep"]) if youth_staff and youth_staff["rep"] else 65.0) - 60.0) / 10.0))
        club_nation = (club["nation"] if club else None) or "England"
        pool_keys = list(NATION_NAME_POOLS.keys())

        generated = []
        player_rows = []
        contract_rows = []
        year = int(sim_date[:4])

        for _ in range(count):
            pid = f"yth_{uuid.uuid4().hex[:10]}"
            # 80% domestic / 20% international academy recruitment
            player_nation = club_nation if (club_nation in NATION_NAME_POOLS and r.random() < 0.80) else r.choice(pool_keys)
            firsts, lasts = NATION_NAME_POOLS.get(player_nation, NATION_NAME_POOLS["England"])
            fn = r.choice(firsts)
            ln = r.choice(lasts)
            full = f"{fn} {ln}"
            pos = r.choice(POSITIONS)
            age = r.randint(15, 17)
            ovr = max(48, min(70, 48 + fac_level + staff_bonus + r.randint(-3, 4)))
            pot = max(ovr + 8, min(95, 64 + fac_level * 2 + staff_bonus * 2 + r.randint(0, 12)))
            val = int(max(150_000, ((ovr / 65.0) ** 3.8) * 1_500_000))
            wage = 1_000
            dob = f"{year - age}-{r.randint(1, 12):02d}-{r.randint(1, 28):02d}"
            end_date = f"{year + 3}-06-30"
            attrs = {
                "technical": ovr, "mental": max(42, ovr - 2 + staff_bonus), "physical": ovr + 2,
                "pace": ovr + 4, "shooting": ovr, "passing": ovr,
                "dribbling": ovr, "defending": ovr - 4 if pos != "CB" else ovr + 2,
                "physicality": ovr, "goalkeeping": ovr if pos == "GK" else 18,
                "dev_xp": 0.0,
            }
            personality = {
                "professionalism": r.randint(9, 19),
                "determination": r.randint(9, 19),
                "work_rate": r.randint(9, 19),
                "ambition": r.randint(10, 18),
            }
            player_rows.append((
                pid, None, fn, ln, full, f"{fn[0]}. {ln}", player_nation, dob, age, pos,
                json.dumps([pos]), club_id, ovr, pot, val, wage, end_date,
                82, 100, 75, "Youth", 1, 0, json.dumps(attrs),
                json.dumps({"appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "minutes": 0}),
                json.dumps(personality),
            ))
            contract_rows.append((
                f"con_{pid}", "player", pid, club_id, wage, sim_date, end_date,
                0, 0, 0, 0, 0, None, 0, "active"
            ))
            generated.append({"id": pid, "full_name": full, "nationality": player_nation, "position": pos, "age": age, "overall": ovr, "potential": pot})

        with self.db.transaction():
            self.db.executemany(
                """INSERT INTO players
                   (id, ea_id, first_name, last_name, full_name, short_name, nationality, date_of_birth,
                    age, position, all_positions_json, club_id, overall, potential, value, wage, contract_until,
                    morale, condition, sharpness, squad_role, is_youth, retired, attributes_json, career_stats_json, personality_json)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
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
