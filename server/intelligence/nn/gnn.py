"""Graph Neural Network for real passing networks & squad interaction graphs."""

from typing import Any, Dict, Tuple
import numpy as np


class PassingNetworkGNN:
    """Two-layer normalized GCN + attention pooling over real match_events passing graphs."""

    def __init__(self, in_dim: int = 6, hidden_dim: int = 16, seed: int = 42):
        self.in_dim = in_dim
        self.hidden_dim = hidden_dim
        rng = np.random.default_rng(seed)
        self.W1 = rng.standard_normal((in_dim, hidden_dim)) * np.sqrt(2.0 / max(1, in_dim))
        self.W2 = rng.standard_normal((hidden_dim, hidden_dim)) * np.sqrt(2.0 / max(1, hidden_dim))
        self.attn_vec = rng.standard_normal((hidden_dim, 1)) * 0.25

    def forward(self, node_features: np.ndarray, adj: np.ndarray) -> Dict[str, Any]:
        """
        node_features: (N, in_dim)
        adj: (N, N) weighted passing adjacency matrix
        """
        n = node_features.shape[0]
        if n == 0:
            return {"cohesionScore": 0.0, "graphEmbedding": np.zeros(self.hidden_dim), "nodeImportance": []}

        # Symmetric normalization: D^{-1/2} (A + A^T + I) D^{-1/2}
        a_sym = 0.5 * (adj + adj.T) + np.eye(n, dtype=np.float64)
        deg = np.sum(a_sym, axis=1)
        d_inv_sqrt = np.diag(1.0 / np.sqrt(np.maximum(deg, 1e-6)))
        a_norm = d_inv_sqrt @ a_sym @ d_inv_sqrt

        h1 = np.maximum(0.0, a_norm @ (node_features @ self.W1))
        h2 = np.tanh(a_norm @ (h1 @ self.W2))

        attn_logits = (h2 @ self.attn_vec).ravel()
        attn_logits -= np.max(attn_logits)
        attn_w = np.exp(attn_logits)
        attn_w /= np.maximum(np.sum(attn_w), 1e-9)

        graph_emb = np.sum(h2 * attn_w[:, None], axis=0)
        # Structural cohesion combines density of non-zero edges and embedding norm
        nonzero_edges = float(np.sum(adj > 0))
        max_edges = max(1.0, float(n * (n - 1)))
        density = min(1.0, nonzero_edges / (0.65 * max_edges))
        cohesion = round(float(max(0.0, min(100.0, (0.55 * density + 0.45 * min(1.0, np.linalg.norm(graph_emb) / 2.5)) * 100.0))), 2)

        return {
            "cohesionScore": cohesion,
            "density": round(density, 4),
            "graphEmbedding": graph_emb,
            "nodeImportance": [round(float(w), 4) for w in attn_w],
        }
