"""
Order Manager — Places orders via Fyers API, wrapped with BoundaryEnforcer.

Every order passes through BoundaryEnforcer.validate_order() before
reaching the broker. Handles order placement, status tracking, and exit orders.
"""

import logging
from datetime import datetime
from typing import Optional

import pytz

from config import (
    ALLOWED_PRODUCT_TYPE,
    NIFTY_LOT_SIZE,
    BANKNIFTY_LOT_SIZE,
    BOUNDARY_VIOLATIONS_LOG,
    MAX_OPEN_POSITIONS,
    MAX_RISK_PER_TRADE,
    DAILY_LOSS_LIMIT,
    MIN_OI_THRESHOLD,
    ALLOWED_STRATEGIES,
    ALLOWED_INSTRUMENTS,
    STOP_LOSS_PREMIUM_PCT,
    PROFIT_TARGET_PCT,
)
from core.boundary_enforcer import BoundaryEnforcer, RejectionReason

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("order_manager")


class OrderManager:
    """
    Manages all order placement through Fyers API.
    Every order is validated by BoundaryEnforcer before submission.
    """

    def __init__(self, fyers_client, position_tracker, market_data):
        """
        Args:
            fyers_client: Authenticated Fyers API client
            position_tracker: PositionTracker instance
            market_data: MarketData instance
        """
        self.fyers = fyers_client
        self.tracker = position_tracker
        self.market_data = market_data

        self._paper_mode = False

        self.enforcer = BoundaryEnforcer(
            max_risk_per_trade=MAX_RISK_PER_TRADE,
            daily_loss_limit=DAILY_LOSS_LIMIT,
            max_open_positions=MAX_OPEN_POSITIONS,
            min_oi_threshold=MIN_OI_THRESHOLD,
            allowed_strategies=list(ALLOWED_STRATEGIES),
            allowed_instruments=list(ALLOWED_INSTRUMENTS),
            allowed_product_type=ALLOWED_PRODUCT_TYPE,
            log_file=BOUNDARY_VIOLATIONS_LOG,
        )

    # ─── SL/TP Clamping ─────────────────────────────────────────

    @staticmethod
    def _clamp_sl(claude_sl: Optional[float], entry_premium: float, side: int = 1) -> float:
        """Return stop-loss: use Claude's value if provided, else config default.
        BUY (side=1):  SL below entry — triggers when price drops.
        SELL (side=-1): SL above entry — triggers when price rises."""
        if side == -1:
            default_sl = round(entry_premium * (1 + STOP_LOSS_PREMIUM_PCT), 2)
        else:
            default_sl = round(entry_premium * (1 - STOP_LOSS_PREMIUM_PCT), 2)
        if claude_sl is None or claude_sl <= 0:
            return default_sl
        return round(claude_sl, 2)

    @staticmethod
    def _clamp_tp(claude_tp: Optional[float], entry_premium: float, side: int = 1) -> float:
        """Return profit target: use Claude's value if provided, else config default.
        BUY (side=1):  TP above entry — triggers when price rises.
        SELL (side=-1): TP below entry — triggers when price drops."""
        if side == -1:
            default_tp = round(entry_premium * (1 - PROFIT_TARGET_PCT), 2)
        else:
            default_tp = round(entry_premium * (1 + PROFIT_TARGET_PCT), 2)
        if claude_tp is None or claude_tp <= 0:
            return default_tp
        return round(claude_tp, 2)

    # ─── Symbol Building ────────────────────────────────────────

    # Cached nearest expiry date (refreshed once per trading day)
    _cached_expiry: dict = {}  # {instrument: {date: ..., expiry_date: ...}}
    _symbol_cache: dict = {}   # {(instrument, strike, type): symbol}

    def get_option_symbol_from_chain(self, instrument: str, strike: int, option_type: str) -> Optional[str]:
        """
        Fetch the actual option symbol from Fyers option chain.
        This ensures we use the exact contract codes that Fyers recognizes.
        """
        try:
            underlying = {
                "NIFTY": "NSE:NIFTY50-INDEX",
                "BANKNIFTY": "NSE:NIFTYBANK-INDEX",
            }.get(instrument, f"NSE:{instrument}-INDEX")

            response = self.fyers.optionchain({"symbol": underlying, "strikecount": 50})
            chain = response.get("data", {}).get("optionsChain", [])

            for option in chain:
                if (option.get("strike_price") == strike and
                    option.get("option_type") == option_type):
                    symbol = option.get("tradingsymbol") or option.get("symbol")
                    if symbol:
                        logger.info("Found symbol from chain: %s for strike %d %s", symbol, strike, option_type)
                        return symbol
        except Exception as e:
            logger.warning("Failed to fetch symbol from chain: %s", e)

        # Fallback: construct symbol if fetch fails
        return self.build_option_symbol(instrument, "", strike, option_type)

    def build_option_symbol(
        self, instrument: str, expiry: str, strike: int, option_type: str
    ) -> str:
        """
        Build Fyers option symbol using the nearest weekly expiry.

        NSE symbol format: NSE:{SYMBOL}{YYMMDD}{strike}{CE/PE}
          - YY: 2-digit year
          - MM: 2-digit month (01-12)
          - DD: 2-digit day of the expiry date

        The expiry date is fetched from the Fyers option chain API and cached
        for the trading day to avoid repeated calls.

        Args:
            instrument: "NIFTY" or "BANKNIFTY"
            expiry: Hint from signal (unused for weekly; reserved for future)
            strike: Strike price (e.g. 22900)
            option_type: "CE" or "PE"
        """
        expiry_date = self._get_nearest_expiry(instrument)

        yy = expiry_date.strftime("%y")   # 2-digit year
        mm = expiry_date.strftime("%m")   # 2-digit month (01-12)
        dd = expiry_date.strftime("%d")   # 2-digit day (01-31)
        expiry_str = f"{yy}{mm}{dd}"

        symbol = f"NSE:{instrument}{expiry_str}{strike}{option_type}"
        logger.info("Built option symbol: %s (expiry=%s)", symbol, expiry_date)
        return symbol

    def _get_nearest_expiry(self, instrument: str):
        """Fetch and cache the nearest weekly expiry date from Fyers option chain."""
        from datetime import datetime as dt, date
        import pytz

        today = dt.now(pytz.timezone("Asia/Kolkata")).date()

        # Return cached value if still valid for today
        cached = self._cached_expiry.get(instrument)
        if cached and cached["date"] == today:
            return cached["expiry_date"]

        # Map instrument to underlying symbol for option chain query
        underlying = {
            "NIFTY": "NSE:NIFTY50-INDEX",
            "BANKNIFTY": "NSE:NIFTYBANK-INDEX",
        }.get(instrument, f"NSE:{instrument}-INDEX")

        try:
            response = self.fyers.optionchain({"symbol": underlying, "strikecount": 1})
            expiry_list = response.get("data", {}).get("expiryData", [])

            if expiry_list:
                # First entry is the nearest expiry; parse DD-MM-YYYY
                nearest = expiry_list[0]
                expiry_date = dt.strptime(nearest["date"], "%d-%m-%Y").date()
                logger.info(
                    "Nearest expiry for %s: %s (flag=%s)",
                    instrument, expiry_date, nearest.get("expiry_flag", "?"),
                )
                self._cached_expiry[instrument] = {
                    "date": today,
                    "expiry_date": expiry_date,
                }
                return expiry_date
        except Exception as e:
            logger.error("Failed to fetch expiry data for %s: %s", instrument, e)

        # Fallback: use today (same as old behaviour)
        logger.warning("Using today as fallback expiry for %s", instrument)
        return today

    # ─── Entry Orders ───────────────────────────────────────────

    def place_entry_order(
        self,
        signal: dict,
        market_data_snapshot: dict,
    ) -> Optional[dict]:
        """
        Place an entry order based on Claude's validated signal.

        Args:
            signal: Validated signal dict from Claude
            market_data_snapshot: Current market data for balance/positions

        Returns:
            Dict with order details and trade_id, or None if rejected/failed
        """
        strategy = signal["strategy"]
        instrument = signal["instrument"]
        strike = signal["strike"]
        # Canonical expiry comes from the live Fyers option chain, not from
        # the LLM signal — the model has hallucinated stale dates (e.g. 17Apr25)
        # from its training data and stamped them onto the stored trade.
        expiry = self._get_nearest_expiry(instrument).strftime("%d%b%y")
        quantity = signal.get("quantity", 1)
        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE
        total_qty = quantity * lot_size

        premium_range = signal.get("entry_premium_range", [0, 0])
        max_premium = premium_range[1] if premium_range and len(premium_range) == 2 else 0
        order_cost = max_premium * total_qty

        # For straddle/strangle, cost is doubled (2 legs)
        if strategy in ("LONG_STRADDLE", "LONG_STRANGLE"):
            order_cost *= 2

        available_balance = market_data_snapshot.get("available_balance", 0)
        trading_balance = market_data_snapshot.get(
            "trading_balance", self.tracker.daily_starting_balance or available_balance
        )
        daily_pnl = self.tracker.daily_realized_pnl()
        open_positions = self.tracker.open_position_count()

        # Determine option type(s) and side based on strategy
        if strategy == "LONG_CALL":
            legs = [(1, "CE", strike)]  # (side, type, strike)
        elif strategy == "LONG_PUT":
            legs = [(1, "PE", strike)]
        elif strategy == "LONG_STRADDLE":
            legs = [(1, "CE", strike), (1, "PE", strike)]
        elif strategy == "LONG_STRANGLE":
            from config import NIFTY_STRIKE_INTERVAL, BANKNIFTY_STRIKE_INTERVAL
            interval = NIFTY_STRIKE_INTERVAL if instrument == "NIFTY" else BANKNIFTY_STRIKE_INTERVAL
            legs = [(1, "CE", strike + interval), (1, "PE", strike - interval)]
        elif strategy == "BULL_PUT_SPREAD":
            strike_sell = signal["strike_sell"]
            strike_buy = signal["strike_buy"]
            legs = [(-1, "PE", strike_sell), (1, "PE", strike_buy)]
        elif strategy == "BEAR_CALL_SPREAD":
            strike_sell = signal["strike_sell"]
            strike_buy = signal["strike_buy"]
            legs = [(-1, "CE", strike_sell), (1, "CE", strike_buy)]
        elif strategy == "IRON_CONDOR":
            legs = [
                (-1, "PE", signal["strike_sell_put"]),   # sell OTM put
                (1, "PE", signal["strike_buy_put"]),      # buy further OTM put (protection)
                (-1, "CE", signal["strike_sell_call"]),   # sell OTM call
                (1, "CE", signal["strike_buy_call"]),     # buy further OTM call (protection)
            ]
        else:
            logger.warning("Unknown strategy for order: %s", strategy)
            return None

        results = []

        for leg_side, option_type, leg_strike in legs:
            # Fetch actual symbol from Fyers option chain (not constructed)
            symbol = self.get_option_symbol_from_chain(instrument, leg_strike, option_type)

            # Build order dict for BoundaryEnforcer validation
            order_check = {
                "side": leg_side,
                "product_type": ALLOWED_PRODUCT_TYPE,
                "order_cost": order_cost / len(legs),  # per-leg cost
                "available_balance": available_balance,
                "trading_balance": trading_balance,
                "daily_pnl": daily_pnl,
                "current_positions": open_positions + len(results),
                "strategy": strategy,
                "instrument": instrument,
                "strike_oi": market_data_snapshot.get("strike_oi", MIN_OI_THRESHOLD),
                "is_exit": False,
            }

            # For credit spreads, include both strikes for spread leg validation
            if strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"):
                order_check["strike_sell"] = signal["strike_sell"]
                order_check["strike_buy"] = signal["strike_buy"]
            elif strategy == "IRON_CONDOR":
                order_check["strike_sell"] = leg_strike  # per-leg validation
                order_check["strike_buy"] = leg_strike

            rejection = self.enforcer.validate_order(order_check)
            if rejection:
                logger.warning(
                    "Order rejected by BoundaryEnforcer: %s | symbol=%s",
                    rejection.value, symbol,
                )
                return None

            # Fetch actual premium for this specific leg
            leg_quote = self.market_data.get_quote(symbol)
            leg_price = float(leg_quote.get("lp", 0))
            if leg_price <= 0:
                leg_price = max_premium  # fallback

            # Place order via Fyers
            fyers_order = {
                "symbol": symbol,
                "qty": total_qty,
                "type": 2,  # Limit order
                "side": leg_side,
                "productType": ALLOWED_PRODUCT_TYPE,
                "limitPrice": round(leg_price, 2),
                "stopPrice": 0,
                "validity": "DAY",
                "disclosedQty": 0,
                "offlineOrder": False,
            }

            order_result = self._submit_order(fyers_order)
            if order_result is None:
                return None

            results.append({
                "symbol": symbol,
                "side": leg_side,
                "option_type": option_type,
                "strike": leg_strike,
                "order_id": order_result.get("id", ""),
                "status": order_result.get("s", ""),
            })

        # Record each leg as a separate trade in position tracker
        # For multi-leg strategies, assign a shared group ID so they exit together
        is_multi_leg = strategy in (
            "BULL_PUT_SPREAD", "BEAR_CALL_SPREAD",
            "LONG_STRADDLE", "LONG_STRANGLE",
            "IRON_CONDOR",
        )
        spread_group_id = None
        if is_multi_leg and len(results) > 1:
            from datetime import datetime as dt
            spread_group_id = f"SPR_{dt.now().strftime('%H%M%S')}"

        # Fetch actual live premiums for each leg
        leg_symbols = [leg["symbol"] for leg in results]
        leg_quotes = self.market_data.get_multiple_quotes(leg_symbols)

        recorded_trades = []
        for idx, leg in enumerate(results):
            # Use live quote for this leg's actual premium
            q = leg_quotes.get(leg["symbol"], {})
            if not q:
                # Try without exchange prefix
                short = leg["symbol"].split(":", 1)[-1] if ":" in leg["symbol"] else leg["symbol"]
                for key, val in leg_quotes.items():
                    if short in key or key in short:
                        q = val
                        break
            leg_premium = float(q.get("lp", 0))
            if leg_premium <= 0:
                # Fallback: individual quote
                sq = self.market_data.get_quote(leg["symbol"])
                leg_premium = float(sq.get("lp", 0))
            if leg_premium <= 0:
                leg_premium = max_premium  # last resort fallback

            trade = self.tracker.add_trade(
                symbol=leg["symbol"],
                instrument=instrument,
                strategy=strategy,
                strike=leg["strike"],
                expiry=expiry,
                side=leg["side"],
                quantity=quantity,
                entry_premium=round(leg_premium, 2),
                stop_loss_premium=self._clamp_sl(signal.get("stop_loss_premium"), leg_premium, leg["side"]),
                profit_target_premium=self._clamp_tp(signal.get("profit_target_premium"), leg_premium, leg["side"]),
                reasoning=signal.get("reasoning", ""),
                confidence=signal.get("confidence", 0),
                order_id=leg.get("order_id", ""),
                spread_group_id=spread_group_id,
            )
            recorded_trades.append(trade)

        primary_trade = recorded_trades[0]
        logger.info(
            "Entry order placed: trade_id=%s strategy=%s symbol=%s qty=%d",
            primary_trade.trade_id, strategy, primary_trade.symbol, total_qty,
        )

        return {
            "trade_id": primary_trade.trade_id,
            "legs": results,
            "strategy": strategy,
            "instrument": instrument,
            "strike": strike,
            "quantity": quantity,
            "entry_premium": max_premium,
        }

    # ─── Exit Orders ────────────────────────────────────────────

    def place_exit_order(
        self, trade_id: str, reason: str = "MANUAL"
    ) -> Optional[dict]:
        """
        Place an exit (sell) order for an open trade.

        Args:
            trade_id: ID of the trade to close
            reason: Exit reason (STOP_LOSS, PROFIT_TARGET, SQUAREOFF, MANUAL, DAILY_LOSS_LIMIT)

        Returns:
            Dict with exit details, or None if failed
        """
        trade = self.tracker.get_trade(trade_id)
        if trade is None or not trade.is_open:
            logger.warning("Cannot exit trade %s — not found or already closed", trade_id)
            return None

        # Exit side is the OPPOSITE of entry side:
        # BUY entry (side=1) → SELL to close (side=-1)
        # SELL entry (side=-1, credit spread short leg) → BUY to close (side=1)
        exit_side = -trade.side

        # Validate exit order through BoundaryEnforcer
        exit_check = {
            "side": exit_side,
            "product_type": ALLOWED_PRODUCT_TYPE,
            "is_exit": True,
        }
        rejection = self.enforcer.validate_order(exit_check)
        if rejection:
            logger.error(
                "Exit order rejected by BoundaryEnforcer: %s | trade=%s",
                rejection.value, trade_id,
            )
            return None

        # Get current premium for the exit (used for P&L tracking)
        quote = self.market_data.get_quote(trade.symbol)
        current_premium = float(quote.get("lp", 0))

        if current_premium <= 0:
            # Fallback: use bid price
            current_premium = float(quote.get("bid", 0))

        if current_premium <= 0:
            logger.error("Cannot get exit price for %s", trade.symbol)

        # Exit order strategy:
        # - PAPER mode: limit order (instant fill, no slippage simulation needed)
        # - LIVE mode: MARKET order to guarantee fill — a slightly worse price
        #   is always better than an unfilled exit sitting in the orderbook while
        #   the position keeps losing money. This is especially critical for
        #   stop-losses and auto square-off.
        if self._paper_mode:
            order_type = 2  # Limit — paper fills are instant
            limit_price = round(current_premium, 2) if current_premium > 0 else 0
        else:
            order_type = 1  # Market — guarantees fill in live
            limit_price = 0
            logger.info(
                "LIVE EXIT: using market order for guaranteed fill | trade=%s reason=%s",
                trade_id, reason,
            )

        fyers_order = {
            "symbol": trade.symbol,
            "qty": trade.total_qty,
            "type": order_type,
            "side": exit_side,
            "productType": ALLOWED_PRODUCT_TYPE,
            "limitPrice": limit_price,
            "stopPrice": 0,
            "validity": "DAY",
            "disclosedQty": 0,
            "offlineOrder": False,
        }

        order_result = self._submit_order(fyers_order)
        if order_result is None:
            return None

        exit_order_id = order_result.get("id", "")

        # Close trade in tracker
        self.tracker.close_trade(
            trade_id=trade_id,
            exit_premium=current_premium if current_premium > 0 else trade.entry_premium * 0.5,
            exit_reason=reason,
            exit_order_id=exit_order_id,
        )

        logger.info(
            "Exit order placed: trade_id=%s reason=%s exit_premium=%.2f pnl=%.2f",
            trade_id, reason, current_premium, trade.pnl,
        )

        return {
            "trade_id": trade_id,
            "symbol": trade.symbol,
            "exit_premium": current_premium,
            "reason": reason,
            "order_id": exit_order_id,
            "pnl": trade.pnl,
        }

    def exit_all_positions(self, reason: str = "SQUAREOFF") -> list[dict]:
        """
        Close all open positions. Used by auto square-off and daily loss limit.

        Returns:
            List of exit results.
        """
        open_trades = self.tracker.get_open_trades()
        results = []

        for trade in open_trades:
            result = self.place_exit_order(trade.trade_id, reason)
            if result:
                results.append(result)
            else:
                logger.error("Failed to exit trade %s during %s", trade.trade_id, reason)

        logger.info(
            "Exit all positions (%s): %d/%d closed",
            reason, len(results), len(open_trades),
        )
        return results

    # ─── Internal ───────────────────────────────────────────────

    def _submit_order(self, fyers_order: dict) -> Optional[dict]:
        """Submit order to Fyers API (or simulate in paper mode)."""
        if self._paper_mode:
            import uuid
            paper_id = f"PAPER-{uuid.uuid4().hex[:8]}"
            logger.info("[PAPER] Simulated order: %s", fyers_order)
            return {"s": "ok", "id": paper_id, "message": "Paper trade — no real order placed"}

        try:
            logger.info("Submitting order: %s", fyers_order)
            response = self.fyers.place_order(fyers_order)

            if response.get("s") == "ok":
                logger.info("Order placed successfully: %s", response)
                return response
            else:
                logger.error("Order placement failed: %s", response)
                return None

        except Exception as e:
            logger.error("Order submission error: %s", e)
            return None

    def get_order_status(self, order_id: str) -> Optional[dict]:
        """Check the status of a placed order."""
        try:
            response = self.fyers.orderbook()
            if response.get("s") == "ok":
                for order in response.get("orderBook", []):
                    if order.get("id") == order_id:
                        return order
            return None
        except Exception as e:
            logger.error("Order status check error: %s", e)
            return None
