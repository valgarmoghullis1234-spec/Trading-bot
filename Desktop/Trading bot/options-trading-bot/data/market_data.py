"""
Market Data Module — Fyers WebSocket + REST for real-time and historical data.

Provides:
- Real-time spot prices (Nifty, BankNifty) via WebSocket
- Historical 1-min candles via REST (for indicator calculation)
- India VIX live feed
- Available balance / funds check
"""

import logging
import threading
import time
from datetime import datetime, timedelta
from typing import Optional

import pandas as pd
import pytz

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("market_data")


class MarketData:
    """Manages all market data feeds from Fyers API."""

    # Fyers symbol format for indices
    NIFTY_SYMBOL = "NSE:NIFTY50-INDEX"
    BANKNIFTY_SYMBOL = "NSE:NIFTYBANK-INDEX"
    VIX_SYMBOL = "NSE:INDIAVIX-INDEX"

    def __init__(self, fyers_client):
        self.fyers = fyers_client
        self._latest_prices = {}
        self._ws_connected = False
        self._ws = None
        self._lock = threading.Lock()

    # ─── REST API Methods ────────────────────────────────────────

    def get_quote(self, symbol: str) -> dict:
        """Fetch a single quote via REST API."""
        # Skip obviously invalid symbols (malformed constructed ones)
        if symbol and len(symbol) > 30:  # Reasonable max length for NSE symbol
            logger.warning("Skipping malformed symbol (too long): %s", symbol)
            return {}

        try:
            response = self.fyers.quotes({"symbols": symbol})
            logger.debug("Raw quote response for %s: %s", symbol, response)
            if response.get("s") == "ok" and response.get("d"):
                return response["d"][0]["v"]
            if response.get("code") == 429:  # Rate limit
                logger.warning("Rate limited on quote fetch for %s", symbol)
            else:
                logger.debug("Quote fetch failed for %s: %s", symbol, response)
            return {}
        except Exception as e:
            logger.error("Quote fetch error for %s: %s", symbol, e)
            return {}

    def get_nifty_spot(self) -> float:
        """Get current Nifty 50 spot price."""
        quote = self.get_quote(self.NIFTY_SYMBOL)
        return float(quote.get("lp", 0))

    def get_banknifty_spot(self) -> float:
        """Get current BankNifty spot price."""
        quote = self.get_quote(self.BANKNIFTY_SYMBOL)
        return float(quote.get("lp", 0))

    def get_india_vix(self) -> float:
        """Get current India VIX value."""
        quote = self.get_quote(self.VIX_SYMBOL)
        return float(quote.get("lp", 0))

    @staticmethod
    def best_price(v: dict) -> float:
        """Extract best available price from a Fyers quote dict.

        Tries: lp → mid(ask_price, bid_price) → prev_close_price.
        Returns 0.0 if no valid price found.
        """
        lp = float(v.get("lp", 0) or 0)
        if lp > 0:
            return lp
        ask = float(v.get("ask_price", 0) or 0)
        bid = float(v.get("bid_price", 0) or 0)
        if ask > 0 and bid > 0:
            return round((ask + bid) / 2, 2)
        if ask > 0:
            return ask
        if bid > 0:
            return bid
        return float(v.get("prev_close_price", 0) or 0)

    def get_multiple_quotes(self, symbols: list[str]) -> dict:
        """Fetch quotes for multiple symbols at once.

        Returns dict keyed by BOTH the original request symbol AND any
        alternative names Fyers provides (short_name, symbol, original_name).
        Values are always the quote dict containing 'lp', 'bid', 'ask', etc.
        """
        try:
            symbol_str = ",".join(symbols)
            response = self.fyers.quotes({"symbols": symbol_str})
            logger.debug("Quote raw response for %s: %s", symbols, response)
            if response.get("s") == "ok" and response.get("d"):
                result = {}
                for idx, item in enumerate(response["d"]):
                    if isinstance(item, dict) and "v" in item:
                        v = item["v"]
                        # Index by all name variants Fyers may return
                        for field in ("short_name", "symbol", "original_name"):
                            name = v.get(field, "")
                            if name:
                                result[name] = v
                        # Also index by the original request symbol for this slot
                        if idx < len(symbols):
                            result[symbols[idx]] = v
                    elif isinstance(item, dict) and "n" in item:
                        # Alternate Fyers response format: extract 'v' if present
                        val = item.get("v", item)
                        result[item["n"]] = val
                        if idx < len(symbols):
                            result[symbols[idx]] = val
                return result
            logger.warning("Multi-quote fetch failed for %s: %s", symbols, response)
            return {}
        except Exception as e:
            logger.error("Multi-quote error for %s: %s", symbols, e)
            return {}

    def get_market_snapshot(self) -> dict:
        """Get a complete market snapshot: Nifty, BankNifty, VIX with change %.

        Prefers live WebSocket prices (populated by start_websocket()) when
        available so the dashboard can refresh without making REST API calls.
        Falls back to REST quotes if WebSocket has not yet received data.
        """
        # ── Try WebSocket prices first (real-time, no API quota cost) ──
        ws_nifty = self.get_ws_price(self.NIFTY_SYMBOL) or {}
        ws_bnf = self.get_ws_price(self.BANKNIFTY_SYMBOL) or {}
        ws_vix = self.get_ws_price(self.VIX_SYMBOL) or {}

        nifty = float(ws_nifty.get("ltp", ws_nifty.get("lp", 0)))
        banknifty = float(ws_bnf.get("ltp", ws_bnf.get("lp", 0)))
        vix = float(ws_vix.get("ltp", ws_vix.get("lp", 0)))

        # Change fields may not be in every WS tick — keep as 0 if absent
        nifty_chp = float(ws_nifty.get("chp", 0))
        banknifty_chp = float(ws_bnf.get("chp", 0))
        vix_chp = float(ws_vix.get("chp", 0))
        nifty_ch = float(ws_nifty.get("ch", 0))
        banknifty_ch = float(ws_bnf.get("ch", 0))
        vix_ch = float(ws_vix.get("ch", 0))

        # ── REST fallback if WebSocket hasn't received data yet ────────
        if nifty == 0 or banknifty == 0:
            logger.debug("WebSocket prices unavailable — falling back to REST quotes")
            quotes = self.get_multiple_quotes([
                self.NIFTY_SYMBOL,
                self.BANKNIFTY_SYMBOL,
                self.VIX_SYMBOL,
            ])
            nifty_q = quotes.get(self.NIFTY_SYMBOL, {})
            banknifty_q = quotes.get(self.BANKNIFTY_SYMBOL, {})
            vix_q = quotes.get(self.VIX_SYMBOL, {})

            nifty = float(nifty_q.get("lp", 0)) or nifty
            banknifty = float(banknifty_q.get("lp", 0)) or banknifty
            vix = float(vix_q.get("lp", 0)) or vix
            nifty_chp = float(nifty_q.get("chp", 0)) or nifty_chp
            banknifty_chp = float(banknifty_q.get("chp", 0)) or banknifty_chp
            vix_chp = float(vix_q.get("chp", 0)) or vix_chp
            nifty_ch = float(nifty_q.get("ch", 0)) or nifty_ch
            banknifty_ch = float(banknifty_q.get("ch", 0)) or banknifty_ch
            vix_ch = float(vix_q.get("ch", 0)) or vix_ch

            # Last-resort individual quote fallback
            if nifty == 0:
                nifty = self.get_nifty_spot()
            if banknifty == 0:
                banknifty = self.get_banknifty_spot()
            if vix == 0:
                vix = self.get_india_vix()

        return {
            "nifty_spot": nifty,
            "banknifty_spot": banknifty,
            "india_vix": vix,
            "nifty_chp": nifty_chp,
            "banknifty_chp": banknifty_chp,
            "vix_chp": vix_chp,
            "nifty_ch": nifty_ch,
            "banknifty_ch": banknifty_ch,
            "vix_ch": vix_ch,
            "timestamp": datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S"),
        }

    # ─── Historical Data ─────────────────────────────────────────

    def get_historical_candles(
        self,
        symbol: str,
        resolution: str = "1",
        days_back: int = 1,
    ) -> pd.DataFrame:
        """
        Fetch historical candles for indicator calculation.

        Args:
            symbol: Fyers symbol (e.g. "NSE:NIFTY50-INDEX")
            resolution: Candle interval ("1" = 1 min, "5" = 5 min, "D" = daily)
            days_back: Number of days of history to fetch

        Returns:
            DataFrame with columns: timestamp, open, high, low, close, volume
        """
        now = datetime.now(IST)
        range_from = (now - timedelta(days=days_back)).strftime("%Y-%m-%d")
        range_to = now.strftime("%Y-%m-%d")

        try:
            data = {
                "symbol": symbol,
                "resolution": resolution,
                "date_format": "1",
                "range_from": range_from,
                "range_to": range_to,
                "cont_flag": "1",
            }
            response = self.fyers.history(data)

            if response.get("s") == "ok" and response.get("candles"):
                df = pd.DataFrame(
                    response["candles"],
                    columns=["timestamp", "open", "high", "low", "close", "volume"],
                )
                df["timestamp"] = pd.to_datetime(df["timestamp"], unit="s", utc=True)
                df["timestamp"] = df["timestamp"].dt.tz_convert(IST)
                df = df.sort_values("timestamp").reset_index(drop=True)
                return df
            else:
                logger.warning("History fetch failed for %s: %s", symbol, response)
                return pd.DataFrame()

        except Exception as e:
            logger.error("History fetch error for %s: %s", symbol, e)
            return pd.DataFrame()

    def get_nifty_1min_candles(self, days_back: int = 1) -> pd.DataFrame:
        """Get Nifty 50 1-minute candles."""
        return self.get_historical_candles(self.NIFTY_SYMBOL, "1", days_back)

    def get_banknifty_1min_candles(self, days_back: int = 1) -> pd.DataFrame:
        """Get BankNifty 1-minute candles."""
        return self.get_historical_candles(self.BANKNIFTY_SYMBOL, "1", days_back)

    # ─── Funds / Balance ─────────────────────────────────────────

    def get_available_balance(self) -> float:
        """Get available trading balance from Fyers account."""
        try:
            response = self.fyers.funds()
            if response.get("s") == "ok":
                for item in response.get("fund_limit", []):
                    if item.get("title") == "Available Balance":
                        return float(item.get("equityAmount", 0))
            logger.warning("Funds fetch failed: %s", response)
            return 0.0
        except Exception as e:
            logger.error("Funds fetch error: %s", e)
            return 0.0

    def get_total_balance(self) -> float:
        """Get total balance (for risk calculations)."""
        try:
            response = self.fyers.funds()
            if response.get("s") == "ok":
                for item in response.get("fund_limit", []):
                    if item.get("title") == "Total Balance":
                        return float(item.get("equityAmount", 0))
            return 0.0
        except Exception as e:
            logger.error("Total balance fetch error: %s", e)
            return 0.0

    # ─── Open Positions ──────────────────────────────────────────

    def get_open_positions(self) -> list:
        """Get list of current open positions."""
        try:
            response = self.fyers.positions()
            if response.get("s") == "ok":
                positions = response.get("netPositions", [])
                return [p for p in positions if p.get("netQty", 0) != 0]
            logger.warning("Positions fetch failed: %s", response)
            return []
        except Exception as e:
            logger.error("Positions fetch error: %s", e)
            return []

    def get_todays_orders(self) -> list:
        """Get all orders placed today."""
        try:
            response = self.fyers.orderbook()
            if response.get("s") == "ok":
                return response.get("orderBook", [])
            return []
        except Exception as e:
            logger.error("Orderbook fetch error: %s", e)
            return []

    # ─── WebSocket (Real-Time Feed) ──────────────────────────────

    def start_websocket(self, symbols: Optional[list[str]] = None):
        """
        Start WebSocket connection for real-time price updates.
        Prices are stored in self._latest_prices dict.
        """
        if symbols is None:
            symbols = [self.NIFTY_SYMBOL, self.BANKNIFTY_SYMBOL, self.VIX_SYMBOL]

        def on_message(message):
            if isinstance(message, dict) and "symbol" in message:
                sym = message["symbol"]
                with self._lock:
                    self._latest_prices[sym] = message
                    # Also store without exchange prefix so lookups work either way
                    if ":" in sym:
                        self._latest_prices[sym.split(":", 1)[1]] = message

        def on_error(message):
            logger.error("WebSocket error: %s", message)

        def on_close(message):
            logger.warning("WebSocket closed: %s", message)
            self._ws_connected = False

        def on_open():
            logger.info("WebSocket connected")
            self._ws_connected = True

        try:
            from fyers_apiv3.FyersWebsocket import data_ws
            import os
            access_token = self.fyers.token

            # Get log directory safely — extract directory from FileHandler
            log_path = ""
            for handler in logging.getLogger().handlers:
                if hasattr(handler, 'baseFilename'):
                    log_path = os.path.dirname(str(handler.baseFilename))
                    # Ensure directory exists
                    if log_path and not os.path.exists(log_path):
                        os.makedirs(log_path, exist_ok=True)
                    break

            self._ws = data_ws.FyersDataSocket(
                access_token=access_token,
                log_path=log_path,
                litemode=True,
                write_to_file=False,
                reconnect=True,
                on_connect=on_open,
                on_close=on_close,
                on_error=on_error,
                on_message=on_message,
            )
            self._ws.subscribe(symbols=symbols, data_type="SymbolUpdate")
            self._ws.keep_running()
            logger.info("WebSocket started for symbols: %s", symbols)
        except Exception as e:
            logger.error("WebSocket start failed: %s", e)

    def subscribe_symbols(self, symbols: list[str]):
        """
        Subscribe additional symbols to the running WebSocket feed.
        Safe to call repeatedly — already-subscribed symbols are no-ops.
        Does nothing if the WebSocket is not yet connected.
        """
        if not self._ws or not self._ws_connected:
            return
        try:
            # Subscribe symbols we haven't received a valid tick for yet
            with self._lock:
                live_syms = {s for s, v in self._latest_prices.items()
                             if isinstance(v, dict) and float(v.get("ltp", v.get("lp", 0))) > 0}
            new_syms = [s for s in symbols if s not in live_syms]
            if new_syms:
                self._ws.subscribe(symbols=new_syms, data_type="SymbolUpdate")
                logger.debug("WebSocket: subscribed new symbols %s", new_syms)
        except Exception as e:
            logger.warning("WebSocket subscribe_symbols error: %s", e)

    def get_ws_price(self, symbol: str) -> Optional[dict]:
        """Get latest WebSocket price for a symbol."""
        with self._lock:
            return self._latest_prices.get(symbol)

    def stop_websocket(self):
        """Stop WebSocket connection."""
        if self._ws:
            try:
                self._ws.unsubscribe()
                self._ws_connected = False
                logger.info("WebSocket stopped")
            except Exception as e:
                logger.error("WebSocket stop error: %s", e)
