"""Live Match Session Engine — minute-by-minute Hattrk execution, live tactics, and substitutions."""

import json
import random
import uuid
from typing import Any, Dict, List, Optional

from engine import GameStateManager, ManagerPOV, period as PeriodClass
from game import firstxi, pick_bench, setup
from match_engine import parse_match_result
from possession import PossessionEngine
from tactics import FORMATIONS
from engines.tactics_engine import translate_to_hattrk


class LiveMatchSession:
    """Wraps an active Hattrk fixture for minute-by-minute stepping and live intervention."""

    def __init__(
        self,
        session_id: str,
        career_id: str,
        fixture_id: str,
        home_club: Dict[str, Any],
        away_club: Dict[str, Any],
        seed: int,
    ):
        self.session_id = session_id
        self.career_id = career_id
        self.fixture_id = fixture_id
        self.home_club = home_club
        self.away_club = away_club
        self.seed = seed
        self.rng = random.Random(seed)
        self.finished = False
        self.persisted = False

        home_tactics = json.loads(home_club.get("tactics_json") or "{}")
        away_tactics = json.loads(away_club.get("tactics_json") or "{}")
        home_form = home_tactics.get("formation", "4-3-3")
        away_form = away_tactics.get("formation", "4-3-3")

        prev_state = random.getstate()
        random.seed(seed)
        try:
            f = setup(home_club["name"], away_club["name"], savecard=False)
            if home_form in FORMATIONS:
                f.home.formation = home_form
            if away_form in FORMATIONS:
                f.away.formation = away_form
            if home_tactics:
                h_tac = translate_to_hattrk(home_tactics) if "teamInstructions" in home_tactics or "ip" in home_tactics else home_tactics
                f.home.tactics = h_tac
            if away_tactics:
                a_tac = translate_to_hattrk(away_tactics) if "teamInstructions" in away_tactics or "ip" in away_tactics else away_tactics
                f.away.tactics = a_tac

            for side_team in (f.home, f.away):
                side_team.xi = firstxi(side_team, side_team.formation)
                side_team.starters = list(side_team.xi)
                side_team.bench = pick_bench(side_team, side_team.xi, count=7)
                side_team.subs_used = []
                side_team.subs_made = 0

            f.card = []
            f.playerlog()
            f.home_manager = ManagerPOV(f.home.name, formation=f.home.formation)
            f.away_manager = ManagerPOV(f.away.name, formation=f.away.formation)
            f.home.manager_pov = f.home_manager
            f.away.manager_pov = f.away_manager
            f.momentum[f.home.name] = 0.0
            f.momentum[f.away.name] = 0.0
            f.kickoff()
            f.home_game_state = GameStateManager(f.home, f, is_home=True)
            f.away_game_state = GameStateManager(f.away, f, is_home=False)
            f.possession_engine = PossessionEngine(f, f.grid, f.home_game_state, f.away_game_state)
            self.p1 = PeriodClass(f, 1)
            self.p2 = PeriodClass(f, 2)
            f.periods = [self.p1]
            self.fixture = f
        finally:
            random.setstate(prev_state)

        self._ev_cursor = 0
        self._log_cursor = 0

    def _current_period(self) -> PeriodClass:
        return self.p1 if self.fixture.minute < 45 else self.p2

    def step_until(self, target: str) -> Dict[str, Any]:
        """Advance to the next real match boundary: 'ht' (minute 45) or 'ft' (minute 90)."""
        minute = int(self.fixture.minute)
        if target == "ht":
            if minute >= 45:
                return self.snapshot()
            return self.step_minutes(45 - minute)
        return self.step_minutes(max(1, 90 - minute))

    def _phase(self) -> str:
        if self.finished:
            return "full_time"
        m = int(self.fixture.minute)
        if m == 0:
            return "pre_match"
        if m == 45 and len(self.fixture.periods) == 1:
            return "half_time"
        return "first_half" if m < 45 else "second_half"

    def step_minutes(self, minutes: int = 1) -> Dict[str, Any]:
        if self.finished:
            return self.snapshot()

        prev_state = random.getstate()
        random.seed(self.seed + self.fixture.minute + 17)
        try:
            for _ in range(max(1, minutes)):
                if self.fixture.minute >= 90:
                    break
                if self.fixture.minute == 45 and len(self.fixture.periods) == 1:
                    self.p1.period_end()
                    self.fixture.periods.append(self.p2)
                    self.fixture.possession_engine.reset_kickoff(self.p2.att_team)
                p_obj = self._current_period()
                self.fixture.minute += 1
                p_obj.minutes += 1
                self.fixture.possession_engine.simulate_minute(p_obj, self.fixture.minute)
                self.fixture.decay_momentum()
                self.fixture.update_possession()
                if self.fixture.minute == 45 and not getattr(self, "_ht_logged", False):
                    self._ht_logged = True
                    self.fixture.logger(
                        f"Half-time: {self.fixture.home.name} {int(self.fixture.home_score)}-{int(self.fixture.away_score)} {self.fixture.away.name}"
                    )

            if self.fixture.minute >= 90 and not self.finished:
                self.p2.period_end()
                self.fixture.endofgame()
                self.finished = True
                self.fixture.logger(
                    f"Full-time: {self.fixture.home.name} {int(self.fixture.home_score)}-{int(self.fixture.away_score)} {self.fixture.away.name}"
                )
        finally:
            random.setstate(prev_state)

        return self.snapshot()

    def apply_tactical_change(self, side: str, patch: Dict[str, Any]) -> Dict[str, Any]:
        team_obj = self.fixture.home if side == "home" else self.fixture.away
        gs = self.fixture.home_game_state if side == "home" else self.fixture.away_game_state
        mgr = self.fixture.home_manager if side == "home" else self.fixture.away_manager

        if patch.get("formation") and patch["formation"] in FORMATIONS:
            team_obj.formation = patch["formation"]
            if mgr:
                mgr.formation = patch["formation"]
        if patch.get("mentality") and gs:
            gs.mentality = patch["mentality"]
        if patch.get("pressingTrigger") and gs:
            gs.pressing_trigger = patch["pressingTrigger"]
        if patch.get("passingDirectness") and mgr:
            mgr.passing_directness = patch["passingDirectness"]

        self.fixture.emit_event(
            "tactical_change",
            team_obj,
            zone=9 if side == "home" else 10,
            outcome="applied",
            phase="tactical",
            metadata=patch,
        )
        self.fixture.logger(self._describe_tactical_change(team_obj.name, patch))
        return self.snapshot()

    @staticmethod
    def _describe_tactical_change(team_name: str, patch: Dict[str, Any]) -> str:
        mentality_lines = {
            "low_block": "drop deep into a compact low block, inviting pressure",
            "balanced": "settle into a balanced shape",
            "high_press": "push the line up and start pressing high",
            "attacking_overload": "throw numbers forward in an all-out attacking push",
        }
        parts = []
        if patch.get("mentality"):
            parts.append(mentality_lines.get(patch["mentality"], f"switch mentality to {str(patch['mentality']).replace('_', ' ')}"))
        if patch.get("formation"):
            parts.append(f"reshape to a {patch['formation']}")
        if patch.get("pressingTrigger"):
            parts.append(f"change the pressing trigger to {str(patch['pressingTrigger']).replace('_', ' ')}")
        if patch.get("passingDirectness"):
            parts.append(f"play {str(patch['passingDirectness']).replace('_', ' ')} passing")
        if not parts:
            return f"{team_name} tweak their approach from the touchline."
        return f"Touchline change: {team_name} {' and '.join(parts)}."

    def make_substitution(self, side: str, player_out_name: str, player_in_name: str) -> Dict[str, Any]:
        team_obj = self.fixture.home if side == "home" else self.fixture.away
        subs_used = getattr(team_obj, "subs_used", [])
        if len(subs_used) >= 5:
            raise ValueError("Maximum of 5 substitutions already used")

        p_out = next(
            (p for p in team_obj.xi if p.name.lower() == player_out_name.lower() or getattr(p, "short_name", "").lower() == player_out_name.lower()),
            None,
        )
        if not p_out:
            raise ValueError(f"Player '{player_out_name}' is not currently on the pitch")

        p_in = next(
            (p for p in getattr(team_obj, "bench", []) if p.name.lower() == player_in_name.lower() or getattr(p, "short_name", "").lower() == player_in_name.lower()),
            None,
        )
        if not p_in:
            raise ValueError(f"Player '{player_in_name}' is not available on the bench")

        idx = team_obj.xi.index(p_out)
        team_obj.xi[idx] = p_in
        team_obj.bench.remove(p_in)
        subs_used.append(p_in)
        team_obj.subs_used = subs_used
        team_obj.subs_made = len(subs_used)

        if len(p_out.inns) > 0:
            p_out.inns[-1].minutes_played = max(1, int(self.fixture.minute))
        if len(p_in.inns) > 0:
            p_in.inns[-1].subbed_in = True
            p_in.inns[-1].minutes_played = max(1, 90 - int(self.fixture.minute))

        self.fixture.emit_event(
            "substitution",
            team_obj,
            player=p_in,
            secondary_player=p_out,
            zone=9 if side == "home" else 10,
            outcome="completed",
            phase="substitution",
            metadata={"in": p_in.name, "out": p_out.name},
        )
        self.fixture.logger(f"Substitution ({team_obj.name}): {p_in.name} replaces {p_out.name} ({self.fixture.minute}')")
        return self.snapshot()

    def snapshot(self) -> Dict[str, Any]:
        new_events = self.fixture.structured_events[self._ev_cursor:]
        self._ev_cursor = len(self.fixture.structured_events)
        new_logs = self.fixture.log[self._log_cursor:]
        self._log_cursor = len(self.fixture.log)

        summary = None
        if self.finished:
            if getattr(self, "_summary", None) is None:
                try:
                    self._summary = self.to_match_result()
                except Exception:
                    self._summary = {}
            summary = self._summary

        return {
            "phase": self._phase(),
            "summary": summary,
            "sessionId": self.session_id,
            "fixtureId": self.fixture_id,
            "minute": int(self.fixture.minute),
            "finished": self.finished,
            "homeClub": {"id": self.home_club["id"], "name": self.home_club["name"], "formation": self.fixture.home.formation},
            "awayClub": {"id": self.away_club["id"], "name": self.away_club["name"], "formation": self.fixture.away.formation},
            "homeScore": int(self.fixture.home_score),
            "awayScore": int(self.fixture.away_score),
            "homeXG": round(float(self.fixture.home_xg), 2),
            "awayXG": round(float(self.fixture.away_xg), 2),
            "possession": {"home": round(float(self.fixture.home_poss), 1), "away": round(float(self.fixture.away_poss), 1)},
            "homeXI": [{"name": p.name, "shortName": getattr(p, "short_name", p.name), "position": getattr(p, "primary_position", p.position), "fitness": round(float(getattr(p, "fitness", 1.0)) * 100)} for p in self.fixture.home.xi],
            "homeBench": [{"name": p.name, "shortName": getattr(p, "short_name", p.name), "position": getattr(p, "primary_position", p.position)} for p in getattr(self.fixture.home, "bench", [])],
            "awayXI": [{"name": p.name, "shortName": getattr(p, "short_name", p.name), "position": getattr(p, "primary_position", p.position), "fitness": round(float(getattr(p, "fitness", 1.0)) * 100)} for p in self.fixture.away.xi],
            "awayBench": [{"name": p.name, "shortName": getattr(p, "short_name", p.name), "position": getattr(p, "primary_position", p.position)} for p in getattr(self.fixture.away, "bench", [])],
            "newEvents": new_events,
            "allEventsCount": len(self.fixture.structured_events),
            "commentary": [{"minute": entry[1], "text": entry[0], "score": entry[2]} for entry in new_logs],
        }

    def to_match_result(self) -> Dict[str, Any]:
        return parse_match_result(self.fixture)


class LiveMatchManager:
    def __init__(self) -> None:
        self._sessions: Dict[str, LiveMatchSession] = {}

    def start_session(self, career_id: str, fixture_id: str, home_club: Dict[str, Any], away_club: Dict[str, Any], seed: int) -> LiveMatchSession:
        sid = f"live_{uuid.uuid4().hex[:10]}"
        sess = LiveMatchSession(sid, career_id, fixture_id, home_club, away_club, seed)
        self._sessions[sid] = sess
        return sess

    def get(self, session_id: str) -> LiveMatchSession:
        sess = self._sessions.get(session_id)
        if not sess:
            raise ValueError(f"Live match session '{session_id}' not found")
        return sess


LIVE_MATCH_MANAGER = LiveMatchManager()
