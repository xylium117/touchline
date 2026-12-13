# Touchline — Performance & Compute Acceleration

## Hardware & Backend Detection (`server/engines/compute.py`)
`ComputeBackend` detects `numpy`, `numba`, `torch`, and `torch.cuda.is_available()` at startup and selects the optimal backend with automatic CPU fallback (`numpy_cpu`).

## Observed Benchmark Results (`server/benchmarks/run_benchmarks.py`)
- **Active Backend**: `numpy_cpu` (`numpy: True`, `numba: False`, `torch: False`, `cuda: False`)
- **Vectorized Monte Carlo (100 fixtures x 1,000 runs = 100,000 sims)**: `27.0 ms`
- **Career Bootstrap (SQLite + CSV/JSON datasets)**: `1,262.90 ms`
- **Weekly Player Development Tick (All Active Players)**: `138.31 ms`
- **30-Day World Calendar Advance**: `1,430.10 ms`
