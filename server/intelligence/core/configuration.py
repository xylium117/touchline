"""Central configuration and artifact paths for Touchline AI Intelligence."""

from dataclasses import dataclass
from pathlib import Path

INTELLIGENCE_DIR = Path(__file__).resolve().parent.parent
ARTIFACTS_DIR = INTELLIGENCE_DIR / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)


@dataclass(frozen=True)
class IntelligenceConfig:
    schema_version: str = "1.0.0"
    default_seed: int = 2026
    mc_dropout_samples: int = 15
    drift_psi_warning: float = 0.20
    drift_psi_critical: float = 0.35
    min_training_samples: int = 50
    artifacts_dir: Path = ARTIFACTS_DIR
