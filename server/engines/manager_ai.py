"""AI Manager Intelligence: Contextual Evaluation, Dismissals & Appointments."""

from datetime import datetime, timedelta, timezone
import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from core.rng import CareerRNG
from engines.base import SimulationEngine


class ManagerAIEngine(SimulationEngine):
    name = "manager_ai"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def evaluate_ai_managers(self, career_id: str, sim_date: str, user_club_id: str) -> Dict[str, Any]:
        """Evaluate AI clubs after matchday 10; dismiss severely underperforming managers and post vacancies."""
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        sid = meta["current_season"] if meta else "2024/25"
        r = self.rng.stream("manager_ai", sim_date)

        underperformers = self.db.fetch_all(
            """SELECT ls.club_id, ls.played, ls.points, c.name as club_name, c.reputation, c.league_id
               FROM league_standings ls
               JOIN clubs c ON c.id = ls.club_id
               WHERE ls.season_id = ? AND ls.club_id != ? AND ls.played >= 10
                 AND (CAST(ls.points AS FLOAT) / ls.played) < (c.reputation / 75.0) * 0.85
               ORDER BY (CAST(ls.points AS FLOAT) / ls.played) ASC
               LIMIT 3""",
            (sid, user_club_id),
        )

        dismissals = 0
        for u in underperformers:
            existing_vac = self.db.fetch_one(
                "SELECT id FROM job_vacancies WHERE club_id = ? AND status = 'open'",
                (u["club_id"],),
            )
            if existing_vac or r.random() > 0.25:
                continue

            vid = f"job_{uuid.uuid4().hex[:8]}"
            with self.db.transaction():
                self.db.execute(
                    """INSERT INTO job_vacancies (id, club_id, league_id, reputation_required, wage_offer, expectations, status, posted_date)
                       VALUES (?, ?, ?, ?, ?, 'Stabilize league campaign', 'open', ?)""",
                    (vid, u["club_id"], u["league_id"], max(40, int(u["reputation"]) - 12), max(15000, int(u["reputation"]) * 650), sim_date),
                )
                self.db.execute(
                    """INSERT INTO inbox_messages (id, date, category, priority, title, body, related_entity_id, action_href, is_read)
                       VALUES (?, ?, 'manager', 'normal', ?, ?, ?, '/career/offers', 0)""",
                    (
                        f"inb_{uuid.uuid4().hex[:10]}",
                        sim_date,
                        f"Managerial Vacancy at {u['club_name']}",
                        f"{u['club_name']} have parted ways with their manager after {u['points']} pts in {u['played']} matches.",
                        u["club_id"],
                    ),
                )
            self.event_bus.publish(
                DomainEvent(
                    type=EventType.MANAGER_DISMISSED,
                    career_id=career_id,
                    sim_date=sim_date,
                    payload={"club_id": u["club_id"], "club_name": u["club_name"]},
                )
            )
            dismissals += 1

        return {"dismissals": dismissals}

    def fill_open_vacancies(self, career_id: str, sim_date: str, user_club_id: str, min_age_days: int = 3) -> Dict[str, Any]:
        """Shortlist unemployed/poachable AI managers, score interviews, and appoint winners."""
        cutoff = (datetime.fromisoformat(sim_date[:10]) - timedelta(days=min_age_days)).date().isoformat()
        vacancies = self.db.fetch_all(
            """SELECT jv.*, c.name as club_name, c.reputation as club_rep, cs.strategy_type
               FROM job_vacancies jv
               JOIN clubs c ON c.id = jv.club_id
               LEFT JOIN club_strategies cs ON cs.club_id = jv.club_id
               WHERE jv.status = 'open' AND jv.club_id != ? AND jv.posted_date <= ?
               ORDER BY jv.posted_date ASC LIMIT 5""",
            (user_club_id, cutoff),
        )
        if not vacancies:
            return {"appointments": 0}

        r = self.rng.stream("manager_hiring", sim_date)
        appointments = 0
        for v in vacancies:
            # Shortlist: unemployed first, then lower-reputation club managers
            candidates = self.db.fetch_all(
                """SELECT * FROM managers
                   WHERE is_user = 0 AND (club_id IS NULL OR club_id != ?)
                   ORDER BY CASE WHEN club_id IS NULL THEN 0 ELSE 1 END, ABS(reputation - ?) ASC
                   LIMIT 8""",
                (v["club_id"], int(v["club_rep"])),
            )
            if not candidates:
                # Seed unemployed AI manager pool from senior coaching staff or generated profiles
                styles = ["Gegenpress", "Possession", "Balanced", "Counter-Attack", "Tiki Taka"]
                staff_pool = self.db.fetch_all("SELECT * FROM staff WHERE role IN ('assistant_manager', 'coach', 'director') LIMIT 6")
                seed_rows = []
                for idx, st in enumerate(staff_pool):
                    mid = f"mgr_ai_{uuid.uuid4().hex[:8]}"
                    seed_rows.append((
                        mid, st["first_name"], st["last_name"], st["full_name"], st["nationality"],
                        int(st["age"]), None, max(45, min(90, int(st["reputation"]))),
                        5 + idx, styles[idx % len(styles)], "4-3-3", "Continental Pro",
                        0, int(st["wage"]), "2027-06-30", "{}", "{}",
                    ))
                if not seed_rows:
                    for idx, (fn, ln, nat, rep) in enumerate([
                        ("Marco", "Silvani", "Italy", 76),
                        ("Lukas", "Weber", "Germany", 74),
                        ("Carlos", "Mendez", "Spain", 78),
                        ("Thomas", "Bauer", "England", 72),
                    ]):
                        seed_rows.append((
                            f"mgr_ai_{uuid.uuid4().hex[:8]}", fn, ln, f"{fn} {ln}", nat,
                            46 + idx, None, rep, 6 + idx, styles[idx % len(styles)], "4-3-3", "Continental Pro",
                            0, 25000, "2027-06-30", "{}", "{}",
                        ))
                with self.db.transaction():
                    self.db.executemany(
                        """INSERT INTO managers
                           (id, first_name, last_name, full_name, nationality, age, club_id, reputation, experience,
                            tactical_style, preferred_formation, coaching_license, is_user, wage, contract_until, attributes_json, stats_json)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        seed_rows,
                    )
                candidates = self.db.fetch_all(
                    """SELECT * FROM managers
                       WHERE is_user = 0 AND (club_id IS NULL OR club_id != ?)
                       ORDER BY CASE WHEN club_id IS NULL THEN 0 ELSE 1 END, ABS(reputation - ?) ASC
                       LIMIT 8""",
                    (v["club_id"], int(v["club_rep"])),
                )
            if not candidates:
                continue

            scored = []
            for cand in candidates:
                rep_fit = max(0.0, 100.0 - abs(int(cand["reputation"]) - int(v["club_rep"])) * 1.8)
                strat = v.get("strategy_type") or "balanced"
                tstyle = (cand.get("tactical_style") or "balanced").lower()
                phil_score = 82.0 if (strat in tstyle or tstyle in ("balanced", "gegenpress", "possession")) else 66.0
                phil_score = round(min(98.0, phil_score + r.uniform(-6.0, 8.0)), 1)
                strat_score = round(min(98.0, rep_fit * 0.65 + 25.0 + r.uniform(-5.0, 7.0)), 1)
                mgmt_score = round(min(98.0, 62.0 + float(cand.get("experience", 3)) * 2.0 + r.uniform(-4.0, 8.0)), 1)
                total = round((phil_score + strat_score + mgmt_score) / 3.0, 2)
                scored.append((total, phil_score, strat_score, mgmt_score, cand))

            scored.sort(key=lambda x: x[0], reverse=True)
            best_total, phil_s, strat_s, mgmt_s, winner = scored[0]

            iv_id = f"iv_{uuid.uuid4().hex[:8]}"
            with self.db.transaction():
                # Clear any previous manager at this club
                self.db.execute("UPDATE managers SET club_id = NULL WHERE club_id = ? AND is_user = 0", (v["club_id"],))
                self.db.execute(
                    "UPDATE managers SET club_id = ?, wage = ? WHERE id = ?",
                    (v["club_id"], int(v["wage_offer"]), winner["id"]),
                )
                self.db.execute("UPDATE job_vacancies SET status = 'filled' WHERE id = ?", (v["id"],))
                self.db.execute(
                    """INSERT INTO manager_interviews
                       (id, vacancy_id, manager_id, club_id, sim_date, round_num, philosophy_score, strategy_score, management_score, total_score, status, notes)
                       VALUES (?, ?, ?, ?, ?, 3, ?, ?, ?, ?, 'accepted', 'Appointed via AI shortlist & 3-round interview')""",
                    (iv_id, v["id"], winner["id"], v["club_id"], sim_date, phil_s, strat_s, mgmt_s, best_total),
                )
                self.db.execute(
                    """INSERT INTO ai_decision_logs (id, sim_date, domain, actor_id, decision_type, context_json, action_json, outcome_json, created_at)
                       VALUES (?, ?, 'manager_hiring', ?, 'appoint_manager', ?, ?, ?, ?)""",
                    (
                        f"adl_{uuid.uuid4().hex[:10]}", sim_date, v["club_id"],
                        json.dumps({"vacancy_id": v["id"], "club_rep": v["club_rep"], "candidates": len(scored)}),
                        json.dumps({"manager_id": winner["id"], "manager_name": winner["full_name"]}),
                        json.dumps({"interview_score": best_total, "wage": v["wage_offer"]}),
                        datetime.now(timezone.utc).isoformat(),
                    ),
                )
                self.db.execute(
                    """INSERT INTO inbox_messages (id, date, category, priority, title, body, related_entity_id, action_href, is_read)
                       VALUES (?, ?, 'manager', 'normal', ?, ?, ?, '/career/offers', 0)""",
                    (
                        f"inb_{uuid.uuid4().hex[:10]}", sim_date,
                        f"{v['club_name']} Appoint {winner['full_name']}",
                        f"{v['club_name']} have appointed {winner['full_name']} ({winner['tactical_style']}) after a 3-round interview process (score {best_total}/100).",
                        v["club_id"],
                    ),
                )
            appointments += 1

        return {"appointments": appointments}

    def start_user_interview(self, vacancy_id: str, manager_id: str, sim_date: str) -> Dict[str, Any]:
        vac = self.db.fetch_one("SELECT jv.*, c.name as club_name FROM job_vacancies jv JOIN clubs c ON c.id = jv.club_id WHERE jv.id = ? AND jv.status = 'open'", (vacancy_id,))
        if not vac:
            raise ValueError("Open vacancy not found")
        iv_id = f"iv_{uuid.uuid4().hex[:8]}"
        with self.db.transaction():
            self.db.execute(
                """INSERT INTO manager_interviews
                   (id, vacancy_id, manager_id, club_id, sim_date, round_num, philosophy_score, strategy_score, management_score, total_score, status, notes)
                   VALUES (?, ?, ?, ?, ?, 1, 0, 0, 0, 0, 'in_progress', 'Round 1: Football Philosophy')""",
                (iv_id, vacancy_id, manager_id, vac["club_id"], sim_date),
            )
        return self.db.fetch_one("SELECT * FROM manager_interviews WHERE id = ?", (iv_id,))

    def respond_user_interview(self, interview_id: str, round_score: float, sim_date: str) -> Dict[str, Any]:
        iv = self.db.fetch_one("SELECT * FROM manager_interviews WHERE id = ?", (interview_id,))
        if not iv or iv["status"] != "in_progress":
            raise ValueError("Active interview not found")
        rnd = int(iv["round_num"])
        score = max(30.0, min(100.0, float(round_score)))
        p_s, s_s, m_s = float(iv["philosophy_score"]), float(iv["strategy_score"]), float(iv["management_score"])
        if rnd == 1:
            p_s = score
            next_rnd, status, note = 2, "in_progress", "Round 2: Club Strategy"
        elif rnd == 2:
            s_s = score
            next_rnd, status, note = 3, "in_progress", "Round 3: Squad & Dressing Room Management"
        else:
            m_s = score
            next_rnd = 3
            total = round((p_s + s_s + m_s) / 3.0, 2)
            status = "accepted" if total >= 65.0 else "rejected"
            note = f"Interview {status} (total {total}/100)"
            with self.db.transaction():
                self.db.execute(
                    "UPDATE manager_interviews SET management_score = ?, total_score = ?, status = ?, notes = ? WHERE id = ?",
                    (m_s, total, status, note, interview_id),
                )
            return self.db.fetch_one("SELECT * FROM manager_interviews WHERE id = ?", (interview_id,))

        total = round((p_s + s_s + m_s) / max(1, rnd), 2)
        with self.db.transaction():
            self.db.execute(
                "UPDATE manager_interviews SET round_num = ?, philosophy_score = ?, strategy_score = ?, total_score = ?, status = ?, notes = ? WHERE id = ?",
                (next_rnd, p_s, s_s, total, status, note, interview_id),
            )
        return self.db.fetch_one("SELECT * FROM manager_interviews WHERE id = ?", (interview_id,))
