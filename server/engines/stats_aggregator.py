"""Spatial Match Event Pipeline & Statistical Aggregation Engine."""

import json
import math
import uuid
from collections import defaultdict
from typing import Any, Dict, List, Optional

from analytics.advanced_models import (
    compute_epv_added,
    compute_field_tilt,
    compute_ppda,
    compute_psxg,
    compute_vaep_added,
    compute_xpts,
    compute_xt_added,
)
from core.database import CareerDatabase
from core.events import EventBus
from core.rng import CareerRNG
from engines.base import SimulationEngine
from engines.xg_model import compute_shot_xg, compute_xa


POSITION_ANCHORS = {
    "GK": (8.0, 34.0),
    "CB": (24.0, 34.0),
    "LB": (28.0, 12.0),
    "RB": (28.0, 56.0),
    "LWB": (38.0, 10.0),
    "RWB": (38.0, 58.0),
    "CDM": (40.0, 34.0),
    "CM": (54.0, 34.0),
    "LM": (56.0, 14.0),
    "RM": (56.0, 54.0),
    "CAM": (68.0, 34.0),
    "LW": (76.0, 14.0),
    "RW": (76.0, 54.0),
    "CF": (84.0, 34.0),
    "ST": (88.0, 34.0),
}


class StatsAggregatorEngine(SimulationEngine):
    name = "stats_aggregator"

    def __init__(self, db: CareerDatabase, event_bus: EventBus, rng: CareerRNG):
        super().__init__(db, event_bus)
        self.rng = rng

    def validate(self) -> List[str]:
        return []

    def record_match_analytics(
        self,
        match_row: Dict[str, Any],
        fixture_row: Dict[str, Any],
    ) -> None:
        """Persist spatial match_events and match_player_stats from a completed match."""
        match_id = match_row["id"]
        existing = self.db.fetch_one("SELECT COUNT(*) as c FROM match_player_stats WHERE match_id = ?", (match_id,))
        if existing and existing["c"] > 0:
            return

        structured_events = match_row.get("structuredEvents") or []
        if structured_events:
            self._record_genuine_hattrk_analytics(match_row, fixture_row, structured_events)
            return

        r = self.rng.stream("analytics_events", match_id)
        fixture_id = fixture_row["id"]
        comp_id = fixture_row["competition_id"]
        season_id = fixture_row["season_id"]

        event_rows: List[tuple] = []
        player_stat_rows: List[tuple] = []
        side_xg: Dict[str, float] = {"home": 0.0, "away": 0.0}

        for side in ("home", "away"):
            club_id = match_row["home_club_id"] if side == "home" else match_row["away_club_id"]
            goals_for = int(match_row["home_score"] if side == "home" else match_row["away_score"])
            goals_ag = int(match_row["away_score"] if side == "home" else match_row["home_score"])
            poss = float((match_row.get("possession") or {}).get(side, 50.0))
            stats = match_row.get("stats") or {}
            total_shots = max(goals_for, int((stats.get("shots") or {}).get(side, goals_for + 5)))
            sot = max(goals_for, int((stats.get("shotsOnTarget") or {}).get(side, goals_for + 2)))
            tackles_tot = int((stats.get("tackles") or {}).get(side, 14)) if isinstance(stats.get("tackles"), dict) else 14

            xi = self.db.fetch_all(
                "SELECT id, full_name, position, overall FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 11",
                (club_id,),
            )
            if not xi:
                continue

            # Map player accumulators
            p_acc: Dict[str, Dict[str, Any]] = {}
            for idx, p in enumerate(xi):
                anchor_x, anchor_y = POSITION_ANCHORS.get(p["position"], (52.5, 34.0))
                # Spread multiple players at same position (e.g. two CBs / CMs)
                y_offset = ((idx % 3) - 1) * 11.0 if p["position"] in ("CB", "CM", "CDM", "ST") else 0.0
                p_acc[p["id"]] = {
                    "player": p,
                    "ax": anchor_x,
                    "ay": max(6.0, min(62.0, anchor_y + y_offset)),
                    "goals": 0,
                    "assists": 0,
                    "shots": 0,
                    "sot": 0,
                    "xg": 0.0,
                    "xa": 0.0,
                    "passes": 0,
                    "passes_comp": 0,
                    "prog_passes": 0,
                    "key_passes": 0,
                    "carries": 0,
                    "prog_carries": 0,
                    "tackles": 0,
                    "interceptions": 0,
                    "pressures": 0,
                    "saves": max(0, sot - goals_ag) if p["position"] == "GK" else 0,
                    "goals_conceded": goals_ag if p["position"] == "GK" else 0,
                    "rating": round(max(5.2, min(9.8, 6.4 + (goals_for - goals_ag) * 0.25 + r.uniform(-0.5, 0.9))), 1),
                    "distance_km": round(4.8 if p["position"] == "GK" else r.uniform(9.2, 11.9), 2),
                }

            attackers = [p for p in xi if p["position"] in ("ST", "CF", "LW", "RW", "CAM", "CM")] or xi
            creators = [p for p in xi if p["position"] != "GK"] or xi
            defenders = [p for p in xi if p["position"] in ("CB", "LB", "RB", "CDM", "LWB", "RWB", "CM")] or xi

            # 1. Generate spatial shots + xG + xA + PSxG + VAEP
            m_state = "winning" if goals_for > goals_ag else ("losing" if goals_for < goals_ag else "drawing")
            gk_player = next((p for p in xi if p["position"] == "GK"), xi[0])
            for s_idx in range(total_shots):
                shooter = r.choice(attackers)
                cre = r.choice([c for c in creators if c["id"] != shooter["id"]] or creators)
                is_goal = s_idx < goals_for
                is_saved = (not is_goal) and (s_idx < sot)
                outcome = "goal" if is_goal else ("saved" if is_saved else ("blocked" if r.random() < 0.25 else "off_target"))
                sx = round(r.uniform(86.0, 101.0) if is_goal else r.uniform(76.0, 100.0), 1)
                sy = round(r.uniform(24.0, 44.0) if is_goal else r.uniform(16.0, 52.0), 1)
                s_type = r.choice(["open_play", "open_play", "open_play", "header", "counterattack", "set_piece", "volley"])
                b_part = "head" if s_type == "header" else "foot"
                xg_res = compute_shot_xg(sx, sy, shot_type="header" if s_type == "header" else "open_play", defenders_in_lane=r.randint(0, 2), is_one_on_one=is_goal and r.random() < 0.4)
                shot_xg = xg_res["xg"]
                shot_xa = compute_xa(shot_xg, "set_piece" if s_type == "set_piece" else "open_play")
                shot_psxg = compute_psxg(shot_xg, outcome)
                shot_vaep = compute_vaep_added("shot", sx, sy, 105.0, 34.0, outcome, shot_xg)
                side_xg[side] += shot_xg

                p_acc[shooter["id"]]["shots"] += 1
                if is_goal or is_saved:
                    p_acc[shooter["id"]]["sot"] += 1
                if is_goal:
                    p_acc[shooter["id"]]["goals"] += 1
                    p_acc[cre["id"]]["assists"] += 1
                p_acc[shooter["id"]]["xg"] += shot_xg
                p_acc[cre["id"]]["xa"] += shot_xa
                p_acc[cre["id"]]["key_passes"] += 1

                minute = r.randint(1, 90)
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, shooter["id"], shooter["full_name"], "shot",
                    sx, sy, 105.0, 34.0, outcome, shot_xg, shot_xa, s_idx + 1,
                    json.dumps({"assisterId": cre["id"], "assisterName": cre["full_name"], "model": xg_res["modelVersion"]}),
                    s_type, m_state, b_part, 0.0, 0.0, shot_vaep, shot_psxg,
                ))

            # 2. Generate spatial passes & crosses (with xT, EPV, VAEP)
            pass_count_team = int(280 + (poss - 50.0) * 6.5)
            num_sample_passes = min(80, max(35, pass_count_team // 4))
            scale = pass_count_team / max(1, num_sample_passes)
            for p_idx in range(num_sample_passes):
                passer = r.choice(xi)
                receiver = r.choice([x for x in xi if x["id"] != passer["id"]] or xi)
                px = round(max(4.0, min(100.0, p_acc[passer["id"]]["ax"] + r.uniform(-9.0, 9.0))), 1)
                py = round(max(4.0, min(64.0, p_acc[passer["id"]]["ay"] + r.uniform(-8.0, 8.0))), 1)
                rx = round(max(4.0, min(102.0, p_acc[receiver["id"]]["ax"] + r.uniform(-8.0, 8.0))), 1)
                ry = round(max(4.0, min(64.0, p_acc[receiver["id"]]["ay"] + r.uniform(-8.0, 8.0))), 1)
                succ = r.random() < 0.84
                out_str = "success" if succ else "incomplete"
                is_prog = (rx - px) >= 12.0
                dist = math.hypot(rx - px, ry - py)
                is_cross = (px >= 70.0 and (py <= 14.0 or py >= 54.0) and abs(ry - py) >= 14.0)
                p_sub = "cross" if is_cross else ("through_ball" if is_prog and rx >= 82.0 else ("switch" if abs(ry - py) >= 28.0 else ("short" if dist < 15 else ("long" if dist > 30 else "medium"))))
                xt_a = compute_xt_added(px, py, rx, ry, out_str)
                epv_a = compute_epv_added(px, py, rx, ry, out_str)
                vaep_a = compute_vaep_added("pass", px, py, rx, ry, out_str)

                p_acc[passer["id"]]["passes"] += int(round(scale))
                if succ:
                    p_acc[passer["id"]]["passes_comp"] += int(round(scale))
                if is_prog and succ:
                    p_acc[passer["id"]]["prog_passes"] += 1

                minute = r.randint(1, 90)
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, passer["id"], passer["full_name"], "pass",
                    px, py, rx, ry, out_str, 0.0, 0.0, (p_idx % 12) + 1,
                    json.dumps({"receiverId": receiver["id"], "receiverName": receiver["full_name"], "progressive": is_prog, "distance": round(dist, 1)}),
                    p_sub, m_state, "foot", xt_a, epv_a, vaep_a, 0.0,
                ))

            # 2b. Carries & Dribbles
            for c_idx in range(18):
                carrier = r.choice(creators)
                cx = round(max(10.0, min(92.0, p_acc[carrier["id"]]["ax"] + r.uniform(-8.0, 8.0))), 1)
                cy = round(max(6.0, min(62.0, p_acc[carrier["id"]]["ay"] + r.uniform(-8.0, 8.0))), 1)
                ex = round(min(102.0, cx + r.uniform(3.0, 18.0)), 1)
                ey = round(max(6.0, min(62.0, cy + r.uniform(-6.0, 6.0))), 1)
                etype = "dribble" if c_idx % 3 == 0 else "carry"
                succ = r.random() < 0.72
                out_str = "success" if succ else "fail"
                xt_a = compute_xt_added(cx, cy, ex, ey, out_str)
                epv_a = compute_epv_added(cx, cy, ex, ey, out_str)
                vaep_a = compute_vaep_added(etype, cx, cy, ex, ey, out_str)
                minute = r.randint(1, 90)
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, carrier["id"], carrier["full_name"], etype,
                    cx, cy, ex, ey, out_str, 0.0, 0.0, (c_idx % 10) + 1,
                    json.dumps({"progressive": (ex - cx) >= 10.0}),
                    "progressive" if (ex - cx) >= 10.0 else "standard", m_state, "foot", xt_a, epv_a, vaep_a, 0.0,
                ))

            # 3. Defensive actions, duels, clearances, blocks, recoveries, set pieces & GK
            for d_idx in range(max(16, tackles_tot + 6)):
                def_p = r.choice(defenders)
                etype = r.choice(["tackle", "interception", "pressure", "clearance", "block", "aerial_duel", "recovery"])
                dx = round(max(6.0, min(90.0, p_acc[def_p["id"]]["ax"] + r.uniform(-10.0, 14.0))), 1)
                dy = round(max(6.0, min(62.0, p_acc[def_p["id"]]["ay"] + r.uniform(-10.0, 10.0))), 1)
                succ = r.random() < 0.68
                out_str = "success" if succ else "fail"
                if etype == "tackle":
                    p_acc[def_p["id"]]["tackles"] += 1
                elif etype == "interception":
                    p_acc[def_p["id"]]["interceptions"] += 1
                elif etype == "pressure":
                    p_acc[def_p["id"]]["pressures"] += 1

                vaep_a = compute_vaep_added(etype, dx, dy, None, None, out_str)
                minute = r.randint(1, 90)
                sub = "within_5s" if etype == "recovery" and r.random() < 0.45 else ("sliding" if etype == "tackle" and r.random() < 0.35 else "standard")
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, def_p["id"], def_p["full_name"], etype,
                    dx, dy, None, None, out_str, 0.0, 0.0, (d_idx % 10) + 1, "{}",
                    sub, m_state, "foot", 0.0, 0.0, vaep_a, 0.0,
                ))

            # Set pieces & GK actions
            for sp_idx in range(int((stats.get("corners") or {}).get(side, 4))):
                taker = r.choice(creators)
                minute = r.randint(1, 90)
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, taker["id"], taker["full_name"], "corner",
                    104.0, 1.0 if sp_idx % 2 == 0 else 67.0, 96.0, 34.0, "success", 0.0, 0.0, 1, "{}",
                    "direct" if sp_idx % 3 != 0 else "short", m_state, "foot", 0.04, 0.03, 0.03, 0.0,
                ))
            for sv_idx in range(p_acc[gk_player["id"]]["saves"]):
                minute = r.randint(1, 90)
                event_rows.append((
                    f"ev_{match_id}_{len(event_rows)}", match_id, fixture_id, minute, 1 if minute <= 45 else 2,
                    club_id, gk_player["id"], gk_player["full_name"], "save",
                    4.0, 34.0, None, None, "success", 0.0, 0.0, 1, "{}",
                    "one_on_one" if sv_idx == 0 else "parry", m_state, "hand", 0.0, 0.0, 0.12, 0.28,
                ))

            # 4. Player stat rows
            for pid, acc in p_acc.items():
                pl = acc["player"]
                player_stat_rows.append((
                    f"mps_{match_id}_{pid}", match_id, fixture_id, comp_id, season_id,
                    club_id, pid, pl["full_name"], pl["position"], 90,
                    acc["goals"], acc["assists"], acc["shots"], acc["sot"],
                    round(acc["xg"], 3), round(acc["xa"], 3),
                    acc["passes"], acc["passes_comp"], acc["prog_passes"], acc["key_passes"],
                    r.randint(8, 25), r.randint(1, 6),
                    acc["tackles"], acc["interceptions"], acc["pressures"],
                    acc["saves"], acc["goals_conceded"], acc["rating"], acc["distance_km"],
                ))

        with self.db.transaction():
            if event_rows:
                self.db.executemany(
                    """INSERT INTO match_events
                       (id, match_id, fixture_id, minute, period, team_id, player_id, player_name,
                        event_type, x, y, end_x, end_y, outcome, xg, xa, possession_id, meta_json,
                        subtype, match_state, body_part, xt_added, epv_added, vaep_added, psxg,
                        source_engine, schema_version, event_seq, match_phase)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'compact_spatial', 1, 0, 'open_play')""",
                    event_rows,
                )
            if player_stat_rows:
                self.db.executemany(
                    """INSERT INTO match_player_stats
                       (id, match_id, fixture_id, competition_id, season_id, club_id, player_id, player_name,
                        position, minutes, goals, assists, shots, shots_on_target, xg, xa,
                        passes, passes_completed, progressive_passes, key_passes, carries, progressive_carries,
                        tackles, interceptions, pressures, saves, goals_conceded, rating, distance_km)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    player_stat_rows,
                )
            self.db.execute(
                "UPDATE matches SET home_xg = ?, away_xg = ? WHERE id = ?",
                (round(side_xg["home"], 4), round(side_xg["away"], 4), match_id),
            )

    def _record_genuine_hattrk_analytics(
        self,
        match_row: Dict[str, Any],
        fixture_row: Dict[str, Any],
        structured_events: List[Dict[str, Any]],
    ) -> None:
        """Consume genuine tick-by-tick events emitted directly by Hattrk."""
        match_id = match_row["id"]
        fixture_id = fixture_row["id"]
        comp_id = fixture_row["competition_id"]
        season_id = fixture_row["season_id"]
        r = self.rng.stream("hattrk_analytics", match_id)

        xi_by_side: Dict[str, List[Dict[str, Any]]] = {}
        p_acc: Dict[str, Dict[str, Any]] = {}
        name_lookup: Dict[str, Dict[str, Dict[str, Any]]] = {"home": {}, "away": {}}

        for side in ("home", "away"):
            cid = match_row["home_club_id"] if side == "home" else match_row["away_club_id"]
            xi = self.db.fetch_all(
                "SELECT id, full_name, last_name, position, overall FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 14",
                (cid,),
            )
            xi_by_side[side] = xi
            for p in xi:
                fn = (p.get("full_name") or "").strip().lower()
                ln = (p.get("last_name") or "").strip().lower()
                if fn:
                    name_lookup[side][fn] = p
                if ln:
                    name_lookup[side][ln] = p
                p_acc[p["id"]] = {
                    "player": p,
                    "club_id": cid,
                    "goals": 0,
                    "assists": 0,
                    "shots": 0,
                    "sot": 0,
                    "xg": 0.0,
                    "xa": 0.0,
                    "passes": 0,
                    "passes_comp": 0,
                    "prog_passes": 0,
                    "key_passes": 0,
                    "carries": 0,
                    "prog_carries": 0,
                    "tackles": 0,
                    "interceptions": 0,
                    "pressures": 0,
                    "saves": 0,
                    "goals_conceded": int(match_row["away_score"] if side == "home" else match_row["home_score"]) if p["position"] == "GK" else 0,
                    "rating": 6.6,
                    "distance_km": round(4.9 if p["position"] == "GK" else r.uniform(9.4, 11.8), 2),
                }

        def _resolve_player(side: str, raw_name: Optional[str]) -> Optional[Dict[str, Any]]:
            xi = xi_by_side.get(side, [])
            if not xi:
                return None
            if raw_name:
                key = raw_name.strip().lower()
                if key in name_lookup[side]:
                    return name_lookup[side][key]
                last = key.split()[-1] if key.split() else ""
                if last in name_lookup[side]:
                    return name_lookup[side][last]
            return xi[0]

        event_rows: List[tuple] = []
        side_xg: Dict[str, float] = {"home": 0.0, "away": 0.0}
        h_diff = int(match_row["home_score"]) - int(match_row["away_score"])

        for ev in structured_events:
            side = "home" if ev.get("is_home", True) else "away"
            club_id = match_row["home_club_id"] if side == "home" else match_row["away_club_id"]
            p = _resolve_player(side, ev.get("player_name"))
            sp = _resolve_player(side, ev.get("secondary_player_name")) if ev.get("secondary_player_name") else None
            pid = p["id"] if p else f"unknown_{side}"
            pname = p["full_name"] if p else (ev.get("player_name") or "Unknown")
            spid = sp["id"] if sp else None
            spname = sp["full_name"] if sp else ev.get("secondary_player_name")

            etype = ev.get("event_type", "pass")
            outcome = ev.get("outcome", "complete")
            sx = round(max(0.0, min(105.0, float(ev.get("x", 52.5)))), 2)
            sy = round(max(0.0, min(68.0, float(ev.get("y", 34.0)))), 2)
            ex_raw = ev.get("end_x")
            ey_raw = ev.get("end_y")
            ex = round(max(0.0, min(105.0, float(ex_raw))), 2) if ex_raw is not None else None
            ey = round(max(0.0, min(68.0, float(ey_raw))), 2) if ey_raw is not None else None
            meta = ev.get("metadata") or {}

            xg_val = 0.0
            xa_val = 0.0
            psxg_val = 0.0
            xt_val = 0.0
            epv_val = 0.0
            vaep_val = 0.0
            b_part = "foot"

            if etype == "shot":
                s_type = meta.get("shot_type", "open_play")
                b_part = "head" if s_type == "header" else "foot"
                xg_val = float(meta.get("xg") or compute_shot_xg(sx, sy, shot_type="header" if s_type == "header" else "open_play")["xg"])
                xa_val = compute_xa(xg_val, "set_piece" if s_type == "set_piece" else "open_play")
                psxg_val = compute_psxg(xg_val, outcome)
                vaep_val = compute_vaep_added("shot", sx, sy, 105.0, 34.0, outcome, xg_val)
                side_xg[side] += xg_val
                if pid in p_acc:
                    p_acc[pid]["shots"] += 1
                    if outcome in ("goal", "saved"):
                        p_acc[pid]["sot"] += 1
                    p_acc[pid]["xg"] += xg_val
                if spid and spid in p_acc:
                    p_acc[spid]["xa"] += xa_val
                    p_acc[spid]["key_passes"] += 1
            elif etype == "goal":
                if pid in p_acc:
                    p_acc[pid]["goals"] += 1
                if spid and spid in p_acc:
                    p_acc[spid]["assists"] += 1
            elif etype == "pass":
                att = int(meta.get("attempted", 1))
                comp = int(meta.get("completed", 1 if outcome == "success" else 0))
                is_prog = bool(ex is not None and (ex - sx) >= 12.0 and outcome == "success")
                xt_val = compute_xt_added(sx, sy, ex or sx, ey or sy, outcome)
                epv_val = compute_epv_added(sx, sy, ex or sx, ey or sy, outcome)
                vaep_val = compute_vaep_added("pass", sx, sy, ex or sx, ey or sy, outcome)
                if pid in p_acc:
                    p_acc[pid]["passes"] += att
                    p_acc[pid]["passes_comp"] += comp
                    if is_prog:
                        p_acc[pid]["prog_passes"] += 1
            elif etype in ("carry", "dribble"):
                is_prog = bool(ex is not None and (ex - sx) >= 10.0)
                xt_val = compute_xt_added(sx, sy, ex or sx, ey or sy, outcome)
                epv_val = compute_epv_added(sx, sy, ex or sx, ey or sy, outcome)
                vaep_val = compute_vaep_added(etype, sx, sy, ex or sx, ey or sy, outcome)
                if pid in p_acc:
                    p_acc[pid]["carries"] += 1
                    if is_prog:
                        p_acc[pid]["prog_carries"] += 1
            elif etype == "tackle":
                vaep_val = compute_vaep_added("tackle", sx, sy, None, None, outcome)
                if pid in p_acc:
                    p_acc[pid]["tackles"] += 1
            elif etype == "interception":
                vaep_val = compute_vaep_added("interception", sx, sy, None, None, outcome)
                if pid in p_acc:
                    p_acc[pid]["interceptions"] += 1
            elif etype == "save":
                b_part = "hand"
                vaep_val = 0.12
                if pid in p_acc:
                    p_acc[pid]["saves"] += 1

            m_state = "drawing"
            if h_diff != 0:
                m_state = "winning" if ((side == "home" and h_diff > 0) or (side == "away" and h_diff < 0)) else "losing"

            event_rows.append((
                f"ev_{match_id}_{len(event_rows)}",
                match_id,
                fixture_id,
                int(ev.get("minute", 0)),
                int(ev.get("period", 1)),
                club_id,
                pid,
                pname,
                etype,
                sx,
                sy,
                ex,
                ey,
                outcome,
                round(xg_val, 4),
                round(xa_val, 4),
                int(ev.get("possession_id", 1)),
                json.dumps(meta),
                meta.get("shot_type", ev.get("match_phase", "open_play")),
                m_state,
                b_part,
                xt_val,
                epv_val,
                vaep_val,
                psxg_val,
                "hattrk",
                int(ev.get("schema_version", 2)),
                spid,
                spname,
                ev.get("match_phase", "open_play"),
                int(ev.get("event_seq", len(event_rows) + 1)),
            ))

        player_stat_rows: List[tuple] = []
        for pid, acc in p_acc.items():
            pl = acc["player"]
            rtg = round(max(5.0, min(9.9, 6.4 + acc["goals"] * 0.8 + acc["assists"] * 0.5 + acc["tackles"] * 0.1 + acc["saves"] * 0.15)), 1)
            player_stat_rows.append((
                f"mps_{match_id}_{pid}", match_id, fixture_id, comp_id, season_id,
                acc["club_id"], pid, pl["full_name"], pl["position"], 90,
                acc["goals"], acc["assists"], acc["shots"], acc["sot"],
                round(acc["xg"], 3), round(acc["xa"], 3),
                acc["passes"], acc["passes_comp"], acc["prog_passes"], acc["key_passes"],
                acc["carries"], acc["prog_carries"],
                acc["tackles"], acc["interceptions"], acc["pressures"],
                acc["saves"], acc["goals_conceded"], rtg, acc["distance_km"],
            ))

        with self.db.transaction():
            if event_rows:
                self.db.executemany(
                    """INSERT INTO match_events
                       (id, match_id, fixture_id, minute, period, team_id, player_id, player_name,
                        event_type, x, y, end_x, end_y, outcome, xg, xa, possession_id, meta_json,
                        subtype, match_state, body_part, xt_added, epv_added, vaep_added, psxg,
                        source_engine, schema_version, secondary_player_id, secondary_player_name,
                        match_phase, event_seq)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    event_rows,
                )
            if player_stat_rows:
                self.db.executemany(
                    """INSERT INTO match_player_stats
                       (id, match_id, fixture_id, competition_id, season_id, club_id, player_id, player_name,
                        position, minutes, goals, assists, shots, shots_on_target, xg, xa,
                        passes, passes_completed, progressive_passes, key_passes, carries, progressive_carries,
                        tackles, interceptions, pressures, saves, goals_conceded, rating, distance_km)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    player_stat_rows,
                )
            if side_xg["home"] > 0 or side_xg["away"] > 0:
                self.db.execute(
                    "UPDATE matches SET home_xg = ?, away_xg = ? WHERE id = ?",
                    (round(side_xg["home"], 4), round(side_xg["away"], 4), match_id),
                )

    def get_team_analytics(self, club_id: str, season_id: Optional[str] = None, venue: str = "all") -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        sid = season_id or (meta["current_season"] if meta else "2024/25")
        if venue == "home":
            where_club = "m.home_club_id = ?"
            params = (club_id, sid)
        elif venue == "away":
            where_club = "m.away_club_id = ?"
            params = (club_id, sid)
        else:
            where_club = "(m.home_club_id = ? OR m.away_club_id = ?)"
            params = (club_id, club_id, sid)
        matches = self.db.fetch_all(
            f"""SELECT m.*, f.date, f.competition_id
               FROM matches m JOIN fixtures f ON f.id = m.fixture_id
               WHERE {where_club} AND f.season_id = ?
               ORDER BY f.date ASC""",
            params,
        )
        played = len(matches)
        wins = draws = losses = gf = ga = cs = 0
        xg_for = xg_ag = poss_sum = 0.0
        trend = []
        for m in matches:
            is_home = m["home_club_id"] == club_id
            sc_f = int(m["home_score"] if is_home else m["away_score"])
            sc_a = int(m["away_score"] if is_home else m["home_score"])
            m_xg = float(m["home_xg"] if is_home else m["away_xg"])
            m_xga = float(m["away_xg"] if is_home else m["home_xg"])
            m_poss = float(m["home_possession"] if is_home else m["away_possession"])
            gf += sc_f
            ga += sc_a
            xg_for += m_xg
            xg_ag += m_xga
            poss_sum += m_poss
            if sc_f > sc_a:
                wins += 1
            elif sc_f == sc_a:
                draws += 1
            else:
                losses += 1
            if sc_a == 0:
                cs += 1
            trend.append({
                "matchId": m["id"],
                "date": m["date"],
                "goalsFor": sc_f,
                "goalsAgainst": sc_a,
                "xg": round(m_xg, 2),
                "xga": round(m_xga, 2),
                "possession": round(m_poss, 1),
            })

        agg = self.db.fetch_one(
            """SELECT COALESCE(SUM(passes), 0) as passes, COALESCE(SUM(passes_completed), 0) as passes_comp,
                      COALESCE(SUM(progressive_passes), 0) as prog_passes, COALESCE(SUM(key_passes), 0) as key_passes,
                      COALESCE(SUM(shots), 0) as shots, COALESCE(SUM(shots_on_target), 0) as sot,
                      COALESCE(SUM(tackles), 0) as tackles, COALESCE(SUM(interceptions), 0) as interceptions,
                      COALESCE(SUM(pressures), 0) as pressures, COALESCE(SUM(distance_km), 0) as dist_km
               FROM match_player_stats WHERE club_id = ? AND season_id = ?""",
            (club_id, sid),
        ) or {}

        passes = int(agg.get("passes") or 0)
        passes_comp = int(agg.get("passes_comp") or 0)
        shots = int(agg.get("shots") or 0)
        sot = int(agg.get("sot") or 0)

        return {
            "clubId": club_id,
            "seasonId": sid,
            "core": {
                "played": played,
                "wins": wins,
                "draws": draws,
                "losses": losses,
                "winPct": round((wins / max(1, played)) * 100, 1),
                "goalsFor": gf,
                "goalsAgainst": ga,
                "goalDiff": gf - ga,
                "cleanSheets": cs,
                "avgPossession": round(poss_sum / max(1, played), 1),
            },
            "expected": {
                "xg": round(xg_for, 2),
                "xga": round(xg_ag, 2),
                "xgd": round(xg_for - xg_ag, 2),
                "goalsMinusXG": round(gf - xg_for, 2),
                "xgPerMatch": round(xg_for / max(1, played), 2),
                "xgaPerMatch": round(xg_ag / max(1, played), 2),
            },
            "possession": {
                "totalPasses": passes,
                "passesCompleted": passes_comp,
                "passAccuracy": round((passes_comp / max(1, passes)) * 100, 1),
                "progressivePasses": int(agg.get("prog_passes") or 0),
                "keyPasses": int(agg.get("key_passes") or 0),
            },
            "attacking": {
                "shots": shots,
                "shotsOnTarget": sot,
                "shotAccuracy": round((sot / max(1, shots)) * 100, 1),
            },
            "defensive": {
                "tackles": int(agg.get("tackles") or 0),
                "interceptions": int(agg.get("interceptions") or 0),
                "pressures": int(agg.get("pressures") or 0),
            },
            "physical": {
                "totalDistanceKm": round(float(agg.get("dist_km") or 0), 1),
                "avgDistancePerMatchKm": round(float(agg.get("dist_km") or 0) / max(1, played), 1),
            },
            "trend": trend,
            "recentMatches": matches[-10:][::-1],
        }

    def get_match_analytics(self, match_id: str) -> Dict[str, Any]:
        m = self.db.fetch_one(
            """SELECT m.*, hc.name as home_name, ac.name as away_name, f.date
               FROM matches m
               JOIN fixtures f ON f.id = m.fixture_id
               JOIN clubs hc ON hc.id = m.home_club_id
               JOIN clubs ac ON ac.id = m.away_club_id
               WHERE m.id = ?""",
            (match_id,),
        )
        if not m:
            raise ValueError("Match not found")

        events = self.db.fetch_all("SELECT * FROM match_events WHERE match_id = ? ORDER BY minute ASC", (match_id,))
        player_stats = self.db.fetch_all("SELECT * FROM match_player_stats WHERE match_id = ? ORDER BY rating DESC", (match_id,))

        shots = [e for e in events if e["event_type"] == "shot"]
        passes = [e for e in events if e["event_type"] == "pass"]
        def_actions = [e for e in events if e["event_type"] in ("tackle", "interception", "pressure")]

        # Build passing networks & structural metrics per club
        networks: Dict[str, Any] = {}
        structure: Dict[str, Any] = {}
        for cid in (m["home_club_id"], m["away_club_id"]):
            c_passes = [p for p in passes if p["team_id"] == cid]
            node_pos: Dict[str, List[tuple]] = defaultdict(list)
            node_name: Dict[str, str] = {}
            edge_counts: Dict[tuple, int] = defaultdict(int)
            for p in c_passes:
                pid = p["player_id"]
                if pid:
                    node_pos[pid].append((p["x"], p["y"]))
                    node_name[pid] = p["player_name"] or pid
                meta = json.loads(p.get("meta_json") or "{}")
                rid = meta.get("receiverId")
                if pid and rid and p["outcome"] == "success":
                    key = tuple(sorted((pid, rid)))
                    edge_counts[key] += 1

            nodes = [
                {
                    "playerId": pid,
                    "name": node_name.get(pid, pid),
                    "x": round(sum(pt[0] for pt in pts) / len(pts), 1),
                    "y": round(sum(pt[1] for pt in pts) / len(pts), 1),
                    "passes": len(pts),
                }
                for pid, pts in node_pos.items()
            ]
            edges = [
                {"source": k[0], "target": k[1], "count": cnt}
                for k, cnt in sorted(edge_counts.items(), key=lambda x: x[1], reverse=True)[:22]
            ]
            networks[cid] = {"nodes": nodes, "edges": edges}

            xs = [n["x"] for n in nodes]
            ys = [n["y"] for n in nodes]
            structure[cid] = {
                "teamLength": round(max(xs) - min(xs), 1) if len(xs) >= 2 else 0.0,
                "teamWidth": round(max(ys) - min(ys), 1) if len(ys) >= 2 else 0.0,
                "avgHeight": round(sum(xs) / len(xs), 1) if xs else 52.5,
            }

        return {
            "match": m,
            "stats": json.loads(m.get("stats_json") or "{}"),
            "shots": shots,
            "defensiveActions": def_actions,
            "passingNetworks": networks,
            "structure": structure,
            "playerStats": player_stats,
        }

    def get_player_analytics(self, player_id: str, season_id: Optional[str] = None) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        sid = season_id or (meta["current_season"] if meta else "2024/25")
        p = self.db.fetch_one("SELECT * FROM players WHERE id = ?", (player_id,))
        if not p:
            raise ValueError("Player not found")

        rows = self.db.fetch_all(
            "SELECT * FROM match_player_stats WHERE player_id = ? AND season_id = ?",
            (player_id, sid),
        )
        apps = len(rows)
        mins = sum(int(r["minutes"]) for r in rows)
        per90 = 90.0 / max(1, mins)

        totals = {
            "appearances": apps,
            "minutes": mins,
            "goals": sum(int(r["goals"]) for r in rows),
            "assists": sum(int(r["assists"]) for r in rows),
            "shots": sum(int(r["shots"]) for r in rows),
            "shotsOnTarget": sum(int(r["shots_on_target"]) for r in rows),
            "xg": round(sum(float(r["xg"]) for r in rows), 2),
            "xa": round(sum(float(r["xa"]) for r in rows), 2),
            "passes": sum(int(r["passes"]) for r in rows),
            "passesCompleted": sum(int(r["passes_completed"]) for r in rows),
            "progressivePasses": sum(int(r["progressive_passes"]) for r in rows),
            "keyPasses": sum(int(r["key_passes"]) for r in rows),
            "tackles": sum(int(r["tackles"]) for r in rows),
            "interceptions": sum(int(r["interceptions"]) for r in rows),
            "pressures": sum(int(r["pressures"]) for r in rows),
            "saves": sum(int(r["saves"]) for r in rows),
            "goalsConceded": sum(int(r["goals_conceded"]) for r in rows),
            "avgRating": round(sum(float(r["rating"]) for r in rows) / max(1, apps), 2) if apps else 0.0,
            "distanceKm": round(sum(float(r["distance_km"]) for r in rows), 1),
        }
        per_90 = {
            "xgPer90": round(totals["xg"] * per90, 2) if mins >= 45 else 0.0,
            "xaPer90": round(totals["xa"] * per90, 2) if mins >= 45 else 0.0,
            "shotsPer90": round(totals["shots"] * per90, 2) if mins >= 45 else 0.0,
            "progPassesPer90": round(totals["progressivePasses"] * per90, 2) if mins >= 45 else 0.0,
            "tacklesPer90": round(totals["tackles"] * per90, 2) if mins >= 45 else 0.0,
            "interceptionsPer90": round(totals["interceptions"] * per90, 2) if mins >= 45 else 0.0,
        }

        # Competition-relative percentiles (minimum 90 mins sample)
        percentiles: Dict[str, Optional[float]] = {k: None for k in per_90}
        cohort = self.db.fetch_all(
            """SELECT player_id, SUM(minutes) as mins, SUM(xg) as xg, SUM(xa) as xa,
                      SUM(shots) as shots, SUM(progressive_passes) as pp,
                      SUM(tackles) as tk, SUM(interceptions) as intr
               FROM match_player_stats WHERE season_id = ? AND position = ?
               GROUP BY player_id HAVING SUM(minutes) >= 90""",
            (sid, p["position"]),
        )
        if mins >= 90 and len(cohort) >= 2:
            def _pct(val: float, vals: List[float]) -> float:
                below = sum(1 for v in vals if v <= val)
                return round((below / len(vals)) * 100.0, 1)

            percentiles = {
                "xgPer90": _pct(per_90["xgPer90"], [(c["xg"] * 90.0 / c["mins"]) for c in cohort]),
                "xaPer90": _pct(per_90["xaPer90"], [(c["xa"] * 90.0 / c["mins"]) for c in cohort]),
                "shotsPer90": _pct(per_90["shotsPer90"], [(c["shots"] * 90.0 / c["mins"]) for c in cohort]),
                "progPassesPer90": _pct(per_90["progPassesPer90"], [(c["pp"] * 90.0 / c["mins"]) for c in cohort]),
                "tacklesPer90": _pct(per_90["tacklesPer90"], [(c["tk"] * 90.0 / c["mins"]) for c in cohort]),
                "interceptionsPer90": _pct(per_90["interceptionsPer90"], [(c["intr"] * 90.0 / c["mins"]) for c in cohort]),
            }

        events = self.db.fetch_all(
            "SELECT event_type, x, y, end_x, end_y, outcome, xg FROM match_events WHERE player_id = ? LIMIT 150",
            (player_id,),
        )
        return {
            "player": p,
            "seasonId": sid,
            "totals": totals,
            "per90": per_90,
            "percentiles": percentiles,
            "sampleCohortSize": len(cohort),
            "events": events,
        }

    def compare_players(self, player_ids: List[str], season_id: Optional[str] = None) -> List[Dict[str, Any]]:
        results = []
        for pid in player_ids[:4]:
            try:
                results.append(self.get_player_analytics(pid, season_id=season_id))
            except Exception:
                continue
        return results

    def get_competition_analytics(self, competition_id: str, season_id: Optional[str] = None) -> Dict[str, Any]:
        meta = self.db.fetch_one("SELECT current_season FROM career_meta LIMIT 1")
        sid = season_id or (meta["current_season"] if meta else "2024/25")
        standings = self.db.fetch_all(
            """SELECT ls.*, c.name as club_name
               FROM league_standings ls JOIN clubs c ON c.id = ls.club_id
               WHERE ls.competition_id = ? AND ls.season_id = ?
               ORDER BY ls.points DESC, (ls.gf - ls.ga) DESC""",
            (competition_id, sid),
        )
        xg_rows = self.db.fetch_all(
            """SELECT m.home_club_id, m.away_club_id, m.home_xg, m.away_xg
               FROM matches m JOIN fixtures f ON f.id = m.fixture_id
               WHERE f.competition_id = ? AND f.season_id = ?""",
            (competition_id, sid),
        )
        xg_map: Dict[str, float] = defaultdict(float)
        xga_map: Dict[str, float] = defaultdict(float)
        for r in xg_rows:
            xg_map[r["home_club_id"]] += float(r["home_xg"])
            xga_map[r["home_club_id"]] += float(r["away_xg"])
            xg_map[r["away_club_id"]] += float(r["away_xg"])
            xga_map[r["away_club_id"]] += float(r["home_xg"])

        for s in standings:
            cid = s["club_id"]
            s["xg"] = round(xg_map.get(cid, 0.0), 2)
            s["xga"] = round(xga_map.get(cid, 0.0), 2)
            s["xgd"] = round(s["xg"] - s["xga"], 2)

        leaders = self.db.fetch_all(
            """SELECT player_id, player_name, club_id, position,
                      SUM(goals) as goals, SUM(assists) as assists,
                      ROUND(SUM(xg), 2) as xg, ROUND(SUM(xa), 2) as xa,
                      ROUND(AVG(rating), 2) as avg_rating,
                      SUM(tackles) as tackles, SUM(interceptions) as interceptions
               FROM match_player_stats
               WHERE competition_id = ? AND season_id = ?
               GROUP BY player_id
               ORDER BY goals DESC, xg DESC LIMIT 20""",
            (competition_id, sid),
        )
        return {"competitionId": competition_id, "seasonId": sid, "xgTable": standings, "leaders": leaders}

    def get_team_advanced_analytics(self, club_id: str, season_id: Optional[str] = None, venue: str = "all") -> Dict[str, Any]:
        """Compute xPTS, PPDA, Field Tilt, xT Added, PSxG Faced, Goals Prevented, Rolling averages & Streaks."""
        base = self.get_team_analytics(club_id, season_id=season_id, venue=venue)
        sid = base["seasonId"]
        trend = base["trend"]

        # Streaks & rolling
        win_streak = unbeaten_streak = cs_streak = 0
        for row in reversed(trend):
            if row["goalsFor"] > row["goalsAgainst"]:
                win_streak += 1
            else:
                break
        for row in reversed(trend):
            if row["goalsFor"] >= row["goalsAgainst"]:
                unbeaten_streak += 1
            else:
                break
        for row in reversed(trend):
            if row["goalsAgainst"] == 0:
                cs_streak += 1
            else:
                break

        def _rolling(n: int) -> Dict[str, float]:
            sub = trend[-n:]
            if not sub:
                return {"matches": 0, "xgPerMatch": 0.0, "xgaPerMatch": 0.0, "goalsPerMatch": 0.0}
            return {
                "matches": len(sub),
                "xgPerMatch": round(sum(r["xg"] for r in sub) / len(sub), 2),
                "xgaPerMatch": round(sum(r["xga"] for r in sub) / len(sub), 2),
                "goalsPerMatch": round(sum(r["goalsFor"] for r in sub) / len(sub), 2),
            }

        # xPTS across filtered matches
        total_xpts = 0.0
        match_ids = [r["matchId"] for r in trend]
        for r in trend:
            xp = compute_xpts(r["xg"], r["xga"])
            total_xpts += xp["homeXPTS"]

        # Event-based PPDA, Field Tilt, xT, PSxG
        xt_added = 0.0
        psxg_faced = 0.0
        goals_conceded = base["core"]["goalsAgainst"]
        team_f3 = total_f3 = opp_att60_passes = team_att60_def = 0

        if match_ids:
            placeholders = ",".join("?" for _ in match_ids)
            events = self.db.fetch_all(
                f"SELECT team_id, event_type, x, y, end_x, end_y, outcome, xg FROM match_events WHERE match_id IN ({placeholders})",
                tuple(match_ids),
            )
            for ev in events:
                etype = ev["event_type"]
                is_team = ev["team_id"] == club_id
                if etype == "pass":
                    if is_team and ev["end_x"] is not None and ev["end_y"] is not None:
                        xt_added += compute_xt_added(ev["x"], ev["y"], ev["end_x"], ev["end_y"], ev["outcome"])
                    if ev["x"] >= 70.0:
                        total_f3 += 1
                        if is_team:
                            team_f3 += 1
                    if not is_team and ev["x"] <= 63.0:
                        opp_att60_passes += 1
                elif etype in ("tackle", "interception", "pressure") and is_team and ev["x"] >= 42.0:
                    team_att60_def += 1
                elif etype == "shot" and not is_team:
                    psxg_faced += compute_psxg(ev["xg"], ev["outcome"])

        return {
            "clubId": club_id,
            "seasonId": sid,
            "venue": venue,
            "xpts": round(total_xpts, 2),
            "ppda": compute_ppda(opp_att60_passes, team_att60_def),
            "fieldTilt": compute_field_tilt(team_f3, total_f3),
            "xtAdded": round(xt_added, 2),
            "psxgFaced": round(psxg_faced, 2),
            "goalsPrevented": round(psxg_faced - goals_conceded, 2),
            "streaks": {
                "winStreak": win_streak,
                "unbeatenStreak": unbeaten_streak,
                "cleanSheetStreak": cs_streak,
            },
            "rolling5": _rolling(5),
            "rolling10": _rolling(10),
        }
