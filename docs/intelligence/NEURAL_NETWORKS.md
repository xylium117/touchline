# TOUCHLINE — NEURAL NETWORKS, GNN & SEQUENCE ARCHITECTURES

Implemented in `server/intelligence/nn/` using vectorized NumPy/SciPy with exact analytical backpropagation, `AdamOptimizer`, `LayerNorm`, `GELU`/`ReLU`, `Dropout` (MC-Dropout inference), gradient clipping, and `.npz` + `.json` checkpointing:

- `ResMLP` (`networks.py`): Residual MLP with early stopping on validation loss and MC-Dropout uncertainty estimation.
- `MultiTaskPlayerNet` (`networks.py`): Shared residual encoder producing a 16-d stylistic player embedding plus 3 heads (ability regression, log-market-value regression, 4-class role classification).
- `TemporalAttentionEncoder` & `GRUSequenceEncoder` (`sequence.py`): Scaled dot-product self-attention with sinusoidal positional encodings and padding masks, plus GRU recurrent encoder for variable-length match/form sequences.
- `PassingNetworkGNN` (`gnn.py`): Symmetric normalized adjacency message passing `D^{-1/2}(A+I)D^{-1/2}` with attention pooling over real `match_events` (`event_type='pass'`) graphs.
