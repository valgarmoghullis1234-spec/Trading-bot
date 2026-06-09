"""
Position Tracker — Tracks open positions, unrealized P&L, and trade history.

Trade data is persisted to a daily JSON file so it survives restarts.
Provides methods for the agent loop, risk manager, and auto square-off
to query current state.
"""

import json
import logging
import threading
from datetime import datetime
from pathlib import Path
from typing import Optional

import pytz

from config import (
    NIFTY_LOT_SIZE, BANKNIFTY_LOT_SIZE,
    CREDIT_SPREAD_NET_SL_PCT, CREDIT_SPREAD_NET_TP_PCT,
)

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("position_tracker")


class Trade:
    """Represents a single trade with entry/exit details."""

    def __init__(
        self,
        trade_id: str,
        symbol: str,
        instrument: str,
        strategy: str,
        strike: int,
        expiry: str,
        side: int,
        quantity: int,
        lot_size: int,
        entry_premium: float,
        entry_time: datetime,
        stop_loss_premium: Optional[float] = None,
        profit_target_premium: Optional[float] = None,
        reasoning: str = "",
        confidence: float = 0.0,
        order_id: str = "",
        spread_group_id: Optional[str] = None,
        strike_sell: Optional[int] = None,
        strike_buy: Optional[int] = None,
        credit_received: Optional[float] = None,
        max_loss: Optional[float] = None,
        option_side: Optional[int] = None,
    ):
        self.trade_id = trade_id
        self.symbol = symbol
        self.instrument = instrument
        self.strategy = strategy
        self.strike = strike
        self.expiry = expiry
        self.side = side  # Signal direction (-1 bearish, +1 bullish)
        self.option_side = option_side or side  # Actual option side (for directional: LONG=+1, SHORT=-1)
        self.quantity = quantity
        self.lot_size = lot_size
        self.entry_premium = entry_premium
        self.entry_time = entry_time
        self.stop_loss_premium = stop_loss_premium
        self.profit_target_premium = profit_target_premium
        self.reasoning = reasoning
        self.confidence = confidence
        self.order_id = order_id
        self.spread_group_id = spread_group_id

        # Spread-specific fields (for credit/debit spreads)
        self.strike_sell = strike_sell
        self.strike_buy = strike_buy
        self.credit_received = credit_received
        self.max_loss = max_loss

        # Exit fields — populated on close
        self.exit_premium: Optional[float] = None
        self.exit_time: Optional[datetime] = None
        self.exit_reason: str = ""
        self.exit_order_id: str = ""
        self.is_open: bool = True

    @property
    def total_qty(self) -> int:
        """Total quantity in shares (lots * lot_size)."""
        return self.quantity * self.lot_size

    @property
    def entry_cost(self) -> float:
        """Total cost of entry."""
        return self.entry_premium * self.total_qty

    def transaction_charges(self) -> float:
        """Calculate total transaction charges (entry + exit) for this trade.

        Includes: brokerage, STT, exchange txn charges, SEBI, stamp duty, GST.
        Returns total charges as a positive number.
        """
        from config import (
            BROKERAGE_PER_ORDER, STT_BUY_RATE, STT_SELL_RATE, EXCHANGE_TXN_CHARGE_RATE,
            SEBI_CHARGE_RATE, STAMP_DUTY_BUY_RATE, GST_RATE,
        )
        qty = self.total_qty
        entry_turnover = self.entry_premium * qty
        exit_turnover = (self.exit_premium or self.entry_premium) * qty

        # Brokerage: flat per order (entry + exit = 2 orders)
        brokerage = BROKERAGE_PER_ORDER * 2

        # STT: applied on both buy and sell sides (Budget 2024 rates)
        # BUY trade:  entry=buy (0.05%), exit=sell (0.10%)
        # SELL trade: entry=sell (0.10%), exit=buy (0.05%)
        if self.side == -1:
            stt = entry_turnover * STT_SELL_RATE + exit_turnover * STT_BUY_RATE
        else:
            stt = entry_turnover * STT_BUY_RATE + exit_turnover * STT_SELL_RATE

        # Exchange transaction charges on total turnover
        total_turnover = entry_turnover + exit_turnover
        exchange = total_turnover * EXCHANGE_TXN_CHARGE_RATE

        # SEBI charges
        sebi = total_turnover * SEBI_CHARGE_RATE

        # Stamp duty: only on buy-side
        if self.side == 1:
            stamp = entry_turnover * STAMP_DUTY_BUY_RATE
        else:
            stamp = exit_turnover * STAMP_DUTY_BUY_RATE

        # GST: 18% on (brokerage + exchange + SEBI)
        gst = (brokerage + exchange + sebi) * GST_RATE

        return round(brokerage + stt + exchange + sebi + stamp + gst, 2)

    @property
    def gross_pnl(self) -> float:
        """Gross P&L before transaction charges."""
        if self.exit_premium is None:
            return 0.0
        return (self.exit_premium - self.entry_premium) * self.total_qty * self.option_side

    @property
    def pnl(self) -> float:
        """Net realized P&L after transaction charges.
        For BUY (side=1): profit when exit > entry.
        For SELL (side=-1): profit when exit < entry."""
        if self.exit_premium is None:
            return 0.0
        return self.gross_pnl - self.transaction_charges()

    @property
    def pnl_pct(self) -> float:
        """P&L as percentage of entry premium."""
        if self.exit_premium is None or self.entry_premium <= 0:
            return 0.0
        return ((self.exit_premium - self.entry_premium) / self.entry_premium) * 100 * self.option_side

    @property
    def outcome(self) -> str:
        """Trade outcome label."""
        if self.is_open:
            return "OPEN"
        if self.pnl > 0:
            return "PROFIT"
        elif self.pnl < 0:
            return "LOSS"
        return "BREAKEVEN"

    def unrealized_pnl(self, current_premium: float) -> float:
        """Calculate unrealized P&L given current premium.
        For BUY (side=1): profit when price goes up.
        For SELL (side=-1): profit when price goes down."""
        return (current_premium - self.entry_premium) * self.total_qty * self.option_side

    def unrealized_pnl_pct(self, current_premium: float) -> float:
        """Unrealized P&L as percentage."""
        if self.entry_premium <= 0:
            return 0.0
        return ((current_premium - self.entry_premium) / self.entry_premium) * 100 * self.option_side

    def close(self, exit_premium: float, exit_reason: str, exit_order_id: str = ""):
        """Mark trade as closed."""
        self.exit_premium = exit_premium
        self.exit_time = datetime.now(IST)
        self.exit_reason = exit_reason
        self.exit_order_id = exit_order_id
        self.is_open = False
        logger.info(
            "Trade %s closed: exit=%.2f reason=%s pnl=%.2f (%.1f%%)",
            self.trade_id, exit_premium, exit_reason, self.pnl, self.pnl_pct,
        )

    def to_dict(self) -> dict:
        """Serialize trade to dict."""
        return {
            "trade_id": self.trade_id,
            "symbol": self.symbol,
            "instrument": self.instrument,
            "strategy": self.strategy,
            "strike": self.strike,
            "expiry": self.expiry,
            "side": self.side,
            "quantity": self.quantity,
            "lot_size": self.lot_size,
            "entry_premium": self.entry_premium,
            "entry_time": self.entry_time.strftime("%Y-%m-%d %H:%M:%S") if self.entry_time else None,
            "stop_loss_premium": self.stop_loss_premium,
            "profit_target_premium": self.profit_target_premium,
            "reasoning": self.reasoning,
            "confidence": self.confidence,
            "order_id": self.order_id,
            "strike_sell": self.strike_sell,
            "strike_buy": self.strike_buy,
            "credit_received": self.credit_received,
            "exit_premium": self.exit_premium,
            "exit_time": self.exit_time.strftime("%Y-%m-%d %H:%M:%S") if self.exit_time else None,
            "exit_reason": self.exit_reason,
            "exit_order_id": self.exit_order_id,
            "is_open": self.is_open,
            "option_side": self.option_side,
            "gross_pnl": self.gross_pnl,
            "charges": self.transaction_charges(),
            "pnl": self.pnl,
            "pnl_pct": self.pnl_pct,
            "outcome": self.outcome,
            "spread_group_id": self.spread_group_id,
        }


TRADES_DIR = Path(__file__).parent.parent / "data" / "trades"


class PositionTracker:
    """
    Tracks all open and closed trades for the current session.
    Thread-safe for use across agent loop, risk manager, and square-off.
    Persists trades to a daily JSON file under data/trades/.
    """

    def __init__(self):
        self._trades: dict[str, Trade] = {}
        self._trade_counter = 0
        self._lock = threading.Lock()
        self._daily_starting_balance: float = 0.0
        self._on_trade_close_callback = None
        self._load_today_trades()

    def set_on_trade_close(self, callback):
        """
        Register a callback to invoke when a trade is closed.
        Callback signature: callback(trade: Trade)
        """
        self._on_trade_close_callback = callback

    def set_daily_balance(self, balance: float):
        """Set the starting balance for the day (for P&L calculations)."""
        self._daily_starting_balance = balance
        logger.info("Daily starting balance set: %.2f", balance)

    @property
    def daily_starting_balance(self) -> float:
        return self._daily_starting_balance

    # ─── Persistence ───────────────────────────────────────────

    def _trades_file(self) -> Path:
        """Path to today's trades JSON file."""
        today = datetime.now(IST).strftime("%Y-%m-%d")
        return TRADES_DIR / f"trades_{today}.json"

    def _save_trades(self):
        """Persist all trades to today's JSON file."""
        try:
            TRADES_DIR.mkdir(parents=True, exist_ok=True)
            data = [t.to_dict() for t in self._trades.values()]
            self._trades_file().write_text(
                json.dumps(data, indent=2, default=str), encoding="utf-8"
            )
        except Exception as e:
            logger.error("Failed to save trades: %s", e)

    def _load_today_trades(self):
        """Load trades from today's JSON file if it exists."""
        trades_file = self._trades_file()
        if not trades_file.exists():
            return
        try:
            data = json.loads(trades_file.read_text(encoding="utf-8"))
            for td in data:
                trade = Trade(
                    trade_id=td["trade_id"],
                    symbol=td["symbol"],
                    instrument=td["instrument"],
                    strategy=td["strategy"],
                    strike=td["strike"],
                    expiry=td.get("expiry", ""),
                    side=td["side"],
                    quantity=td["quantity"],
                    lot_size=td["lot_size"],
                    entry_premium=td["entry_premium"],
                    entry_time=datetime.strptime(td["entry_time"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=IST) if td.get("entry_time") else datetime.now(IST),
                    stop_loss_premium=td.get("stop_loss_premium"),
                    profit_target_premium=td.get("profit_target_premium"),
                    reasoning=td.get("reasoning", ""),
                    confidence=td.get("confidence", 0.0),
                    order_id=td.get("order_id", ""),
                    spread_group_id=td.get("spread_group_id"),
                    strike_sell=td.get("strike_sell"),
                    strike_buy=td.get("strike_buy"),
                    credit_received=td.get("credit_received"),
                    option_side=td.get("option_side"),
                )
                # Restore exit state if trade was closed
                if not td.get("is_open", True):
                    trade.exit_premium = td.get("exit_premium")
                    trade.exit_time = datetime.strptime(td["exit_time"], "%Y-%m-%d %H:%M:%S").replace(tzinfo=IST) if td.get("exit_time") else None
                    trade.exit_reason = td.get("exit_reason", "")
                    trade.exit_order_id = td.get("exit_order_id", "")
                    trade.is_open = False

                self._trades[trade.trade_id] = trade
                try:
                    counter_val = int(trade.trade_id.split("_")[-1])
                    self._trade_counter = max(self._trade_counter, counter_val)
                except (ValueError, IndexError):
                    pass

            logger.info("Loaded %d trades from %s", len(data), trades_file.name)
        except Exception as e:
            logger.error("Failed to load trades from %s: %s", trades_file, e)

    def _generate_trade_id(self) -> str:
        """Generate a unique trade ID."""
        self._trade_counter += 1
        now = datetime.now(IST)
        return f"T{now.strftime('%Y%m%d')}_{self._trade_counter:04d}"

    def add_trade(
        self,
        symbol: str,
        instrument: str,
        strategy: str,
        strike: int,
        expiry: str,
        side: int,
        quantity: int,
        entry_premium: float,
        stop_loss_premium: Optional[float] = None,
        profit_target_premium: Optional[float] = None,
        reasoning: str = "",
        confidence: float = 0.0,
        order_id: str = "",
        spread_group_id: Optional[str] = None,
        strike_sell: Optional[int] = None,
        strike_buy: Optional[int] = None,
        credit_received: Optional[float] = None,
        max_loss: Optional[float] = None,
        option_side: Optional[int] = None,
    ) -> Trade:
        """
        Record a new trade entry.

        Returns:
            The created Trade object.
        """
        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE

        with self._lock:
            trade_id = self._generate_trade_id()
            trade = Trade(
                trade_id=trade_id,
                symbol=symbol,
                instrument=instrument,
                strategy=strategy,
                strike=strike,
                expiry=expiry,
                side=side,
                quantity=quantity,
                lot_size=lot_size,
                entry_premium=entry_premium,
                entry_time=datetime.now(IST),
                stop_loss_premium=stop_loss_premium,
                profit_target_premium=profit_target_premium,
                reasoning=reasoning,
                confidence=confidence,
                order_id=order_id,
                spread_group_id=spread_group_id,
                strike_sell=strike_sell,
                strike_buy=strike_buy,
                credit_received=credit_received,
                max_loss=max_loss,
                option_side=option_side,
            )
            self._trades[trade_id] = trade

        logger.info(
            "Trade added: %s %s %s strike=%d qty=%d premium=%.2f",
            trade_id, strategy, symbol, strike, quantity, entry_premium,
        )
        self._save_trades()
        return trade

    def close_trade(
        self,
        trade_id: str,
        exit_premium: float,
        exit_reason: str,
        exit_order_id: str = "",
    ) -> Optional[Trade]:
        """Close an open trade by ID."""
        with self._lock:
            trade = self._trades.get(trade_id)
            if trade is None:
                logger.warning("Trade %s not found", trade_id)
                return None
            if not trade.is_open:
                logger.warning("Trade %s already closed", trade_id)
                return None
            logger.info("🔴 Closing trade %s: %s (reason: %s)", trade_id, trade.symbol, exit_reason)
            trade.close(exit_premium, exit_reason, exit_order_id)

        self._save_trades()

        # Fire post-close callback (outside lock to avoid deadlocks)
        if self._on_trade_close_callback:
            try:
                self._on_trade_close_callback(trade)
            except Exception as e:
                logger.error("on_trade_close callback failed for %s: %s", trade_id, e)

        return trade

    def get_open_trades(self) -> list[Trade]:
        """Return all currently open trades."""
        with self._lock:
            return [t for t in self._trades.values() if t.is_open]

    def get_closed_trades(self) -> list[Trade]:
        """Return all closed trades for today only (filters by exit date)."""
        today = datetime.now(IST).date()
        with self._lock:
            return [
                t for t in self._trades.values()
                if not t.is_open
                and t.exit_time is not None
                and t.exit_time.date() == today
            ]

    def get_all_trades(self) -> list[Trade]:
        """Return all trades."""
        with self._lock:
            return list(self._trades.values())

    def get_trade(self, trade_id: str) -> Optional[Trade]:
        """Get a trade by ID."""
        with self._lock:
            return self._trades.get(trade_id)

    def open_position_count(self) -> int:
        """Number of currently open positions (spreads count as 1, not per-leg)."""
        open_trades = self.get_open_trades()
        spread_groups = {t.spread_group_id for t in open_trades if getattr(t, "spread_group_id", None)}
        solo_count = sum(1 for t in open_trades if not getattr(t, "spread_group_id", None))
        return len(spread_groups) + solo_count

    def total_deployed_capital(self) -> float:
        """Net capital deployed across all open positions.

        For credit spread legs (side=-1), the premium is received, not paid,
        so it reduces the total deployed capital.  Grouped by spread_group_id
        to compute net cost per spread correctly.
        """
        open_trades = self.get_open_trades()
        # Group by spread_group_id; standalone trades get their own key
        groups: dict[str, list] = {}
        for t in open_trades:
            key = getattr(t, "spread_group_id", None) or t.trade_id
            groups.setdefault(key, []).append(t)

        total = 0.0
        for legs in groups.values():
            if len(legs) == 1:
                # Standalone trade — always a debit (buy)
                total += legs[0].entry_cost
            else:
                # Multi-leg spread — net cost (sell legs are credit)
                net = sum(t.side * t.entry_premium * t.total_qty for t in legs)
                # For credit spreads net is negative (received credit).
                # Capital at risk = max loss = spread width × qty, but we use
                # the margin requirement approximation: abs(net) for debit
                # spreads, or (spread_width × lot_size × lots - credit) for
                # credit spreads.
                if net >= 0:
                    # Debit spread — net premium paid
                    total += net
                else:
                    # Credit spread — capital at risk is the margin/max-loss,
                    # not the credit received.
                    # For 2-leg spreads: width = strike difference
                    # For Iron Condor (4 legs): max loss = wider spread width
                    #   (only one side can lose at a time)
                    lot_size = legs[0].lot_size
                    qty = legs[0].quantity  # same across legs
                    credit = abs(net)

                    if len(legs) == 4:
                        # Iron Condor: compute each side's width separately
                        put_strikes = sorted(t.strike for t in legs if "PE" in t.symbol)
                        call_strikes = sorted(t.strike for t in legs if "CE" in t.symbol)
                        put_width = (put_strikes[-1] - put_strikes[0]) if len(put_strikes) == 2 else 0
                        call_width = (call_strikes[-1] - call_strikes[0]) if len(call_strikes) == 2 else 0
                        spread_width = max(put_width, call_width)
                    else:
                        strikes = sorted(set(t.strike for t in legs))
                        spread_width = (strikes[-1] - strikes[0]) if len(strikes) > 1 else 0

                    max_loss = spread_width * lot_size * qty - credit
                    total += max(0, max_loss)
        return total

    def daily_realized_pnl(self) -> float:
        """Sum of realized P&L from all closed trades today."""
        return sum(t.pnl for t in self.get_closed_trades())

    def daily_unrealized_pnl(self, current_premiums: dict[str, float]) -> float:
        """
        Sum of unrealized P&L for all open trades.

        Args:
            current_premiums: Dict mapping symbol -> current premium price.
        """
        total = 0.0
        for trade in self.get_open_trades():
            premium = current_premiums.get(trade.symbol, trade.entry_premium)
            total += trade.unrealized_pnl(premium)
        return total

    def daily_total_pnl(self, current_premiums: dict[str, float]) -> float:
        """Total P&L = realized + unrealized."""
        return self.daily_realized_pnl() + self.daily_unrealized_pnl(current_premiums)

    def get_open_symbols(self) -> list[str]:
        """Return list of symbols with open positions."""
        return [t.symbol for t in self.get_open_trades()]

    def get_trade_by_id(self, trade_id: str):
        """Return a Trade object by its trade_id, or None."""
        return self._trades.get(trade_id)

    def get_spread_legs(self, spread_group_id: str) -> list:
        """Return all open trades in a spread group."""
        with self._lock:
            return [
                t for t in self._trades.values()
                if t.is_open and getattr(t, "spread_group_id", None) == spread_group_id
            ]

    def get_open_positions_display(self) -> list[dict]:
        """Return open positions in dashboard-friendly format.

        For multi-leg strategies (spreads), shows summary row with individual legs
        indented beneath it (matching V1 display style).
        """
        open_trades = self.get_open_trades()

        # Group trades by spread_group_id
        groups: dict[str, list] = {}
        for t in open_trades:
            gid = getattr(t, "spread_group_id", None)
            if gid:
                groups.setdefault(gid, []).append(t)

        positions = []
        processed_spreads = set()

        for t in open_trades:
            gid = getattr(t, "spread_group_id", None)

            # Handle spread summary + legs
            if gid and gid not in processed_spreads and gid in groups and len(groups[gid]) > 1:
                legs = groups[gid]
                processed_spreads.add(gid)

                # Create summary row with combined strikes
                strikes_str = "/".join(str(leg.strike) for leg in sorted(legs, key=lambda x: x.strike))
                entry_total = sum(leg.side * leg.entry_premium for leg in legs)

                # Net credit per lot = abs(sell_leg_premium - buy_leg_premium)
                net_credit = round(abs(entry_total), 2)
                spread_sl = round(net_credit * (1 + CREDIT_SPREAD_NET_SL_PCT), 2) if net_credit > 0 else ""
                spread_tp = round(net_credit * (1 - CREDIT_SPREAD_NET_TP_PCT), 2) if net_credit > 0 else ""

                summary_row = {
                    "instrument": legs[0].instrument,
                    "strike": strikes_str,
                    "expiry": legs[0].expiry,
                    "type": legs[0].strategy,
                    "qty": "",
                    "entry": net_credit,
                    "entry_time": legs[0].entry_time.strftime("%H:%M:%S") if legs[0].entry_time else "",
                    "ltp": net_credit,
                    "pnl": 0.0,
                    "sl": spread_sl,
                    "target": spread_tp,
                    "trade_id": gid,
                    "is_spread": True,
                    "is_spread_summary": True,
                    "is_spread_leg": False,
                    "spread_group_id": gid,
                    "leg_count": len(legs),
                }
                positions.append(summary_row)

                # Add individual leg rows — legs exit as a unit so no independent SL/TP
                for leg in sorted(legs, key=lambda x: x.strike):
                    option_type = "CE" if "CE" in leg.symbol else "PE"
                    side_label = "SELL" if leg.side == -1 else "BUY"

                    leg_row = {
                        "instrument": leg.instrument,
                        "strike": leg.strike,
                        "expiry": leg.expiry,
                        "type": f"{side_label} {option_type}",
                        "qty": leg.quantity * leg.lot_size,
                        "entry": leg.entry_premium,
                        "entry_time": leg.entry_time.strftime("%H:%M:%S") if leg.entry_time else "",
                        "ltp": leg.entry_premium,
                        "pnl": 0.0,
                        "sl": 0,
                        "target": 0,
                        "trade_id": leg.trade_id,
                        "is_spread": True,
                        "is_spread_summary": False,
                        "is_spread_leg": True,
                        "spread_group_id": gid,
                        "leg_count": len(legs),
                    }
                    positions.append(leg_row)

            # Handle single-leg or non-spread trades
            elif not gid or (gid and gid not in processed_spreads):
                option_type = "CE" if "CE" in t.symbol else "PE"

                # For directional strategies, use the strategy itself to determine the side label
                # LONG strategies always BUY, SHORT strategies always SELL
                if "LONG" in t.strategy:
                    side_label = "BUY"
                elif "SHORT" in t.strategy:
                    side_label = "SELL"
                else:
                    # For spreads and other strategies, use the trade side
                    side_label = "SELL" if t.side == -1 else "BUY"

                type_label = f"{t.strategy} ({side_label} {option_type})"

                positions.append({
                    "instrument": t.instrument,
                    "strike": t.strike,
                    "expiry": t.expiry,
                    "type": type_label,
                    "qty": t.quantity * t.lot_size,
                    "entry": t.entry_premium,
                    "entry_time": t.entry_time.strftime("%H:%M:%S") if t.entry_time else "",
                    "ltp": t.entry_premium,
                    "pnl": 0.0,
                    "sl": t.stop_loss_premium or 0,
                    "target": t.profit_target_premium or 0,
                    "trade_id": t.trade_id,
                    "is_spread": False,
                    "is_spread_summary": False,
                    "is_spread_leg": False,
                    "spread_group_id": gid,
                    "leg_count": 1,
                })

        return positions

    def get_trade_summary(self) -> dict:
        """Return a summary of today's trading activity."""
        closed = self.get_closed_trades()
        open_trades = self.get_open_trades()
        winners = [t for t in closed if t.pnl > 0]
        losers = [t for t in closed if t.pnl < 0]

        return {
            "total_trades": len(self._trades),
            "open_positions": len(open_trades),
            "closed_trades": len(closed),
            "winners": len(winners),
            "losers": len(losers),
            "win_rate": len(winners) / len(closed) * 100 if closed else 0,
            "realized_pnl": self.daily_realized_pnl(),
            "starting_balance": self._daily_starting_balance,
            "open_trades": [t.to_dict() for t in open_trades],
            "closed_trades": [t.to_dict() for t in closed],
        }

    def get_open_positions(self) -> dict[str, dict]:
        """Get all open positions as a dict {trade_id: position_data}."""
        open_trades = self.get_open_trades()
        positions = {}
        for trade in open_trades:
            positions[trade.trade_id] = {
                'trade_id': trade.trade_id,
                'symbol': trade.symbol,
                'qty': trade.quantity,
                'side': trade.side,
                'entry_price': trade.entry_premium,
                'entry_time': trade.entry_time.isoformat(),
                'strategy': trade.strategy,
                'strike': trade.strike,
            }
        return positions

    def get_position(self, trade_id: str) -> Optional[dict]:
        """Get a single position by trade_id."""
        trade = self.get_trade(trade_id)
        if trade and trade.is_open:
            return {
                'trade_id': trade.trade_id,
                'symbol': trade.symbol,
                'qty': trade.quantity,
                'side': trade.side,
                'entry_price': trade.entry_premium,
                'entry_time': trade.entry_time.isoformat(),
                'strategy': trade.strategy,
                'strike': trade.strike,
            }
        return None

    def close_position(self, trade_id: str, exit_premium: float = 0.0, exit_reason: str = "MANUAL_SQUAREOFF") -> bool:
        """Close a position by trade_id."""
        try:
            trade = self.get_trade(trade_id)
            if trade and trade.is_open:
                # Use current market price as exit premium if not provided
                if exit_premium <= 0:
                    exit_premium = trade.entry_premium * 0.5  # Rough estimate for squareoff

                self.close_trade(trade_id, exit_premium, exit_reason)
                logger.info(f"Position {trade_id} closed via {exit_reason}")
                return True
            else:
                logger.warning(f"Position {trade_id} not found or already closed")
                return False
        except Exception as e:
            logger.error(f"Error closing position {trade_id}: {e}")
            return False

    def reset(self):
        """Reset all trades (for new trading day)."""
        with self._lock:
            self._trades.clear()
            self._trade_counter = 0
        logger.info("Position tracker reset for new session")
