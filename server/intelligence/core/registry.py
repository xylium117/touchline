"""Model Registry — formal contracts, versioning, metrics, and fallback hierarchy."""

from dataclasses import dataclass, field
from datetime import datetime, timezone
import json
from typing import Any, Dict, List, Optional

from core.database import CareerDatabase


@dataclass
class ModelContract:
    model_id: str
    name: str
    version: str
    architecture: str
    input_dim: int
    output_schema: List[str]
    fallback_model_id: Optional[str] = None
    status: str = "untrained"
    metrics: Dict[str, Any] = field(default_factory=dict)
    artifact_path: Optional[str] = None
    limitations: str = ""


class ModelRegistry:
    """In-memory and SQLite-backed registry of all AI models and baselines."""

    def __init__(self, db: Optional[CareerDatabase] = None):
        self.db = db
        self._contracts: Dict[str, ModelContract] = {}

    def register(self, contract: ModelContract) -> None:
        self._contracts[contract.model_id] = contract
        if self.db is not None:
            now = datetime.now(timezone.utc).isoformat()
            with self.db.transaction():
                self.db.execute(
                    """INSERT OR REPLACE INTO ai_model_registry
                       (model_id, name, version, architecture, status, trained_at, dataset_version, metrics_json, artifact_path, fallback_model_id)
                       VALUES (?, ?, ?, ?, ?, ?, 'v1', ?, ?, ?)""",
                    (
                        contract.model_id, contract.name, contract.version, contract.architecture,
                        contract.status, now if contract.status == "ready" else None,
                        json.dumps(contract.metrics), contract.artifact_path, contract.fallback_model_id,
                    ),
                )

    def get(self, model_id: str) -> Optional[ModelContract]:
        return self._contracts.get(model_id)

    def list_all(self) -> List[Dict[str, Any]]:
        return [
            {
                "modelId": c.model_id,
                "name": c.name,
                "version": c.version,
                "architecture": c.architecture,
                "inputDim": c.input_dim,
                "outputSchema": c.output_schema,
                "fallbackModelId": c.fallback_model_id,
                "status": c.status,
                "metrics": c.metrics,
                "artifactPath": c.artifact_path,
                "limitations": c.limitations,
            }
            for c in self._contracts.values()
        ]
