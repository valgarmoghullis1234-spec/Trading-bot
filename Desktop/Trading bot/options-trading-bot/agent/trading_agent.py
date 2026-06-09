"""
Trading Agent — Main agent loop.

Collect data -> pre-filter strategies -> call Claude -> validate signal -> execute.
Uses all modules: MarketData, ClaudeClient, SignalValidator, StrategySelector,
OrderManager, PositionTracker, RiskManager, AutoSquareOff, BoundaryEnforcer.
"""

import logging
import threading
import time
from datetime import datetime, time as dt_time
from typing import Optional

import pytz

from config import (
    ACTIVE_TRADING_START,
    EXIT_ONLY_START,
    AUTO_SQUAREOFF_TIME,
    SYSTEM_LOCK_TIME,
    AGENT_LOG,
    ORDERS_LOG,
    MAX_OPEN_POSITIONS,
    ELLIOTT_WAVE_ENABLED,
    ELLIOTT_WAVE_ZIGZAG_PCT,
    ELLIOTT_WAVE_CANDLE_RESOLUTION,
    ELLIOTT_WAVE_DAYS_BACK,
    ELLIOTT_WAVE_MIN_BARS_BETWEEN,
    COOLDOWN_AFTER_SL_SECONDS,
    MAX_CONSECUTIVE_LOSSES_PER_STRATEGY,
    MAX_SAME_DIRECTION_TRADES,
    MAX_LOTS_PER_ORDER,
    NIFTY_LOT_SIZE,
    BANKNIFTY_LOT_SIZE,
)
from agent.claude_client import ClaudeClient
from agent.signal_validator import SignalValidator
from agent.strategy_selector import StrategySelector
from core.boundary_enforcer import BoundaryEnforcer, TradingPhase
from core.order_manager import OrderManager
from core.position_tracker import PositionTracker
from core.risk_manager import RiskManager
from core.auto_squareoff import AutoSquareOff
from data.market_data import MarketData
from data.option_chain import OptionChainAnalyzer
from data.event_calendar import is_event_day, get_days_to_expiry
from learning.learning_context import LearningContext
from learning.post_trade_analyzer import PostTradeAnalyzer

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("trading_agent")


class TradingAgent:
    """
    Autonomous trading agent that runs an analyze-decide-execute loop
    during market hours. All orders go through BoundaryEnforcer.
    """

    def __init__(self, fyers_client):
        """
        Initialize all modules with authenticated Fyers client.

        Args:
            fyers_client: Authenticated Fyers API client instance
        """
        # Core data
        self.market_data = MarketData(fyers_client)
        self.option_chain = OptionChainAnalyzer(fyers_client)

        # Position and risk
        self.tracker = PositionTracker()
        self.risk_manager = RiskManager(
            position_tracker=self.tracker,
            market_data=self.market_data,
            exit_callback=self._handle_risk_exit,
        )

        # Order management
        self.order_manager = OrderManager(
            fyers_client=fyers_client,
            position_tracker=self.tracker,
            market_data=self.market_data,
        )

        # AI decision-making
        self.claude = ClaudeClient()
        self.signal_validator = SignalValidator()
        self.strategy_selector = StrategySelector()
        self.learning_context = LearningContext()
        self.post_trade_analyzer = PostTradeAnalyzer(claude_client=self.claude)

        # Register post-trade analysis callback so journal entries
        # are written automatically when any trade closes
        self.tracker.set_on_trade_close(self._handle_trade_close_analysis)

        # Auto square-off
        self.squareoff = AutoSquareOff(
            exit_all_callback=lambda: self.order_manager.exit_all_positions("SQUAREOFF"),
            position_count_callback=self.tracker.open_position_count,
        )

        # Agent state
        # Dashboard push helpers (wired by main.py after init)
        self._dashboard_push_signal = None
        self._dashboard_push_trade = None
        self._dashboard_push_log = None

        # Cached market snapshot for dashboard bridge (avoids thread-unsafe Fyers calls)
        self._last_snapshot = {}
        self._live_positions = []  # cached positions with live LTPs

        self._paper_mode = False
        self._running = False
        self._agent_thread: Optional[threading.Thread] = None
        self._loop_interval = 300  # seconds between analysis cycles (5 min)
        self._cycle_count = 0

        # ── Enhanced risk control state (session-scoped) ──────────
        # Cooldown: tracks last stop-loss exit time per strategy
        self._last_sl_time: dict[str, datetime] = {}
        # Global cooldown: minimum gap between any new entries
        self._last_entry_time: Optional[datetime] = None
        self._min_entry_gap_seconds = 180  # 3 minutes between new trades
        # Signal decay: consecutive loss count per strategy (resets on win)
        self._consecutive_losses: dict[str, int] = {}
        # Strategies disabled for the session by signal decay
        self._disabled_strategies: set[str] = set()

        self._setup_logging()

    def _setup_logging(self):
        """Configure agent-specific logging."""
        for log_name, log_file in [("trading_agent", AGENT_LOG), ("order_manager", ORDERS_LOG)]:
            lg = logging.getLogger(log_name)
            if not lg.handlers:
                lg.setLevel(logging.INFO)
                handler = logging.FileHandler(str(log_file), encoding='utf-8')
                handler.setFormatter(
                    logging.Formatter("%(asctime)s | %(name)s | %(levelname)s | %(message)s")
                )
                lg.addHandler(handler)

    # ─── Lifecycle ──────────────────────────────────────────────

    def start(self):
        """Start the trading agent."""
        if self._running:
            logger.warning("Agent already running")
            return

        logger.info("========== TRADING AGENT STARTING ==========")

        # Set daily balance (skip if paper mode — already set with simulated balance)
        if not self._paper_mode:
            balance = self.market_data.get_available_balance()
            self.tracker.set_daily_balance(balance)
        balance = self.tracker.daily_starting_balance
        logger.info("Starting balance: %.2f", balance)

        # Schedule auto square-off
        self.squareoff.schedule()

        # Start real-time WebSocket feed for Nifty / BankNifty / VIX.
        # This populates market_data._latest_prices continuously so the
        # dashboard bridge always has fresh prices without REST polling.
        try:
            ws_thread = threading.Thread(
                target=self.market_data.start_websocket, daemon=True, name="market-ws"
            )
            ws_thread.start()
            logger.info("WebSocket feed started (Nifty / BankNifty / VIX)")
        except Exception as e:
            logger.warning("WebSocket start failed (prices will use REST fallback): %s", e)

        # Start risk monitoring
        self.risk_manager.start_monitoring()

        # Start agent loop
        self._running = True
        self._agent_thread = threading.Thread(
            target=self._main_loop, daemon=True, name="trading-agent"
        )
        self._agent_thread.start()
        logger.info("Agent loop started (interval=%ds)", self._loop_interval)

    def stop(self, force_close_orphaned=False):
        """
        Stop the trading agent gracefully.

        Args:
            force_close_orphaned: If True, immediately close all open positions.
                                 If False (default), keep SL/TP monitoring alive
                                 for 30 min to protect orphaned positions.
        """
        logger.info("========== TRADING AGENT STOPPING ==========")
        self._running = False

        self.squareoff.cancel()

        if self._agent_thread and self._agent_thread.is_alive():
            self._agent_thread.join(timeout=15)

        # ── Handle orphaned positions ──────────────────────────
        open_trades = self.tracker.get_open_trades()
        if open_trades:
            if force_close_orphaned:
                logger.warning("Force-closing all open positions (%d trades)", len(open_trades))
                for trade in open_trades:
                    self.order_manager.exit_trade(trade.trade_id, "AGENT_SHUTDOWN")
                self.risk_manager.stop_monitoring()
                self.market_data.stop_websocket()
            else:
                logger.warning(
                    "Agent paused with %d open position(s). "
                    "SL/TP monitoring REMAINS ACTIVE for 30 minutes to protect against orphaned positions. "
                    "WebSocket feed REMAINS ACTIVE for live price quotes.",
                    len(open_trades)
                )
                # Keep risk manager running — it will auto-stop after 30 min OR
                # until manually stopped via risk_manager.stop_monitoring()
                # Also keep websocket running so risk_manager gets live quotes for SL detection
                self._start_orphan_protection_timer()
        else:
            self.risk_manager.stop_monitoring()
            self.market_data.stop_websocket()

        logger.info("Agent stopped. Summary: %s", self.tracker.get_trade_summary())

    def _start_orphan_protection_timer(self, timeout_minutes=30):
        """
        Start a background timer to auto-stop risk monitoring after N minutes.
        This protects orphaned positions but doesn't run forever.
        """
        def _stop_after_timeout():
            minutes_left = timeout_minutes
            while minutes_left > 0:
                time.sleep(60)
                minutes_left -= 1
                if minutes_left % 10 == 0 or minutes_left <= 5:
                    logger.info(
                        "Orphan protection timer: %d minute(s) remaining before SL/TP monitoring stops",
                        minutes_left
                    )
            logger.warning(
                "Orphan protection timeout reached (%d min). Stopping SL/TP monitoring now.",
                timeout_minutes
            )
            self.risk_manager.stop_monitoring()

        thread = threading.Thread(
            target=_stop_after_timeout, daemon=True, name="orphan-protection-timer"
        )
        thread.start()

    # ─── Main Loop ──────────────────────────────────────────────

    def _main_loop(self):
        """Main agent loop: runs during trading hours."""
        while self._running:
            try:
                phase = self.order_manager.enforcer.get_trading_phase()

                if phase == TradingPhase.PRE_MARKET:
                    logger.debug("Pre-market — waiting for 9:15")
                    time.sleep(30)
                    continue

                if phase == TradingPhase.STANDBY:
                    logger.info("Standby phase (9:15-9:30) — observing market")
                    time.sleep(15)
                    continue

                if phase == TradingPhase.ACTIVE_TRADING:
                    self._run_cycle()
                    time.sleep(self._loop_interval)
                    continue

                if phase == TradingPhase.EXIT_ONLY:
                    if not hasattr(self, '_exit_only_logged'):
                        logger.info("Exit-only mode — monitoring positions (will stop logging this)")
                        self._exit_only_logged = True
                    time.sleep(30)
                    continue

                if phase in (TradingPhase.SQUAREOFF, TradingPhase.LOCKED):
                    logger.info("Market closing — agent shutting down")
                    self._running = False
                    break

            except Exception as e:
                logger.error("Agent loop error: %s", e, exc_info=True)
                time.sleep(30)

        logger.info("Agent loop exited")

    def _run_cycle(self):
        """Single analysis-decision-execution cycle."""
        self._cycle_count += 1
        logger.info("=== Cycle %d starting ===", self._cycle_count)

        # ── Step 1: Pre-checks ──────────────────────────────────
        if self.risk_manager.is_daily_loss_breached:
            logger.warning("Daily loss limit breached — skipping cycle")
            return

        # Count spreads as 1 position (not per-leg)
        open_trades = self.tracker.get_open_trades()
        seen_groups = set()
        position_count = 0
        for t in open_trades:
            group = getattr(t, "spread_group_id", None)
            if group:
                if group not in seen_groups:
                    seen_groups.add(group)
                    position_count += 1
            else:
                position_count += 1

        if position_count >= MAX_OPEN_POSITIONS:
            logger.info("Max positions reached (%d) — monitoring only", position_count)
            return

        # ── Step 2: Refresh learning context ────────────────────
        try:
            self.learning_context.refresh()
            self.strategy_selector.set_strategy_scores(
                self.learning_context.get_strategy_scores()
            )
        except Exception as e:
            logger.warning("Learning context refresh failed (non-fatal): %s", e)

        # ── Step 3: Collect market data ─────────────────────────
        snapshot = self._collect_market_data()
        if snapshot is None:
            logger.error("Failed to collect market data — skipping cycle")
            return

        self._last_snapshot = snapshot  # cache for dashboard bridge
        self._update_live_positions()  # cache positions with live LTPs

        # ── Step 4: Pre-filter strategies ───────────────────────
        allowed_strategies = self.strategy_selector.select(snapshot)
        strategy_context = self.strategy_selector.get_strategy_context(snapshot, selected=allowed_strategies)
        snapshot["allowed_strategies"] = allowed_strategies
        snapshot["strategy_context"] = strategy_context

        logger.info("Allowed strategies: %s", allowed_strategies)

        if allowed_strategies == ["NO_TRADE"]:
            logger.info("Only NO_TRADE available — skipping Claude call")
            return

        # ── Step 5: Call Claude for trade signal ────────────────
        signal = self.claude.get_trade_signal(
            snapshot,
            learning_context=self.learning_context.get_prompt_section(),
        )
        if signal is None:
            logger.warning("Claude returned no signal — skipping cycle")
            return

        strategy = signal.get("strategy", "UNKNOWN")
        confidence = signal.get("confidence", 0)
        logger.info(
            "Claude signal: strategy=%s confidence=%.2f bias=%s",
            strategy, confidence, signal.get("market_bias", "N/A"),
        )

        # Push signal to dashboard
        self._push_signal_to_dashboard(signal)
        self._push_log_to_dashboard("SIGNAL",
            f"{strategy} | {signal.get('instrument', '')} {signal.get('strike', '')} | "
            f"conf={confidence:.0%} | {signal.get('reasoning', '')[:80]}")

        # ── Step 6: Handle NO_TRADE ─────────────────────────────
        if strategy == "NO_TRADE":
            logger.info("Claude recommends NO_TRADE: %s", signal.get("reasoning", ""))
            return

        # Auto-fill missing strike fields for spreads using ATM strike + offsets
        if strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"):
            if signal.get("strike_sell") is None or signal.get("strike_buy") is None:
                atm = snapshot.get("atm_strike", 0)
                if atm:
                    step = 100 if signal.get("instrument") == "NIFTY" else 100
                    if strategy == "BEAR_CALL_SPREAD":
                        signal["strike_sell"] = signal.get("strike_sell") or atm + step
                        signal["strike_buy"] = signal.get("strike_buy") or atm + 2 * step
                    else:  # BULL_PUT_SPREAD
                        signal["strike_sell"] = signal.get("strike_sell") or atm - step
                        signal["strike_buy"] = signal.get("strike_buy") or atm - 2 * step
                    # Auto-fill credit_received and max_loss estimates if missing
                    spread_width = abs(signal["strike_sell"] - signal["strike_buy"])
                    if not signal.get("credit_received") or signal["credit_received"] <= 0:
                        # Estimate credit as ~30% of spread width
                        signal["credit_received"] = round(spread_width * 0.3, 2)
                    if not signal.get("max_loss") or signal["max_loss"] <= 0:
                        signal["max_loss"] = round(spread_width - signal["credit_received"], 2)
                    if not signal.get("entry_premium_range"):
                        signal["entry_premium_range"] = [
                            round(signal["credit_received"] * 0.8, 2),
                            round(signal["credit_received"] * 1.2, 2),
                        ]
                    logger.info(
                        "Auto-filled spread strikes: sell=%s buy=%s (ATM=%s) credit=%.2f max_loss=%.2f",
                        signal["strike_sell"], signal["strike_buy"], atm,
                        signal["credit_received"], signal["max_loss"],
                    )

        # For credit spreads, set strike to strike_sell for order manager compatibility
        if strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD") and signal.get("strike") is None:
            signal["strike"] = signal.get("strike_sell", 0)
        if strategy == "IRON_CONDOR" and signal.get("strike") is None:
            signal["strike"] = signal.get("strike_sell_put", 0)

        # ── Step 6b: Global entry cooldown ─────────────────────
        # Prevent rapid-fire entries — minimum 5 min gap between trades
        now_ist = datetime.now(IST)
        if self._last_entry_time:
            elapsed = (now_ist - self._last_entry_time).total_seconds()
            if elapsed < self._min_entry_gap_seconds:
                remaining = int(self._min_entry_gap_seconds - elapsed)
                logger.info(
                    "Entry cooldown active: %ds remaining (min %ds gap between trades)",
                    remaining, self._min_entry_gap_seconds,
                )
                self._push_log_to_dashboard("RISK",
                    f"Entry cooldown: {remaining}s remaining before next trade allowed")
                return

        # ── Step 7: Compute safe quantity BEFORE validation ─────
        # Override Claude's raw quantity with a right-sized amount that
        # fits within risk limits. This must happen before validate()
        # so the validator sees the corrected quantity, not the raw one.
        safe_qty = self.signal_validator.compute_safe_quantity(signal, snapshot)
        if safe_qty <= 0:
            logger.warning("Computed safe quantity is 0 — cannot trade (insufficient balance or risk limit)")
            return

        # Cap new position size to not exceed total lots already deployed
        # Prevents lopsided positions (e.g. 3 lots bullish + 20 lots bearish)
        open_trades = self.tracker.get_open_trades()
        if open_trades:
            # Count lots per spread group (not per leg)
            seen_groups = set()
            total_open_lots = 0
            for t in open_trades:
                group = getattr(t, "spread_group_id", None)
                if group:
                    if group in seen_groups:
                        continue
                    seen_groups.add(group)
                total_open_lots += t.quantity
            if total_open_lots > 0 and safe_qty > total_open_lots:
                logger.info(
                    "Capping new qty: %d → %d lots (matching open position size)",
                    safe_qty, total_open_lots,
                )
                safe_qty = total_open_lots

        # Circuit breaker: halve position size if soft loss limit hit
        if self.risk_manager.is_circuit_breaker_active:
            reduced_qty = max(1, safe_qty // 2)
            logger.warning(
                "Circuit breaker active — reducing qty: %d → %d lots", safe_qty, reduced_qty,
            )
            safe_qty = reduced_qty

        signal["quantity"] = safe_qty
        logger.info("Safe quantity computed: %d lots", safe_qty)

        # ── Step 7b: Validate signal ───────────────────────────
        is_valid, reason = self.signal_validator.validate(signal, snapshot)
        if not is_valid:
            logger.warning("Signal rejected by validator: %s", reason)
            return

        # ── Step 7c: Enhanced risk controls ─────────────────────

        # (a) Signal decay: skip if strategy disabled after consecutive losses
        if strategy in self._disabled_strategies:
            logger.warning(
                "Strategy %s disabled for session after %d consecutive losses — skipping",
                strategy, MAX_CONSECUTIVE_LOSSES_PER_STRATEGY,
            )
            self._push_log_to_dashboard("RISK",
                f"Strategy {strategy} disabled (signal decay: {MAX_CONSECUTIVE_LOSSES_PER_STRATEGY} consecutive losses)")
            return

        # (b) Cooldown: skip if strategy recently hit a stop-loss
        now_ist = datetime.now(IST)
        last_sl = self._last_sl_time.get(strategy)
        if last_sl:
            elapsed = (now_ist - last_sl).total_seconds()
            if elapsed < COOLDOWN_AFTER_SL_SECONDS:
                remaining = int(COOLDOWN_AFTER_SL_SECONDS - elapsed)
                logger.warning(
                    "Strategy %s in cooldown after SL (%ds remaining) — skipping",
                    strategy, remaining,
                )
                self._push_log_to_dashboard("RISK",
                    f"Cooldown active for {strategy} ({remaining}s remaining after SL)")
                return

        # (c) Direction contradiction: require higher confidence for opposing trades
        new_direction = self._STRATEGY_DIRECTION.get(strategy, "NEUTRAL")
        if new_direction in ("BULLISH", "BEARISH"):
            opposite = "BEARISH" if new_direction == "BULLISH" else "BULLISH"
            opposite_count = self._count_open_by_direction(opposite)
            if opposite_count > 0 and confidence < 0.55:
                logger.warning(
                    "Contradictory signal blocked: %s (%s, conf=%.2f) while %d %s trade(s) open "
                    "(need 0.55+ to hedge)",
                    strategy, new_direction, confidence, opposite_count, opposite,
                )
                self._push_log_to_dashboard("RISK",
                    f"Contradiction blocked: {strategy} ({new_direction}, conf={confidence:.0%}) "
                    f"vs {opposite_count} open {opposite} — need 55%+ to hedge")
                return
            if opposite_count > 0:
                logger.info(
                    "Allowing hedge: %s (%s, conf=%.2f) despite %d open %s trade(s)",
                    strategy, new_direction, confidence, opposite_count, opposite,
                )
                self._push_log_to_dashboard("RISK",
                    f"Hedge allowed: {strategy} ({new_direction}, conf={confidence:.0%}) "
                    f"vs {opposite_count} open {opposite}")

        # (d) Direction diversification: limit concurrent same-direction trades
        bias = signal.get("market_bias", "NEUTRAL")
        if bias in ("BULLISH", "BEARISH"):
            same_direction_count = self._count_open_by_direction(bias)
            if same_direction_count >= MAX_SAME_DIRECTION_TRADES:
                logger.warning(
                    "Max %s trades reached (%d/%d) — skipping to diversify",
                    bias, same_direction_count, MAX_SAME_DIRECTION_TRADES,
                )
                self._push_log_to_dashboard("RISK",
                    f"Direction limit: {same_direction_count}/{MAX_SAME_DIRECTION_TRADES} {bias} trades open")
                return

        # ── Step 8: Pre-trade risk check ────────────────────────
        instrument = signal["instrument"]
        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE
        premium = signal.get("entry_premium_range", [0, 0])
        max_premium = premium[1] if premium and len(premium) == 2 else 0
        order_cost = max_premium * lot_size * safe_qty

        if strategy in ("LONG_STRADDLE", "LONG_STRANGLE"):
            order_cost *= 2

        can_trade, risk_reason = self.risk_manager.can_take_trade(
            order_cost=order_cost,
            available_balance=snapshot.get("available_balance", 0),
            trading_balance=self.tracker.daily_starting_balance,
        )
        if not can_trade:
            logger.warning("Risk manager blocked trade: %s", risk_reason)
            return

        # ── Step 9: Execute order ───────────────────────────────
        result = self.order_manager.place_entry_order(signal, snapshot)
        if result:
            self._last_entry_time = datetime.now(IST)  # start cooldown clock
            logger.info(
                "ORDER PLACED: trade_id=%s strategy=%s instrument=%s strike=%d qty=%d",
                result["trade_id"], result["strategy"],
                result["instrument"], result["strike"], result["quantity"],
            )
            self._push_trade_to_dashboard(result, signal)
            self._push_log_to_dashboard("ORDER",
                f"ENTRY {result['strategy']} {result['instrument']} "
                f"strike={result['strike']} qty={result['quantity']} "
                f"premium={result['entry_premium']}")
        else:
            logger.warning("Order placement failed for signal: %s", strategy)
            self._push_log_to_dashboard("REJECTION", f"Order failed: {strategy}")

        logger.info("=== Cycle %d complete ===", self._cycle_count)

    # ─── Data Collection ────────────────────────────────────────

    def _collect_market_data(self) -> Optional[dict]:
        """Gather all market data needed for Claude's analysis."""
        try:
            # Base snapshot: spot prices, VIX
            snapshot = self.market_data.get_market_snapshot()
            if snapshot.get("nifty_spot", 0) == 0:
                logger.error("Nifty spot price is 0 — data feed issue")
                return None

            snapshot["time_ist"] = datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S")

            # Account data
            if self._paper_mode:
                snapshot["available_balance"] = self.tracker.daily_starting_balance - self.tracker.total_deployed_capital() + self.tracker.daily_realized_pnl()
            else:
                snapshot["available_balance"] = self.market_data.get_available_balance()
            snapshot["trading_balance"] = self.tracker.daily_starting_balance or snapshot["available_balance"]

            # Daily P&L includes both realized (closed trades) and unrealized (open positions)
            # This ensures the daily loss limit accounts for current losses, not just locked-in losses
            current_premiums = {t.symbol: t.entry_premium for t in self.tracker.get_open_trades()}
            snapshot["daily_pnl"] = self.tracker.daily_total_pnl(current_premiums)
            snapshot["open_positions"] = [
                t.to_dict() for t in self.tracker.get_open_trades()
            ]
            snapshot["recent_trades_today"] = [
                t.to_dict() for t in self.tracker.get_closed_trades()
            ]

            # Technical indicators (basic — from 1-min candles)
            nifty_candles = self.market_data.get_nifty_1min_candles(days_back=1)
            if not nifty_candles.empty and len(nifty_candles) >= 21:
                snapshot["rsi_1min"] = self._calc_rsi(nifty_candles["close"], 14)
                snapshot["ema_9"] = round(nifty_candles["close"].ewm(span=9).mean().iloc[-1], 2)
                snapshot["ema_21"] = round(nifty_candles["close"].ewm(span=21).mean().iloc[-1], 2)

                # MACD
                ema12 = nifty_candles["close"].ewm(span=12).mean()
                ema26 = nifty_candles["close"].ewm(span=26).mean()
                macd_line = ema12 - ema26
                signal_line = macd_line.ewm(span=9).mean()
                snapshot["macd_signal"] = round(signal_line.iloc[-1], 2)
                snapshot["macd_histogram"] = round((macd_line - signal_line).iloc[-1], 2)

            # Option chain analysis (Nifty)
            from config import NIFTY_STRIKE_INTERVAL, BANKNIFTY_STRIKE_INTERVAL
            raw_chain = self.option_chain.fetch_option_chain("NSE:NIFTY50-INDEX")
            snapshot["option_chain"] = raw_chain  # for signal validator strike validation

            if raw_chain:
                atm = self.option_chain.get_atm_strike(snapshot["nifty_spot"], NIFTY_STRIKE_INTERVAL)
                snapshot["pcr"] = self.option_chain.compute_pcr(raw_chain)
                snapshot["max_pain"] = self.option_chain.compute_max_pain(raw_chain)
                top_oi = self.option_chain.get_top_oi_strikes(raw_chain)
                snapshot.update(top_oi)
                snapshot["atm_strike"] = atm
                premiums = self.option_chain.get_atm_premiums(raw_chain, atm)
                snapshot.update(premiums)
                snapshot["chain_available"] = True
            else:
                snapshot.update({"pcr": 0.0, "max_pain": 0, "top_call_oi_strike": 0,
                    "top_put_oi_strike": 0, "atm_strike": 0, "atm_ce_premium": 0.0,
                    "atm_pe_premium": 0.0, "chain_available": False})

            # Elliott Wave analysis (5-min candles for cleaner swing detection)
            if ELLIOTT_WAVE_ENABLED:
                try:
                    from data.elliott_wave import analyze_elliott_waves
                    nifty_5min = self.market_data.get_historical_candles(
                        self.market_data.NIFTY_SYMBOL,
                        ELLIOTT_WAVE_CANDLE_RESOLUTION,
                        days_back=ELLIOTT_WAVE_DAYS_BACK,
                    )
                    if not nifty_5min.empty and len(nifty_5min) >= 50:
                        wave_data = analyze_elliott_waves(
                            nifty_5min,
                            pct_threshold=ELLIOTT_WAVE_ZIGZAG_PCT,
                            min_bars_between=ELLIOTT_WAVE_MIN_BARS_BETWEEN,
                        )
                        snapshot["elliott_wave"] = wave_data
                        snapshot["wave_summary"] = wave_data.get("summary", "Unavailable")
                        logger.info("Elliott Wave: %s", wave_data.get("summary", "N/A"))
                    else:
                        snapshot["elliott_wave"] = {"wave_count_available": False}
                        snapshot["wave_summary"] = "Insufficient candle data for wave analysis"
                except Exception as e:
                    logger.warning("Elliott Wave analysis failed (non-fatal): %s", e)
                    snapshot["elliott_wave"] = {"wave_count_available": False}
                    snapshot["wave_summary"] = f"Wave analysis error: {e}"
            else:
                snapshot["elliott_wave"] = {"wave_count_available": False}
                snapshot["wave_summary"] = "Elliott Wave disabled"

            # Event calendar
            event_flag, event_desc = is_event_day()
            snapshot["is_event_day"] = event_flag
            snapshot["event_description"] = event_desc or "None"
            snapshot["days_to_expiry"] = get_days_to_expiry()

            return snapshot

        except Exception as e:
            logger.error("Market data collection failed: %s", e)
            return None

    @staticmethod
    def _calc_rsi(prices, period: int = 14) -> float:
        """Calculate RSI from a price series."""
        delta = prices.diff()
        gain = delta.where(delta > 0, 0).rolling(window=period).mean()
        loss = (-delta.where(delta < 0, 0)).rolling(window=period).mean()
        rs = gain / loss
        rsi = 100 - (100 / (1 + rs))
        return round(rsi.iloc[-1], 2)

    # ─── Dashboard Helpers ──────────────────────────────────────

    def _push_signal_to_dashboard(self, signal: dict):
        """Push a Claude signal to the dashboard."""
        if self._dashboard_push_signal:
            self._dashboard_push_signal({
                "action": signal.get("strategy", ""),
                "instrument": signal.get("instrument", ""),
                "strike": signal.get("strike", ""),
                "confidence": round(signal.get("confidence", 0) * 100),
                "reasoning": signal.get("reasoning", ""),
                "market_bias": signal.get("market_bias", ""),
                "timestamp": datetime.now(IST).strftime("%H:%M:%S"),
            })

    def _push_trade_to_dashboard(self, result: dict, signal: dict):
        """Push a completed trade entry to the dashboard."""
        if self._dashboard_push_trade:
            from datetime import datetime
            self._dashboard_push_trade({
                "trade_no": result.get("trade_id", ""),
                "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "strategy": result.get("strategy", ""),
                "instrument": result.get("instrument", ""),
                "strike": result.get("strike", ""),
                "entry": result.get("entry_premium", 0),
                "exit": 0,
                "gross_pnl": 0,
                "charges": 0,
                "pnl": 0,
                "outcome": "OPEN",
                "confidence": round(signal.get("confidence", 0) * 100),
            })

    def _update_live_positions(self):
        """Fetch live option LTPs and cache positions with P&L for dashboard."""
        try:
            positions = self.tracker.get_open_positions_display()
            open_symbols = self.tracker.get_open_symbols()
            if not open_symbols:
                self._live_positions = positions
                return

            # Fetch quotes for all open symbols at once
            live_quotes = self.market_data.get_multiple_quotes(open_symbols)
            logger.debug("LTP update — symbols: %s | quote keys: %s",
                        open_symbols, list(live_quotes.keys()))

            # Build a normalized lookup: strip exchange prefix, lowercase
            normalized_quotes = {}
            for key, val in live_quotes.items():
                normalized_quotes[key] = val
                # Also index by stripped exchange prefix
                if ":" in key:
                    normalized_quotes[key.split(":", 1)[-1]] = val
                # Also index by the 'symbol' field inside the quote value
                if isinstance(val, dict):
                    for field in ("symbol", "short_name", "original_name"):
                        inner = val.get(field, "")
                        if inner:
                            normalized_quotes[inner] = val
                            if ":" in inner:
                                normalized_quotes[inner.split(":", 1)[-1]] = val

            for pos in positions:
                tid = pos.get("trade_id", "")
                trade = self.tracker.get_trade_by_id(tid)
                if not trade:
                    continue

                symbol = trade.symbol
                # Try normalized lookup
                q = normalized_quotes.get(symbol) or normalized_quotes.get(
                    symbol.split(":", 1)[-1] if ":" in symbol else symbol
                )

                ltp = self.market_data.best_price(q) if q else 0.0

                # Fallback: individual quote fetch if batch didn't match
                if ltp <= 0:
                    logger.debug("LTP batch miss for %s, fetching individual quote", symbol)
                    single_q = self.market_data.get_quote(symbol)
                    ltp = self.market_data.best_price(single_q) if single_q else 0.0

                if ltp > 0:
                    pos["ltp"] = round(ltp, 2)
                    pos["pnl"] = round(trade.unrealized_pnl(ltp), 2)
                else:
                    logger.warning("LTP still 0 for %s — quote unavailable", symbol)

            # Second pass: recalculate spread summary LTP and P&L from updated legs
            for pos in positions:
                if not pos.get("is_spread_summary"):
                    continue
                gid = pos.get("spread_group_id")
                leg_positions = [p for p in positions if p.get("spread_group_id") == gid and p.get("is_spread_leg")]
                if not leg_positions:
                    continue
                pos["pnl"] = round(sum(p.get("pnl", 0) for p in leg_positions), 2)
                net_ltp_value = 0.0
                total_qty = 0
                for lp in leg_positions:
                    leg_trade = self.tracker.get_trade_by_id(lp["trade_id"])
                    if leg_trade:
                        leg_ltp = lp.get("ltp", leg_trade.entry_premium)
                        net_ltp_value += leg_trade.side * leg_ltp * leg_trade.quantity
                        total_qty = leg_trade.quantity
                if total_qty > 0:
                    pos["ltp"] = round(abs(net_ltp_value) / total_qty, 2)

            self._live_positions = positions
        except Exception as e:
            logger.warning("Failed to update live positions: %s", e, exc_info=True)
            self._live_positions = self.tracker.get_open_positions_display()

    def _push_log_to_dashboard(self, level: str, message: str):
        """Push a log line to the dashboard."""
        if self._dashboard_push_log:
            self._dashboard_push_log(level, message)

    # ─── Callbacks ──────────────────────────────────────────────

    def _handle_trade_close_analysis(self, trade):
        """
        Callback fired by PositionTracker when any trade closes.
        Runs post-trade analysis via Claude and writes to journal.
        Runs in a background thread to avoid blocking the exit flow.
        """
        def _run_analysis():
            try:
                trade_data = {
                    "instrument": trade.instrument,
                    "strategy": trade.strategy,
                    "strike": trade.strike,
                    "expiry": trade.expiry,
                    "entry_premium": trade.entry_premium,
                    "exit_premium": trade.exit_premium,
                    "pnl": trade.pnl,
                    "pnl_pct": trade.pnl_pct,
                    "outcome": trade.outcome,
                    "entry_time": trade.entry_time.strftime("%H:%M:%S") if trade.entry_time else "N/A",
                    "exit_time": trade.exit_time.strftime("%H:%M:%S") if trade.exit_time else "N/A",
                    "date": trade.entry_time.strftime("%Y-%m-%d") if trade.entry_time else "N/A",
                }

                # Use the last cached market snapshot as context
                market_context = {
                    "nifty_spot": self._last_snapshot.get("nifty_spot"),
                    "india_vix": self._last_snapshot.get("india_vix"),
                    "pcr": self._last_snapshot.get("pcr"),
                    "rsi_1min": self._last_snapshot.get("rsi_1min"),
                    "macd_signal": self._last_snapshot.get("macd_signal"),
                    "atm_ce_premium": self._last_snapshot.get("atm_ce_premium"),
                    "atm_pe_premium": self._last_snapshot.get("atm_pe_premium"),
                    "wave_position": self._last_snapshot.get("elliott_wave", {}).get("current_position"),
                    "wave_summary": self._last_snapshot.get("wave_summary"),
                }

                trade_id_journal = self.post_trade_analyzer.analyze_and_record(
                    trade_data=trade_data,
                    market_context=market_context,
                    claude_reasoning=trade.reasoning,
                    claude_confidence=trade.confidence,
                )

                logger.info(
                    "Post-trade analysis complete: trade=%s journal=#%d",
                    trade.trade_id, trade_id_journal,
                )
                self._push_log_to_dashboard(
                    "LEARNING",
                    f"Trade #{trade_id_journal} analyzed and written to journal",
                )

                # Push journal entry to dashboard
                try:
                    from dashboard.app import push_journal_entry
                    pnl_sign = "+" if trade.pnl >= 0 else ""
                    journal_md = (
                        f"**{trade.instrument} {trade.strategy}** | "
                        f"Strike: {trade.strike} | "
                        f"Entry: {trade.entry_premium:.2f} → Exit: {trade.exit_premium:.2f}\n\n"
                        f"P&L: {pnl_sign}{trade.pnl:.2f} ({pnl_sign}{trade.pnl_pct:.1f}%) | "
                        f"Confidence: {trade.confidence:.0f}%\n\n"
                        f"**Reasoning:** {trade.reasoning or 'N/A'}"
                    )
                    push_journal_entry({
                        "date": trade.entry_time.strftime("%Y-%m-%d %H:%M") if trade.entry_time else "N/A",
                        "strategy": trade.strategy,
                        "outcome": trade.outcome or ("PROFIT" if trade.pnl >= 0 else "LOSS"),
                        "markdown": journal_md,
                    })
                except Exception as je:
                    logger.debug("Could not push journal to dashboard: %s", je)

            except Exception as e:
                logger.error(
                    "Post-trade analysis failed for %s: %s", trade.trade_id, e,
                    exc_info=True,
                )

        # Run in background thread to avoid blocking order exit flow
        thread = threading.Thread(
            target=_run_analysis, daemon=True,
            name=f"post-analysis-{trade.trade_id}",
        )
        thread.start()

    def _handle_risk_exit(self, trade_id: str, reason: str):
        """Callback from RiskManager to exit a trade."""
        logger.info("Risk exit triggered: trade_id=%s reason=%s", trade_id, reason)
        trade = self.tracker.get_trade_by_id(trade_id)
        result = self.order_manager.place_exit_order(trade_id, reason)
        if result:
            logger.info(
                "Risk exit executed: trade_id=%s pnl=%.2f",
                trade_id, result.get("pnl", 0),
            )

            # ── Update enhanced risk control state ──────────────
            if trade:
                strategy = trade.strategy
                pnl = trade.pnl

                if reason == "STOP_LOSS":
                    # Record SL time for cooldown
                    self._last_sl_time[strategy] = datetime.now(IST)
                    logger.info("Cooldown started for %s (%ds)", strategy, COOLDOWN_AFTER_SL_SECONDS)

                # Track consecutive losses for signal decay
                if pnl < 0:
                    self._consecutive_losses[strategy] = self._consecutive_losses.get(strategy, 0) + 1
                    streak = self._consecutive_losses[strategy]
                    if streak >= MAX_CONSECUTIVE_LOSSES_PER_STRATEGY:
                        self._disabled_strategies.add(strategy)
                        logger.warning(
                            "SIGNAL DECAY: %s disabled after %d consecutive losses",
                            strategy, streak,
                        )
                        self._push_log_to_dashboard("RISK",
                            f"Strategy {strategy} disabled for session ({streak} consecutive losses)")
                else:
                    # Reset consecutive losses on a win
                    self._consecutive_losses[strategy] = 0

            # Push closed trade event to dashboard
            if self._dashboard_push_trade and trade:
                self._dashboard_push_trade({
                    "trade_no": trade_id,
                    "timestamp": trade.entry_time.strftime("%Y-%m-%d %H:%M:%S") if trade.entry_time else "",
                    "strategy": trade.strategy,
                    "instrument": trade.instrument,
                    "strike": trade.strike,
                    "entry": round(trade.entry_premium, 2),
                    "exit": round(trade.exit_premium or 0, 2),
                    "gross_pnl": round(trade.gross_pnl, 2),
                    "charges": round(trade.transaction_charges(), 2),
                    "pnl": round(trade.pnl, 2),
                    "outcome": trade.outcome,
                    "confidence": round(trade.confidence * 100),
                })
            self._push_log_to_dashboard("ORDER",
                f"EXIT {reason} {trade.strategy if trade else ''} "
                f"trade={trade_id} pnl={result.get('pnl', 0):.2f}")
        else:
            logger.error("Risk exit FAILED for trade %s", trade_id)

    # ─── Enhanced Risk Helpers ─────────────────────────────────

    # Map strategy → directional bias
    _STRATEGY_DIRECTION = {
        "LONG_CALL": "BULLISH",
        "BULL_PUT_SPREAD": "BULLISH",
        "LONG_PUT": "BEARISH",
        "BEAR_CALL_SPREAD": "BEARISH",
        "LONG_STRADDLE": "NEUTRAL",
        "LONG_STRANGLE": "NEUTRAL",
        "IRON_CONDOR": "NEUTRAL",
    }

    def _count_open_by_direction(self, bias: str) -> int:
        """Count open trades (spread-aware) that match a given directional bias."""
        open_trades = self.tracker.get_open_trades()
        seen_groups = set()
        count = 0
        for t in open_trades:
            group = getattr(t, "spread_group_id", None)
            if group:
                if group in seen_groups:
                    continue
                seen_groups.add(group)
            direction = self._STRATEGY_DIRECTION.get(t.strategy, "NEUTRAL")
            if direction == bias:
                count += 1
        return count

    # ─── Status ─────────────────────────────────────────────────

    def get_status(self) -> dict:
        """Get current agent status for dashboard."""
        phase = self.order_manager.enforcer.get_trading_phase()
        # Calculate total P&L including unrealized losses
        current_premiums = {t.symbol: t.entry_premium for t in self.tracker.get_open_trades()}
        total_daily_pnl = self.tracker.daily_total_pnl(current_premiums)

        return {
            "running": self._running,
            "phase": phase.value,
            "cycle_count": self._cycle_count,
            "open_positions": self.tracker.open_position_count(),
            "daily_pnl": total_daily_pnl,
            "starting_balance": self.tracker.daily_starting_balance,
            "daily_loss_breached": self.risk_manager.is_daily_loss_breached,
            "squareoff_scheduled": self.squareoff.is_scheduled,
            "squareoff_done": self.squareoff.is_squareoff_done,
            "trade_summary": self.tracker.get_trade_summary(),
        }
