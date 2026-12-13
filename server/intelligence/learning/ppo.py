"""Proximal Policy Optimization (PPO) Actor-Critic Agent for Tactical Decisions."""

import json
from pathlib import Path
from typing import Any, Dict, List, Tuple
import numpy as np

from intelligence.learning.rl_env import TacticalMatchEnv, documented_baseline_policy
from intelligence.nn.layers import AdamOptimizer, Linear, ReLU, mse_loss, softmax


class PPOAgent:
    """Actor-Critic MLP trained via clipped PPO surrogate + GAE on TacticalMatchEnv."""

    def __init__(self, state_dim: int = 10, action_dim: int = 6, hidden_dim: int = 32, seed: int = 42):
        self.state_dim = state_dim
        self.action_dim = action_dim
        self.hidden_dim = hidden_dim
        self.seed = seed
        self.rng = np.random.default_rng(seed)

        self.actor_fc1 = Linear(state_dim, hidden_dim, self.rng)
        self.actor_act = ReLU()
        self.actor_out = Linear(hidden_dim, action_dim, self.rng)

        self.critic_fc1 = Linear(state_dim, hidden_dim, self.rng)
        self.critic_act = ReLU()
        self.critic_out = Linear(hidden_dim, 1, self.rng)
        self.trained = False

    def actor_params(self):
        return self.actor_fc1.params_and_grads() + self.actor_out.params_and_grads()

    def critic_params(self):
        return self.critic_fc1.params_and_grads() + self.critic_out.params_and_grads()

    def policy_probs(self, states: np.ndarray) -> np.ndarray:
        h = self.actor_act.forward(self.actor_fc1.forward(states))
        return softmax(self.actor_out.forward(h))

    def value(self, states: np.ndarray) -> np.ndarray:
        h = self.critic_act.forward(self.critic_fc1.forward(states))
        return self.critic_out.forward(h)

    def select_action(self, state: np.ndarray, deterministic: bool = False) -> Tuple[int, float, float]:
        probs = self.policy_probs(state.reshape(1, -1))[0]
        val = float(self.value(state.reshape(1, -1))[0, 0])
        if deterministic:
            act = int(np.argmax(probs))
        else:
            act = int(self.rng.choice(self.action_dim, p=probs))
        return act, float(probs[act]), val

    def train_offline(
        self,
        env: TacticalMatchEnv,
        episodes: int = 6,
        gamma: float = 0.99,
        gae_lambda: float = 0.95,
        clip_eps: float = 0.2,
    ) -> Dict[str, Any]:
        """Train PPO on Hattrk TacticalMatchEnv episodes and benchmark against baseline."""
        opt_a = AdamOptimizer(self.actor_params, lr=3e-3, weight_decay=1e-4)
        opt_c = AdamOptimizer(self.critic_params, lr=5e-3, weight_decay=1e-4)

        ep_rewards: List[float] = []
        for ep in range(episodes):
            states, actions, old_probs, rewards, values = [], [], [], [], []
            s = env.reset(seed=self.seed + ep * 13)
            done = False
            while not done:
                a, p, v = self.select_action(s, deterministic=False)
                ns, r, done, _ = env.step(a)
                states.append(s)
                actions.append(a)
                old_probs.append(p)
                rewards.append(r)
                values.append(v)
                s = ns

            ep_rewards.append(round(float(sum(rewards)), 4))
            T = len(rewards)
            adv = np.zeros(T, dtype=np.float64)
            gae = 0.0
            for t in reversed(range(T)):
                next_v = 0.0 if t == T - 1 else values[t + 1]
                delta = rewards[t] + gamma * next_v - values[t]
                gae = delta + gamma * gae_lambda * gae
                adv[t] = gae
            ret = adv + np.array(values, dtype=np.float64)
            adv = (adv - np.mean(adv)) / max(1e-6, float(np.std(adv)))

            S = np.array(states, dtype=np.float64)
            A = np.array(actions, dtype=np.int64)
            OP = np.clip(np.array(old_probs, dtype=np.float64), 1e-6, 1.0)

            for _ in range(4):
                probs = self.policy_probs(S)
                cur_p = np.clip(probs[np.arange(T), A], 1e-6, 1.0)
                ratio = cur_p / OP
                surr1 = ratio * adv
                surr2 = np.clip(ratio, 1.0 - clip_eps, 1.0 + clip_eps) * adv
                # Analytical gradient of -min(surr1, surr2) wrt logits via softmax
                use_unclipped = (surr1 <= surr2)
                d_cur_p = np.where(use_unclipped, -adv / OP, 0.0) / float(T)
                g_logits = probs.copy()
                # dL/dz_j = p_j * (dL/dp_j - sum_k p_k dL/dp_k); here only j=A[t] has dL/dp_j != 0
                for t_idx in range(T):
                    g_logits[t_idx] = -probs[t_idx] * (probs[t_idx, A[t_idx]] * d_cur_p[t_idx])
                    g_logits[t_idx, A[t_idx]] += probs[t_idx, A[t_idx]] * d_cur_p[t_idx]

                dh_a = self.actor_out.backward(g_logits)
                self.actor_fc1.backward(self.actor_act.backward(dh_a))
                opt_a.step()

                v_pred = self.value(S)
                _, g_v = mse_loss(v_pred, ret.reshape(-1, 1))
                dh_c = self.critic_out.backward(g_v)
                self.critic_fc1.backward(self.critic_act.backward(dh_c))
                opt_c.step()

        self.trained = True
        baseline_rewards = []
        for ep in range(2):
            s = env.reset(seed=9000 + ep)
            done = False
            tot = 0.0
            while not done:
                s, r, done, _ = env.step(documented_baseline_policy(s))
                tot += r
            baseline_rewards.append(round(tot, 4))

        return {
            "episodes": episodes,
            "meanEpisodeReward": round(float(np.mean(ep_rewards)), 4),
            "baselineMeanReward": round(float(np.mean(baseline_rewards)), 4),
            "episodeRewards": ep_rewards,
        }

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        arrays = {f"a_{i}": p for i, (p, _) in enumerate(self.actor_params())}
        arrays.update({f"c_{i}": p for i, (p, _) in enumerate(self.critic_params())})
        np.savez(str(path), **arrays)
        path.with_suffix(".json").write_text(json.dumps({
            "state_dim": self.state_dim, "action_dim": self.action_dim, "hidden_dim": self.hidden_dim, "seed": self.seed, "trained": self.trained,
        }), encoding="utf-8")
