"""Bootstraps a persistent SQLite career database from static reference datasets."""

import json
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase, SAVES_DIR, get_career_db
from core.rng import CareerRNG
from core.static_data import get_static_data, _slugify

FACILITY_DEFS = [
    ("training", "Training Ground", 35_000),
    ("academy", "Youth Academy", 30_000),
    ("stadium", "Stadium", 60_000),
    ("medical", "Medical Center", 25_000),
    ("sports_science", "Sports Science Lab", 20_000),
    ("scouting", "Scouting Network", 20_000),
    ("hq", "Club Headquarters", 15_000),
]

DEFAULT_ACHIEVEMENTS = [
    ("first_win", "First Victory", "Matchday", "Win your first official match as manager.", 1),
    ("ten_wins", "Tactical Craftsman", "Matchday", "Win 10 official matches.", 10),
    ("unbeaten_5", "Momentum Builder", "Matchday", "Go 5 matches unbeaten.", 5),
    ("first_signing", "Open for Business", "Transfers", "Complete your first player signing.", 1),
    ("youth_debut", "Trust the Kids", "Development", "Promote a youth academy graduate to the senior squad.", 1),
    ("facility_upgrade", "Building the Future", "Infrastructure", "Upgrade any club facility.", 1),
    ("title_winner", "Champions", "Trophies", "Win a domestic league title.", 1),
    ("cup_winner", "Cup Glory", "Trophies", "Win a domestic or continental cup.", 1),
]


def generate_round_robin_fixtures(
    club_ids: List[str],
    competition_id: str,
    season_id: str,
    start_date_str: str = "2024-08-17",
    days_between_rounds: int = 7,
) -> List[tuple]:
    """Generate balanced double round-robin fixtures using the circle method."""
    teams = list(club_ids)
    if len(teams) < 2:
        return []
    if len(teams) % 2 == 1:
        teams.append("BYE")

    n = len(teams)
    half = n // 2
    start_dt = datetime.fromisoformat(start_date_str)
    # FIFA International Break windows (month, day_start, day_end) where domestic leagues pause
    intl_breaks = [(9, 2, 11), (10, 7, 16), (11, 11, 20), (3, 17, 26)]
    rows: List[tuple] = []

    rotating = teams[1:]
    fixed = teams[0]
    current_dt = start_dt

    for leg in (1, 2):
        rot = list(rotating)
        for rnd in range(n - 1):
            matchday = rnd + 1 + (0 if leg == 1 else n - 1)
            while any(current_dt.month == m and d1 <= current_dt.day <= d2 for (m, d1, d2) in intl_breaks):
                current_dt += timedelta(days=7)
            match_date = current_dt.date().isoformat()
            current_dt += timedelta(days=days_between_rounds)
            pairings = [(fixed, rot[0])] + [(rot[i], rot[n - 1 - i]) for i in range(1, half)]
            for idx, (h, a) in enumerate(pairings):
                if h == "BYE" or a == "BYE":
                    continue
                home, away = (h, a) if (leg == 1 and (rnd + idx) % 2 == 0) or (leg == 2 and (rnd + idx) % 2 == 1) else (a, h)
                fid = f"fix_{competition_id}_{season_id}_{matchday}_{idx}"
                rows.append((
                    fid, competition_id, season_id, f"Matchday {matchday}",
                    matchday, match_date, home, away, "scheduled", None, None, leg, None
                ))
            rot = [rot[-1]] + rot[:-1]
    return rows


def create_career(
    name: str,
    user_club_name: str,
    manager_first_name: str,
    manager_last_name: str,
    manager_nationality: str = "England",
    preferred_formation: str = "4-3-3",
    tactical_style: str = "Balanced",
    coaching_license: str = "Continental Pro",
    manager_attributes: Optional[Dict[str, int]] = None,
    seed: Optional[int] = None,
    career_id: Optional[str] = None,
    saves_dir: Path = SAVES_DIR,
) -> Dict[str, Any]:
    """Create and persist a new Touchline career database."""
    static = get_static_data()
    cid = career_id or f"career_{uuid.uuid4().hex[:10]}"
    master_seed = seed if seed is not None else int(uuid.uuid4().int % 2_147_483_647)
    rng = CareerRNG(master_seed)
    start_date = "2024-07-01"
    season_id = "2024/25"
    now_iso = datetime.now(timezone.utc).isoformat()

    db: CareerDatabase = get_career_db(cid, saves_dir=saves_dir)

    # 1. Nations & Leagues
    nation_rows: Dict[str, tuple] = {}
    league_rows: List[tuple] = []
    league_name_to_id: Dict[str, str] = {}
    comp_rows: List[tuple] = []

    for lid, linfo in static.leagues.items():
        if linfo.get("gender", "Male") != "Male":
            continue
        country = linfo.get("country", "England")
        continent = linfo.get("continent", "Europe")
        nid = _slugify(country)
        if nid not in nation_rows:
            youth_rating = 82 if country in ("England", "Spain", "Germany", "France", "Brazil", "Argentina", "Italy", "Netherlands", "Portugal") else 68
            nation_rows[nid] = (nid, country, continent, 1500.0 if youth_rating >= 80 else 1200.0, youth_rating)

        lname = linfo["name"]
        league_name_to_id[lname.lower()] = lid
        tier = int(linfo.get("tier", 1))
        rep = max(50, 92 - (tier - 1) * 12)
        league_rows.append((
            lid, lname, country, continent, tier, rep,
            int(linfo.get("ucl_spots", 4)),
            int(linfo.get("uel_spots", 2)),
            int(linfo.get("uecl_spots", 1)),
            int(linfo.get("relegation_spots", 3)),
            1 if tier > 1 else 0,
            json.dumps({"clubs": linfo.get("clubs", [])}),
        ))
        comp_rows.append((
            lid, lname, lname[:4].upper(), "league", country, rep, 100_000_000 if tier == 1 else 30_000_000,
            json.dumps({"league_id": lid, "tier": tier}),
        ))

    # Add domestic & continental cups
    comp_rows.extend([
        ("fa_cup", "FA Cup", "FAC", "cup", "England", 88, 15_000_000, json.dumps({"knockout": True})),
        ("league_cup", "League Cup", "LC", "cup", "England", 78, 6_000_000, json.dumps({"knockout": True})),
        ("ucl", "UEFA Champions League", "UCL", "continental", "Europe", 98, 180_000_000, json.dumps({"two_legged_knockout": True})),
    ])

    # 2. Clubs
    club_rows: List[tuple] = []
    club_name_to_id: Dict[str, str] = {}
    league_to_club_ids: Dict[str, List[str]] = {}
    facility_rows: List[tuple] = []
    fin_rows: List[tuple] = []

    user_club_id: Optional[str] = None
    target_norm = static.normalize_club_name(user_club_name).lower()

    for key, cinfo in static.clubs.items():
        if cinfo.get("gender", "Male") != "Male":
            continue
        cname = static.normalize_club_name(cinfo.get("name", key))
        cname_lower = cname.lower()
        club_id = key
        club_name_to_id[cname_lower] = club_id
        club_name_to_id[cinfo.get("name", key).lower()] = club_id
        if cname_lower == target_norm or cinfo.get("name", "").lower() == user_club_name.lower():
            user_club_id = club_id

        lname = cinfo.get("league") or ""
        lid = league_name_to_id.get(lname.lower())
        if lid:
            league_to_club_ids.setdefault(lid, []).append(club_id)

        nation = cinfo.get("country") or "England"
        nid = _slugify(nation)
        if nid not in nation_rows:
            nation_rows[nid] = (nid, nation, cinfo.get("continent", "Europe"), 1200.0, 65)

        rep = int(cinfo.get("reputation", 70))
        elo = float(cinfo.get("elo", 1500.0))
        fin = cinfo.get("finances") or {}
        t_budget = int(fin.get("transferBudget", max(500_000, int(((rep / 70) ** 2.5) * 20_000_000))))
        w_budget = int(fin.get("wageBudget", int(t_budget * 2.2)))
        balance = int(fin.get("balance", max(500_000, int(t_budget * 0.6))))
        stadium = static.stadiums.get(cname) or cinfo.get("stadium") or f"{cname} Stadium"
        capacity = int(20_000 + max(0, rep - 50) * 1_200)
        colors = cinfo.get("colors") or {"primary": "#1e40af", "secondary": "#ffffff", "tertiary": "#111827"}

        club_rows.append((
            club_id, cname, cname[:3].upper(), "", nation, lid, rep, elo,
            balance, t_budget, w_budget, 0, stadium, capacity,
            json.dumps(colors), cinfo.get("uniqueId"),
            json.dumps({"formation": "4-3-3", "mentality": "Balanced", "pressing": "Medium"}),
        ))

        base_level = max(2, min(9, int(rep / 11)))
        for ftype, fname, base_maint in FACILITY_DEFS:
            facility_rows.append((
                f"fac_{club_id}_{ftype}", club_id, ftype, fname, base_level, 10,
                float(base_level * 10), capacity if ftype == "stadium" else None,
                int(base_maint * (base_level / 5.0)), None, 0, 0
            ))

        fin_rows.append((
            f"fin_open_{club_id}", club_id, start_date, "opening_balance",
            balance, "Opening club balance", None
        ))

    if not user_club_id and club_rows:
        user_club_id = club_rows[0][0]

    # 3. Players & Contracts
    player_rows: List[tuple] = []
    contract_rows: List[tuple] = []
    seen_player_ids = set()

    for p in static.players:
        pid = p["id"]
        if pid in seen_player_ids:
            continue
        seen_player_ids.add(pid)
        club_id = club_name_to_id.get(p["club_name"].lower())
        contract_end = "2027-06-30" if club_id else "2024-06-30"
        dob_year = 2024 - p["age"]
        dob = f"{dob_year}-01-15"
        player_rows.append((
            pid, p["ea_id"], p["first_name"], p["last_name"], p["full_name"], p["short_name"],
            p["nationality"], dob, p["age"], p["position"], json.dumps(p["all_positions"]),
            club_id, p["overall"], p["potential"], p["value"], p["wage"], contract_end,
            75, 100, 80, "First Team" if p["overall"] >= 75 else "Rotation", 0, 0,
            json.dumps(p["attributes"]),
            json.dumps({"appearances": 0, "goals": 0, "assists": 0, "cleanSheets": 0, "yellowCards": 0, "redCards": 0, "minutes": 0}),
        ))
        if club_id:
            contract_rows.append((
                f"con_{pid}", "player", pid, club_id, p["wage"], start_date, contract_end,
                0, int(p["wage"] * 0.05), int(p["wage"] * 0.08) if p["position"] != "GK" else 0,
                int(p["wage"] * 0.08) if p["position"] in ("GK", "CB") else 0, 0,
                int(p["value"] * 1.8), 0, "active"
            ))

    # 4. Staff
    staff_rows: List[tuple] = []
    for s in static.staff:
        club_id = club_name_to_id.get(s["club_name"].lower()) if s["club_name"] else None
        staff_rows.append((
            s["id"], s["uid"], s["first_name"], s["last_name"], s["full_name"],
            s["role"], s["nationality"], s["age"], club_id, s["wage"], "2027-06-30",
            s["reputation"], None, json.dumps(s["attributes"]),
        ))
        if club_id:
            contract_rows.append((
                f"con_{s['id']}", "staff", s["id"], club_id, s["wage"], start_date, "2027-06-30",
                0, 0, 0, 0, 0, None, 0, "active"
            ))

    # 5. Managers (User + AI club managers)
    user_manager_id = f"mgr_{uuid.uuid4().hex[:8]}"
    manager_rows: List[tuple] = []
    mgr_attrs = manager_attributes or {"attacking": 12, "defending": 12, "tactical": 13, "manManagement": 13, "motivating": 12, "judgingAbility": 12}
    manager_rows.append((
        user_manager_id, manager_first_name, manager_last_name,
        f"{manager_first_name} {manager_last_name}".strip(), manager_nationality,
        38, user_club_id, 65, 1, tactical_style, preferred_formation, coaching_license,
        1, 35_000, "2027-06-30", json.dumps(mgr_attrs),
        json.dumps({"matches": 0, "wins": 0, "draws": 0, "losses": 0, "goalsFor": 0, "goalsAgainst": 0, "trophies": 0}),
    ))
    contract_rows.append((
        f"con_{user_manager_id}", "manager", user_manager_id, user_club_id, 35_000,
        start_date, "2027-06-30", 0, 0, 0, 0, 0, None, 0, "active"
    ))

    # 6. Standings & Fixtures for active leagues
    standing_rows: List[tuple] = []
    fixture_rows: List[tuple] = []
    for lid, cids in league_to_club_ids.items():
        if len(cids) < 2:
            continue
        top_cids = cids[:20]
        for club_id in top_cids:
            standing_rows.append((lid, season_id, club_id, 0, 0, 0, 0, 0, 0, 0, ""))
        fixture_rows.extend(generate_round_robin_fixtures(top_cids, lid, season_id))

    # 7. Achievements
    ach_rows = [
        (f"ach_{k}", k, title, cat, desc, 0, target, None)
        for k, title, cat, desc, target in DEFAULT_ACHIEVEMENTS
    ]

    with db.transaction():
        db.execute(
            """INSERT OR REPLACE INTO career_meta
               (id, name, seed, current_date, current_season, user_club_id, user_manager_id, schema_version, simulation_detail, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (cid, name, master_seed, start_date, season_id, user_club_id, user_manager_id, db.schema_version, "standard", now_iso, now_iso),
        )
        db.execute(
            "INSERT OR REPLACE INTO seasons (id, start_date, end_date, is_active, summary_json) VALUES (?, ?, ?, ?, ?)",
            (season_id, "2024-07-01", "2025-06-30", 1, "{}"),
        )
        db.executemany("INSERT OR REPLACE INTO nations (id, name, confederation, ranking_points, youth_rating) VALUES (?, ?, ?, ?, ?)", list(nation_rows.values()))
        db.executemany("INSERT OR REPLACE INTO leagues (id, name, country, continent, tier, reputation, ucl_spots, uel_spots, uecl_spots, relegation_spots, promotion_spots, rules_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", league_rows)
        db.executemany("INSERT OR REPLACE INTO competitions (id, name, short_name, comp_type, nation, reputation, prize_pool, rules_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", comp_rows)
        db.executemany("INSERT OR REPLACE INTO clubs (id, name, short_name, city, nation, league_id, reputation, elo, balance, transfer_budget, wage_budget, debt, stadium_name, stadium_capacity, colors_json, unique_id, tactics_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", club_rows)
        db.executemany("INSERT OR REPLACE INTO facilities (id, club_id, facility_type, name, level, max_level, quality, capacity, maintenance_cost, upgrading_to_level, upgrade_cost, upgrade_days_remaining) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", facility_rows)
        db.executemany("INSERT OR REPLACE INTO financial_transactions (id, club_id, date, category, amount, description, reference_id) VALUES (?, ?, ?, ?, ?, ?, ?)", fin_rows)
        db.executemany("INSERT OR REPLACE INTO players (id, ea_id, first_name, last_name, full_name, short_name, nationality, date_of_birth, age, position, all_positions_json, club_id, overall, potential, value, wage, contract_until, morale, condition, sharpness, squad_role, is_youth, retired, attributes_json, career_stats_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", player_rows)
        db.executemany("INSERT OR REPLACE INTO staff (id, uid, first_name, last_name, full_name, role, nationality, age, club_id, wage, contract_until, reputation, assignment, attributes_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", staff_rows)
        db.executemany("INSERT OR REPLACE INTO managers (id, first_name, last_name, full_name, nationality, age, club_id, reputation, experience, tactical_style, preferred_formation, coaching_license, is_user, wage, contract_until, attributes_json, stats_json) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", manager_rows)
        db.executemany("INSERT OR REPLACE INTO contracts (id, entity_type, entity_id, club_id, weekly_wage, start_date, end_date, signing_bonus, appearance_bonus, goal_bonus, clean_sheet_bonus, loyalty_bonus, release_clause, optional_extension_years, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", contract_rows)
        db.executemany("INSERT OR REPLACE INTO league_standings (competition_id, season_id, club_id, played, won, drawn, lost, gf, ga, points, form) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", standing_rows)
        db.executemany("INSERT OR REPLACE INTO fixtures (id, competition_id, season_id, round_name, matchday, date, home_club_id, away_club_id, status, home_score, away_score, leg, aggregate_tie_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", fixture_rows)
        db.executemany("INSERT OR REPLACE INTO achievements (id, key, title, category, description, progress, target, unlocked_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", ach_rows)
        db.execute(
            "INSERT INTO manager_career_history (id, manager_id, club_id, club_name, season_id, start_date, end_date, matches, wins, draws, losses, league_position, trophies_json) VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 0, NULL, '[]')",
            (f"mch_{uuid.uuid4().hex[:8]}", user_manager_id, user_club_id, user_club_name, season_id, start_date, None),
        )
        # Default team training plan for user club
        db.execute(
            "INSERT INTO training_plans (id, club_id, player_id, focus, intensity, schedule_json, updated_date) VALUES (?, ?, NULL, 'balanced', 'medium', '{}', ?)",
            (f"tp_{user_club_id}", user_club_id, start_date),
        )

        # Default 7-day training schedule for user club
        default_sched = [
            ("Monday", "morning", "physical", "medium", 1.1, 1.05),
            ("Tuesday", "morning", "tactical", "medium", 1.0, 1.0),
            ("Wednesday", "morning", "technical", "heavy", 1.25, 1.15),
            ("Thursday", "morning", "tactical", "medium", 0.95, 0.95),
            ("Friday", "morning", "match_prep", "light", 0.7, 0.85),
            ("Saturday", "morning", "recovery", "light", 0.5, 0.7),
            ("Sunday", "morning", "rest", "light", 0.2, 0.6),
        ]
        db.executemany(
            "INSERT OR REPLACE INTO training_schedules (id, club_id, day_of_week, session_slot, category, intensity, workload, injury_risk_mod) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            [(f"ts_{user_club_id}_{d}", user_club_id, d, s, cat, inten, wl, irm) for d, s, cat, inten, wl, irm in default_sched],
        )

        # Assign personalities, squad numbers, and captain/vice-captain for user club
        u_players = db.fetch_all(
            "SELECT id, age, overall FROM players WHERE club_id = ? ORDER BY overall DESC",
            (user_club_id,),
        )
        p_rng = rng.stream("personalities", user_club_id)
        for idx, up in enumerate(u_players):
            pers = {
                "professionalism": p_rng.randint(8, 19),
                "ambition": p_rng.randint(8, 19),
                "loyalty": p_rng.randint(7, 19),
                "temperament": p_rng.randint(8, 18),
                "adaptability": p_rng.randint(8, 18),
                "pressure": p_rng.randint(8, 19),
                "consistency": p_rng.randint(9, 19),
                "injury_proneness": p_rng.randint(3, 14),
                "leadership": p_rng.randint(12, 19) if idx < 3 else p_rng.randint(5, 16),
            }
            db.execute(
                "UPDATE players SET personality_json = ?, squad_number = ?, is_captain = ?, is_vice_captain = ? WHERE id = ?",
                (json.dumps(pers), idx + 1, 1 if idx == 0 else 0, 1 if idx == 1 else 0, up["id"]),
            )

        # Initial board state & contextual objectives
        u_club_row = db.fetch_one("SELECT reputation, name FROM clubs WHERE id = ?", (user_club_id,))
        u_rep = int(u_club_row["reputation"]) if u_club_row else 70
        u_name = u_club_row["name"] if u_club_row else user_club_name
        target_pos = 4 if u_rep >= 80 else (8 if u_rep >= 72 else 14)
        db.execute(
            "INSERT OR REPLACE INTO board_state (club_id, ownership_type, confidence, transfer_philosophy, youth_philosophy, updated_date) VALUES (?, 'Board Consortium', 70, 'Balanced', 'Develop Youth', ?)",
            (user_club_id, start_date),
        )
        db.executemany(
            "INSERT OR REPLACE INTO board_objectives (id, club_id, season_id, category, title, target_value, current_value, priority, status) VALUES (?, ?, ?, ?, ?, ?, 0, ?, 'in_progress')",
            [
                (f"obj_{user_club_id}_league", user_club_id, season_id, "league", f"Finish Top {target_pos} in the League", target_pos, "high"),
                (f"obj_{user_club_id}_finance", user_club_id, season_id, "finance", "Maintain positive club cash balance", 1, "medium"),
                (f"obj_{user_club_id}_youth", user_club_id, season_id, "youth", "Promote at least 1 Youth Academy player", 1, "low"),
            ],
        )

        # Opening news & press conference
        mgr_full = f"{manager_first_name} {manager_last_name}".strip()
        db.execute(
            "INSERT INTO news_articles (id, date, category, headline, body, related_club_id, related_player_id, is_read) VALUES (?, ?, 'club', ?, ?, ?, NULL, 0)",
            (
                f"news_open_{cid}",
                start_date,
                f"{u_name} appoint {mgr_full} as new manager",
                f"{u_name} have officially unveiled {mgr_full} on a contract until 2027. The board expects a Top {target_pos} finish this season.",
                user_club_id,
            ),
        )
        db.execute(
            "INSERT INTO press_interviews (id, date, context, question, options_json, chosen_option, impact_summary, status) VALUES (?, ?, 'unveiling', ?, ?, NULL, '', 'pending')",
            (
                f"press_open_{cid}",
                start_date,
                f"Welcome to {u_name}! What is your immediate priority for the squad this season?",
                json.dumps([
                    {"id": "ambitious", "label": "We are here to compete for trophies right away.", "morale": 2, "rep": 2, "board": 2},
                    {"id": "balanced", "label": "We will build step by step and work hard every day.", "morale": 1, "rep": 1, "board": 1},
                    {"id": "youth", "label": "Giving young players a pathway is central to our project.", "morale": 2, "rep": 1, "board": 2},
                ]),
            ),
        )

    from core.events import EventBus
    from engines.finances import ClubFinanceEngine
    from engines.competitions import CompetitionEngine
    from engines.international import InternationalFootballEngine

    _bus = EventBus()
    _fin = ClubFinanceEngine(db, _bus)
    _comp = CompetitionEngine(db, _bus, _fin)
    _comp.initialize_season_cups(cid, season_id, 2024)
    _intl = InternationalFootballEngine(db, _bus, rng)
    _intl.seed_national_teams()

    return {
        "career_id": cid,
        "seed": master_seed,
        "user_club_id": user_club_id,
        "user_manager_id": user_manager_id,
        "clubs_count": len(club_rows),
        "players_count": len(player_rows),
        "staff_count": len(staff_rows),
        "fixtures_count": len(fixture_rows),
    }
