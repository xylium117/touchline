"""Sequence & Attention Neural Architectures: TemporalAttentionEncoder & GRUSequenceEncoder."""

from typing import Optional, Tuple
import numpy as np


def sinusoidal_positional_encoding(seq_len: int, dim: int) -> np.ndarray:
    pos = np.arange(seq_len)[:, None]
    i = np.arange(dim)[None, :]
    angle_rates = 1.0 / np.power(10000.0, (2 * (i // 2)) / max(1, float(dim)))
    angles = pos * angle_rates
    pe = np.zeros((seq_len, dim), dtype=np.float64)
    pe[:, 0::2] = np.sin(angles[:, 0::2])
    pe[:, 1::2] = np.cos(angles[:, 1::2])
    return pe


class TemporalAttentionEncoder:
    """Scaled dot-product self-attention encoder for variable-length match/form sequences."""

    def __init__(self, in_dim: int, model_dim: int = 32, seed: int = 42):
        self.in_dim = in_dim
        self.model_dim = model_dim
        rng = np.random.default_rng(seed)
        s_in = np.sqrt(2.0 / max(1, in_dim))
        s_m = np.sqrt(2.0 / max(1, model_dim))
        self.W_in = rng.standard_normal((in_dim, model_dim)) * s_in
        self.W_q = rng.standard_normal((model_dim, model_dim)) * s_m
        self.W_k = rng.standard_normal((model_dim, model_dim)) * s_m
        self.W_v = rng.standard_normal((model_dim, model_dim)) * s_m
        self.W_out = rng.standard_normal((model_dim, 1)) * s_m

    def forward(self, seq: np.ndarray, mask: Optional[np.ndarray] = None) -> Tuple[np.ndarray, np.ndarray]:
        """
        seq: (T, in_dim)
        mask: optional (T,) boolean/float (1 = valid, 0 = padded)
        Returns (pooled_embedding (model_dim,), attention_weights (T, T)).
        """
        T = seq.shape[0]
        if T == 0:
            return np.zeros(self.model_dim), np.zeros((0, 0))
        h = seq @ self.W_in + sinusoidal_positional_encoding(T, self.model_dim)
        Q = h @ self.W_q
        K = h @ self.W_k
        V = h @ self.W_v
        scores = (Q @ K.T) / np.sqrt(float(self.model_dim))
        if mask is not None:
            m = np.asarray(mask, dtype=np.float64)
            scores = np.where(m[None, :] > 0, scores, -1e9)
        scores -= np.max(scores, axis=-1, keepdims=True)
        attn = np.exp(scores)
        attn /= np.maximum(np.sum(attn, axis=-1, keepdims=True), 1e-9)
        ctx = attn @ V + h
        if mask is not None:
            w = np.asarray(mask, dtype=np.float64)[:, None]
            pooled = np.sum(ctx * w, axis=0) / np.maximum(np.sum(w), 1e-9)
        else:
            pooled = np.mean(ctx, axis=0)
        return pooled, attn


class GRUSequenceEncoder:
    """Gated Recurrent Unit sequence encoder for player & team trajectory state."""

    def __init__(self, in_dim: int, hidden_dim: int = 32, seed: int = 42):
        self.in_dim = in_dim
        self.hidden_dim = hidden_dim
        rng = np.random.default_rng(seed)
        s = np.sqrt(1.0 / max(1, in_dim + hidden_dim))
        self.Wz = rng.standard_normal((in_dim + hidden_dim, hidden_dim)) * s
        self.Wr = rng.standard_normal((in_dim + hidden_dim, hidden_dim)) * s
        self.Wh = rng.standard_normal((in_dim + hidden_dim, hidden_dim)) * s

    @staticmethod
    def _sigmoid(x: np.ndarray) -> np.ndarray:
        return 1.0 / (1.0 + np.exp(-np.clip(x, -30.0, 30.0)))

    def forward(self, seq: np.ndarray) -> np.ndarray:
        h = np.zeros(self.hidden_dim, dtype=np.float64)
        for t in range(seq.shape[0]):
            xh = np.concatenate([seq[t], h], axis=0)
            z = self._sigmoid(xh @ self.Wz)
            r = self._sigmoid(xh @ self.Wr)
            xrh = np.concatenate([seq[t], r * h], axis=0)
            h_tilde = np.tanh(xrh @ self.Wh)
            h = (1.0 - z) * h + z * h_tilde
        return h
