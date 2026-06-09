"""
Comprehensive tests for BoundaryEnforcer.
Tests every boundary rule independently and in combination.
"""

import logging

import pytest
from datetime import datetime
from pathlib import Path

import pytz

from core.boundary_enforcer import (
    BoundaryEnforcer,
    TradingPhase,
    RejectionReason,
    IST,
)


@pytest.fixture
def enforcer():
    """Create a BoundaryEnforcer with default settings."""
    return BoundaryEnforcer()


@pytest.fixture
def enforcer_with_log(tmp_path):
    """Create a BoundaryEnforcer that logs to a temp file."""
    log_file = tmp_path / "violations.log"
    return BoundaryEnforcer(log_file=log_file), log_file


def make_ist(hour, minute, second=0):
    """Helper to create an IST datetime for a trading day."""
    return IST.localize(datetime(2026, 4, 2, hour, minute, second))


def valid_order(**overrides):
    """Create a valid order dict with all required fields. Override any field."""
    base = {
        "side": 1,
        "product_type": "INTRADAY",
        "order_cost": 1000.0,
        "available_balance": 100000.0,
        "trading_balance": 100000.0,
        "daily_pnl": 0.0,
        "current_positions": 0,
        "strategy": "LONG_CALL",
        "instrument": "NIFTY",
        "strike_oi": 5000,
        "is_exit": False,
        "now": make_ist(10, 30),  # Active trading hours
    }
    base.update(overrides)
    return base


# ═══════════════════════════════════════════════════════════════════
# TRADING PHASE DETECTION
# ═══════════════════════════════════════════════════════════════════

class TestTradingPhase:
    def test_pre_market(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(8, 0)) == TradingPhase.PRE_MARKET
        assert enforcer.get_trading_phase(make_ist(9, 14)) == TradingPhase.PRE_MARKET

    def test_standby(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(9, 15)) == TradingPhase.STANDBY
        assert enforcer.get_trading_phase(make_ist(9, 29)) == TradingPhase.STANDBY

    def test_active_trading(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(9, 30)) == TradingPhase.ACTIVE_TRADING
        assert enforcer.get_trading_phase(make_ist(12, 0)) == TradingPhase.ACTIVE_TRADING
        assert enforcer.get_trading_phase(make_ist(14, 29)) == TradingPhase.ACTIVE_TRADING

    def test_exit_only(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(14, 30)) == TradingPhase.EXIT_ONLY
        assert enforcer.get_trading_phase(make_ist(15, 0)) == TradingPhase.EXIT_ONLY
        assert enforcer.get_trading_phase(make_ist(15, 9)) == TradingPhase.EXIT_ONLY

    def test_squareoff(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(15, 10)) == TradingPhase.SQUAREOFF
        assert enforcer.get_trading_phase(make_ist(15, 14)) == TradingPhase.SQUAREOFF

    def test_locked(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(15, 15)) == TradingPhase.LOCKED
        assert enforcer.get_trading_phase(make_ist(16, 0)) == TradingPhase.LOCKED
        assert enforcer.get_trading_phase(make_ist(23, 59)) == TradingPhase.LOCKED


# ═══════════════════════════════════════════════════════════════════
# BOUNDARY 1: TRADING HOURS GATE
# ═══════════════════════════════════════════════════════════════════

class TestTradingHours:
    def test_pre_market_rejected(self, enforcer):
        r = enforcer.validate_trading_hours(now=make_ist(8, 0))
        assert r == RejectionReason.OUTSIDE_TRADING_HOURS

    def test_observation_window_rejected(self, enforcer):
        r = enforcer.validate_trading_hours(now=make_ist(9, 20))
        assert r == RejectionReason.OBSERVATION_WINDOW

    def test_active_trading_allowed(self, enforcer):
        assert enforcer.validate_trading_hours(now=make_ist(10, 0)) is None

    def test_exit_only_blocks_new_entry(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=False, now=make_ist(14, 45))
        assert r == RejectionReason.EXIT_ONLY_MODE

    def test_exit_only_allows_exits(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=True, now=make_ist(14, 45))
        assert r is None

    def test_squareoff_blocks_new_entry(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=False, now=make_ist(15, 11))
        assert r == RejectionReason.SQUAREOFF_PERIOD

    def test_squareoff_allows_exits(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=True, now=make_ist(15, 11))
        assert r is None

    def test_locked_blocks_everything(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=True, now=make_ist(15, 20))
        assert r == RejectionReason.SYSTEM_LOCKED

    def test_locked_blocks_entry(self, enforcer):
        r = enforcer.validate_trading_hours(is_exit=False, now=make_ist(15, 20))
        assert r == RejectionReason.SYSTEM_LOCKED


# ═══════════════════════════════════════════════════════════════════
# BOUNDARY 2: BUY OPTIONS ONLY
# ═══════════════════════════════════════════════════════════════════

class TestOrderSide:
    def test_buy_allowed(self, enforcer):
        assert enforcer.validate_order_side(1) is None

    def test_sell_blocked(self, enforcer):
        assert enforcer.validate_order_side(-1) == RejectionReason.SELL_ORDER_BLOCKED

    def test_zero_side_blocked(self, enforcer):
        assert enforcer.validate_order_side(0) == RejectionReason.SELL_ORDER_BLOCKED

    def test_arbitrary_side_blocked(self, enforcer):
        assert enforcer.validate_order_side(2) == RejectionReason.SELL_ORDER_BLOCKED


# ═══════════════════════════════════════════════════════════════════
# BOUNDARY 1 (continued): PRODUCT TYPE — INTRADAY ONLY
# ═══════════════════════════════════════════════════════════════════

class TestProductType:
    def test_intraday_allowed(self, enforcer):
        assert enforcer.validate_product_type("INTRADAY") is None

    def test_intraday_case_insensitive(self, enforcer):
        assert enforcer.validate_product_type("intraday") is None

    def test_cnc_blocked(self, enforcer):
        assert enforcer.validate_product_type("CNC") == RejectionReason.INVALID_PRODUCT_TYPE

    def test_nrml_blocked(self, enforcer):
        assert enforcer.validate_product_type("NRML") == RejectionReason.INVALID_PRODUCT_TYPE

    def test_margin_blocked(self, enforcer):
        assert enforcer.validate_product_type("MARGIN") == RejectionReason.INVALID_PRODUCT_TYPE

    def test_random_type_blocked(self, enforcer):
        assert enforcer.validate_product_type("DELIVERY") == RejectionReason.INVALID_PRODUCT_TYPE


# ═══════════════════════════════════════════════════════════════════
# BOUNDARY 3: BALANCE & RISK CHECKS
# ═══════════════════════════════════════════════════════════════════

class TestBalance:
    def test_sufficient_balance(self, enforcer):
        assert enforcer.validate_balance(1000, 50000) is None

    def test_exact_balance(self, enforcer):
        assert enforcer.validate_balance(50000, 50000) is None

    def test_insufficient_balance(self, enforcer):
        assert enforcer.validate_balance(50001, 50000) == RejectionReason.INSUFFICIENT_BALANCE


class TestRiskPerTrade:
    def test_within_risk_limit(self, enforcer):
        # 5% of 100000 = 5000; well within 10% limit
        assert enforcer.validate_risk_per_trade(5000, 100000) is None

    def test_at_risk_limit(self, enforcer):
        # Exactly 10%
        assert enforcer.validate_risk_per_trade(10000, 100000) is None

    def test_exceeds_risk_limit(self, enforcer):
        # 10.1% > 10%
        assert enforcer.validate_risk_per_trade(10100, 100000) == RejectionReason.INSUFFICIENT_BALANCE

    def test_zero_balance(self, enforcer):
        assert enforcer.validate_risk_per_trade(100, 0) == RejectionReason.INSUFFICIENT_BALANCE


class TestDailyLossLimit:
    def test_no_loss(self, enforcer):
        assert enforcer.validate_daily_loss(0, 100000) is None

    def test_profit(self, enforcer):
        assert enforcer.validate_daily_loss(5000, 100000) is None

    def test_within_limit(self, enforcer):
        # 10% loss < 15% limit
        assert enforcer.validate_daily_loss(-10000, 100000) is None

    def test_at_limit(self, enforcer):
        # Exactly 15% loss
        assert enforcer.validate_daily_loss(-15000, 100000) == RejectionReason.DAILY_LOSS_LIMIT

    def test_exceeds_limit(self, enforcer):
        # 20% loss > 15%
        assert enforcer.validate_daily_loss(-20000, 100000) == RejectionReason.DAILY_LOSS_LIMIT


# ═══════════════════════════════════════════════════════════════════
# POSITION LIMITS
# ═══════════════════════════════════════════════════════════════════

class TestOpenPositions:
    def test_no_positions(self, enforcer):
        assert enforcer.validate_open_positions(0) is None

    def test_one_position(self, enforcer):
        assert enforcer.validate_open_positions(1) is None

    def test_two_positions(self, enforcer):
        assert enforcer.validate_open_positions(2) is None

    def test_at_limit(self, enforcer):
        # Default max_open_positions = 3
        assert enforcer.validate_open_positions(3) == RejectionReason.MAX_POSITIONS_REACHED

    def test_over_limit(self, enforcer):
        assert enforcer.validate_open_positions(5) == RejectionReason.MAX_POSITIONS_REACHED


# ═══════════════════════════════════════════════════════════════════
# STRATEGY & INSTRUMENT VALIDATION
# ═══════════════════════════════════════════════════════════════════

class TestStrategy:
    @pytest.mark.parametrize("strategy", [
        "LONG_CALL", "LONG_PUT", "LONG_STRADDLE", "LONG_STRANGLE",
        "BULL_PUT_SPREAD", "BEAR_CALL_SPREAD", "NO_TRADE",
    ])
    def test_allowed_strategies(self, enforcer, strategy):
        assert enforcer.validate_strategy(strategy) is None

    def test_sell_strategy_blocked(self, enforcer):
        assert enforcer.validate_strategy("SHORT_STRADDLE") == RejectionReason.INVALID_STRATEGY

    def test_iron_condor_blocked(self, enforcer):
        assert enforcer.validate_strategy("IRON_CONDOR") == RejectionReason.INVALID_STRATEGY

    def test_empty_strategy_blocked(self, enforcer):
        assert enforcer.validate_strategy("") == RejectionReason.INVALID_STRATEGY


class TestInstrument:
    def test_nifty_allowed(self, enforcer):
        assert enforcer.validate_instrument("NIFTY") is None

    def test_banknifty_allowed(self, enforcer):
        assert enforcer.validate_instrument("BANKNIFTY") is None

    def test_other_blocked(self, enforcer):
        assert enforcer.validate_instrument("FINNIFTY") == RejectionReason.INVALID_INSTRUMENT


class TestStrikeLiquidity:
    def test_sufficient_oi(self, enforcer):
        assert enforcer.validate_strike_liquidity(5000) is None

    def test_at_threshold(self, enforcer):
        assert enforcer.validate_strike_liquidity(500) is None

    def test_below_threshold(self, enforcer):
        assert enforcer.validate_strike_liquidity(499) == RejectionReason.LOW_LIQUIDITY

    def test_zero_oi(self, enforcer):
        assert enforcer.validate_strike_liquidity(0) == RejectionReason.LOW_LIQUIDITY


# ═══════════════════════════════════════════════════════════════════
# MASTER VALIDATION (validate_order)
# ═══════════════════════════════════════════════════════════════════

class TestValidateOrder:
    def test_valid_order_passes(self, enforcer):
        """A fully valid order should return None (no rejection)."""
        assert enforcer.validate_order(valid_order()) is None

    def test_sell_order_rejected(self, enforcer):
        result = enforcer.validate_order(valid_order(side=-1))
        assert result == RejectionReason.SELL_ORDER_BLOCKED

    def test_cnc_order_rejected(self, enforcer):
        result = enforcer.validate_order(valid_order(product_type="CNC"))
        assert result == RejectionReason.INVALID_PRODUCT_TYPE

    def test_pre_market_order_rejected(self, enforcer):
        result = enforcer.validate_order(valid_order(now=make_ist(8, 0)))
        assert result == RejectionReason.OUTSIDE_TRADING_HOURS

    def test_locked_order_rejected(self, enforcer):
        result = enforcer.validate_order(valid_order(now=make_ist(16, 0)))
        assert result == RejectionReason.SYSTEM_LOCKED

    def test_exit_during_exit_only_allowed(self, enforcer):
        order = valid_order(is_exit=True, now=make_ist(14, 45))
        assert enforcer.validate_order(order) is None

    def test_entry_during_exit_only_rejected(self, enforcer):
        order = valid_order(is_exit=False, now=make_ist(14, 45))
        assert enforcer.validate_order(order) == RejectionReason.EXIT_ONLY_MODE

    def test_exit_skips_entry_validations(self, enforcer):
        """Exit orders should bypass side/strategy/balance checks."""
        order = valid_order(
            is_exit=True,
            side=-1,  # Normally blocked
            strategy="UNKNOWN",  # Normally blocked
            order_cost=999999,  # Normally blocked
            now=make_ist(10, 30),
        )
        assert enforcer.validate_order(order) is None

    def test_daily_loss_stops_trading(self, enforcer):
        order = valid_order(daily_pnl=-16000, trading_balance=100000)
        assert enforcer.validate_order(order) == RejectionReason.DAILY_LOSS_LIMIT

    def test_max_positions_blocks_entry(self, enforcer):
        order = valid_order(current_positions=3)
        assert enforcer.validate_order(order) == RejectionReason.MAX_POSITIONS_REACHED

    def test_insufficient_balance_blocks(self, enforcer):
        order = valid_order(order_cost=60000, available_balance=50000)
        assert enforcer.validate_order(order) == RejectionReason.INSUFFICIENT_BALANCE

    def test_risk_per_trade_blocks(self, enforcer):
        # 11% > 10% limit
        order = valid_order(order_cost=11000, trading_balance=100000)
        assert enforcer.validate_order(order) == RejectionReason.INSUFFICIENT_BALANCE

    def test_low_oi_blocks(self, enforcer):
        order = valid_order(strike_oi=100)
        assert enforcer.validate_order(order) == RejectionReason.LOW_LIQUIDITY

    def test_invalid_strategy_blocks(self, enforcer):
        order = valid_order(strategy="IRON_CONDOR")
        assert enforcer.validate_order(order) == RejectionReason.INVALID_STRATEGY

    def test_invalid_instrument_blocks(self, enforcer):
        order = valid_order(instrument="SENSEX")
        assert enforcer.validate_order(order) == RejectionReason.INVALID_INSTRUMENT


# ═══════════════════════════════════════════════════════════════════
# VIOLATION LOGGING
# ═══════════════════════════════════════════════════════════════════

class TestViolationLogging:
    def test_violations_are_logged(self, enforcer_with_log):
        enforcer, log_file = enforcer_with_log
        order = valid_order(side=-1)
        enforcer.validate_order(order)
        content = log_file.read_text()
        assert "SELL options not allowed" in content

    def test_multiple_violations_logged(self, tmp_path):
        log_file = tmp_path / "multi_violations.log"
        # Clear any existing handlers on the shared logger name
        vlog = logging.getLogger("boundary_violations")
        vlog.handlers.clear()
        enforcer = BoundaryEnforcer(log_file=log_file)
        enforcer.validate_order(valid_order(side=-1))
        enforcer.validate_order(valid_order(now=make_ist(8, 0)))
        content = log_file.read_text()
        assert "SELL options not allowed" in content
        assert "outside trading hours" in content


# ═══════════════════════════════════════════════════════════════════
# EDGE CASES
# ═══════════════════════════════════════════════════════════════════

class TestEdgeCases:
    def test_boundary_time_9_15_is_standby(self, enforcer):
        """Exactly 9:15 is standby (observation), not active."""
        assert enforcer.get_trading_phase(make_ist(9, 15)) == TradingPhase.STANDBY

    def test_boundary_time_9_30_is_active(self, enforcer):
        """Exactly 9:30 starts active trading."""
        assert enforcer.get_trading_phase(make_ist(9, 30)) == TradingPhase.ACTIVE_TRADING

    def test_boundary_time_14_30_is_exit_only(self, enforcer):
        """Exactly 14:30 starts exit-only mode."""
        assert enforcer.get_trading_phase(make_ist(14, 30)) == TradingPhase.EXIT_ONLY

    def test_boundary_time_15_10_is_squareoff(self, enforcer):
        """Exactly 15:10 starts square-off."""
        assert enforcer.get_trading_phase(make_ist(15, 10)) == TradingPhase.SQUAREOFF

    def test_boundary_time_15_15_is_locked(self, enforcer):
        """Exactly 15:15 is locked."""
        assert enforcer.get_trading_phase(make_ist(15, 15)) == TradingPhase.LOCKED

    def test_midnight_is_pre_market(self, enforcer):
        assert enforcer.get_trading_phase(make_ist(0, 0)) == TradingPhase.PRE_MARKET

    def test_no_trade_strategy_passes_validation(self, enforcer):
        """NO_TRADE is a valid strategy but should never result in an order."""
        assert enforcer.validate_strategy("NO_TRADE") is None

    def test_custom_risk_limits(self):
        """Custom risk parameters should override defaults."""
        e = BoundaryEnforcer(max_risk_per_trade=0.01, daily_loss_limit=0.03, max_open_positions=1)
        # 1.5% > 1% custom limit
        assert e.validate_risk_per_trade(1500, 100000) == RejectionReason.INSUFFICIENT_BALANCE
        # 4% > 3% custom limit
        assert e.validate_daily_loss(-4000, 100000) == RejectionReason.DAILY_LOSS_LIMIT
        # 1 position = at custom limit
        assert e.validate_open_positions(1) == RejectionReason.MAX_POSITIONS_REACHED


# ═══════════════════════════════════════════════════════════════════
# CREDIT SPREAD VALIDATION
# ═══════════════════════════════════════════════════════════════════

class TestCreditSpreadOrderSide:
    """SELL is allowed ONLY for spread strategies with paired BUY leg."""

    def test_sell_allowed_for_bull_put_spread(self, enforcer):
        assert enforcer.validate_order_side(-1, "BULL_PUT_SPREAD") is None

    def test_sell_allowed_for_bear_call_spread(self, enforcer):
        assert enforcer.validate_order_side(-1, "BEAR_CALL_SPREAD") is None

    def test_sell_blocked_for_long_call(self, enforcer):
        assert enforcer.validate_order_side(-1, "LONG_CALL") == RejectionReason.SELL_ORDER_BLOCKED

    def test_sell_blocked_for_long_put(self, enforcer):
        assert enforcer.validate_order_side(-1, "LONG_PUT") == RejectionReason.SELL_ORDER_BLOCKED

    def test_sell_blocked_naked(self, enforcer):
        assert enforcer.validate_order_side(-1, "") == RejectionReason.SELL_ORDER_BLOCKED

    def test_buy_allowed_for_spread(self, enforcer):
        assert enforcer.validate_order_side(1, "BULL_PUT_SPREAD") is None


class TestSpreadLegValidation:
    """Credit spread must have both legs with correct strike ordering."""

    def test_valid_bull_put_spread(self, enforcer):
        order = {"strategy": "BULL_PUT_SPREAD", "strike_sell": 24000, "strike_buy": 23900}
        assert enforcer.validate_spread_legs(order) is None

    def test_valid_bear_call_spread(self, enforcer):
        order = {"strategy": "BEAR_CALL_SPREAD", "strike_sell": 24500, "strike_buy": 24600}
        assert enforcer.validate_spread_legs(order) is None

    def test_bull_put_missing_buy_leg(self, enforcer):
        order = {"strategy": "BULL_PUT_SPREAD", "strike_sell": 24000}
        assert enforcer.validate_spread_legs(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_bear_call_missing_sell_leg(self, enforcer):
        order = {"strategy": "BEAR_CALL_SPREAD", "strike_buy": 24600}
        assert enforcer.validate_spread_legs(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_bull_put_same_strikes(self, enforcer):
        order = {"strategy": "BULL_PUT_SPREAD", "strike_sell": 24000, "strike_buy": 24000}
        assert enforcer.validate_spread_legs(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_bull_put_wrong_ordering(self, enforcer):
        # Buy strike must be BELOW sell strike for BULL_PUT_SPREAD
        order = {"strategy": "BULL_PUT_SPREAD", "strike_sell": 23900, "strike_buy": 24000}
        assert enforcer.validate_spread_legs(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_bear_call_wrong_ordering(self, enforcer):
        # Buy strike must be ABOVE sell strike for BEAR_CALL_SPREAD
        order = {"strategy": "BEAR_CALL_SPREAD", "strike_sell": 24600, "strike_buy": 24500}
        assert enforcer.validate_spread_legs(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_non_spread_strategy_skips_validation(self, enforcer):
        order = {"strategy": "LONG_CALL"}
        assert enforcer.validate_spread_legs(order) is None


class TestCreditSpreadMasterValidation:
    """Credit spreads through full validate_order pipeline."""

    def test_valid_bull_put_spread_order(self, enforcer):
        order = valid_order(
            side=-1,
            strategy="BULL_PUT_SPREAD",
            strike_sell=24000,
            strike_buy=23900,
        )
        assert enforcer.validate_order(order) is None

    def test_valid_bear_call_spread_order(self, enforcer):
        order = valid_order(
            side=-1,
            strategy="BEAR_CALL_SPREAD",
            strike_sell=24500,
            strike_buy=24600,
        )
        assert enforcer.validate_order(order) is None

    def test_naked_sell_still_blocked(self, enforcer):
        """SELL without spread strategy is always blocked."""
        order = valid_order(side=-1, strategy="LONG_CALL")
        assert enforcer.validate_order(order) == RejectionReason.SELL_ORDER_BLOCKED

    def test_spread_missing_leg_blocked(self, enforcer):
        order = valid_order(
            side=-1,
            strategy="BULL_PUT_SPREAD",
            # Missing strike_buy
            strike_sell=24000,
        )
        assert enforcer.validate_order(order) == RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

    def test_spread_buy_leg_passes_all_checks(self, enforcer):
        """BUY leg of a spread passes normally."""
        order = valid_order(
            side=1,
            strategy="BULL_PUT_SPREAD",
            strike_sell=24000,
            strike_buy=23900,
        )
        assert enforcer.validate_order(order) is None


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
