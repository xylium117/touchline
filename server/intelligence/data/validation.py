"""Data quality and temporal leakage validation for AI feature pipelines."""

from typing import Any, Dict, List, Tuple
import numpy as np


class DataQualityValidator:
    """Validates feature vectors, preserves missing vs zero semantics, and enforces temporal bounds."""

    @staticmethod
    def validate_feature_vector(
        vec: np.ndarray,
        names: List[str],
        ranges: Dict[str, Tuple[float, float]] | None = None,
    ) -> Dict[str, Any]:
        issues: List[str] = []
        nan_count = int(np.isnan(vec).sum())
        inf_count = int(np.isinf(vec).sum())
        if nan_count > 0:
            issues.append(f"{nan_count} NaN values detected")
        if inf_count > 0:
            issues.append(f"{inf_count} Inf values detected")

        if ranges:
            for idx, name in enumerate(names):
                if name in ranges and idx < len(vec):
                    lo, hi = ranges[name]
                    val = float(vec[idx])
                    if not np.isnan(val) and (val < lo or val > hi):
                        issues.append(f"{name}={val:.3f} outside [{lo}, {hi}]")

        return {"valid": len(issues) == 0, "issues": issues, "nanCount": nan_count}

    @staticmethod
    def assert_temporal_cutoff(record_date: str, as_of_date: str) -> bool:
        return str(record_date)[:10] <= str(as_of_date)[:10]
