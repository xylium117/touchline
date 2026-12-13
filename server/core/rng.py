"""Deterministic seeded random number generator for reproducible career simulations."""

import hashlib
import random
from typing import Any, Optional


class CareerRNG:
    """
    Provides deterministic, isolated RNG sub-streams derived from a career master seed.
    Calling `stream("match", fixture_id)` always produces the same sequence for the same
    career seed and key, independent of other streams.
    """

    def __init__(self, master_seed: int):
        self.master_seed = int(master_seed)

    def derive_seed(self, *keys: Any) -> int:
        payload = f"{self.master_seed}:" + ":".join(str(k) for k in keys)
        digest = hashlib.sha256(payload.encode("utf-8")).digest()
        return int.from_bytes(digest[:8], "big") & 0x7FFFFFFFFFFFFFFF

    def stream(self, *keys: Any) -> random.Random:
        return random.Random(self.derive_seed(*keys))

    def numpy_generator(self, *keys: Any):
        import numpy as np
        return np.random.default_rng(self.derive_seed(*keys))
