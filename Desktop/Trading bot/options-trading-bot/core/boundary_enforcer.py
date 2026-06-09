"""
BoundaryEnforcer — The safety layer that wraps every order.

Every single order request passes through this class before reaching the broker API.
If any check fails, the order is silently rejected and logged.

BOUNDARIES ENFORCED:
1. Intraday Only — MIS product type, no overnight positions
2. Buy Options Only — SELL orders blocked UNLESS part of a credit spread (paired with BUY)
3. No Fund Addition — No fund transfer API calls, check balance before order
4. Trading Hours Gate — Time-based order gating with multiple phases
"""

import logging
from datetime import datetime, time
from enum import Enum
from pathlib import Path
from typing import Optional

import pytz

IST = pytz.timezone("Asia/Kolkata")

logger = logging.getLogger("boundary_enforcer")


class TradingPhase(Enum):
    PRE_MARKET = "PRE_MARKET"           # Before 9:15 — no activity
    STANDBY = "STANDBY"                 # 9:15-9:30 — observation only
    ACTIVE_TRADING = "ACTIVE_TRADING"   # 9:30-14:30 — full trading
    EXIT_ONLY = "EXIT_ONLY"             # 14:30-15:10 — close positions only
    SQUAREOFF = "SQUAREOFF"             # 15:10-15:15 — forced square-off
    LOCKED = "LOCKED"                   # After 15:15 — all functions disabled


class RejectionReason(Enum):
    OUTSIDE_TRADING_HOURS = "Order rejected: outside trading hours"
    OBSERVATION_WINDOW = "Order rejected: observation window (9:15-9:30), no trades allowed"
    EXIT_ONLY_MODE = "Order rejected: exit-only mode, no new entries after 14:30"
    SYSTEM_LOCKED = "Order rejected: system locked after 15:15"
    SELL_ORDER_BLOCKED = "Order rejected: SELL options not allowed (naked sell blocked)"
    SPREAD_MISSING_PROTECTIVE_LEG = "Order rejected: credit spread SELL leg requires paired BUY leg"
    INVALID_PRODUCT_TYPE = "Order rejected: only INTRADAY (MIS) product type allowed"
    INSUFFICIENT_BALANCE = "Order rejected: insufficient balance (no fund addition allowed)"
    DAILY_LOSS_LIMIT = "Order rejected: daily loss limit exceeded"
    MAX_POSITIONS_REACHED = "Order rejected: maximum open positions reached"
    INVALID_STRATEGY = "Order rejected: strategy not in allowed list"
    INVALID_INSTRUMENT = "Order rejected: instrument not allowed"
    LOW_LIQUIDITY = "Order rejected: strike OI below minimum threshold"
    SQUAREOFF_PERIOD = "Order rejected: in square-off period, only forced exits allowed"


class BoundaryEnforcer:
    """
    Validates every order against hard-coded trading boundaries.
    Must be instantiated and called before any order reaches the broker.
    """

    # Strategies where a SELL leg is permitted (always paired with BUY)
    SPREAD_STRATEGIES = ["BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"]

    def __init__(
        self,
        max_risk_per_trade: float = 0.30,  # 30% per trade for options
        daily_loss_limit: float = 0.15,
        max_open_positions: int = 3,
        min_oi_threshold: int = 500,
        allowed_strategies: Optional[list] = None,
        allowed_instruments: Optional[list] = None,
        allowed_product_type: str = "INTRADAY",
        blocked_product_types: Optional[list] = None,
        log_file: Optional[Path] = None,
    ):
        self.max_risk_per_trade = max_risk_per_trade
        self.daily_loss_limit = daily_loss_limit
        self.max_open_positions = max_open_positions
        self.min_oi_threshold = min_oi_threshold
        self.allowed_strategies = allowed_strategies or [
            "LONG_CALL", "LONG_PUT", "LONG_STRADDLE", "LONG_STRANGLE",
            "BULL_PUT_SPREAD", "BEAR_CALL_SPREAD", "NO_TRADE"
        ]
        self.allowed_instruments = allowed_instruments or ["NIFTY", "BANKNIFTY"]
        self.allowed_product_type = allowed_product_type
        self.blocked_product_types = blocked_product_types or ["CNC", "NRML", "MARGIN"]

        self._setup_violation_logger(log_file)

    def _setup_violation_logger(self, log_file: Optional[Path]):
        """Set up a dedicated file logger for boundary violations."""
        self._violation_logger = logging.getLogger("boundary_violations")
        self._violation_logger.setLevel(logging.WARNING)
        if log_file and not self._violation_logger.handlers:
            log_file.parent.mkdir(parents=True, exist_ok=True)
            handler = logging.FileHandler(str(log_file))
            handler.setFormatter(
                logging.Formatter("%(asctime)s | %(levelname)s | %(message)s")
            )
            self._violation_logger.addHandler(handler)

    # ─── Time Utilities ──────────────────────────────────────────

    def get_current_ist(self) -> datetime:
        """Get current time in IST. Separated for easy mocking in tests."""
        return datetime.now(IST)

    def get_trading_phase(self, now: Optional[datetime] = None) -> TradingPhase:
        """Determine the current trading phase based on IST time."""
        if now is None:
            now = self.get_current_ist()

        t = now.time()

        if t < time(9, 15):
            return TradingPhase.PRE_MARKET
        elif t < time(9, 30):
            return TradingPhase.STANDBY
        elif t < time(14, 30):
            return TradingPhase.ACTIVE_TRADING
        elif t < time(15, 10):
            return TradingPhase.EXIT_ONLY
        elif t < time(16, 0):
            return TradingPhase.SQUAREOFF
        else:
            return TradingPhase.LOCKED

    # ─── Validation Methods ──────────────────────────────────────

    def validate_trading_hours(self, is_exit: bool = False, now: Optional[datetime] = None) -> Optional[RejectionReason]:
        """
        Check if the current time allows order placement.

        Args:
            is_exit: True if this is a position exit / square-off order
            now: Optional datetime for testing
        """
        phase = self.get_trading_phase(now)

        if phase == TradingPhase.PRE_MARKET:
            return RejectionReason.OUTSIDE_TRADING_HOURS

        if phase == TradingPhase.STANDBY:
            return RejectionReason.OBSERVATION_WINDOW

        if phase == TradingPhase.ACTIVE_TRADING:
            return None  # All orders allowed

        if phase == TradingPhase.EXIT_ONLY:
            if is_exit:
                return None
            return RejectionReason.EXIT_ONLY_MODE

        if phase == TradingPhase.SQUAREOFF:
            if is_exit:
                return None
            return RejectionReason.SQUAREOFF_PERIOD

        # LOCKED — still allow exits (squareoff must always work)
        if is_exit:
            return None
        return RejectionReason.SYSTEM_LOCKED

    def validate_order_side(self, side: int, strategy: str = "") -> Optional[RejectionReason]:
        """
        Ensure only BUY orders are allowed, UNLESS the order is part of a credit spread.

        Args:
            side: 1 = BUY, -1 = SELL
            strategy: strategy name — SELL allowed only for SPREAD_STRATEGIES
        """
        if side == 1:
            return None  # BUY always allowed

        # SELL is only allowed for credit spread strategies
        if strategy in self.SPREAD_STRATEGIES:
            return None  # SELL permitted as part of spread

        return RejectionReason.SELL_ORDER_BLOCKED

    def validate_spread_legs(self, order: dict) -> Optional[RejectionReason]:
        """
        For credit spread strategies, validate that both legs are present.
        A naked SELL is NEVER allowed — must have a protective BUY leg.

        Expected order keys for spreads:
            strike_sell: int (strike being sold)
            strike_buy: int (protective strike being bought)
            strategy: str (BULL_PUT_SPREAD or BEAR_CALL_SPREAD)
        """
        strategy = order.get("strategy", "")
        if strategy not in self.SPREAD_STRATEGIES:
            return None  # Not a spread, skip

        strike_sell = order.get("strike_sell")
        strike_buy = order.get("strike_buy")

        if not strike_sell or not strike_buy:
            return RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

        if strike_sell == strike_buy:
            return RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

        # BULL_PUT_SPREAD: Sell higher PE, Buy lower PE
        if strategy == "BULL_PUT_SPREAD" and strike_buy >= strike_sell:
            return RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

        # BEAR_CALL_SPREAD: Sell lower CE, Buy higher CE
        if strategy == "BEAR_CALL_SPREAD" and strike_buy <= strike_sell:
            return RejectionReason.SPREAD_MISSING_PROTECTIVE_LEG

        return None

    def validate_product_type(self, product_type: str) -> Optional[RejectionReason]:
        """
        Ensure only INTRADAY (MIS) product type is used.

        Args:
            product_type: "INTRADAY", "CNC", "NRML", etc.
        """
        product_upper = product_type.upper()
        if product_upper != self.allowed_product_type and product_upper in self.blocked_product_types:
            return RejectionReason.INVALID_PRODUCT_TYPE
        if product_upper != self.allowed_product_type:
            return RejectionReason.INVALID_PRODUCT_TYPE
        return None

    def validate_balance(
        self, order_cost: float, available_balance: float
    ) -> Optional[RejectionReason]:
        """
        Check if there is sufficient balance for the order.
        No fund addition — trade within existing balance only.
        """
        if order_cost > available_balance:
            return RejectionReason.INSUFFICIENT_BALANCE
        return None

    def validate_risk_per_trade(
        self, order_cost: float, trading_balance: float
    ) -> Optional[RejectionReason]:
        """Check that the order doesn't exceed max risk per trade (2% of balance)."""
        if trading_balance <= 0:
            return RejectionReason.INSUFFICIENT_BALANCE
        risk_pct = order_cost / trading_balance
        if risk_pct > self.max_risk_per_trade:
            return RejectionReason.INSUFFICIENT_BALANCE
        return None

    def validate_daily_loss(
        self, daily_pnl: float, trading_balance: float
    ) -> Optional[RejectionReason]:
        """Check if daily loss limit has been breached."""
        if trading_balance <= 0:
            return RejectionReason.DAILY_LOSS_LIMIT
        loss_pct = abs(daily_pnl) / trading_balance if daily_pnl < 0 else 0
        if loss_pct >= self.daily_loss_limit:
            return RejectionReason.DAILY_LOSS_LIMIT
        return None

    def validate_open_positions(self, current_positions: int) -> Optional[RejectionReason]:
        """Check if maximum open positions limit is reached."""
        if current_positions >= self.max_open_positions:
            return RejectionReason.MAX_POSITIONS_REACHED
        return None

    def validate_strategy(self, strategy: str) -> Optional[RejectionReason]:
        """Ensure the strategy is in the allowed list."""
        if strategy not in self.allowed_strategies:
            return RejectionReason.INVALID_STRATEGY
        return None

    def validate_instrument(self, instrument: str) -> Optional[RejectionReason]:
        """Ensure the instrument is allowed."""
        if instrument not in self.allowed_instruments:
            return RejectionReason.INVALID_INSTRUMENT
        return None

    def validate_strike_liquidity(self, strike_oi: int) -> Optional[RejectionReason]:
        """Ensure the selected strike has sufficient OI (liquidity)."""
        if strike_oi < self.min_oi_threshold:
            return RejectionReason.LOW_LIQUIDITY
        return None

    # ─── Master Validation ───────────────────────────────────────

    def validate_order(self, order: dict) -> Optional[RejectionReason]:
        """
        Run ALL boundary checks on an order. Returns None if valid,
        or the first RejectionReason encountered.

        Expected order dict keys:
            side: int (1=BUY, -1=SELL)
            product_type: str ("INTRADAY")
            order_cost: float (total premium cost)
            available_balance: float
            trading_balance: float (starting day balance)
            daily_pnl: float (today's cumulative P&L)
            current_positions: int (number of open positions)
            strategy: str
            instrument: str
            strike_oi: int (OI at selected strike)
            is_exit: bool (True if closing a position)
            now: Optional[datetime] (for testing)
        """
        is_exit = order.get("is_exit", False)
        now = order.get("now")

        # 1. Trading hours check
        rejection = self.validate_trading_hours(is_exit=is_exit, now=now)
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # For exit orders, skip entry-only validations
        if is_exit:
            return None

        # 2. Order side — BUY only (SELL allowed for credit spreads)
        rejection = self.validate_order_side(order.get("side", 0), order.get("strategy", ""))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 2b. Credit spread leg validation
        rejection = self.validate_spread_legs(order)
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 3. Product type — INTRADAY only
        rejection = self.validate_product_type(order.get("product_type", ""))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 4. Strategy validation
        rejection = self.validate_strategy(order.get("strategy", ""))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 5. Instrument validation
        rejection = self.validate_instrument(order.get("instrument", ""))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 6. Daily loss limit
        rejection = self.validate_daily_loss(
            order.get("daily_pnl", 0), order.get("trading_balance", 0)
        )
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 7. Max open positions
        rejection = self.validate_open_positions(order.get("current_positions", 0))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 8. Risk per trade
        rejection = self.validate_risk_per_trade(
            order.get("order_cost", 0), order.get("trading_balance", 0)
        )
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 9. Balance check
        rejection = self.validate_balance(
            order.get("order_cost", 0), order.get("available_balance", 0)
        )
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        # 10. Strike liquidity
        rejection = self.validate_strike_liquidity(order.get("strike_oi", 0))
        if rejection:
            self._log_violation(rejection, order)
            return rejection

        return None

    # ─── Logging ─────────────────────────────────────────────────

    def _log_violation(self, reason: RejectionReason, order: dict):
        """Log every boundary violation with full context."""
        now = order.get("now") or self.get_current_ist()
        msg = (
            f"{reason.value} | "
            f"time={now.strftime('%H:%M:%S')} | "
            f"phase={self.get_trading_phase(now).value} | "
            f"side={order.get('side')} | "
            f"product={order.get('product_type')} | "
            f"strategy={order.get('strategy')} | "
            f"instrument={order.get('instrument')} | "
            f"cost={order.get('order_cost')} | "
            f"balance={order.get('available_balance')}"
        )
        self._violation_logger.warning(msg)
        logger.warning(msg)
