"""
Utility functions for Confluence Bot v2.
Includes enhanced indicator calculations and helper functions.
"""

import logging
from typing import List, Dict, Tuple
import numpy as np

logger = logging.getLogger(__name__)


class ConfluenceIndicators:
    """Enhanced indicator calculations for confluence framework."""

    @staticmethod
    def calculate_daily_ema(closes: List[float], period: int = 200) -> float:
        """
        Calculate EMA from daily closes.

        Args:
            closes: List of daily closing prices
            period: EMA period (default 200)

        Returns:
            EMA value
        """
        if len(closes) < period:
            return closes[-1] if closes else 0

        ema = closes[0]
        multiplier = 2 / (period + 1)

        for price in closes[1:]:
            ema = price * multiplier + ema * (1 - multiplier)

        return round(ema, 2)

    @staticmethod
    def calculate_atr(highs: List[float], lows: List[float], closes: List[float],
                     period: int = 14) -> float:
        """
        Calculate Average True Range.

        Args:
            highs: List of high prices
            lows: List of low prices
            closes: List of close prices
            period: ATR period (default 14)

        Returns:
            ATR value
        """
        if len(highs) < period:
            return 0

        tr_values = []

        for i in range(len(highs)):
            if i == 0:
                tr = highs[i] - lows[i]
            else:
                tr = max(
                    highs[i] - lows[i],
                    abs(highs[i] - closes[i-1]),
                    abs(lows[i] - closes[i-1])
                )
            tr_values.append(tr)

        # Calculate SMA of TR
        atr = sum(tr_values[-period:]) / period
        return round(atr, 2)

    @staticmethod
    def calculate_obv(closes: List[float], volumes: List[float]) -> Tuple[List[float], str]:
        """
        Calculate On-Balance Volume (OBV).

        Args:
            closes: List of closing prices
            volumes: List of volumes

        Returns:
            (obv_values, trend): OBV list and trend ('RISING', 'FALLING', 'NEUTRAL')
        """
        if len(closes) < 2 or len(volumes) < 2:
            return [0], 'NEUTRAL'

        obv = [0] * len(closes)
        obv[0] = volumes[0]

        for i in range(1, len(closes)):
            if closes[i] > closes[i-1]:
                obv[i] = obv[i-1] + volumes[i]
            elif closes[i] < closes[i-1]:
                obv[i] = obv[i-1] - volumes[i]
            else:
                obv[i] = obv[i-1]

        # Determine trend
        if len(obv) >= 5:
            recent_obv = obv[-5:]
            trend = 'RISING' if recent_obv[-1] > recent_obv[0] else 'FALLING'
        else:
            trend = 'NEUTRAL'

        return obv, trend

    @staticmethod
    def detect_divergence(prices: List[float], rsi_values: List[float],
                         lookback: int = 20) -> Dict:
        """
        Detect bullish/bearish divergence.

        Args:
            prices: List of prices
            rsi_values: List of RSI values
            lookback: Lookback period

        Returns:
            {'detected': bool, 'type': 'BULLISH'|'BEARISH'|None, 'strength': 0-10}
        """
        if len(prices) < lookback or len(rsi_values) < lookback:
            return {'detected': False, 'type': None, 'strength': 0}

        recent_prices = prices[-lookback:]
        recent_rsi = rsi_values[-lookback:]

        price_low_idx = recent_prices.index(min(recent_prices))
        rsi_low_idx = recent_rsi.index(min(recent_rsi))

        price_high_idx = recent_prices.index(max(recent_prices))
        rsi_high_idx = recent_rsi.index(max(recent_rsi))

        # BULLISH DIVERGENCE: Price makes lower low, RSI makes higher low
        if price_low_idx > rsi_low_idx:
            if min(recent_prices) < recent_prices[0]:  # Price declining
                if min(recent_rsi) > recent_rsi[rsi_low_idx] * 0.95:  # RSI not as low
                    return {
                        'detected': True,
                        'type': 'BULLISH',
                        'strength': 8,
                        'description': 'Price lower low, RSI higher low'
                    }

        # BEARISH DIVERGENCE: Price makes higher high, RSI makes lower high
        if price_high_idx > rsi_high_idx:
            if max(recent_prices) > recent_prices[0]:  # Price rising
                if max(recent_rsi) < recent_rsi[rsi_high_idx] * 1.05:  # RSI not as high
                    return {
                        'detected': True,
                        'type': 'BEARISH',
                        'strength': 8,
                        'description': 'Price higher high, RSI lower high'
                    }

        return {'detected': False, 'type': None, 'strength': 0}

    @staticmethod
    def calculate_volume_ma(volumes: List[float], period: int = 20) -> float:
        """
        Calculate simple moving average of volume.

        Args:
            volumes: List of volumes
            period: MA period (default 20)

        Returns:
            Volume MA value
        """
        if len(volumes) < period:
            return sum(volumes) / len(volumes) if volumes else 0

        return sum(volumes[-period:]) / period


class ConfluenceOIAnalysis:
    """Open Interest analysis for support/resistance."""

    @staticmethod
    def detect_oi_walls(option_chain: Dict, min_oi_threshold: int = 50000) -> Dict:
        """
        Detect OI walls (high OI at specific strikes).

        Args:
            option_chain: {'calls': [...], 'puts': [...]}
            min_oi_threshold: Minimum OI to consider

        Returns:
            {'support_walls': [...], 'resistance_walls': [...]}
        """
        call_oi = {}
        put_oi = {}

        # Extract OI by strike
        for call in option_chain.get('calls', []):
            strike = call.get('strike', 0)
            oi = call.get('oi', 0)
            if oi >= min_oi_threshold:
                call_oi[strike] = oi

        for put in option_chain.get('puts', []):
            strike = put.get('strike', 0)
            oi = put.get('oi', 0)
            if oi >= min_oi_threshold:
                put_oi[strike] = oi

        # Sort by OI
        call_walls = sorted(call_oi.items(), key=lambda x: x[1], reverse=True)[:3]
        put_walls = sorted(put_oi.items(), key=lambda x: x[1], reverse=True)[:3]

        return {
            'resistance_walls': [strike for strike, oi in call_walls],
            'support_walls': [strike for strike, oi in put_walls],
            'resistance_detail': call_walls,
            'support_detail': put_walls
        }

    @staticmethod
    def find_nearest_wall(price: float, oi_walls: Dict) -> Dict:
        """
        Find nearest support/resistance wall to current price.

        Args:
            price: Current price
            oi_walls: OI wall data

        Returns:
            {'nearest_support': float, 'nearest_resistance': float, 'distances': {...}}
        """
        support_walls = oi_walls.get('support_walls', [])
        resistance_walls = oi_walls.get('resistance_walls', [])

        nearest_support = 0
        nearest_resistance = 0

        # Find support (strike < price with largest OI)
        for strike in sorted(support_walls):
            if strike < price:
                nearest_support = strike

        # Find resistance (strike > price with largest OI)
        for strike in sorted(resistance_walls, reverse=True):
            if strike > price:
                nearest_resistance = strike

        return {
            'nearest_support': nearest_support,
            'nearest_resistance': nearest_resistance,
            'distance_to_support': price - nearest_support if nearest_support else 999999,
            'distance_to_resistance': nearest_resistance - price if nearest_resistance else 999999
        }


class ConfluencePositionSizer:
    """Position sizing based on risk and volatility."""

    @staticmethod
    def calculate_quantity(
        account_balance: float,
        risk_per_trade: float,  # 2% = 0.02
        entry_premium: float,
        stop_loss: float,
        max_lots: int = 50
    ) -> int:
        """
        Calculate position size based on 2% risk rule.

        Args:
            account_balance: Total account balance
            risk_per_trade: Risk percentage (0.01-0.03)
            entry_premium: Entry premium
            stop_loss: Stop loss premium
            max_lots: Maximum lots to prevent over-leverage

        Returns:
            Number of lots to trade
        """
        risk_amount = account_balance * risk_per_trade
        premium_risk = abs(entry_premium - stop_loss)

        if premium_risk <= 0:
            return 1

        # Each lot = 75 units (NSE standard)
        risk_per_lot = premium_risk * 75

        quantity = int(risk_amount / risk_per_lot)
        quantity = min(quantity, max_lots)
        quantity = max(quantity, 1)

        return quantity

    @staticmethod
    def scale_by_volatility(base_qty: int, atr: float, atr_baseline: float = 200) -> int:
        """
        Scale position size by volatility (ATR).

        Args:
            base_qty: Base quantity
            atr: Current ATR
            atr_baseline: Baseline ATR for 100% position

        Returns:
            Scaled quantity
        """
        # Reduce size if volatility is high
        volatility_ratio = atr_baseline / atr if atr > 0 else 1.0
        scaled = int(base_qty * volatility_ratio)
        scaled = max(scaled, 1)

        return scaled


class ConfluenceLogger:
    """Enhanced logging for confluence analysis."""

    @staticmethod
    def log_confluence_breakdown(confluence_score: Dict, direction: str = ""):
        """Log detailed confluence breakdown."""
        logger.info(f"\n{'='*60}")
        logger.info(f"CONFLUENCE ANALYSIS {direction}")
        logger.info(f"{'='*60}")
        logger.info(f"Total Score: {confluence_score['score']:.0f}/100")
        logger.info(f"Confidence: {confluence_score['confidence']}")
        logger.info(f"Pass Threshold: {'✓ PASS' if confluence_score['pass'] else '✗ FAIL'}")
        logger.info(f"\nBreakdown:")

        for check, points in confluence_score['breakdown'].items():
            logger.info(f"  {check.ljust(20)}: {points:3.0f} pts")

        logger.info(f"\nReasoning:")
        for reason in confluence_score['reasoning']:
            logger.info(f"  {reason}")

        logger.info(f"{'='*60}\n")

    @staticmethod
    def log_risk_management(stops: Dict, rrr_check: Dict):
        """Log risk management details."""
        logger.info(f"\nRISK MANAGEMENT:")
        logger.info(f"  ATR Used: {stops['atr_used']:.2f}")
        logger.info(f"  Stop Loss: {stops['stop_loss']:.2f}")
        logger.info(f"  Profit Target: {stops['profit_target']:.2f}")
        logger.info(f"  Risk: {rrr_check['risk']:.2f}")
        logger.info(f"  Reward: {rrr_check['reward']:.2f}")
        logger.info(f"  RRR: {rrr_check['rrr']:.2f}:1 {rrr_check['reason']}")

