"""
Option Chain Analysis — PCR, Max Pain, OI analysis from Fyers data.

Provides:
- Put-Call Ratio (PCR)
- Max Pain strike calculation
- Top OI strikes (support/resistance)
- ATM strike identification
- Option premium quotes
"""

import logging
from typing import Optional

logger = logging.getLogger("option_chain")


class OptionChainAnalyzer:
    """Analyzes NSE option chain data from Fyers API."""

    def __init__(self, fyers_client):
        self.fyers = fyers_client

    def fetch_option_chain(
        self, symbol: str = "NSE:NIFTY50-INDEX", strike_count: int = 10
    ) -> list:
        """
        Fetch option chain from Fyers.

        Args:
            symbol: Underlying index symbol
            strike_count: Number of strikes around ATM to fetch

        Returns:
            List of option chain entries
        """
        try:
            data = {
                "symbol": symbol,
                "strikecount": strike_count,
                "timestamp": "",
            }
            response = self.fyers.optionchain(data)

            if response.get("s") == "ok":
                return response.get("data", {}).get("optionsChain", [])
            logger.warning("Option chain fetch failed for %s: %s", symbol, response)
            return []
        except Exception as e:
            logger.error("Option chain fetch error: %s", e)
            return []

    def get_atm_strike(self, spot_price: float, strike_interval: int = 50) -> int:
        """
        Calculate the ATM (At-The-Money) strike from spot price.

        Args:
            spot_price: Current spot price of the index
            strike_interval: Gap between strikes (50 for Nifty, 100 for BankNifty)
        """
        return round(spot_price / strike_interval) * strike_interval

    def compute_pcr(self, chain: list) -> float:
        """
        Calculate Put-Call Ratio from option chain OI data.

        PCR = Total Put OI / Total Call OI
        PCR > 1.2 → Bullish (strong put writing = support)
        PCR < 0.8 → Bearish
        """
        total_call_oi = 0
        total_put_oi = 0

        for entry in chain:
            option_type = entry.get("option_type", "")
            oi = entry.get("oi", 0)

            if option_type == "CE":
                total_call_oi += oi
            elif option_type == "PE":
                total_put_oi += oi

        if total_call_oi == 0:
            return 0.0

        return round(total_put_oi / total_call_oi, 3)

    def compute_max_pain(self, chain: list) -> int:
        """
        Calculate Max Pain strike — the strike where option writers lose the least.
        Often acts as an expiry magnet.

        For each strike, calculate total intrinsic value that would be paid out
        if index settles at that strike. Max pain = strike with minimum total payout.
        """
        strikes = set()
        call_data = {}
        put_data = {}

        for entry in chain:
            strike = entry.get("strike_price", 0)
            option_type = entry.get("option_type", "")
            oi = entry.get("oi", 0)

            if not strike or not oi:
                continue

            strikes.add(strike)
            if option_type == "CE":
                call_data[strike] = oi
            elif option_type == "PE":
                put_data[strike] = oi

        if not strikes:
            return 0

        sorted_strikes = sorted(strikes)
        min_pain = float("inf")
        max_pain_strike = sorted_strikes[0]

        for settlement in sorted_strikes:
            total_pain = 0

            # Pain for call writers: if settlement > strike, calls are ITM
            for strike, oi in call_data.items():
                if settlement > strike:
                    total_pain += (settlement - strike) * oi

            # Pain for put writers: if settlement < strike, puts are ITM
            for strike, oi in put_data.items():
                if settlement < strike:
                    total_pain += (strike - settlement) * oi

            if total_pain < min_pain:
                min_pain = total_pain
                max_pain_strike = settlement

        return int(max_pain_strike)

    def get_top_oi_strikes(self, chain: list) -> dict:
        """
        Find strikes with highest Call OI (resistance) and Put OI (support).
        """
        max_call_oi = 0
        max_call_strike = 0
        max_put_oi = 0
        max_put_strike = 0

        for entry in chain:
            strike = entry.get("strike_price", 0)
            option_type = entry.get("option_type", "")
            oi = entry.get("oi", 0)

            if option_type == "CE" and oi > max_call_oi:
                max_call_oi = oi
                max_call_strike = strike

            if option_type == "PE" and oi > max_put_oi:
                max_put_oi = oi
                max_put_strike = strike

        return {
            "top_call_oi_strike": int(max_call_strike),
            "top_call_oi": max_call_oi,
            "top_put_oi_strike": int(max_put_strike),
            "top_put_oi": max_put_oi,
        }

    def get_atm_premiums(
        self, chain: list, atm_strike: int
    ) -> dict:
        """Get ATM Call and Put premiums (LTP)."""
        atm_ce_premium = 0.0
        atm_pe_premium = 0.0

        for entry in chain:
            strike = entry.get("strike_price", 0)
            option_type = entry.get("option_type", "")
            ltp = entry.get("ltp", 0)

            if strike == atm_strike:
                if option_type == "CE":
                    atm_ce_premium = float(ltp)
                elif option_type == "PE":
                    atm_pe_premium = float(ltp)

        return {
            "atm_ce_premium": atm_ce_premium,
            "atm_pe_premium": atm_pe_premium,
        }

    def get_strike_oi(self, chain: list, strike: int, option_type: str = "CE") -> int:
        """Get OI for a specific strike and type. Used for liquidity validation."""
        for entry in chain:
            if (
                entry.get("strike_price") == strike
                and entry.get("option_type") == option_type
            ):
                return entry.get("oi", 0)
        return 0

    def get_expiry_dates(self, chain: list) -> list[str]:
        """Extract available expiry dates from option chain."""
        expiries = set()
        for entry in chain:
            exp = entry.get("expiry")
            if exp:
                expiries.add(exp)
        return sorted(expiries)

    def analyze(
        self,
        symbol: str = "NSE:NIFTY50-INDEX",
        spot_price: float = 0,
        strike_interval: int = 50,
        strike_count: int = 10,
    ) -> dict:
        """
        Full option chain analysis in one call.

        Returns dict with all OI-derived data needed by the trading agent.
        """
        chain = self.fetch_option_chain(symbol, strike_count)
        if not chain:
            return {
                "pcr": 0.0,
                "max_pain": 0,
                "top_call_oi_strike": 0,
                "top_put_oi_strike": 0,
                "atm_strike": 0,
                "atm_ce_premium": 0.0,
                "atm_pe_premium": 0.0,
                "chain_available": False,
            }

        atm = self.get_atm_strike(spot_price, strike_interval) if spot_price else 0
        pcr = self.compute_pcr(chain)
        max_pain = self.compute_max_pain(chain)
        top_oi = self.get_top_oi_strikes(chain)
        premiums = self.get_atm_premiums(chain, atm) if atm else {"atm_ce_premium": 0.0, "atm_pe_premium": 0.0}

        return {
            "pcr": pcr,
            "max_pain": max_pain,
            "top_call_oi_strike": top_oi["top_call_oi_strike"],
            "top_put_oi_strike": top_oi["top_put_oi_strike"],
            "atm_strike": atm,
            "atm_ce_premium": premiums["atm_ce_premium"],
            "atm_pe_premium": premiums["atm_pe_premium"],
            "chain_available": True,
        }
