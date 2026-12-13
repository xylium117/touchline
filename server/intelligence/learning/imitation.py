"""Imitation Learning (Behavioral Cloning) from Documented Baseline Policies."""

from typing import Any, Dict, List
import numpy as np

from intelligence.learning.rl_env import TacticalMatchEnv, documented_baseline_policy
from intelligence.nn.layers import AdamOptimizer, Linear, ReLU, cross_entropy_loss, softmax


class BehavioralCloningTrainer:
    """Trains a tactical policy via cross-entropy on explicitly labeled baseline demonstrations."""

    def __init__(self, state_dim: int = 10, action_dim: int = 6, hidden_dim: int = 32, seed: int = 42):
        rng = np.random.default_rng(seed)
        self.fc1 = Linear(state_dim, hidden_dim, rng)
        self.act = ReLU()
        self.fc2 = Linear(hidden_dim, action_dim, rng)
        self.trained = False

    def collect_demonstrations(self, env: TacticalMatchEnv, episodes: int = 4) -> Dict[str, Any]:
        states: List[np.ndarray] = []
        actions: List[int] = []
        for ep in range(episodes):
            s = env.reset(seed=5000 + ep * 11)
            done = False
            while not done:
                a = documented_baseline_policy(s)
                states.append(s)
                actions.append(a)
                s, _, done, _ = env.step(a)
        return {
            "demonstration_source": "documented_baseline_policy",
            "X": np.array(states, dtype=np.float64),
            "y": np.array(actions, dtype=np.int64),
        }

    def train(self, env: TacticalMatchEnv, episodes: int = 4, epochs: int = 40) -> Dict[str, Any]:
        data = self.collect_demonstrations(env, episodes=episodes)
        X, y = data["X"], data["y"]
        opt = AdamOptimizer(lambda: self.fc1.params_and_grads() + self.fc2.params_and_grads(), lr=5e-3)
        final_loss = 0.0
        for _ in range(epochs):
            logits = self.fc2.forward(self.act.forward(self.fc1.forward(X)))
            loss, grad = cross_entropy_loss(logits, y)
            self.fc1.backward(self.act.backward(self.fc2.backward(grad)))
            opt.step()
            final_loss = loss
        probs = softmax(self.fc2.forward(self.act.forward(self.fc1.forward(X))))
        acc = float(np.mean(np.argmax(probs, axis=1) == y))
        self.trained = True
        return {
            "demonstrationSource": data["demonstration_source"],
            "samples": int(len(X)),
            "finalLoss": round(final_loss, 4),
            "imitationAccuracy": round(acc, 4),
        }
