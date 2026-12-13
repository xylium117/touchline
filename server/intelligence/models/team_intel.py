"""Team Intelligence: strength estimation, hybrid style recognition, GNN cohesion, and forecasting."""

from typing import Any, Dict, List, Optional
import numpy as np

from core.database import CareerDatabase
from intelligence.core.feature_store import FeatureStore
from intelligence.nn.gnn import PassingNetworkGNN
from intelligence.nn.sequence import TemporalAttentionEncoder


class TeamIntelligenceService:
    """Evaluates club strength, hybrid playing styles, passing-network cohesion, and form."""

    def __init__(self, db: CareerDatabase):
        self.db = db
        self.fs = FeatureStore(db)
        self.gnn = PassingNetworkGNN(in_dim=6, hidden_dim=16, seed=42)
        self.seq_enc = TemporalAttentionEncoder(in_dim=4, model_dim=16, seed=42)

    def evaluate_club(self, club_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        cf = self.fs.extract_club_features(club_id, as_of_date=as_of_date)
        pg = self.fs.extract_passing_graph(club_id, as_of_date=as_of_date)
        gnn_out = self.gnn.forward(pg["nodeFeatures"], pg["adjacency"]) if pg["edgeCount"] > 0 else {
            "cohesionScore": round(min(85.0, cf["xiOverall"] * 0.85), 2),
            "density": 0.0,
            "nodeImportance": [],
        }

        styles = self.recognize_playing_styles(club_id, as_of_date=as_of_date)
        # Temporal attention over last 10 match trajectories
        recent = self.db.fetch_all(
            """SELECT f.home_club_id, f.home_score, f.away_score, m.home_xg, m.away_xg, m.home_possession, m.away_possession
               FROM fixtures f LEFT JOIN matches m ON m.fixture_id = f.id
               WHERE (f.home_club_id = ? OR f.away_club_id = ?) AND f.status = 'finished' AND f.date <= ?
               ORDER BY f.date ASC LIMIT 10""",
            (club_id, club_id, cf["asOfDate"]),
        )
        seq_feats = []
        for r in recent:
            ih = r["home_club_id"] == club_id
            gf = float(r["home_score"] if ih else r["away_score"])
            ga = float(r["away_score"] if ih else r["home_score"])
            xgf = float((r["home_xg"] if ih else r["away_xg"]) or gf)
            poss = float((r["home_possession"] if ih else r["away_possession"]) or 50.0) / 100.0
            seq_feats.append([gf / 4.0, ga / 4.0, xgf / 3.0, poss])
        seq_norm = float(np.linalg.norm(self.seq_enc.forward(np.array(seq_feats, dtype=np.float64))[0])) if seq_feats else 0.0

        strength_score = round(float(cf["xiOverall"] * 0.65 + (cf["vector"][0] * 100.0) * 0.25 + (gnn_out["cohesionScore"]) * 0.10), 2)
        return {
            "clubId": club_id,
            "clubName": cf["clubName"],
            "strengthScore": strength_score,
            "xiOverall": cf["xiOverall"],
            "avgAge": cf["avgAge"],
            "squadSize": cf["squadSize"],
            "cohesionScore": gnn_out["cohesionScore"],
            "passingEdgesObserved": pg["edgeCount"],
            "hybridStyles": styles["styles"],
            "sequenceMomentumNorm": round(seq_norm, 4),
            "asOfDate": cf["asOfDate"],
        }

    def recognize_playing_styles(self, club_id: str, as_of_date: Optional[str] = None) -> Dict[str, Any]:
        """Identify hybrid playing styles from actual match_events and match stats."""
        club = self.db.fetch_one("SELECT tactics_json FROM clubs WHERE id = ?", (club_id,))
        import json
        tac = json.loads((club or {}).get("tactics_json") or "{}")
        t_vec = self.fs.extract_tactical_state_vector(tac)

        m_stats = self.db.fetch_one(
            """SELECT AVG(CASE WHEN home_club_id = ? THEN home_possession ELSE away_possession END) as avg_poss,
                      AVG(CASE WHEN home_club_id = ? THEN home_xg ELSE away_xg END) as avg_xg
               FROM matches WHERE home_club_id = ? OR away_club_id = ?""",
            (club_id, club_id, club_id, club_id),
        )
        avg_poss = float((m_stats or {}).get("avg_poss") or (45.0 + (1.0 - t_vec[10]) * 18.0))
        styles: List[Dict[str, Any]] = []
        if avg_poss >= 53.0 or t_vec[10] <= 0.35:
            styles.append({"style": "Possession-Oriented", "weight": round(min(1.0, avg_poss / 65.0), 2)})
        if t_vec[11] >= 0.65 or t_vec[13] >= 0.5:
            styles.append({"style": "High Pressing", "weight": round(float(max(t_vec[11], 0.72)), 2)})
        if t_vec[12] <= 0.35:
            styles.append({"style": "Deep Defensive Block", "weight": round(float(1.0 - t_vec[12]), 2)})
        if t_vec[14] >= 0.5 or t_vec[10] >= 0.65:
            styles.append({"style": "Direct / Counterattacking", "weight": round(float(max(t_vec[10], 0.7)), 2)})
        if t_vec[9] >= 0.65:
            styles.append({"style": "Wide Attacking", "weight": round(float(t_vec[9]), 2)})
        if not styles:
            styles.append({"style": "Balanced Hybrid", "weight": 0.75})
        return {"clubId": club_id, "styles": styles, "avgPossession": round(avg_poss, 1)}
