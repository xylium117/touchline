"""Reusable Neural Network Architectures: ResMLP and MultiTaskPlayerNet."""

import json
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple
import numpy as np

from intelligence.nn.layers import (
    AdamOptimizer,
    Linear,
    ReLU,
    ResidualBlock,
    cross_entropy_loss,
    huber_loss,
    mse_loss,
    softmax,
)


class ResMLP:
    """Residual Multilayer Perceptron with MC-Dropout uncertainty and checkpointing."""

    def __init__(
        self,
        in_dim: int,
        hidden_dim: int = 64,
        out_dim: int = 1,
        num_blocks: int = 2,
        dropout_p: float = 0.1,
        seed: int = 42,
    ):
        self.in_dim = in_dim
        self.hidden_dim = hidden_dim
        self.out_dim = out_dim
        self.num_blocks = num_blocks
        self.dropout_p = dropout_p
        self.seed = seed
        self.rng = np.random.default_rng(seed)

        self.in_proj = Linear(in_dim, hidden_dim, self.rng)
        self.in_act = ReLU()
        self.blocks = [ResidualBlock(hidden_dim, dropout_p, self.rng) for _ in range(num_blocks)]
        self.head = Linear(hidden_dim, out_dim, self.rng)

        self.x_mean = np.zeros((1, in_dim), dtype=np.float64)
        self.x_std = np.ones((1, in_dim), dtype=np.float64)
        self.trained = False

    def params_and_grads(self) -> List[Tuple[np.ndarray, np.ndarray]]:
        pg = self.in_proj.params_and_grads()
        for b in self.blocks:
            pg.extend(b.params_and_grads())
        pg.extend(self.head.params_and_grads())
        return pg

    def set_training(self, mode: bool) -> None:
        for b in self.blocks:
            b.set_training(mode)

    def _norm(self, X: np.ndarray) -> np.ndarray:
        return (X - self.x_mean) / np.maximum(self.x_std, 1e-6)

    def forward(self, X: np.ndarray, force_mc: bool = False, normalize: bool = True) -> np.ndarray:
        h = self._norm(X) if normalize else X
        h = self.in_act.forward(self.in_proj.forward(h))
        for b in self.blocks:
            h = b.forward(h, force_mc=force_mc)
        return self.head.forward(h)

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        dh = self.head.backward(grad_out)
        for b in reversed(self.blocks):
            dh = b.backward(dh)
        dh = self.in_act.backward(dh)
        return self.in_proj.backward(dh)

    def fit(
        self,
        X_train: np.ndarray,
        y_train: np.ndarray,
        X_val: Optional[np.ndarray] = None,
        y_val: Optional[np.ndarray] = None,
        epochs: int = 80,
        batch_size: int = 64,
        lr: float = 2e-3,
        patience: int = 12,
    ) -> Dict[str, Any]:
        self.x_mean = np.mean(X_train, axis=0, keepdims=True)
        self.x_std = np.std(X_train, axis=0, keepdims=True)
        self.x_std = np.where(self.x_std < 1e-6, 1.0, self.x_std)

        y_tr = y_train.reshape(-1, self.out_dim)
        y_v = y_val.reshape(-1, self.out_dim) if y_val is not None else None

        opt = AdamOptimizer(self.params_and_grads, lr=lr, weight_decay=1e-4)
        n = X_train.shape[0]
        train_losses: List[float] = []
        val_losses: List[float] = []
        best_val = float("inf")
        best_weights = self._get_weights()
        wait = 0

        for ep in range(epochs):
            self.set_training(True)
            perm = self.rng.permutation(n)
            ep_loss = 0.0
            batches = 0
            for start in range(0, n, batch_size):
                idx = perm[start:start + batch_size]
                xb = X_train[idx]
                yb = y_tr[idx]
                pred = self.forward(xb)
                loss, grad = huber_loss(pred, yb)
                self.backward(grad)
                opt.step()
                ep_loss += loss
                batches += 1
            tr_l = ep_loss / max(1, batches)
            train_losses.append(round(tr_l, 6))

            if X_val is not None and y_v is not None and len(X_val) > 0:
                self.set_training(False)
                v_pred = self.forward(X_val)
                v_l, _ = mse_loss(v_pred, y_v)
                val_losses.append(round(v_l, 6))
                if v_l < best_val - 1e-5:
                    best_val = v_l
                    best_weights = self._get_weights()
                    wait = 0
                else:
                    wait += 1
                    if wait >= patience:
                        break
            else:
                val_losses.append(round(tr_l, 6))

        if X_val is not None and len(best_weights) > 0:
            self._set_weights(best_weights)
        self.set_training(False)
        self.trained = True
        return {
            "epochsRun": len(train_losses),
            "finalTrainLoss": train_losses[-1] if train_losses else 0.0,
            "bestValLoss": round(best_val, 6) if best_val < float("inf") else (train_losses[-1] if train_losses else 0.0),
            "trainLosses": train_losses,
            "valLosses": val_losses,
        }

    def predict(self, X: np.ndarray) -> np.ndarray:
        self.set_training(False)
        return self.forward(X)

    def predict_with_uncertainty(self, X: np.ndarray, mc_samples: int = 15) -> Tuple[np.ndarray, np.ndarray]:
        self.set_training(False)
        if self.dropout_p <= 0.0:
            pred = self.forward(X)
            return pred, np.zeros_like(pred)
        preds = np.stack([self.forward(X, force_mc=True) for _ in range(mc_samples)], axis=0)
        return np.mean(preds, axis=0), np.std(preds, axis=0)

    def _get_weights(self) -> List[np.ndarray]:
        return [p.copy() for p, _ in self.params_and_grads()]

    def _set_weights(self, weights: List[np.ndarray]) -> None:
        for (p, _), w in zip(self.params_and_grads(), weights):
            p[...] = w

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        arrays = {f"w_{i}": p for i, (p, _) in enumerate(self.params_and_grads())}
        arrays["x_mean"] = self.x_mean
        arrays["x_std"] = self.x_std
        np.savez(str(path), **arrays)
        meta_path = path.with_suffix(".json")
        meta_path.write_text(json.dumps({
            "in_dim": self.in_dim, "hidden_dim": self.hidden_dim, "out_dim": self.out_dim,
            "num_blocks": self.num_blocks, "dropout_p": self.dropout_p, "seed": self.seed, "trained": self.trained,
        }), encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "ResMLP":
        meta = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
        model = cls(
            in_dim=meta["in_dim"], hidden_dim=meta["hidden_dim"], out_dim=meta["out_dim"],
            num_blocks=meta["num_blocks"], dropout_p=meta["dropout_p"], seed=meta["seed"],
        )
        data = np.load(str(path))
        model.x_mean = data["x_mean"]
        model.x_std = data["x_std"]
        for i, (p, _) in enumerate(model.params_and_grads()):
            p[...] = data[f"w_{i}"]
        model.trained = bool(meta.get("trained", True))
        return model


class MultiTaskPlayerNet:
    """Shared encoder + 16-d stylistic embedding + 3 heads (ability, log-value, 4-group role logits)."""

    def __init__(self, in_dim: int, hidden_dim: int = 64, emb_dim: int = 16, seed: int = 42):
        self.in_dim = in_dim
        self.hidden_dim = hidden_dim
        self.emb_dim = emb_dim
        self.seed = seed
        self.rng = np.random.default_rng(seed)

        self.in_proj = Linear(in_dim, hidden_dim, self.rng)
        self.in_act = ReLU()
        self.block1 = ResidualBlock(hidden_dim, 0.1, self.rng)
        self.emb_proj = Linear(hidden_dim, emb_dim, self.rng)
        self.emb_act = ReLU()

        self.ability_head = Linear(emb_dim, 1, self.rng)
        self.value_head = Linear(emb_dim, 1, self.rng)
        self.role_head = Linear(emb_dim, 4, self.rng)

        self.x_mean = np.zeros((1, in_dim), dtype=np.float64)
        self.x_std = np.ones((1, in_dim), dtype=np.float64)
        self.trained = False

    def params_and_grads(self) -> List[Tuple[np.ndarray, np.ndarray]]:
        return (
            self.in_proj.params_and_grads()
            + self.block1.params_and_grads()
            + self.emb_proj.params_and_grads()
            + self.ability_head.params_and_grads()
            + self.value_head.params_and_grads()
            + self.role_head.params_and_grads()
        )

    def encode(self, X: np.ndarray, force_mc: bool = False) -> np.ndarray:
        xn = (X - self.x_mean) / np.maximum(self.x_std, 1e-6)
        h = self.in_act.forward(self.in_proj.forward(xn))
        h = self.block1.forward(h, force_mc=force_mc)
        return self.emb_act.forward(self.emb_proj.forward(h))

    def forward(self, X: np.ndarray, force_mc: bool = False) -> Tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
        emb = self.encode(X, force_mc=force_mc)
        ab = self.ability_head.forward(emb)
        val = self.value_head.forward(emb)
        role_logits = self.role_head.forward(emb)
        return ab, val, role_logits, emb

    def fit(
        self,
        X_train: np.ndarray,
        y_ability: np.ndarray,
        y_log_val: np.ndarray,
        y_role: np.ndarray,
        X_val: Optional[np.ndarray] = None,
        y_ab_val: Optional[np.ndarray] = None,
        epochs: int = 75,
        batch_size: int = 64,
        lr: float = 2e-3,
    ) -> Dict[str, Any]:
        self.x_mean = np.mean(X_train, axis=0, keepdims=True)
        self.x_std = np.std(X_train, axis=0, keepdims=True)
        self.x_std = np.where(self.x_std < 1e-6, 1.0, self.x_std)

        opt = AdamOptimizer(self.params_and_grads, lr=lr, weight_decay=1e-4)
        n = X_train.shape[0]
        losses: List[float] = []
        best_val = float("inf")
        best_w = [p.copy() for p, _ in self.params_and_grads()]

        for _ in range(epochs):
            self.block1.set_training(True)
            perm = self.rng.permutation(n)
            ep_loss = 0.0
            batches = 0
            for start in range(0, n, batch_size):
                idx = perm[start:start + batch_size]
                ab_p, val_p, r_logits, _ = self.forward(X_train[idx])
                l1, g1 = mse_loss(ab_p, y_ability[idx].reshape(-1, 1))
                l2, g2 = mse_loss(val_p, y_log_val[idx].reshape(-1, 1))
                l3, g3 = cross_entropy_loss(r_logits, y_role[idx])

                g_emb = (
                    self.ability_head.backward(g1)
                    + self.value_head.backward(0.5 * g2)
                    + self.role_head.backward(0.35 * g3)
                )
                dh = self.emb_proj.backward(self.emb_act.backward(g_emb))
                dh = self.block1.backward(dh)
                self.in_proj.backward(self.in_act.backward(dh))
                opt.step()
                ep_loss += l1 + 0.5 * l2 + 0.35 * l3
                batches += 1
            losses.append(round(ep_loss / max(1, batches), 6))

            if X_val is not None and y_ab_val is not None and len(X_val) > 0:
                self.block1.set_training(False)
                v_ab, _, _, _ = self.forward(X_val)
                vl, _ = mse_loss(v_ab, y_ab_val.reshape(-1, 1))
                if vl < best_val:
                    best_val = vl
                    best_w = [p.copy() for p, _ in self.params_and_grads()]

        if X_val is not None:
            for (p, _), w in zip(self.params_and_grads(), best_w):
                p[...] = w
        self.block1.set_training(False)
        self.trained = True
        return {"epochsRun": len(losses), "finalTrainLoss": losses[-1], "bestValLoss": round(best_val, 6) if best_val < float("inf") else losses[-1]}

    def predict(self, X: np.ndarray, mc_samples: int = 12) -> Dict[str, np.ndarray]:
        self.block1.set_training(False)
        ab_list, val_list = [], []
        for _ in range(mc_samples):
            ab, val, _, _ = self.forward(X, force_mc=True)
            ab_list.append(ab)
            val_list.append(val)
        _, _, r_logits, emb = self.forward(X, force_mc=False)
        return {
            "ability": np.mean(ab_list, axis=0).ravel(),
            "abilityStd": np.std(ab_list, axis=0).ravel(),
            "logValue": np.mean(val_list, axis=0).ravel(),
            "valueStd": np.std(val_list, axis=0).ravel(),
            "roleProbs": softmax(r_logits),
            "embedding": emb,
        }

    def save(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        arrays = {f"w_{i}": p for i, (p, _) in enumerate(self.params_and_grads())}
        arrays["x_mean"] = self.x_mean
        arrays["x_std"] = self.x_std
        np.savez(str(path), **arrays)
        path.with_suffix(".json").write_text(json.dumps({
            "in_dim": self.in_dim, "hidden_dim": self.hidden_dim, "emb_dim": self.emb_dim, "seed": self.seed, "trained": self.trained,
        }), encoding="utf-8")

    @classmethod
    def load(cls, path: Path) -> "MultiTaskPlayerNet":
        meta = json.loads(path.with_suffix(".json").read_text(encoding="utf-8"))
        m = cls(in_dim=meta["in_dim"], hidden_dim=meta["hidden_dim"], emb_dim=meta["emb_dim"], seed=meta["seed"])
        data = np.load(str(path))
        m.x_mean = data["x_mean"]
        m.x_std = data["x_std"]
        for i, (p, _) in enumerate(m.params_and_grads()):
            p[...] = data[f"w_{i}"]
        m.trained = bool(meta.get("trained", True))
        return m
