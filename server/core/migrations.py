"""Versioned SQLite schema migrations (designed for PostgreSQL SQL portability)."""

import sqlite3
from datetime import datetime, timezone
from typing import Callable, List, Tuple

CURRENT_SCHEMA_VERSION = 7


def _migration_v1(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS career_meta (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            seed INTEGER NOT NULL,
            current_date TEXT NOT NULL,
            current_season TEXT NOT NULL,
            user_club_id TEXT NOT NULL,
            user_manager_id TEXT NOT NULL,
            schema_version INTEGER NOT NULL DEFAULT 1,
            simulation_detail TEXT NOT NULL DEFAULT 'standard',
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS nations (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            confederation TEXT NOT NULL DEFAULT 'UEFA',
            ranking_points REAL NOT NULL DEFAULT 1000.0,
            youth_rating INTEGER NOT NULL DEFAULT 70
        );

        CREATE TABLE IF NOT EXISTS leagues (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            country TEXT NOT NULL,
            continent TEXT NOT NULL DEFAULT 'Europe',
            tier INTEGER NOT NULL DEFAULT 1,
            reputation INTEGER NOT NULL DEFAULT 75,
            ucl_spots INTEGER NOT NULL DEFAULT 4,
            uel_spots INTEGER NOT NULL DEFAULT 2,
            uecl_spots INTEGER NOT NULL DEFAULT 1,
            relegation_spots INTEGER NOT NULL DEFAULT 3,
            promotion_spots INTEGER NOT NULL DEFAULT 0,
            rules_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS competitions (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            short_name TEXT NOT NULL,
            comp_type TEXT NOT NULL,
            nation TEXT,
            reputation INTEGER NOT NULL DEFAULT 80,
            prize_pool INTEGER NOT NULL DEFAULT 50000000,
            rules_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS seasons (
            id TEXT PRIMARY KEY,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1,
            summary_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS clubs (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            short_name TEXT NOT NULL,
            city TEXT NOT NULL DEFAULT '',
            nation TEXT NOT NULL,
            league_id TEXT,
            reputation INTEGER NOT NULL DEFAULT 70,
            elo REAL NOT NULL DEFAULT 1500.0,
            balance INTEGER NOT NULL DEFAULT 10000000,
            transfer_budget INTEGER NOT NULL DEFAULT 10000000,
            wage_budget INTEGER NOT NULL DEFAULT 500000,
            debt INTEGER NOT NULL DEFAULT 0,
            stadium_name TEXT NOT NULL DEFAULT '',
            stadium_capacity INTEGER NOT NULL DEFAULT 25000,
            colors_json TEXT NOT NULL DEFAULT '{}',
            unique_id INTEGER,
            tactics_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_clubs_league ON clubs(league_id);
        CREATE INDEX IF NOT EXISTS idx_clubs_nation ON clubs(nation);

        CREATE TABLE IF NOT EXISTS players (
            id TEXT PRIMARY KEY,
            ea_id INTEGER,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            full_name TEXT NOT NULL,
            short_name TEXT NOT NULL,
            nationality TEXT NOT NULL,
            date_of_birth TEXT NOT NULL,
            age INTEGER NOT NULL,
            position TEXT NOT NULL,
            all_positions_json TEXT NOT NULL DEFAULT '[]',
            club_id TEXT,
            overall INTEGER NOT NULL DEFAULT 70,
            potential INTEGER NOT NULL DEFAULT 75,
            value INTEGER NOT NULL DEFAULT 1000000,
            wage INTEGER NOT NULL DEFAULT 10000,
            contract_until TEXT NOT NULL DEFAULT '2027-06-30',
            morale INTEGER NOT NULL DEFAULT 75,
            condition INTEGER NOT NULL DEFAULT 100,
            sharpness INTEGER NOT NULL DEFAULT 80,
            squad_role TEXT NOT NULL DEFAULT 'Rotation',
            is_youth INTEGER NOT NULL DEFAULT 0,
            retired INTEGER NOT NULL DEFAULT 0,
            attributes_json TEXT NOT NULL DEFAULT '{}',
            career_stats_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_players_club ON players(club_id);
        CREATE INDEX IF NOT EXISTS idx_players_pos ON players(position);
        CREATE INDEX IF NOT EXISTS idx_players_ovr ON players(overall DESC);
        CREATE INDEX IF NOT EXISTS idx_players_nat ON players(nationality);

        CREATE TABLE IF NOT EXISTS staff (
            id TEXT PRIMARY KEY,
            uid INTEGER,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            full_name TEXT NOT NULL,
            role TEXT NOT NULL,
            nationality TEXT NOT NULL,
            age INTEGER NOT NULL DEFAULT 42,
            club_id TEXT,
            wage INTEGER NOT NULL DEFAULT 15000,
            contract_until TEXT NOT NULL DEFAULT '2027-06-30',
            reputation INTEGER NOT NULL DEFAULT 65,
            assignment TEXT,
            attributes_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_staff_club ON staff(club_id);
        CREATE INDEX IF NOT EXISTS idx_staff_role ON staff(role);

        CREATE TABLE IF NOT EXISTS managers (
            id TEXT PRIMARY KEY,
            first_name TEXT NOT NULL,
            last_name TEXT NOT NULL,
            full_name TEXT NOT NULL,
            nationality TEXT NOT NULL,
            age INTEGER NOT NULL DEFAULT 40,
            club_id TEXT,
            reputation INTEGER NOT NULL DEFAULT 60,
            experience INTEGER NOT NULL DEFAULT 0,
            tactical_style TEXT NOT NULL DEFAULT 'Balanced',
            preferred_formation TEXT NOT NULL DEFAULT '4-3-3',
            coaching_license TEXT NOT NULL DEFAULT 'Continental Pro',
            is_user INTEGER NOT NULL DEFAULT 0,
            wage INTEGER NOT NULL DEFAULT 25000,
            contract_until TEXT NOT NULL DEFAULT '2027-06-30',
            attributes_json TEXT NOT NULL DEFAULT '{}',
            stats_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_managers_club ON managers(club_id);

        CREATE TABLE IF NOT EXISTS contracts (
            id TEXT PRIMARY KEY,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            weekly_wage INTEGER NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            signing_bonus INTEGER NOT NULL DEFAULT 0,
            appearance_bonus INTEGER NOT NULL DEFAULT 0,
            goal_bonus INTEGER NOT NULL DEFAULT 0,
            clean_sheet_bonus INTEGER NOT NULL DEFAULT 0,
            loyalty_bonus INTEGER NOT NULL DEFAULT 0,
            release_clause INTEGER,
            optional_extension_years INTEGER NOT NULL DEFAULT 0,
            status TEXT NOT NULL DEFAULT 'active'
        );
        CREATE INDEX IF NOT EXISTS idx_contracts_entity ON contracts(entity_type, entity_id);
        CREATE INDEX IF NOT EXISTS idx_contracts_club ON contracts(club_id);

        CREATE TABLE IF NOT EXISTS fixtures (
            id TEXT PRIMARY KEY,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            round_name TEXT NOT NULL,
            matchday INTEGER NOT NULL DEFAULT 1,
            date TEXT NOT NULL,
            home_club_id TEXT NOT NULL,
            away_club_id TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'scheduled',
            home_score INTEGER,
            away_score INTEGER,
            leg INTEGER NOT NULL DEFAULT 1,
            aggregate_tie_id TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_fixtures_date ON fixtures(date, status);
        CREATE INDEX IF NOT EXISTS idx_fixtures_comp ON fixtures(competition_id, season_id);
        CREATE INDEX IF NOT EXISTS idx_fixtures_clubs ON fixtures(home_club_id, away_club_id);

        CREATE TABLE IF NOT EXISTS matches (
            id TEXT PRIMARY KEY,
            fixture_id TEXT NOT NULL UNIQUE,
            seed INTEGER NOT NULL,
            home_club_id TEXT NOT NULL,
            away_club_id TEXT NOT NULL,
            home_score INTEGER NOT NULL,
            away_score INTEGER NOT NULL,
            home_xg REAL NOT NULL,
            away_xg REAL NOT NULL,
            home_possession REAL NOT NULL,
            away_possession REAL NOT NULL,
            home_formation TEXT NOT NULL DEFAULT '4-3-3',
            away_formation TEXT NOT NULL DEFAULT '4-3-3',
            events_json TEXT NOT NULL DEFAULT '[]',
            stats_json TEXT NOT NULL DEFAULT '{}',
            player_ratings_json TEXT NOT NULL DEFAULT '{}',
            duration_ms REAL NOT NULL DEFAULT 0.0
        );

        CREATE TABLE IF NOT EXISTS league_standings (
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            played INTEGER NOT NULL DEFAULT 0,
            won INTEGER NOT NULL DEFAULT 0,
            drawn INTEGER NOT NULL DEFAULT 0,
            lost INTEGER NOT NULL DEFAULT 0,
            gf INTEGER NOT NULL DEFAULT 0,
            ga INTEGER NOT NULL DEFAULT 0,
            points INTEGER NOT NULL DEFAULT 0,
            form TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (competition_id, season_id, club_id)
        );

        CREATE TABLE IF NOT EXISTS transfers (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            from_club_id TEXT,
            to_club_id TEXT NOT NULL,
            transfer_type TEXT NOT NULL DEFAULT 'permanent',
            fee INTEGER NOT NULL DEFAULT 0,
            installments_json TEXT NOT NULL DEFAULT '{}',
            sell_on_pct REAL NOT NULL DEFAULT 0.0,
            wage_offer INTEGER NOT NULL DEFAULT 0,
            contract_years INTEGER NOT NULL DEFAULT 4,
            status TEXT NOT NULL DEFAULT 'pending',
            is_user_involved INTEGER NOT NULL DEFAULT 0,
            created_date TEXT NOT NULL,
            completed_date TEXT,
            notes TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_transfers_player ON transfers(player_id);
        CREATE INDEX IF NOT EXISTS idx_transfers_status ON transfers(status);

        CREATE TABLE IF NOT EXISTS training_plans (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            player_id TEXT,
            focus TEXT NOT NULL DEFAULT 'balanced',
            intensity TEXT NOT NULL DEFAULT 'medium',
            schedule_json TEXT NOT NULL DEFAULT '{}',
            updated_date TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_training_club ON training_plans(club_id);

        CREATE TABLE IF NOT EXISTS player_progression_history (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            date TEXT NOT NULL,
            overall INTEGER NOT NULL,
            delta INTEGER NOT NULL,
            attributes_delta_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_prog_player ON player_progression_history(player_id);

        CREATE TABLE IF NOT EXISTS facilities (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            facility_type TEXT NOT NULL,
            name TEXT NOT NULL,
            level INTEGER NOT NULL DEFAULT 5,
            max_level INTEGER NOT NULL DEFAULT 10,
            quality REAL NOT NULL DEFAULT 50.0,
            capacity INTEGER,
            maintenance_cost INTEGER NOT NULL DEFAULT 25000,
            upgrading_to_level INTEGER,
            upgrade_cost INTEGER NOT NULL DEFAULT 0,
            upgrade_days_remaining INTEGER NOT NULL DEFAULT 0,
            UNIQUE (club_id, facility_type)
        );

        CREATE TABLE IF NOT EXISTS injuries (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            club_id TEXT,
            name TEXT NOT NULL,
            severity TEXT NOT NULL,
            start_date TEXT NOT NULL,
            expected_return_date TEXT NOT NULL,
            days_remaining INTEGER NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 1
        );
        CREATE INDEX IF NOT EXISTS idx_injuries_player ON injuries(player_id, is_active);

        CREATE TABLE IF NOT EXISTS financial_transactions (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            date TEXT NOT NULL,
            category TEXT NOT NULL,
            amount INTEGER NOT NULL,
            description TEXT NOT NULL,
            reference_id TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_fin_club_date ON financial_transactions(club_id, date);

        CREATE TABLE IF NOT EXISTS scouting_assignments (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            scout_id TEXT NOT NULL,
            scope TEXT NOT NULL,
            target TEXT NOT NULL,
            progress REAL NOT NULL DEFAULT 0.0,
            confidence REAL NOT NULL DEFAULT 0.0,
            knowledge REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'active',
            started_date TEXT NOT NULL,
            report_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS shortlist (
            club_id TEXT NOT NULL,
            player_id TEXT NOT NULL,
            priority TEXT NOT NULL DEFAULT 'medium',
            added_date TEXT NOT NULL,
            notes TEXT NOT NULL DEFAULT '',
            PRIMARY KEY (club_id, player_id)
        );

        CREATE TABLE IF NOT EXISTS achievements (
            id TEXT PRIMARY KEY,
            key TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            category TEXT NOT NULL,
            description TEXT NOT NULL,
            progress INTEGER NOT NULL DEFAULT 0,
            target INTEGER NOT NULL DEFAULT 1,
            unlocked_at TEXT
        );

        CREATE TABLE IF NOT EXISTS historical_records (
            id TEXT PRIMARY KEY,
            scope TEXT NOT NULL,
            category TEXT NOT NULL,
            season_id TEXT NOT NULL,
            holder_id TEXT NOT NULL,
            holder_name TEXT NOT NULL,
            value REAL NOT NULL,
            display_value TEXT NOT NULL,
            metadata_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS manager_career_history (
            id TEXT PRIMARY KEY,
            manager_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            club_name TEXT NOT NULL,
            season_id TEXT NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT,
            matches INTEGER NOT NULL DEFAULT 0,
            wins INTEGER NOT NULL DEFAULT 0,
            draws INTEGER NOT NULL DEFAULT 0,
            losses INTEGER NOT NULL DEFAULT 0,
            league_position INTEGER,
            trophies_json TEXT NOT NULL DEFAULT '[]'
        );

        CREATE TABLE IF NOT EXISTS job_vacancies (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            league_id TEXT,
            reputation_required INTEGER NOT NULL DEFAULT 50,
            wage_offer INTEGER NOT NULL DEFAULT 25000,
            expectations TEXT NOT NULL DEFAULT 'Mid-table finish',
            status TEXT NOT NULL DEFAULT 'open',
            posted_date TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS domain_events (
            id TEXT PRIMARY KEY,
            type TEXT NOT NULL,
            sim_date TEXT NOT NULL,
            payload_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL
        );
        """
    )


def _migration_v2(conn: sqlite3.Connection) -> None:
    player_cols = [
        ("personality_json", "TEXT NOT NULL DEFAULT '{}'"),
        ("squad_number", "INTEGER"),
        ("is_captain", "INTEGER NOT NULL DEFAULT 0"),
        ("is_vice_captain", "INTEGER NOT NULL DEFAULT 0"),
        ("playing_time_minutes", "INTEGER NOT NULL DEFAULT 0"),
        ("promises_json", "TEXT NOT NULL DEFAULT '[]'"),
    ]
    for col, col_def in player_cols:
        try:
            conn.execute(f"ALTER TABLE players ADD COLUMN {col} {col_def}")
        except sqlite3.OperationalError:
            pass

    transfer_cols = [
        ("stage", "TEXT NOT NULL DEFAULT 'club_offer'"),
        ("asking_price", "INTEGER NOT NULL DEFAULT 0"),
        ("counter_fee", "INTEGER"),
        ("loan_to_buy_fee", "INTEGER"),
        ("player_decision_reason", "TEXT NOT NULL DEFAULT ''"),
    ]
    for col, col_def in transfer_cols:
        try:
            conn.execute(f"ALTER TABLE transfers ADD COLUMN {col} {col_def}")
        except sqlite3.OperationalError:
            pass

    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS morale_history (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            date TEXT NOT NULL,
            delta INTEGER NOT NULL,
            new_morale INTEGER NOT NULL,
            cause TEXT NOT NULL,
            details TEXT NOT NULL DEFAULT ''
        );
        CREATE INDEX IF NOT EXISTS idx_morale_player ON morale_history(player_id, date);

        CREATE TABLE IF NOT EXISTS development_reports (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            date TEXT NOT NULL,
            period TEXT NOT NULL,
            overall_before INTEGER NOT NULL,
            overall_after INTEGER NOT NULL,
            explanation TEXT NOT NULL,
            factors_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_dev_reports_club ON development_reports(club_id, date);

        CREATE TABLE IF NOT EXISTS training_schedules (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            day_of_week TEXT NOT NULL,
            session_slot TEXT NOT NULL,
            category TEXT NOT NULL,
            intensity TEXT NOT NULL DEFAULT 'medium',
            workload REAL NOT NULL DEFAULT 1.0,
            injury_risk_mod REAL NOT NULL DEFAULT 1.0,
            UNIQUE (club_id, day_of_week, session_slot)
        );

        CREATE TABLE IF NOT EXISTS board_state (
            club_id TEXT PRIMARY KEY,
            ownership_type TEXT NOT NULL DEFAULT 'Board Consortium',
            confidence INTEGER NOT NULL DEFAULT 70,
            transfer_philosophy TEXT NOT NULL DEFAULT 'Balanced',
            youth_philosophy TEXT NOT NULL DEFAULT 'Develop Youth',
            updated_date TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS board_objectives (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            category TEXT NOT NULL,
            title TEXT NOT NULL,
            target_value INTEGER NOT NULL,
            current_value INTEGER NOT NULL DEFAULT 0,
            priority TEXT NOT NULL DEFAULT 'high',
            status TEXT NOT NULL DEFAULT 'in_progress'
        );

        CREATE TABLE IF NOT EXISTS news_articles (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            category TEXT NOT NULL,
            headline TEXT NOT NULL,
            body TEXT NOT NULL,
            related_club_id TEXT,
            related_player_id TEXT,
            is_read INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_news_date ON news_articles(date DESC);

        CREATE TABLE IF NOT EXISTS press_interviews (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            context TEXT NOT NULL,
            question TEXT NOT NULL,
            options_json TEXT NOT NULL DEFAULT '[]',
            chosen_option TEXT,
            impact_summary TEXT NOT NULL DEFAULT '',
            status TEXT NOT NULL DEFAULT 'pending'
        );
        """
    )


def _migration_v3(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS tactical_systems (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            name TEXT NOT NULL,
            is_active INTEGER NOT NULL DEFAULT 0,
            ip_json TEXT NOT NULL DEFAULT '{}',
            oop_json TEXT NOT NULL DEFAULT '{}',
            team_instructions_json TEXT NOT NULL DEFAULT '{}',
            set_pieces_json TEXT NOT NULL DEFAULT '{}',
            familiarity REAL NOT NULL DEFAULT 75.0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_tactics_club ON tactical_systems(club_id, is_active);

        CREATE TABLE IF NOT EXISTS match_events (
            id TEXT PRIMARY KEY,
            match_id TEXT NOT NULL,
            fixture_id TEXT NOT NULL,
            minute INTEGER NOT NULL,
            period INTEGER NOT NULL DEFAULT 1,
            team_id TEXT NOT NULL,
            player_id TEXT,
            player_name TEXT,
            event_type TEXT NOT NULL,
            x REAL NOT NULL DEFAULT 52.5,
            y REAL NOT NULL DEFAULT 34.0,
            end_x REAL,
            end_y REAL,
            outcome TEXT NOT NULL DEFAULT 'success',
            xg REAL NOT NULL DEFAULT 0.0,
            xa REAL NOT NULL DEFAULT 0.0,
            possession_id INTEGER NOT NULL DEFAULT 0,
            meta_json TEXT NOT NULL DEFAULT '{}'
        );
        CREATE INDEX IF NOT EXISTS idx_me_match_type ON match_events(match_id, event_type);
        CREATE INDEX IF NOT EXISTS idx_me_player_type ON match_events(player_id, event_type);

        CREATE TABLE IF NOT EXISTS match_player_stats (
            id TEXT PRIMARY KEY,
            match_id TEXT NOT NULL,
            fixture_id TEXT NOT NULL,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            player_id TEXT NOT NULL,
            player_name TEXT NOT NULL,
            position TEXT NOT NULL,
            minutes INTEGER NOT NULL DEFAULT 90,
            goals INTEGER NOT NULL DEFAULT 0,
            assists INTEGER NOT NULL DEFAULT 0,
            shots INTEGER NOT NULL DEFAULT 0,
            shots_on_target INTEGER NOT NULL DEFAULT 0,
            xg REAL NOT NULL DEFAULT 0.0,
            xa REAL NOT NULL DEFAULT 0.0,
            passes INTEGER NOT NULL DEFAULT 0,
            passes_completed INTEGER NOT NULL DEFAULT 0,
            progressive_passes INTEGER NOT NULL DEFAULT 0,
            key_passes INTEGER NOT NULL DEFAULT 0,
            carries INTEGER NOT NULL DEFAULT 0,
            progressive_carries INTEGER NOT NULL DEFAULT 0,
            tackles INTEGER NOT NULL DEFAULT 0,
            interceptions INTEGER NOT NULL DEFAULT 0,
            pressures INTEGER NOT NULL DEFAULT 0,
            saves INTEGER NOT NULL DEFAULT 0,
            goals_conceded INTEGER NOT NULL DEFAULT 0,
            rating REAL NOT NULL DEFAULT 6.5,
            distance_km REAL NOT NULL DEFAULT 9.5
        );
        CREATE INDEX IF NOT EXISTS idx_mps_player_season ON match_player_stats(player_id, season_id);
        CREATE INDEX IF NOT EXISTS idx_mps_club_season ON match_player_stats(club_id, season_id);
        CREATE INDEX IF NOT EXISTS idx_mps_match ON match_player_stats(match_id);
        """
    )


def _migration_v4(conn: sqlite3.Connection) -> None:
    me_cols = [
        ("subtype", "TEXT NOT NULL DEFAULT ''"),
        ("match_state", "TEXT NOT NULL DEFAULT 'drawing'"),
        ("body_part", "TEXT NOT NULL DEFAULT 'foot'"),
        ("xt_added", "REAL NOT NULL DEFAULT 0.0"),
        ("epv_added", "REAL NOT NULL DEFAULT 0.0"),
        ("vaep_added", "REAL NOT NULL DEFAULT 0.0"),
        ("psxg", "REAL NOT NULL DEFAULT 0.0"),
    ]
    for col, col_def in me_cols:
        try:
            conn.execute(f"ALTER TABLE match_events ADD COLUMN {col} {col_def}")
        except sqlite3.OperationalError:
            pass

    try:
        conn.execute("ALTER TABLE fixtures ADD COLUMN venue_type TEXT NOT NULL DEFAULT 'home'")
    except sqlite3.OperationalError:
        pass

    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS match_analytics_cache (
            match_id TEXT PRIMARY KEY,
            season_id TEXT NOT NULL,
            competition_id TEXT NOT NULL,
            home_club_id TEXT NOT NULL,
            away_club_id TEXT NOT NULL,
            summary_json TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_mac_season ON match_analytics_cache(season_id, competition_id);
        """
    )


def _migration_v5(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS simulation_ticks (
            tick_key TEXT PRIMARY KEY,
            sim_date TEXT NOT NULL,
            tick_type TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'completed',
            started_at TEXT NOT NULL,
            completed_at TEXT NOT NULL,
            summary_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS simulation_checkpoints (
            id TEXT PRIMARY KEY,
            sim_date TEXT NOT NULL,
            season_id TEXT NOT NULL,
            backup_path TEXT NOT NULL,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS club_strategies (
            club_id TEXT PRIMARY KEY,
            strategy_type TEXT NOT NULL,
            youth_focus REAL NOT NULL DEFAULT 0.5,
            wage_discipline REAL NOT NULL DEFAULT 0.5,
            transfer_aggressiveness REAL NOT NULL DEFAULT 0.5,
            preferred_formation TEXT NOT NULL DEFAULT '4-3-3',
            target_squad_age REAL NOT NULL DEFAULT 25.0,
            risk_tolerance REAL NOT NULL DEFAULT 0.5,
            updated_date TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS transfer_installments (
            id TEXT PRIMARY KEY,
            transfer_id TEXT NOT NULL,
            from_club_id TEXT NOT NULL,
            to_club_id TEXT,
            amount INTEGER NOT NULL,
            due_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'pending'
        );
        CREATE INDEX IF NOT EXISTS idx_ti_due ON transfer_installments(due_date, status);

        CREATE TABLE IF NOT EXISTS inbox_messages (
            id TEXT PRIMARY KEY,
            date TEXT NOT NULL,
            category TEXT NOT NULL,
            priority TEXT NOT NULL DEFAULT 'normal',
            title TEXT NOT NULL,
            body TEXT NOT NULL,
            related_entity_id TEXT,
            action_href TEXT,
            is_read INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_inbox_date ON inbox_messages(date DESC, is_read);
        """
    )


def _migration_v6(conn: sqlite3.Connection) -> None:
    me_cols = [
        ("source_engine", "TEXT NOT NULL DEFAULT 'inferred_legacy'"),
        ("schema_version", "INTEGER NOT NULL DEFAULT 1"),
        ("secondary_player_id", "TEXT"),
        ("secondary_player_name", "TEXT"),
        ("match_phase", "TEXT NOT NULL DEFAULT 'open_play'"),
        ("event_seq", "INTEGER NOT NULL DEFAULT 0"),
    ]
    for col, col_def in me_cols:
        try:
            conn.execute(f"ALTER TABLE match_events ADD COLUMN {col} {col_def}")
        except sqlite3.OperationalError:
            pass

    m_cols = [
        ("data_provenance", "TEXT NOT NULL DEFAULT 'compact_spatial'"),
        ("extra_time", "INTEGER NOT NULL DEFAULT 0"),
        ("penalties_home", "INTEGER"),
        ("penalties_away", "INTEGER"),
    ]
    for col, col_def in m_cols:
        try:
            conn.execute(f"ALTER TABLE matches ADD COLUMN {col} {col_def}")
        except sqlite3.OperationalError:
            pass

    conn.executescript(
        """
        CREATE INDEX IF NOT EXISTS idx_me_source ON match_events(source_engine);

        CREATE TABLE IF NOT EXISTS competition_configs (
            competition_id TEXT PRIMARY KEY,
            format_type TEXT NOT NULL,
            num_teams INTEGER NOT NULL DEFAULT 16,
            group_count INTEGER NOT NULL DEFAULT 0,
            knockout_legs INTEGER NOT NULL DEFAULT 1,
            extra_time_enabled INTEGER NOT NULL DEFAULT 1,
            penalties_enabled INTEGER NOT NULL DEFAULT 1,
            away_goals INTEGER NOT NULL DEFAULT 0,
            prize_pool_json TEXT NOT NULL DEFAULT '{}',
            rules_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS competition_groups (
            id TEXT PRIMARY KEY,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            group_name TEXT NOT NULL,
            club_id TEXT NOT NULL,
            played INTEGER NOT NULL DEFAULT 0,
            won INTEGER NOT NULL DEFAULT 0,
            drawn INTEGER NOT NULL DEFAULT 0,
            lost INTEGER NOT NULL DEFAULT 0,
            gf INTEGER NOT NULL DEFAULT 0,
            ga INTEGER NOT NULL DEFAULT 0,
            points INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_cg_comp_season ON competition_groups(competition_id, season_id, group_name);

        CREATE TABLE IF NOT EXISTS knockout_ties (
            id TEXT PRIMARY KEY,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            round_name TEXT NOT NULL,
            round_order INTEGER NOT NULL DEFAULT 1,
            home_club_id TEXT NOT NULL,
            away_club_id TEXT NOT NULL,
            leg1_fixture_id TEXT,
            leg2_fixture_id TEXT,
            agg_home INTEGER NOT NULL DEFAULT 0,
            agg_away INTEGER NOT NULL DEFAULT 0,
            winner_club_id TEXT,
            decided_by TEXT NOT NULL DEFAULT 'regular',
            status TEXT NOT NULL DEFAULT 'scheduled'
        );
        CREATE INDEX IF NOT EXISTS idx_kt_comp_season ON knockout_ties(competition_id, season_id, round_order);

        CREATE TABLE IF NOT EXISTS national_teams (
            id TEXT PRIMARY KEY,
            nation TEXT NOT NULL UNIQUE,
            name TEXT NOT NULL,
            fifa_code TEXT NOT NULL,
            reputation INTEGER NOT NULL DEFAULT 70,
            manager_name TEXT NOT NULL DEFAULT 'National Coach',
            formation TEXT NOT NULL DEFAULT '4-3-3',
            tactics_json TEXT NOT NULL DEFAULT '{}'
        );

        CREATE TABLE IF NOT EXISTS international_callups (
            id TEXT PRIMARY KEY,
            national_team_id TEXT NOT NULL,
            player_id TEXT NOT NULL,
            window_date TEXT NOT NULL,
            return_date TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'called_up',
            caps_before INTEGER NOT NULL DEFAULT 0
        );
        CREATE INDEX IF NOT EXISTS idx_ic_player_status ON international_callups(player_id, status);

        CREATE TABLE IF NOT EXISTS loan_agreements (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            parent_club_id TEXT NOT NULL,
            loan_club_id TEXT NOT NULL,
            start_date TEXT NOT NULL,
            end_date TEXT NOT NULL,
            loan_fee INTEGER NOT NULL DEFAULT 0,
            wage_share_pct REAL NOT NULL DEFAULT 1.0,
            recall_allowed INTEGER NOT NULL DEFAULT 1,
            recall_fee INTEGER NOT NULL DEFAULT 0,
            buy_option_fee INTEGER,
            buy_obligation INTEGER NOT NULL DEFAULT 0,
            obligation_apps INTEGER NOT NULL DEFAULT 0,
            buy_back_fee INTEGER,
            status TEXT NOT NULL DEFAULT 'PROPOSED',
            created_date TEXT NOT NULL,
            updated_date TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_la_status ON loan_agreements(status, end_date);

        CREATE TABLE IF NOT EXISTS disciplinary_records (
            id TEXT PRIMARY KEY,
            player_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            yellow_cards INTEGER NOT NULL DEFAULT 0,
            red_cards INTEGER NOT NULL DEFAULT 0,
            suspended_matches INTEGER NOT NULL DEFAULT 0,
            ban_reason TEXT NOT NULL DEFAULT '',
            last_updated TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_disc_unique ON disciplinary_records(player_id, competition_id, season_id);

        CREATE TABLE IF NOT EXISTS squad_registrations (
            id TEXT PRIMARY KEY,
            club_id TEXT NOT NULL,
            competition_id TEXT NOT NULL,
            season_id TEXT NOT NULL,
            player_id TEXT NOT NULL,
            squad_number INTEGER,
            is_homegrown INTEGER NOT NULL DEFAULT 0,
            is_foreign INTEGER NOT NULL DEFAULT 0,
            registered_date TEXT NOT NULL
        );
        CREATE UNIQUE INDEX IF NOT EXISTS idx_sreg_unique ON squad_registrations(club_id, competition_id, season_id, player_id);

        CREATE TABLE IF NOT EXISTS manager_interviews (
            id TEXT PRIMARY KEY,
            vacancy_id TEXT NOT NULL,
            manager_id TEXT NOT NULL,
            club_id TEXT NOT NULL,
            sim_date TEXT NOT NULL,
            round_num INTEGER NOT NULL DEFAULT 1,
            philosophy_score REAL NOT NULL DEFAULT 0.0,
            strategy_score REAL NOT NULL DEFAULT 0.0,
            management_score REAL NOT NULL DEFAULT 0.0,
            total_score REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'in_progress',
            notes TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS ai_decision_logs (
            id TEXT PRIMARY KEY,
            sim_date TEXT NOT NULL,
            domain TEXT NOT NULL,
            actor_id TEXT NOT NULL,
            decision_type TEXT NOT NULL,
            context_json TEXT NOT NULL DEFAULT '{}',
            action_json TEXT NOT NULL DEFAULT '{}',
            outcome_json TEXT NOT NULL DEFAULT '{}',
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_adl_domain_date ON ai_decision_logs(domain, sim_date);
        """
    )


def _migration_v7(conn: sqlite3.Connection) -> None:
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS ai_model_registry (
            model_id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            version TEXT NOT NULL,
            architecture TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'ready',
            trained_at TEXT,
            dataset_version TEXT NOT NULL DEFAULT 'v1',
            metrics_json TEXT NOT NULL DEFAULT '{}',
            artifact_path TEXT,
            fallback_model_id TEXT
        );

        CREATE TABLE IF NOT EXISTS ai_training_runs (
            id TEXT PRIMARY KEY,
            model_id TEXT NOT NULL,
            dataset_version TEXT NOT NULL,
            seed INTEGER NOT NULL,
            epochs INTEGER NOT NULL,
            hardware TEXT NOT NULL,
            train_loss REAL NOT NULL,
            val_loss REAL NOT NULL,
            test_metrics_json TEXT NOT NULL DEFAULT '{}',
            duration_ms REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'completed',
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ai_predictions (
            id TEXT PRIMARY KEY,
            sim_date TEXT NOT NULL,
            model_id TEXT NOT NULL,
            model_version TEXT NOT NULL,
            entity_type TEXT NOT NULL,
            entity_id TEXT NOT NULL,
            prediction_json TEXT NOT NULL,
            confidence REAL NOT NULL,
            uncertainty REAL NOT NULL,
            actual_outcome_json TEXT,
            error_metric REAL,
            created_at TEXT NOT NULL
        );
        CREATE INDEX IF NOT EXISTS idx_aipred_model_date ON ai_predictions(model_id, sim_date);

        CREATE TABLE IF NOT EXISTS ai_drift_reports (
            id TEXT PRIMARY KEY,
            model_id TEXT NOT NULL,
            sim_date TEXT NOT NULL,
            feature_drift_psi REAL NOT NULL DEFAULT 0.0,
            calibration_error REAL NOT NULL DEFAULT 0.0,
            mae_current REAL NOT NULL DEFAULT 0.0,
            mae_baseline REAL NOT NULL DEFAULT 0.0,
            status TEXT NOT NULL DEFAULT 'healthy',
            notes TEXT NOT NULL DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS club_personalities (
            club_id TEXT PRIMARY KEY,
            risk_tolerance REAL NOT NULL DEFAULT 0.5,
            youth_preference REAL NOT NULL DEFAULT 0.5,
            recruitment_age_pref REAL NOT NULL DEFAULT 24.5,
            transfer_aggressiveness REAL NOT NULL DEFAULT 0.5,
            wage_discipline REAL NOT NULL DEFAULT 0.5,
            tactical_conservatism REAL NOT NULL DEFAULT 0.5,
            managerial_patience REAL NOT NULL DEFAULT 0.5,
            development_philosophy REAL NOT NULL DEFAULT 0.5,
            domestic_pref REAL NOT NULL DEFAULT 0.5,
            intl_pref REAL NOT NULL DEFAULT 0.5,
            short_term_ambition REAL NOT NULL DEFAULT 0.5,
            long_term_ambition REAL NOT NULL DEFAULT 0.5,
            updated_date TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS ai_agent_decisions (
            id TEXT PRIMARY KEY,
            sim_date TEXT NOT NULL,
            agent_name TEXT NOT NULL,
            club_id TEXT NOT NULL,
            decision_type TEXT NOT NULL,
            recommendation_json TEXT NOT NULL,
            rationale_json TEXT NOT NULL,
            confidence REAL NOT NULL,
            uncertainty REAL NOT NULL,
            status TEXT NOT NULL DEFAULT 'proposed',
            applied_at TEXT
        );
        CREATE INDEX IF NOT EXISTS idx_aad_club_date ON ai_agent_decisions(club_id, sim_date);
        """
    )


MIGRATIONS: List[Tuple[int, str, Callable[[sqlite3.Connection], None]]] = [
    (1, "initial_touchline_schema", _migration_v1),
    (2, "gameplay_depth_systems", _migration_v2),
    (3, "tactics_and_analytics_schema", _migration_v3),
    (4, "full_16_domain_statistics", _migration_v4),
    (5, "world_sim_ai_and_checkpoints", _migration_v5),
    (6, "pre_ai_provenance_cups_intl_loans_discipline", _migration_v6),
    (7, "ai_intelligence_registry_predictions_personalities", _migration_v7),
]


def apply_migrations(conn: sqlite3.Connection) -> int:
    """Apply all pending migrations inside transactions and return current version."""
    conn.execute(
        """
        CREATE TABLE IF NOT EXISTS schema_migrations (
            version INTEGER PRIMARY KEY,
            name TEXT NOT NULL,
            applied_at TEXT NOT NULL
        )
        """
    )
    row = conn.execute("SELECT COALESCE(MAX(version), 0) FROM schema_migrations").fetchone()
    current_version = int(row[0]) if row else 0

    for version, name, fn in MIGRATIONS:
        if version > current_version:
            with conn:
                fn(conn)
                conn.execute(
                    "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
                    (version, name, datetime.now(timezone.utc).isoformat()),
                )
            current_version = version

    return current_version
