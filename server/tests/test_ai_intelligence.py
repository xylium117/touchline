"""Comprehensive tests for Touchline Advanced AI Intelligence Engine."""

import sys
from pathlib import Path
import numpy as np
from fastapi.testclient import TestClient

SERVER_DIR = Path(__file__).resolve().parent.parent
if str(SERVER_DIR) not in sys.path:
    sys.path.insert(0, str(SERVER_DIR))

from core.career_factory import create_career
from core.database import close_career_db, get_career_db
from intelligence.core.orchestrator import IntelligenceOrchestrator
from intelligence.learning.imitation import BehavioralCloningTrainer
from intelligence.learning.ppo import PPOAgent
from intelligence.learning.rl_env import TacticalMatchEnv
from intelligence.learning.supervised import train_and_benchmark_foundational_models
from intelligence.nn.gnn import PassingNetworkGNN
from intelligence.nn.networks import MultiTaskPlayerNet, ResMLP
from intelligence.nn.sequence import GRUSequenceEncoder, TemporalAttentionEncoder
from main import app


def test_neural_training_benchmark_and_reload(tmp_path):
    create_career("AI_Train", "Arsenal", "Alex", "Vance", seed=8888, career_id="c_ai_1", saves_dir=tmp_path)
    db = get_career_db("c_ai_1", saves_dir=tmp_path)
    try:
        bench = train_and_benchmark_foundational_models(db=db, seed=8888, limit=1500, epochs=60)
        assert bench["samples"] == 1500
        assert bench["abilityBenchmark"]["neural"]["r2"] > 0.65
        assert bench["abilityBenchmark"]["ridgeBaseline"]["r2"] > 0.65
        assert bench["roleAccuracy"] >= 0.70

        # Verify checkpoint save & reload determinism
        net = ResMLP(in_dim=6, hidden_dim=16, out_dim=1, num_blocks=1, dropout_p=0.1, seed=11)
        rng = np.random.default_rng(11)
        X = rng.standard_normal((120, 6))
        y = X[:, 0] * 2.0 - X[:, 1] * 1.5
        hist = net.fit(X[:90], y[:90], X[90:], y[90:], epochs=30, batch_size=32, lr=1e-2)
        assert hist["finalTrainLoss"] < 0.5
        ckpt = tmp_path / "resmlp_test.npz"
        net.save(ckpt)
        reloaded = ResMLP.load(ckpt)
        p1 = net.predict(X[90:])
        p2 = reloaded.predict(X[90:])
        assert np.allclose(p1, p2, atol=1e-6)
        mean_mc, std_mc = reloaded.predict_with_uncertainty(X[90:], mc_samples=10)
        assert mean_mc.shape == (30, 1)
        assert np.all(std_mc >= 0.0)
    finally:
        close_career_db("c_ai_1", saves_dir=tmp_path)


def test_temporal_feature_store_gnn_and_sequence(tmp_path):
    create_career("AI_Data", "Arsenal", "Alex", "Vance", seed=8889, career_id="c_ai_2", saves_dir=tmp_path)
    db = get_career_db("c_ai_2", saves_dir=tmp_path)
    try:
        orch = IntelligenceOrchestrator(db)
        uid = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")["user_club_id"]
        p = db.fetch_one("SELECT id FROM players WHERE club_id = ? LIMIT 1", (uid,))

        # Temporal cutoff before any matches -> hasMatchSample must be False
        f_early = orch.player_intel.fs.extract_player_features(p["id"], as_of_date="2024-07-01")
        assert f_early["hasMatchSample"] is False
        assert f_early["quality"]["valid"] is True

        # Sequence & Attention encoders
        seq = np.random.default_rng(7).standard_normal((5, 4))
        attn_emb, attn_w = TemporalAttentionEncoder(4, 16).forward(seq)
        assert attn_emb.shape == (16,)
        assert np.allclose(np.sum(attn_w, axis=-1), np.ones(5), atol=1e-5)
        gru_emb = GRUSequenceEncoder(4, 16).forward(seq)
        assert gru_emb.shape == (16,)

        # GNN over synthetic passing adjacency
        nf = np.random.default_rng(8).random((11, 6))
        adj = np.eye(11) * 0.0
        for i in range(10):
            adj[i, i + 1] = 3.0
        gnn_out = PassingNetworkGNN(6, 16).forward(nf, adj)
        assert 0.0 <= gnn_out["cohesionScore"] <= 100.0
        assert len(gnn_out["nodeImportance"]) == 11
    finally:
        close_career_db("c_ai_2", saves_dir=tmp_path)


def test_rl_ppo_and_imitation_learning_on_hattrk(tmp_path):
    create_career("AI_RL", "Arsenal", "Alex", "Vance", seed=8890, career_id="c_ai_3", saves_dir=tmp_path)
    db = get_career_db("c_ai_3", saves_dir=tmp_path)
    try:
        clubs = db.fetch_all("SELECT * FROM clubs ORDER BY reputation DESC LIMIT 2")
        env = TacticalMatchEnv(clubs[0], clubs[1], seed=8890)
        ppo = PPOAgent(state_dim=10, action_dim=6, hidden_dim=24, seed=8890)
        rl_res = ppo.train_offline(env, episodes=3)
        assert rl_res["episodes"] == 3
        assert len(rl_res["episodeRewards"]) == 3

        bc = BehavioralCloningTrainer(state_dim=10, action_dim=6, hidden_dim=24, seed=8890)
        bc_res = bc.train(env, episodes=2, epochs=25)
        assert bc_res["demonstrationSource"] == "documented_baseline_policy"
        assert bc_res["imitationAccuracy"] >= 0.50
    finally:
        close_career_db("c_ai_3", saves_dir=tmp_path)


def test_council_milp_explainability_drift_and_api(tmp_path):
    create_career("AI_Council", "Arsenal", "Alex", "Vance", seed=8891, career_id="c_ai_4", saves_dir=tmp_path)
    db = get_career_db("c_ai_4", saves_dir=tmp_path)
    try:
        orch = IntelligenceOrchestrator(db)
        uid = db.fetch_one("SELECT user_club_id FROM career_meta LIMIT 1")["user_club_id"]
        opp = db.fetch_one("SELECT id FROM clubs WHERE id != ? LIMIT 1", (uid,))["id"]
        p = db.fetch_one("SELECT id FROM players WHERE club_id = ? LIMIT 1", (uid,))["id"]

        # 7-Agent Council + MILP budget constraint
        council = orch.decide("council", uid, {"opponentClubId": opp})
        assert len(council["decisions"]) == 6
        assert db.fetch_one("SELECT COUNT(*) as c FROM ai_agent_decisions")["c"] == 6

        # Player evaluation + similarity + drift check
        ev = orch.predict("player_evaluation", p)
        assert "estimatedAbility" in ev
        assert ev["labelType"] == "estimated_prediction"
        sim = orch.player_intel.find_similar_players(p, top_k=3)
        assert len(sim["similarPlayers"]) == 3
        drift = orch.monitor.run_drift_check("player_multitask", "2024-07-01")
        assert drift["status"] in ("healthy", "warning", "critical_drift")

        # FastAPI router endpoints via TestClient (using default SAVES_DIR or patching get_career_db)
        import routers.intelligence as intel_router
        orig_get = intel_router.get_career_db
        intel_router.get_career_db = lambda cid: db
        try:
            client = TestClient(app)
            assert client.get(f"/api/intelligence/status?careerId=c_ai_4").status_code == 200
            assert client.get(f"/api/intelligence/players/{p}/evaluation?careerId=c_ai_4").status_code == 200
            assert client.get(f"/api/intelligence/clubs/user/recruitment?careerId=c_ai_4").status_code == 200
            assert client.post("/api/intelligence/tactics/recommend", json={"careerId": "c_ai_4", "opponentClubId": opp}).status_code == 200
            assert client.get(f"/api/intelligence/competitions/forecast?careerId=c_ai_4&competitionId=eng_1&runs=50").status_code == 200
        finally:
            intel_router.get_career_db = orig_get
    finally:
        close_career_db("c_ai_4", saves_dir=tmp_path)
