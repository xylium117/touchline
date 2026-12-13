"""Unified Temporally-Correct Football Feature Store."""

import json
import math
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

from core.database import CareerDatabase
from intelligence.data.validation import DataQualityValidator


POS_GROUP_MAP = {
    "GK": 0,
    "CB": 1, "LB": 1, "RB": 1, "LWB": 1, "RWB": 1,
    "CDM": 2, "CM": 2, "LM": 2, "RM": 2, "CAM": 2,
    "LW": 3, "RW": 3, "CF": 3, "ST": 3,
}

FORMATION_LIST = ["4-3-3", "4-2-3-1", "4-4-2", "3-5-2", "5-3-2", "3-4-3", "4-1-4-1"]

PLAYER_FEATURE_NAMES = [
    "age_norm",
    "pos_gk", "pos_def", "pos_mid", "pos_att",
    "technical", "mental", "physical", "goalkeeping",
    "pace", "finishing", "short_passing", "dribbling", "def_awareness", "standing_tackle",
    "morale", "condition", "sharpness",
    "goals_per90", "assists_per90", "xg_per90", "xa_per90",
    "pass_acc", "tackles_per90", "avg_rating", "minutes_norm",
]


class FeatureStore:
    """Extracts standardized, temporally safe feature tensors from Touchline's SQLite DB."""

    def __init__(self, db: CareerDatabase):
        self.db = db

    def extract_player_features(self, player_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        p = self.db.fetch_one("SELECT * FROM players WHERE id = ?", (player_id,))
        if not p:
            raise ValueError(f"Player '{player_id}' not found")

        meta = self.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        cutoff = (as_of_date or (meta["current_date"] if meta else "2099-12-31"))[:10]

        attrs = json.loads(p.get("attributes_json") or "{}")
        pos = str(p.get("position", "CM")).upper()
        pg = POS_GROUP_MAP.get(pos, 2)

        # Temporal join: only include match stats from fixtures on or before cutoff
        stats_row = self.db.fetch_one(
            """SELECT COUNT(*) as matches, COALESCE(SUM(mps.minutes), 0) as mins,
                      COALESCE(SUM(mps.goals), 0) as goals, COALESCE(SUM(mps.assists), 0) as assists,
                      COALESCE(SUM(mps.xg), 0.0) as xg, COALESCE(SUM(mps.xa), 0.0) as xa,
                      COALESCE(SUM(mps.passes), 0) as passes, COALESCE(SUM(mps.passes_completed), 0) as passes_comp,
                      COALESCE(SUM(mps.tackles), 0) as tackles, COALESCE(AVG(mps.rating), 6.5) as avg_rating
               FROM match_player_stats mps
               JOIN fixtures f ON f.id = mps.fixture_id
               WHERE mps.player_id = ? AND f.date <= ?""",
            (player_id, cutoff),
        )
        mins = float(stats_row["mins"] or 0) if stats_row else 0.0
        has_match_sample = mins >= 45.0
        p90 = 90.0 / max(90.0, mins)

        tech = float(attrs.get("technical", p.get("overall", 65))) / 100.0
        ment = float(attrs.get("mental", p.get("overall", 65))) / 100.0
        phys = float(attrs.get("physical", p.get("overall", 65))) / 100.0
        gk = float(attrs.get("goalkeeping", 80 if pg == 0 else 20)) / 100.0

        vec = np.array([
            max(0.0, min(1.0, (float(p.get("age", 24)) - 15.0) / 25.0)),
            1.0 if pg == 0 else 0.0,
            1.0 if pg == 1 else 0.0,
            1.0 if pg == 2 else 0.0,
            1.0 if pg == 3 else 0.0,
            tech, ment, phys, gk,
            float(attrs.get("pace", phys * 100)) / 100.0,
            float(attrs.get("finishing", tech * 100)) / 100.0,
            float(attrs.get("shortPassing", tech * 100)) / 100.0,
            float(attrs.get("dribbling", tech * 100)) / 100.0,
            float(attrs.get("defAwareness", ment * 100)) / 100.0,
            float(attrs.get("standingTackle", phys * 100)) / 100.0,
            float(p.get("morale", 75)) / 100.0,
            float(p.get("condition", 90)) / 100.0,
            float(p.get("sharpness", 80)) / 100.0,
            (float(stats_row["goals"]) * p90) if has_match_sample else 0.0,
            (float(stats_row["assists"]) * p90) if has_match_sample else 0.0,
            (float(stats_row["xg"]) * p90) if has_match_sample else 0.0,
            (float(stats_row["xa"]) * p90) if has_match_sample else 0.0,
            (float(stats_row["passes_comp"]) / max(1.0, float(stats_row["passes"]))) if has_match_sample else 0.78,
            (float(stats_row["tackles"]) * p90) if has_match_sample else 0.0,
            (float(stats_row["avg_rating"]) / 10.0) if has_match_sample else 0.65,
            min(1.0, mins / 2700.0),
        ], dtype=np.float64)

        val_check = DataQualityValidator.validate_feature_vector(vec, PLAYER_FEATURE_NAMES)
        return {
            "playerId": player_id,
            "asOfDate": cutoff,
            "positionGroup": pg,
            "hasMatchSample": has_match_sample,
            "minutesSample": mins,
            "overall": int(p.get("overall", 65)),
            "potential": int(p.get("potential", 70)),
            "value": int(p.get("value", 1_000_000)),
            "featureNames": PLAYER_FEATURE_NAMES,
            "vector": vec,
            "quality": val_check,
        }

    def extract_club_features(self, club_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        club = self.db.fetch_one("SELECT * FROM clubs WHERE id = ?", (club_id,))
        if not club:
            raise ValueError(f"Club '{club_id}' not found")
        meta = self.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        cutoff = (as_of_date or (meta["current_date"] if meta else "2099-12-31"))[:10]

        squad = self.db.fetch_all(
            "SELECT overall, age, value, wage FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC",
            (club_id,),
        )
        top11 = squad[:11]
        xi_ovr = sum(p["overall"] for p in top11) / max(1, len(top11))
        avg_age = sum(p["age"] for p in squad) / max(1, len(squad))
        squad_val = sum(p["value"] for p in squad)

        recent = self.db.fetch_all(
            """SELECT f.home_club_id, f.away_club_id, f.home_score, f.away_score, m.home_xg, m.away_xg
               FROM fixtures f
               LEFT JOIN matches m ON m.fixture_id = f.id
               WHERE (f.home_club_id = ? OR f.away_club_id = ?) AND f.status = 'finished' AND f.date <= ?
               ORDER BY f.date DESC LIMIT 10""",
            (club_id, club_id, cutoff),
        )
        pts = 0
        gf = 0
        ga = 0
        xg_for = 0.0
        xg_ag = 0.0
        for r in recent:
            ih = r["home_club_id"] == club_id
            s_for = int(r["home_score"] if ih else r["away_score"])
            s_ag = int(r["away_score"] if ih else r["home_score"])
            gf += s_for
            ga += s_ag
            pts += 3 if s_for > s_ag else (1 if s_for == s_ag else 0)
            xg_for += float((r["home_xg"] if ih else r["away_xg"]) or s_for)
            xg_ag += float((r["away_xg"] if ih else r["home_xg"]) or s_ag)

        n_rec = max(1, len(recent))
        vec = np.array([
            float(club.get("reputation", 70)) / 100.0,
            float(club.get("elo", 1500)) / 2200.0,
            xi_ovr / 100.0,
            min(1.0, len(squad) / 30.0),
            max(0.0, min(1.0, (avg_age - 18.0) / 16.0)),
            pts / (3.0 * n_rec) if recent else 0.5,
            (gf - ga) / (3.0 * n_rec) if recent else 0.0,
            (xg_for - xg_ag) / (3.0 * n_rec) if recent else 0.0,
            min(1.0, max(-1.0, float(club.get("balance", 0)) / 100_000_000.0)),
            min(1.0, float(club.get("transfer_budget", 0)) / 100_000_000.0),
        ], dtype=np.float64)

        return {
            "clubId": club_id,
            "clubName": club["name"],
            "asOfDate": cutoff,
            "xiOverall": round(xi_ovr, 2),
            "avgAge": round(avg_age, 2),
            "squadSize": len(squad),
            "squadValue": squad_val,
            "recentMatches": len(recent),
            "vector": vec,
        }

    def extract_tactical_state_vector(self, tactics: Dict[str, Any]) -> np.ndarray:
        """Encode Touchline's existing tactics_json schema (IP/OP/transition/formation) into a 16-d vector."""
        form = tactics.get("formation", "4-3-3")
        f_idx = FORMATION_LIST.index(form) if form in FORMATION_LIST else 0
        f_onehot = [1.0 if i == f_idx else 0.0 for i in range(len(FORMATION_LIST))]

        ti = tactics.get("teamInstructions", {})
        ip = tactics.get("ip", ti)
        op = tactics.get("op", ti)
        tr = tactics.get("transition", ti)

        def _map_scale(val: Any, mapping: Dict[str, float], default: float = 0.5) -> float:
            if isinstance(val, (int, float)):
                return max(0.0, min(1.0, float(val) / 100.0))
            return mapping.get(str(val).lower(), default)

        mentality = _map_scale(ti.get("mentality", "balanced"), {"very_defensive": 0.1, "defensive": 0.25, "low_block": 0.2, "balanced": 0.5, "positive": 0.65, "attacking": 0.8, "high_press": 0.85, "attacking_overload": 0.95})
        tempo = _map_scale(ip.get("tempo", ti.get("tempo", "normal")), {"very_slow": 0.1, "slow": 0.3, "normal": 0.5, "fast": 0.75, "very_fast": 0.95})
        width = _map_scale(ip.get("width", ti.get("width", "normal")), {"narrow": 0.25, "normal": 0.5, "wide": 0.75, "very_wide": 0.95})
        passing = _map_scale(ip.get("passingDirectness", ti.get("passingDirectness", "mixed")), {"short": 0.2, "mixed": 0.5, "direct": 0.8, "very_direct": 0.95})
        pressing = _map_scale(op.get("pressingIntensity", ti.get("pressing", "balanced")), {"low": 0.2, "balanced": 0.5, "high": 0.8, "extreme": 0.95})
        def_line = _map_scale(op.get("defensiveLine", ti.get("defensiveLine", "normal")), {"deep": 0.2, "normal": 0.5, "high": 0.8, "very_high": 0.95})
        counterpress = 1.0 if str(tr.get("onPossessionLoss", "")).lower() in ("counterpress", "press", "true") else 0.0
        counterattack = 1.0 if str(tr.get("onPossessionWon", "")).lower() in ("counter", "counterattack", "fast") else 0.0
        offside = 1.0 if op.get("offsideTrap") else 0.0

        return np.array(
            f_onehot + [mentality, tempo, width, passing, pressing, def_line, counterpress, counterattack, offside],
            dtype=np.float64,
        )

    def extract_passing_graph(self, club_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        """Build real weighted passing adjacency matrix & node features from match_events (no fake edges)."""
        meta = self.db.fetch_one("SELECT current_date FROM career_meta LIMIT 1")
        cutoff = (as_of_date or (meta["current_date"] if meta else "2099-12-31"))[:10]

        players = self.db.fetch_all(
            "SELECT id, full_name, position, overall FROM players WHERE club_id = ? AND retired = 0 ORDER BY overall DESC LIMIT 11",
            (club_id,),
        )
        if not players:
            return {"nodes": [], "adjacency": np.zeros((0, 0)), "nodeFeatures": np.zeros((0, 6)), "edgeCount": 0}

        pid_to_idx = {p["id"]: i for i, p in enumerate(players)}
        n = len(players)
        adj = np.zeros((n, n), dtype=np.float64)

        passes = self.db.fetch_all(
            """SELECT me.player_id, me.secondary_player_id, me.x, me.y, me.xt_added
               FROM match_events me
               JOIN fixtures f ON f.id = me.fixture_id
               WHERE me.team_id = ? AND me.event_type = 'pass' AND me.outcome = 'success'
                 AND me.secondary_player_id IS NOT NULL AND f.date <= ?
               LIMIT 1000""",
            (club_id, cutoff),
        )
        edge_count = 0
        node_passes = np.zeros(n, dtype=np.float64)
        node_xt = np.zeros(n, dtype=np.float64)
        for ev in passes:
            u = pid_to_idx.get(ev["player_id"])
            v = pid_to_idx.get(ev["secondary_player_id"])
            if u is not None and v is not None and u != v:
                adj[u, v] += 1.0
                node_passes[u] += 1.0
                node_xt[u] += float(ev.get("xt_added") or 0.0)
                edge_count += 1

        node_feats = np.zeros((n, 6), dtype=np.float64)
        for i, p in enumerate(players):
            pg = POS_GROUP_MAP.get(str(p["position"]).upper(), 2)
            node_feats[i] = [
                float(p["overall"]) / 100.0,
                pg / 3.0,
                min(1.0, node_passes[i] / 50.0),
                min(1.0, node_xt[i] / 2.0),
                1.0 if pg == 2 else 0.0,
                1.0 if pg == 3 else 0.0,
            ]

        return {
            "nodes": [p["id"] for p in players],
            "nodeNames": [p["full_name"] for p in players],
            "adjacency": adj,
            "nodeFeatures": node_feats,
            "edgeCount": edge_count,
        }
