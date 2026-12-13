"""Centralized, configurable balancing parameters for all Touchline simulation engines."""

from dataclasses import dataclass


@dataclass(frozen=True)
class BalancingConfig:
    # Player Development & Aging
    dev_base_weekly_prob: float = 0.045
    dev_max_weekly_prob: float = 0.36
    dev_peak_age_end: int = 24
    dev_decline_age_start: int = 31
    dev_decline_base_prob: float = 0.025
    dev_decline_max_prob: float = 0.28
    dev_professionalism_weight: float = 0.35

    # Intensity multipliers
    intensity_light_mult: float = 0.75
    intensity_medium_mult: float = 1.00
    intensity_heavy_mult: float = 1.28

    # Medical & Fatigue
    match_starter_drain_min: int = 12
    match_starter_drain_max: int = 24
    match_sub_drain_min: int = 4
    match_sub_drain_max: int = 10
    daily_condition_recovery: int = 6
    match_base_injury_risk: float = 0.008
    heavy_training_injury_risk_mult: float = 1.35

    # Valuation & Wages
    valuation_ovr_exponent: float = 4.2
    valuation_base_scalar: int = 2_500_000
    wage_ovr_exponent: float = 3.8
    wage_base_scalar: int = 12_000

    # Transfer Negotiations
    transfer_accept_ratio: float = 0.92
    transfer_counter_ratio: float = 0.75
    transfer_asking_markup: float = 1.12
    transfer_counter_markup: float = 1.05
    personal_terms_wage_ratio: float = 0.95

    # Morale & Board Confidence
    morale_win_delta: int = 3
    morale_draw_delta: int = 0
    morale_loss_delta: int = -3
    board_win_confidence_delta: int = 2
    board_draw_confidence_delta: int = 0
    board_loss_confidence_delta: int = -3
    board_initial_confidence: int = 70

    # Finances
    monthly_sponsor_base: int = 1_200_000
    monthly_sponsor_exponent: float = 2.2
    matchday_ticket_price: int = 42


BALANCING = BalancingConfig()
