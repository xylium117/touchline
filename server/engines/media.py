"""Event-driven Media & Interactive Press Conference Engine."""

import json
import uuid
from typing import Any, Dict, List

from core.database import CareerDatabase
from core.events import DomainEvent, EventBus, EventType
from engines.base import SimulationEngine
from engines.psychology import PlayerPsychologyEngine


class MediaEngine(SimulationEngine):
    name = "media"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, psychology: PlayerPsychologyEngine):
        super().__init__(db, event_bus)
        self.psychology = psychology

    def validate(self) -> List[str]:
        return []

    def handle_event(self, event: DomainEvent) -> None:
        p = event.payload
        meta = self.db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")
        if not meta:
            return
        uclub = meta["user_club_id"]

        if event.type == EventType.MATCH_COMPLETED:
            if p.get("home_club_id") == uclub or p.get("away_club_id") == uclub:
                hc = self.db.fetch_one("SELECT name FROM clubs WHERE id = ?", (p["home_club_id"],))
                ac = self.db.fetch_one("SELECT name FROM clubs WHERE id = ?", (p["away_club_id"],))
                hname = hc["name"] if hc else p["home_club_id"]
                aname = ac["name"] if ac else p["away_club_id"]
                hs, as_ = p["home_score"], p["away_score"]
                headline = f"{hname} {hs}-{as_} {aname}: Full-Time Report"
                body = f"In an official clash on {event.sim_date}, {hname} and {aname} finished {hs}-{as_} (xG {p.get('home_xg', 0):.2f} - {p.get('away_xg', 0):.2f})."
                self._insert_news(event.sim_date, "match", headline, body, related_club_id=uclub)
                self._create_post_match_interview(event.sim_date, hname, aname, hs, as_)
        elif event.type == EventType.TRANSFER_COMPLETED:
            pl = self.db.fetch_one("SELECT full_name FROM players WHERE id = ?", (p.get("player_id"),))
            tc = self.db.fetch_one("SELECT name FROM clubs WHERE id = ?", (p.get("to_club_id"),))
            if pl and tc:
                fee_str = f" for {p['fee']:,}" if p.get("fee", 0) > 0 else " on a free transfer"
                self._insert_news(
                    event.sim_date,
                    "transfer",
                    f"{tc['name']} complete signing of {pl['full_name']}",
                    f"{pl['full_name']} has officially joined {tc['name']}{fee_str}.",
                    related_club_id=p.get("to_club_id"),
                    related_player_id=p.get("player_id"),
                )
        elif event.type == EventType.FACILITY_UPGRADE_COMPLETED:
            self._insert_news(
                event.sim_date,
                "club",
                f"Facility upgrade completed ({p.get('facility_type')})",
                f"Construction has finished on the club's {p.get('facility_type')} upgrade to Level {p.get('new_level')}.",
                related_club_id=p.get("club_id"),
            )

    def _insert_news(self, date_str: str, category: str, headline: str, body: str, related_club_id: str | None = None, related_player_id: str | None = None) -> None:
        with self.db.transaction():
            self.db.execute(
                "INSERT INTO news_articles (id, date, category, headline, body, related_club_id, related_player_id, is_read) VALUES (?, ?, ?, ?, ?, ?, ?, 0)",
                (f"news_{uuid.uuid4().hex[:10]}", date_str, category, headline, body, related_club_id, related_player_id),
            )

    def _create_post_match_interview(self, date_str: str, home_name: str, away_name: str, hs: int, as_: int) -> None:
        options = [
            {"id": "praise", "label": "The players executed our tactical plan brilliantly.", "morale": 3, "rep": 1, "board": 1},
            {"id": "demanding", "label": "We still have areas to sharpen on the training pitch.", "morale": 0, "rep": 1, "board": 1},
            {"id": "deflect", "label": "We will keep our focus strictly on the next fixture.", "morale": 1, "rep": 0, "board": 0},
        ]
        with self.db.transaction():
            self.db.execute(
                "INSERT INTO press_interviews (id, date, context, question, options_json, chosen_option, impact_summary, status) VALUES (?, ?, 'post_match', ?, ?, NULL, '', 'pending')",
                (f"press_{uuid.uuid4().hex[:10]}", date_str, f"After {home_name} {hs}-{as_} {away_name}, how do you assess your side's display?", json.dumps(options)),
            )

    def answer_interview(self, interview_id: str, option_id: str) -> Dict[str, Any]:
        iv = self.db.fetch_one("SELECT * FROM press_interviews WHERE id = ?", (interview_id,))
        if not iv:
            raise ValueError("Interview not found")
        if iv["status"] == "answered":
            return iv
        options = json.loads(iv["options_json"])
        chosen = next((o for o in options if o["id"] == option_id), None)
        if not chosen:
            raise ValueError("Invalid interview option")

        meta = self.db.fetch_one("SELECT * FROM career_meta LIMIT 1")
        club_id = meta["user_club_id"]
        mgr_id = meta["user_manager_id"]
        sim_date = meta["current_date"]

        m_delta = int(chosen.get("morale", 0))
        r_delta = int(chosen.get("rep", 0))
        b_delta = int(chosen.get("board", 0))

        if m_delta:
            self.psychology.apply_club_morale_shift(club_id, sim_date, m_delta, "press_conference", chosen["label"])
        with self.db.transaction():
            if r_delta:
                self.db.execute("UPDATE managers SET reputation = MAX(10, MIN(99, reputation + ?)) WHERE id = ?", (r_delta, mgr_id))
            if b_delta:
                self.db.execute("UPDATE board_state SET confidence = MAX(5, MIN(100, confidence + ?)) WHERE club_id = ?", (b_delta, club_id))
            impact = f"Morale {m_delta:+d}, Manager Rep {r_delta:+d}, Board {b_delta:+d}"
            self.db.execute(
                "UPDATE press_interviews SET chosen_option = ?, impact_summary = ?, status = 'answered' WHERE id = ?",
                (option_id, impact, interview_id),
            )
        return self.db.fetch_one("SELECT * FROM press_interviews WHERE id = ?", (interview_id,))
