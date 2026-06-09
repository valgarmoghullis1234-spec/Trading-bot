"""
Risk Manager — Position sizing, stop-loss monitoring, daily loss limit.

Runs as a monitoring loop that checks open positions against SL/TP
and enforces the daily loss limit. Triggers exits via OrderManager.
"""

import logging
import threading
import time
from datetime import datetime
from typing import Optional, Callable

import pytz

from config import (
    MAX_RISK_PER_TRADE,
    DAILY_LOSS_LIMIT,
    STOP_LOSS_PREMIUM_PCT,
    PROFIT_TARGET_PCT,
    CREDIT_SPREAD_NET_SL_PCT,
    CREDIT_SPREAD_NET_TP_PCT,
    DEBIT_SPREAD_NET_SL_PCT,
    DEBIT_SPREAD_NET_TP_PCT,
    MAX_OPEN_POSITIONS,
    NIFTY_LOT_SIZE,
    BANKNIFTY_LOT_SIZE,
    DAILY_LOSS_CIRCUIT_BREAKER_PCT,
)

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("risk_manager")


class RiskManager:
    """
    Monitors risk in real-time:
    - Position sizing based on 2% risk rule
    - Stop-loss at 50% premium loss
    - Profit target at 40% gain
    - Daily loss limit at 5% of starting balance
    """

    def __init__(
        self,
        position_tracker,
        market_data,
        exit_callback: Optional[Callable] = None,
        max_risk_per_trade: float = MAX_RISK_PER_TRADE,
        daily_loss_limit: float = DAILY_LOSS_LIMIT,
        stop_loss_pct: float = STOP_LOSS_PREMIUM_PCT,
        profit_target_pct: float = PROFIT_TARGET_PCT,
        max_open_positions: int = MAX_OPEN_POSITIONS,
        check_interval: float = 5.0,
    ):
        """
        Args:
            position_tracker: PositionTracker instance
            market_data: MarketData instance (for live quotes)
            exit_callback: Callable(trade_id, reason) to trigger exit orders
            check_interval: Seconds between monitoring checks
        """
        self.tracker = position_tracker
        self.market_data = market_data
        self.exit_callback = exit_callback
        self.max_risk_per_trade = max_risk_per_trade
        self.daily_loss_limit = daily_loss_limit
        self.stop_loss_pct = stop_loss_pct
        self.profit_target_pct = profit_target_pct
        self.max_open_positions = max_open_positions
        self.check_interval = check_interval

        self._running = False
        self._monitor_thread: Optional[threading.Thread] = None
        self._daily_loss_breached = False
        self._circuit_breaker_active = False

    # ─── Position Sizing ────────────────────────────────────────

    def calculate_quantity(
        self,
        instrument: str,
        entry_premium: float,
        available_balance: float,
        trading_balance: float,
        strategy: str = "LONG_CALL",
    ) -> int:
        """
        Calculate safe number of lots based on risk limits.

        Args:
            instrument: "NIFTY" or "BANKNIFTY"
            entry_premium: Expected entry premium per share
            available_balance: Current available balance
            trading_balance: Day's starting balance (for risk %)
            strategy: Strategy name (straddle/strangle need 2x cost)

        Returns:
            Number of lots (0 if cannot trade)
        """
        if entry_premium <= 0 or trading_balance <= 0:
            return 0

        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE

        # Max risk = 2% of trading balance
        max_risk_amount = trading_balance * self.max_risk_per_trade

        # Can't exceed available balance
        max_risk_amount = min(max_risk_amount, available_balance)

        cost_per_lot = entry_premium * lot_size

        # Straddle/strangle need 2 legs
        if strategy in ("LONG_STRADDLE", "LONG_STRANGLE"):
            cost_per_lot *= 2

        if cost_per_lot <= 0:
            return 0

        lots = int(max_risk_amount // cost_per_lot)
        return max(0, lots)

    # ─── Pre-Trade Risk Check ───────────────────────────────────

    def can_take_trade(
        self,
        order_cost: float,
        available_balance: float,
        trading_balance: float,
    ) -> tuple[bool, str]:
        """
        Check if a new trade is allowed under current risk limits.

        Returns:
            (allowed: bool, reason: str)
        """
        # Check daily loss limit
        daily_pnl = self.tracker.daily_realized_pnl()
        if self._daily_loss_breached or (
            trading_balance > 0
            and daily_pnl < 0
            and abs(daily_pnl) / trading_balance >= self.daily_loss_limit
        ):
            self._daily_loss_breached = True
            return False, f"Daily loss limit breached: PnL={daily_pnl:.0f}"

        # Check circuit breaker (soft stop — activate reduced sizing mode)
        if (
            trading_balance > 0
            and daily_pnl < 0
            and abs(daily_pnl) / trading_balance >= DAILY_LOSS_CIRCUIT_BREAKER_PCT
        ):
            if not self._circuit_breaker_active:
                self._circuit_breaker_active = True
                logger.warning(
                    "CIRCUIT BREAKER ACTIVATED: PnL=%.0f (%.1f%% of %.0f). "
                    "Position sizing halved for remaining session.",
                    daily_pnl,
                    (abs(daily_pnl) / trading_balance) * 100,
                    trading_balance,
                )

        # Check max positions
        if self.tracker.open_position_count() >= self.max_open_positions:
            return False, f"Max open positions reached: {self.max_open_positions}"

        # Check risk per trade
        if trading_balance > 0 and order_cost / trading_balance > self.max_risk_per_trade:
            return False, f"Order cost {order_cost:.0f} exceeds {self.max_risk_per_trade*100:.0f}% risk limit"

        # Check balance
        if order_cost > available_balance:
            return False, f"Insufficient balance: need {order_cost:.0f}, have {available_balance:.0f}"

        return True, "OK"

    # ─── Monitoring Loop ────────────────────────────────────────

    def start_monitoring(self):
        """Start the risk monitoring background thread."""
        if self._running:
            logger.warning("Risk monitor already running")
            return

        self._running = True
        self._monitor_thread = threading.Thread(
            target=self._monitor_loop, daemon=True, name="risk-monitor"
        )
        self._monitor_thread.start()
        logger.info("Risk monitoring started (interval=%.1fs)", self.check_interval)

    def stop_monitoring(self):
        """Stop the risk monitoring thread."""
        self._running = False
        if self._monitor_thread and self._monitor_thread.is_alive():
            self._monitor_thread.join(timeout=10)
        logger.info("Risk monitoring stopped")

    def _monitor_loop(self):
        """Main monitoring loop — checks SL/TP/daily loss."""
        while self._running:
            try:
                self._check_all_positions()
                self._check_daily_loss_limit()
            except Exception as e:
                logger.error("Risk monitor error: %s", e)
            time.sleep(self.check_interval)

    def _check_all_positions(self):
        """Check stop-loss and profit target for all open trades.

        Multi-leg strategies (spreads, straddles, strangles) are monitored on
        NET P&L across all legs, not per-leg premium.  Single-leg strategies
        (LONG_CALL, LONG_PUT) still use per-leg premium checks.
        """
        open_trades = self.tracker.get_open_trades()
        if not open_trades:
            return

        # Fetch current premiums for all open symbols
        symbols = [t.symbol for t in open_trades]
        quotes = self.market_data.get_multiple_quotes(symbols)

        exited_groups = set()  # track spread groups already exited

        # ── Multi-leg groups: check net P&L ────────────────────────
        groups: dict[str, list] = {}
        singles = []

        for trade in open_trades:
            group_id = getattr(trade, "spread_group_id", None)
            if group_id:
                groups.setdefault(group_id, []).append(trade)
            else:
                singles.append(trade)

        for group_id, legs in groups.items():
            # Compute net P&L across all legs (side-aware)
            net_entry_cost = 0.0   # net premium paid/received at entry
            net_current = 0.0      # net premium value now
            all_quoted = True

            for leg in legs:
                quote = quotes.get(leg.symbol, {})
                ltp = float(quote.get("lp", 0))
                if ltp <= 0:
                    all_quoted = False
                    break

                # side=1 (BUY): paid premium → positive cost
                # side=-1 (SELL): received premium → negative cost
                net_entry_cost += leg.side * leg.entry_premium * leg.quantity
                net_current += leg.side * ltp * leg.quantity

            if not all_quoted:
                continue

            net_pnl = net_current - net_entry_cost
            abs_entry = abs(net_entry_cost) if net_entry_cost != 0 else 1.0

            # Determine if this is a credit or debit strategy
            is_credit = net_entry_cost < 0  # net negative cost = credit received

            if is_credit:
                # Credit spread (BEAR_CALL_SPREAD, BULL_PUT_SPREAD):
                # entry cost is negative (received credit)
                # net_pnl > 0 means profit (premiums decayed), < 0 means loss
                credit_received = abs(net_entry_cost)
                sl_threshold = -(credit_received * CREDIT_SPREAD_NET_SL_PCT)
                tp_threshold = credit_received * CREDIT_SPREAD_NET_TP_PCT
            else:
                # Debit strategy (LONG_STRADDLE, LONG_STRANGLE):
                # paid net premium, needs bigger move to profit
                # net_pnl > 0 means profit (move exceeded cost), < 0 means loss
                debit_paid = abs(net_entry_cost)
                sl_threshold = -(debit_paid * DEBIT_SPREAD_NET_SL_PCT)
                tp_threshold = debit_paid * DEBIT_SPREAD_NET_TP_PCT

            # Check stop-loss on net P&L
            if net_pnl <= sl_threshold:
                strategy = legs[0].strategy
                logger.warning(
                    "NET STOP-LOSS triggered for %s group %s: net_entry=%.0f "
                    "net_pnl=%.0f sl_threshold=%.0f",
                    strategy, group_id, net_entry_cost, net_pnl, sl_threshold,
                )
                for leg in legs:
                    self._trigger_exit(leg.trade_id, "STOP_LOSS")
                exited_groups.add(group_id)
                continue

            # Check profit target on net P&L
            if net_pnl >= tp_threshold:
                strategy = legs[0].strategy
                logger.info(
                    "NET PROFIT TARGET hit for %s group %s: net_entry=%.0f "
                    "net_pnl=%.0f tp_threshold=%.0f",
                    strategy, group_id, net_entry_cost, net_pnl, tp_threshold,
                )
                for leg in legs:
                    self._trigger_exit(leg.trade_id, "PROFIT_TARGET")
                exited_groups.add(group_id)
                continue

        # ── Single-leg trades: per-leg premium check (unchanged) ───
        for trade in singles:
            quote = quotes.get(trade.symbol, {})
            current_premium = float(quote.get("lp", 0))

            if current_premium <= 0:
                continue

            side = trade.side  # 1 = BUY, -1 = SELL

            # Check stop-loss (side-aware)
            sl_premium = trade.stop_loss_premium
            if sl_premium is None:
                if side == -1:
                    sl_premium = trade.entry_premium * (1 + self.stop_loss_pct)
                else:
                    sl_premium = trade.entry_premium * (1 - self.stop_loss_pct)

            sl_hit = (side == 1 and current_premium <= sl_premium) or \
                     (side == -1 and current_premium >= sl_premium)

            if sl_hit:
                logger.warning(
                    "STOP-LOSS triggered for %s (side=%d): entry=%.2f current=%.2f sl=%.2f",
                    trade.trade_id, side, trade.entry_premium, current_premium, sl_premium,
                )
                self._trigger_exit(trade.trade_id, "STOP_LOSS")
                continue

            # Check profit target (side-aware)
            tp_premium = trade.profit_target_premium
            if tp_premium is None:
                if side == -1:
                    tp_premium = trade.entry_premium * (1 - self.profit_target_pct)
                else:
                    tp_premium = trade.entry_premium * (1 + self.profit_target_pct)

            tp_hit = (side == 1 and current_premium >= tp_premium) or \
                     (side == -1 and current_premium <= tp_premium)

            if tp_hit:
                logger.info(
                    "PROFIT TARGET hit for %s (side=%d): entry=%.2f current=%.2f tp=%.2f",
                    trade.trade_id, side, trade.entry_premium, current_premium, tp_premium,
                )
                self._trigger_exit(trade.trade_id, "PROFIT_TARGET")
                continue

    def _check_daily_loss_limit(self):
        """Check if daily loss limit has been breached."""
        if self._daily_loss_breached:
            return

        trading_balance = self.tracker.daily_starting_balance
        if trading_balance <= 0:
            return

        # Get current premiums for unrealized P&L
        open_trades = self.tracker.get_open_trades()
        current_premiums = {}

        if open_trades:
            symbols = [t.symbol for t in open_trades]
            quotes = self.market_data.get_multiple_quotes(symbols)
            for sym, quote in quotes.items():
                current_premiums[sym] = float(quote.get("lp", 0))

        total_pnl = self.tracker.daily_total_pnl(current_premiums)

        if total_pnl < 0 and abs(total_pnl) / trading_balance >= self.daily_loss_limit:
            self._daily_loss_breached = True
            logger.critical(
                "DAILY LOSS LIMIT BREACHED: PnL=%.0f (%.1f%% of %.0f)",
                total_pnl, (abs(total_pnl) / trading_balance) * 100, trading_balance,
            )
            # Close all open positions
            for trade in open_trades:
                self._trigger_exit(trade.trade_id, "DAILY_LOSS_LIMIT")

    def _trigger_exit(self, trade_id: str, reason: str):
        """Trigger an exit via the callback."""
        if self.exit_callback:
            try:
                self.exit_callback(trade_id, reason)
            except Exception as e:
                logger.error("Exit callback failed for %s: %s", trade_id, e)
        else:
            logger.warning(
                "No exit callback set — cannot auto-exit trade %s (%s)",
                trade_id, reason,
            )

    @property
    def is_daily_loss_breached(self) -> bool:
        return self._daily_loss_breached

    @property
    def is_circuit_breaker_active(self) -> bool:
        return self._circuit_breaker_active

    def reset_daily(self):
        """Reset daily state for a new trading day."""
        self._daily_loss_breached = False
        self._circuit_breaker_active = False
        logger.info("Risk manager daily state reset")
