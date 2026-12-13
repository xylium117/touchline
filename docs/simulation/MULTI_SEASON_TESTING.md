# Touchline — Multi-Season Simulation Testing & Invariants

## Headless Runner (`server/benchmarks/multi_season_runner.py`)
Runs `SimulationOrchestrator` across `N` complete 365-day seasons using the real SQLite career schema, AI clubs, AI managers, transfer installments, aging/retirements, youth intake, and competition rollover.

```bash
python server/benchmarks/multi_season_runner.py --seasons 2 --seed 2026
```

## Enforced World Invariants (`server/core/invariants.py`)
1. **Retired Players**: `retired = 1 AND club_id IS NOT NULL` count must be `0`.
2. **Standings Math**: `played == won + drawn + lost` and `points == won * 3 + drawn` for every `league_standings` row.
3. **Financial Ledger Reconciliation**: `clubs.balance == SUM(financial_transactions.amount)` for every club.
4. **Manager Exclusivity**: No manager holds >1 active club contract simultaneously.
5. **Idempotent Ticks**: No duplicate `simulation_ticks` keys.
