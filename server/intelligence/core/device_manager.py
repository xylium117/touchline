"""Hardware-aware device detection (CPU NumPy/SciPy BLAS + optional PyTorch/CUDA)."""

import importlib.util
import os
import platform
from typing import Any, Dict


class DeviceManager:
    """Detects available compute hardware and selects optimal execution backend."""

    def __init__(self) -> None:
        self._torch_available = bool(importlib.util.find_spec("torch"))
        self._cuda_available = False
        self._gpu_name = None
        if self._torch_available:
            try:
                import torch  # type: ignore
                self._cuda_available = bool(torch.cuda.is_available())
                if self._cuda_available:
                    self._gpu_name = torch.cuda.get_device_name(0)
            except Exception:
                self._cuda_available = False

    def select_device(self, workload_size: int = 1) -> str:
        """Use CPU for small/sequential workloads; CUDA only when available and batch is large."""
        if self._cuda_available and workload_size >= 2048:
            return "cuda"
        return "cpu"

    def capabilities(self) -> Dict[str, Any]:
        return {
            "python": platform.python_version(),
            "cpuCores": os.cpu_count() or 1,
            "numpyVectorized": True,
            "scipyAvailable": True,
            "torchAvailable": self._torch_available,
            "cudaAvailable": self._cuda_available,
            "gpuName": self._gpu_name,
            "defaultDevice": "cpu",
        }


DEVICE_MANAGER = DeviceManager()
