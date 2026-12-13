"""Vectorized NumPy neural network layers with exact analytical backpropagation and Adam."""

from typing import Dict, List, Optional, Tuple
import numpy as np


class Linear:
    def __init__(self, in_dim: int, out_dim: int, rng: np.random.Generator):
        scale = np.sqrt(2.0 / max(1, in_dim))
        self.W = (rng.standard_normal((in_dim, out_dim)) * scale).astype(np.float64)
        self.b = np.zeros((1, out_dim), dtype=np.float64)
        self.dW = np.zeros_like(self.W)
        self.db = np.zeros_like(self.b)
        self._x: Optional[np.ndarray] = None

    def forward(self, x: np.ndarray) -> np.ndarray:
        self._x = x
        return x @ self.W + self.b

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        assert self._x is not None
        self.dW = self._x.T @ grad_out
        self.db = np.sum(grad_out, axis=0, keepdims=True)
        return grad_out @ self.W.T

    def params_and_grads(self) -> List[Tuple[np.ndarray, np.ndarray]]:
        return [(self.W, self.dW), (self.b, self.db)]


class LayerNorm:
    def __init__(self, dim: int, eps: float = 1e-5):
        self.gamma = np.ones((1, dim), dtype=np.float64)
        self.beta = np.zeros((1, dim), dtype=np.float64)
        self.dgamma = np.zeros_like(self.gamma)
        self.dbeta = np.zeros_like(self.beta)
        self.eps = eps
        self._x_norm: Optional[np.ndarray] = None
        self._std_inv: Optional[np.ndarray] = None

    def forward(self, x: np.ndarray) -> np.ndarray:
        mean = np.mean(x, axis=-1, keepdims=True)
        var = np.var(x, axis=-1, keepdims=True)
        std_inv = 1.0 / np.sqrt(var + self.eps)
        x_norm = (x - mean) * std_inv
        self._x_norm = x_norm
        self._std_inv = std_inv
        return self.gamma * x_norm + self.beta

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        assert self._x_norm is not None and self._std_inv is not None
        N = grad_out.shape[-1]
        self.dgamma = np.sum(grad_out * self._x_norm, axis=0, keepdims=True)
        self.dbeta = np.sum(grad_out, axis=0, keepdims=True)
        dx_norm = grad_out * self.gamma
        dx = (1.0 / N) * self._std_inv * (
            N * dx_norm - np.sum(dx_norm, axis=-1, keepdims=True)
            - self._x_norm * np.sum(dx_norm * self._x_norm, axis=-1, keepdims=True)
        )
        return dx

    def params_and_grads(self) -> List[Tuple[np.ndarray, np.ndarray]]:
        return [(self.gamma, self.dgamma), (self.beta, self.dbeta)]


class ReLU:
    def __init__(self) -> None:
        self._mask: Optional[np.ndarray] = None

    def forward(self, x: np.ndarray) -> np.ndarray:
        self._mask = (x > 0).astype(np.float64)
        return x * self._mask

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        assert self._mask is not None
        return grad_out * self._mask


class GELU:
    def __init__(self) -> None:
        self._x: Optional[np.ndarray] = None

    def forward(self, x: np.ndarray) -> np.ndarray:
        self._x = x
        return 0.5 * x * (1.0 + np.tanh(np.sqrt(2.0 / np.pi) * (x + 0.044715 * (x ** 3))))

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        assert self._x is not None
        x = self._x
        c = np.sqrt(2.0 / np.pi)
        u = c * (x + 0.044715 * (x ** 3))
        th = np.tanh(u)
        du = c * (1.0 + 3.0 * 0.044715 * (x ** 2))
        dgelu = 0.5 * (1.0 + th) + 0.5 * x * (1.0 - th ** 2) * du
        return grad_out * dgelu


class Dropout:
    def __init__(self, p: float, rng: np.random.Generator):
        self.p = float(max(0.0, min(0.9, p)))
        self.rng = rng
        self._mask: Optional[np.ndarray] = None
        self.training = True

    def forward(self, x: np.ndarray, force_mc: bool = False) -> np.ndarray:
        if (not self.training and not force_mc) or self.p <= 0.0:
            self._mask = None
            return x
        keep = 1.0 - self.p
        self._mask = (self.rng.random(x.shape) < keep).astype(np.float64) / keep
        return x * self._mask

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        if self._mask is None:
            return grad_out
        return grad_out * self._mask


class ResidualBlock:
    def __init__(self, dim: int, dropout_p: float, rng: np.random.Generator):
        self.ln = LayerNorm(dim)
        self.fc1 = Linear(dim, dim, rng)
        self.act = GELU()
        self.drop = Dropout(dropout_p, rng)
        self.fc2 = Linear(dim, dim, rng)

    def forward(self, x: np.ndarray, force_mc: bool = False) -> np.ndarray:
        h = self.ln.forward(x)
        h = self.fc1.forward(h)
        h = self.act.forward(h)
        h = self.drop.forward(h, force_mc=force_mc)
        h = self.fc2.forward(h)
        return x + h

    def backward(self, grad_out: np.ndarray) -> np.ndarray:
        dh = self.fc2.backward(grad_out)
        dh = self.drop.backward(dh)
        dh = self.act.backward(dh)
        dh = self.fc1.backward(dh)
        dh = self.ln.backward(dh)
        return grad_out + dh

    def set_training(self, mode: bool) -> None:
        self.drop.training = mode

    def params_and_grads(self) -> List[Tuple[np.ndarray, np.ndarray]]:
        return self.ln.params_and_grads() + self.fc1.params_and_grads() + self.fc2.params_and_grads()


class AdamOptimizer:
    def __init__(self, params_fn, lr: float = 1e-3, weight_decay: float = 1e-4, max_grad_norm: float = 5.0):
        self.params_fn = params_fn
        self.lr = lr
        self.weight_decay = weight_decay
        self.max_grad_norm = max_grad_norm
        self.t = 0
        self.m: Dict[int, np.ndarray] = {}
        self.v: Dict[int, np.ndarray] = {}

    def step(self) -> None:
        self.t += 1
        pairs = self.params_fn()
        total_sq = sum(float(np.sum(g * g)) for _, g in pairs)
        norm = np.sqrt(total_sq)
        clip_coef = min(1.0, self.max_grad_norm / max(norm, 1e-8))

        b1, b2, eps = 0.9, 0.999, 1e-8
        for idx, (p, g) in enumerate(pairs):
            grad = g * clip_coef + self.weight_decay * p
            if idx not in self.m:
                self.m[idx] = np.zeros_like(p)
                self.v[idx] = np.zeros_like(p)
            self.m[idx] = b1 * self.m[idx] + (1.0 - b1) * grad
            self.v[idx] = b2 * self.v[idx] + (1.0 - b2) * (grad * grad)
            m_hat = self.m[idx] / (1.0 - b1 ** self.t)
            v_hat = self.v[idx] / (1.0 - b2 ** self.t)
            p -= self.lr * m_hat / (np.sqrt(v_hat) + eps)


def mse_loss(pred: np.ndarray, target: np.ndarray) -> Tuple[float, np.ndarray]:
    diff = pred - target
    n = max(1, pred.shape[0])
    loss = float(np.mean(diff ** 2))
    grad = (2.0 / (n * max(1, pred.shape[1]))) * diff
    return loss, grad


def huber_loss(pred: np.ndarray, target: np.ndarray, delta: float = 1.0) -> Tuple[float, np.ndarray]:
    diff = pred - target
    abs_d = np.abs(diff)
    quad = abs_d <= delta
    loss_mat = np.where(quad, 0.5 * (diff ** 2), delta * (abs_d - 0.5 * delta))
    grad_mat = np.where(quad, diff, delta * np.sign(diff)) / max(1, pred.size)
    return float(np.mean(loss_mat)), grad_mat


def cross_entropy_loss(logits: np.ndarray, targets: np.ndarray) -> Tuple[float, np.ndarray]:
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    exp_l = np.exp(shifted)
    probs = exp_l / np.sum(exp_l, axis=-1, keepdims=True)
    n = max(1, logits.shape[0])
    p_true = np.clip(probs[np.arange(n), targets.astype(int)], 1e-9, 1.0)
    loss = float(-np.mean(np.log(p_true)))
    grad = probs.copy()
    grad[np.arange(n), targets.astype(int)] -= 1.0
    grad /= float(n)
    return loss, grad


def softmax(logits: np.ndarray) -> np.ndarray:
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    e = np.exp(shifted)
    return e / np.sum(e, axis=-1, keepdims=True)
