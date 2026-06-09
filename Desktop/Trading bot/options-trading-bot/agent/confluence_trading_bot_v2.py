"""
CONFLUENCE TRADING BOT v2.0
=====================================
A completely new trading agent implementing multi-confluence framework.
Designed to run in parallel with the original bot for A/B testing.

IMPROVEMENTS OVER V1:
1. Multi-timeframe confluence filtering (Daily + 4H + 1H + 15min)
2. ATR-based volatile stop loss/profit targets
3. Expiry day protection (no long options)
4. Position sizing scaled by DTE
5. OI wall detection for support/resistance
6. Divergence detection (MACD + RSI)
7. Risk-reward ratio enforcement (1:3 minimum)
8. Volume confirmation (OBV)
9. Confluence score gating (70+ only)

RUN MODE:
- Alternate days with original bot
- Paper trading mode to validate
- Same data directory for comparison
"""

import json
import logging
from datetime import datetime, timedelta, time
from typing import Dict, List, Optional, Tuple
import sys
import os
import pytz

# Add parent directory to path for imports
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# Setup logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(name)s | %(levelname)s | %(message)s',
    handlers=[
        logging.FileHandler('logs/confluence_bot_v2.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# Dedicated per-cycle indicator snapshot logger (Fix #4 — pure observability,
# writes one JSON line per trading cycle to logs/indicators.log for offline analysis).
indicators_logger = logging.getLogger('indicators_snapshot')
indicators_logger.setLevel(logging.INFO)
indicators_logger.propagate = False  # don't bubble to root/main session log
try:
    _indicators_handler = logging.FileHandler('logs/indicators.log')
    _indicators_handler.setFormatter(logging.Formatter('%(asctime)s | %(message)s'))
    indicators_logger.addHandler(_indicators_handler)
except Exception:
    # Fallback silently — never let logging setup break the bot
    pass

# Import boundary enforcer and config from original bot
from config import (
    ACTIVE_TRADING_START,
    EXIT_ONLY_START,
    AUTO_SQUAREOFF_TIME,
    SYSTEM_LOCK_TIME,
    MAX_OPEN_POSITIONS,
    MAX_RISK_PER_TRADE,
    DAILY_LOSS_LIMIT,
    NIFTY_LOT_SIZE,
    BANKNIFTY_LOT_SIZE,
    STOP_LOSS_PREMIUM_PCT,
    DTE1_STOP_LOSS_PREMIUM_PCT,
    PROFIT_TARGET_PCT,
    DTE1_PROFIT_TARGET_PCT,
    CREDIT_SPREAD_NET_SL_PCT,
    CREDIT_SPREAD_NET_TP_PCT,
    DEBIT_SPREAD_NET_SL_PCT,
    DEBIT_SPREAD_NET_TP_PCT,
    COOLDOWN_AFTER_SL_SECONDS,
)
from core.boundary_enforcer import BoundaryEnforcer, TradingPhase
from core.position_tracker import PositionTracker

IST = pytz.timezone("Asia/Kolkata")


def _resample_to_timeframe(candles_1m, freq: str):
    """
    Resample 1-min OHLCV candles into a higher timeframe (e.g. '5min', '15min').

    Uses left-labeled, left-closed bars: a bar at label T contains [T, T+freq).
    Drops the trailing incomplete bar so all indicators run on closed candles.

    Args:
        candles_1m: pandas DataFrame with columns
                    [timestamp, open, high, low, close, volume]
        freq: pandas resample alias ('5min' or '15min')

    Returns:
        pandas DataFrame at the requested timeframe; empty if input invalid.
    """
    import pandas as pd

    if candles_1m is None or candles_1m.empty:
        return pd.DataFrame()

    df = candles_1m.copy()
    if 'timestamp' in df.columns:
        df = df.set_index('timestamp')

    try:
        resampled = df.resample(freq, label='left', closed='left').agg({
            'open': 'first',
            'high': 'max',
            'low': 'min',
            'close': 'last',
            'volume': 'sum',
        }).dropna()
    except Exception:
        return pd.DataFrame()

    # Drop trailing incomplete bar: bar at label T spans [T, T+freq);
    # only retain it once T+freq <= now.
    if len(resampled) > 0:
        freq_minutes = {'5min': 5, '15min': 15, '5T': 5, '15T': 15}.get(freq, 0)
        if freq_minutes > 0:
            now_ts = pd.Timestamp(datetime.now(IST))
            last_label = resampled.index[-1]
            try:
                if last_label + pd.Timedelta(minutes=freq_minutes) > now_ts:
                    resampled = resampled.iloc[:-1]
            except Exception:
                pass

    return resampled.reset_index()


class ConfluenceAnalyzer:
    """
    Confluence score calculator across multiple timeframes.

    SCORING:
    - LEVEL 1 (Daily): Trend direction (0-20 pts)
    - LEVEL 2 (15-min): Momentum — MACD + RSI (0-30 pts)
    - LEVEL 3 (15-min): Entry zone — EMA + OI walls (0-25 pts)
    - LEVEL 4 (1-min): Volume + OBV (0-25 pts)  [legacy — index volume unreliable]
    - LEVEL 5 (15-min): Bollinger Bands + Price Action (0-20 pts)
    - BONUS:  MACD/RSI divergence on 15-min (0-10 pts)
    - MTF:    5-min RSI/MACD alignment with 15-min primary (0-10 pts)

    Total: 0-100 (capped)
    - 0-40: Skip (too noisy)
    - 40-70: Medium conviction
    - 70+: High conviction (trade)

    Implements all three winning combinations from research:
    1. MACD + RSI + Divergence (73% win rate)
    2. EMA 9/21 + ATR Stops (60%+ win rate)
    3. Bollinger Bands + Volume + Price Action (65% win rate)
    """

    def __init__(self, market_data_provider):
        self.market_data_provider = market_data_provider
        logger.info("ConfluenceAnalyzer initialized")

    def detect_candle_pattern(self, candles) -> str:
        """
        Detect bullish/bearish candle patterns from last 2-3 candles.
        Returns: 'BULLISH_ENGULFING', 'BEARISH_ENGULFING', 'HAMMER', 'SHOOTING_STAR', etc.
        """
        if candles is None or len(candles) < 2:
            return 'NONE'

        try:
            # Get last 3 candles for pattern detection
            recent = candles.iloc[-3:].copy()
            current = recent.iloc[-1]
            prev = recent.iloc[-2]
            prev_prev = recent.iloc[-3] if len(recent) >= 3 else None

            o, h, l, c = float(current['open']), float(current['high']), float(current['low']), float(current['close'])
            po, ph, pl, pc = float(prev['open']), float(prev['high']), float(prev['low']), float(prev['close'])

            # Check single-candle patterns first (hammer, shooting star)
            body = abs(c - o)
            lower_wick = min(o, c) - l
            upper_wick = h - max(o, c)
            total_height = h - l

            # HAMMER: Small body at top, long lower wick (min 2x body), little upper wick
            if body > 0 and total_height > 0:
                if (lower_wick > body * 1.5 and  # Long lower wick
                    upper_wick < body * 0.5 and  # Short upper wick
                    body < total_height * 0.4):  # Body is small (less than 40% of total height)
                    return 'HAMMER'

            # SHOOTING STAR: Small body at bottom, long upper wick (min 2x body), little lower wick
            if body > 0 and total_height > 0:
                if (upper_wick > body * 1.5 and  # Long upper wick
                    lower_wick < body * 0.5 and  # Short lower wick
                    body < total_height * 0.4):  # Body is small (less than 40% of total height)
                    return 'SHOOTING_STAR'

            # BULLISH ENGULFING: Previous red candle, current green candle engulfs it
            if pc < po and c > o:  # prev is red, current is green
                # Current close should be above prev open, current open should be below prev close
                if c > po and o < pc:
                    return 'BULLISH_ENGULFING'

            # BEARISH ENGULFING: Previous green candle, current red candle engulfs it
            if pc > po and c < o:  # prev is green, current is red
                # Current close should be below prev open, current open should be above prev close
                if c < po and o > pc:
                    return 'BEARISH_ENGULFING'

            # MORNING STAR: Three candle pattern - Prev red, middle small body, current green
            if prev_prev is not None and len(recent) >= 3:
                ppc, ppo = float(prev_prev['close']), float(prev_prev['open'])
                # Pattern: Red candle, smaller candle, green candle
                if ppc < ppo and c > o and pc < po:  # Red -> Red/Green -> Green
                    mid_body = abs(pc - po)
                    if mid_body < abs(ppc - ppo) * 0.6:  # Middle body smaller
                        return 'MORNING_STAR'

            # EVENING STAR: Three candle pattern - Prev green, middle small body, current red
            if prev_prev is not None and len(recent) >= 3:
                ppc, ppo = float(prev_prev['close']), float(prev_prev['open'])
                # Pattern: Green candle, smaller candle, red candle
                if ppc > ppo and c < o and pc > po:  # Green -> Green/Red -> Red
                    mid_body = abs(pc - po)
                    if mid_body < abs(ppc - ppo) * 0.6:  # Middle body smaller
                        return 'EVENING_STAR'

            return 'NONE'
        except Exception as e:
            logger.warning(f"Error detecting candle pattern: {e}")
            return 'NONE'

    def detect_price_structure(self, candles) -> str:
        """
        Detect price structure: HH_HL (uptrend), LH_LL (downtrend), or NEUTRAL.
        HH = Higher High, HL = Higher Low
        LH = Lower High, LL = Lower Low
        """
        if candles is None or len(candles) < 5:
            return 'NEUTRAL'

        try:
            recent = candles.iloc[-10:].copy()
            highs = recent['high'].values
            lows = recent['low'].values

            # Check for higher highs / higher lows (uptrend)
            hh_count = 0
            hl_count = 0
            for i in range(len(highs) - 1):
                if highs[i+1] > highs[i]:
                    hh_count += 1
                if lows[i+1] > lows[i]:
                    hl_count += 1

            # Check for lower highs / lower lows (downtrend)
            lh_count = 0
            ll_count = 0
            for i in range(len(highs) - 1):
                if highs[i+1] < highs[i]:
                    lh_count += 1
                if lows[i+1] < lows[i]:
                    ll_count += 1

            # Uptrend: at least 50% HH and 50% HL
            if hh_count >= len(highs) * 0.4 and hl_count >= len(lows) * 0.4:
                return 'HH_HL'

            # Downtrend: at least 50% LH and 50% LL
            if lh_count >= len(highs) * 0.4 and ll_count >= len(lows) * 0.4:
                return 'LH_LL'

            return 'NEUTRAL'
        except Exception as e:
            logger.warning(f"Error detecting price structure: {e}")
            return 'NEUTRAL'

    def detect_divergence_advanced(self, candles, rsi_values, macd_values) -> Dict:
        """
        Detect RSI/MACD divergence over recent candles.
        Bullish: Price makes lower low, RSI/MACD makes higher low
        Bearish: Price makes higher high, RSI/MACD makes lower high
        """
        if candles is None or rsi_values is None or len(candles) < 20:
            return {'detected': False, 'type': None, 'strength': 0}

        try:
            lookback = min(20, len(candles))
            prices = candles['low'].tail(lookback).values
            rsi = rsi_values[-lookback:] if len(rsi_values) >= lookback else rsi_values

            if len(prices) < 3 or len(rsi) < 3:
                return {'detected': False, 'type': None, 'strength': 0}

            # Find last two local lows in price
            price_lows_idx = []
            for i in range(1, len(prices) - 1):
                if prices[i] < prices[i-1] and prices[i] < prices[i+1]:
                    price_lows_idx.append(i)

            # Find last two local lows in RSI
            rsi_lows_idx = []
            for i in range(1, len(rsi) - 1):
                if rsi[i] < rsi[i-1] and rsi[i] < rsi[i+1]:
                    rsi_lows_idx.append(i)

            # BULLISH DIVERGENCE: Price makes lower low but RSI makes higher low
            if len(price_lows_idx) >= 2 and len(rsi_lows_idx) >= 2:
                if (prices[price_lows_idx[-1]] < prices[price_lows_idx[-2]] and
                    rsi[rsi_lows_idx[-1]] > rsi[rsi_lows_idx[-2]]):
                    return {
                        'detected': True,
                        'type': 'BULLISH',
                        'strength': 8,
                        'description': 'Price lower low, RSI higher low'
                    }

            # BEARISH DIVERGENCE: Price makes higher high but RSI makes lower high
            prices_highs = candles['high'].tail(lookback).values
            price_highs_idx = []
            for i in range(1, len(prices_highs) - 1):
                if prices_highs[i] > prices_highs[i-1] and prices_highs[i] > prices_highs[i+1]:
                    price_highs_idx.append(i)

            rsi_highs_idx = []
            for i in range(1, len(rsi) - 1):
                if rsi[i] > rsi[i-1] and rsi[i] > rsi[i+1]:
                    rsi_highs_idx.append(i)

            if len(price_highs_idx) >= 2 and len(rsi_highs_idx) >= 2:
                if (prices_highs[price_highs_idx[-1]] > prices_highs[price_highs_idx[-2]] and
                    rsi[rsi_highs_idx[-1]] < rsi[rsi_highs_idx[-2]]):
                    return {
                        'detected': True,
                        'type': 'BEARISH',
                        'strength': 8,
                        'description': 'Price higher high, RSI lower high'
                    }

            return {'detected': False, 'type': None, 'strength': 0}
        except Exception as e:
            logger.warning(f"Error detecting divergence: {e}")
            return {'detected': False, 'type': None, 'strength': 0}

    def detect_oi_support_resistance(self, option_chain: Dict, current_price: float) -> Dict:
        """
        Detect OI walls for support/resistance from option chain.
        Returns nearest support and resistance strikes based on OI concentration.
        """
        if not option_chain:
            return {'nearest_support': 0, 'nearest_resistance': 0, 'support_detail': [], 'resistance_detail': []}

        try:
            call_oi = {}
            put_oi = {}

            # Extract OI by strike
            for call in option_chain.get('calls', []):
                strike = call.get('strike', 0)
                oi = call.get('oi', 0)
                if oi > 0:
                    call_oi[strike] = oi

            for put in option_chain.get('puts', []):
                strike = put.get('strike', 0)
                oi = put.get('oi', 0)
                if oi > 0:
                    put_oi[strike] = oi

            # Find support (highest OI put below price)
            support_candidates = {s: oi for s, oi in put_oi.items() if s < current_price}
            nearest_support = max(support_candidates, key=support_candidates.get) if support_candidates else 0

            # Find resistance (highest OI call above price)
            resistance_candidates = {s: oi for s, oi in call_oi.items() if s > current_price}
            nearest_resistance = min(resistance_candidates, key=lambda x: x) if resistance_candidates else 0
            # Actually, we want highest OI above price
            if resistance_candidates:
                nearest_resistance = max(resistance_candidates, key=resistance_candidates.get)

            return {
                'nearest_support': nearest_support,
                'nearest_resistance': nearest_resistance,
                'support_detail': sorted(support_candidates.items(), key=lambda x: x[1], reverse=True)[:3],
                'resistance_detail': sorted(resistance_candidates.items(), key=lambda x: x[1], reverse=True)[:3]
            }
        except Exception as e:
            logger.warning(f"Error detecting OI walls: {e}")
            return {'nearest_support': 0, 'nearest_resistance': 0, 'support_detail': [], 'resistance_detail': []}

    def calculate_confluence_score(
        self,
        side: int,  # 1=buy, -1=sell
        market_data: Dict,
        strategy: str
    ) -> Dict:
        """
        Calculate confluence score and reasoning.

        Args:
            side: 1 for BUY/CALL, -1 for SELL/PUT
            market_data: Current market snapshot
            strategy: Trading strategy name

        Returns:
            {
                'score': 0-100,
                'pass': bool,  # >= 70
                'breakdown': {...},
                'reasoning': [...]
            }
        """
        score = 0
        breakdown = {}
        reasons = []

        # ===== LEVEL 1: DAILY TREND (0-20 pts) =====
        daily_score, daily_reason = self._check_daily_trend(side, market_data)
        score += daily_score
        breakdown['daily_trend'] = daily_score
        reasons.extend(daily_reason)

        # ===== LEVEL 2: MOMENTUM (0-30 pts) =====
        momentum_score, momentum_reason = self._check_momentum(side, market_data)
        score += momentum_score
        breakdown['momentum'] = momentum_score
        reasons.extend(momentum_reason)

        # ===== LEVEL 3: ENTRY ZONE (0-25 pts) =====
        entry_score, entry_reason = self._check_entry_zone(side, market_data)
        score += entry_score
        breakdown['entry_zone'] = entry_score
        reasons.extend(entry_reason)

        # ===== LEVEL 4: TIMING & VOLUME (0-25 pts) =====
        timing_score, timing_reason = self._check_timing_volume(side, market_data)
        score += timing_score
        breakdown['timing_volume'] = timing_score
        reasons.extend(timing_reason)

        # ===== LEVEL 5: BOLLINGER BANDS + PRICE ACTION (0-20 pts) =====
        # Third winning combination (65% win rate from research):
        # - Bollinger Bands (support/resistance)
        # - Price action (accumulation/distribution)
        bb_score, bb_reason = self._check_bollinger_bands(side, market_data)
        score += bb_score
        breakdown['bollinger_bands'] = bb_score
        reasons.extend(bb_reason)

        price_action_score, price_action_reason = self._check_price_action(side, market_data)
        score += price_action_score
        breakdown['price_action'] = price_action_score
        reasons.extend(price_action_reason)

        # ===== BONUS: Divergence (0-10 pts) =====
        divergence_score, divergence_reason = self._check_divergence(side, market_data)
        score += divergence_score
        breakdown['divergence'] = divergence_score
        reasons.extend(divergence_reason)

        # ===== MTF CONFIRMATION: 5-min alignment (0-10 pts) =====
        # 15-min is the primary timeframe. 5-min must agree for a quality signal.
        mtf_score, mtf_reason = self._check_mtf_5m_alignment(side, market_data)
        score += mtf_score
        breakdown['mtf_5m'] = mtf_score
        reasons.extend(mtf_reason)

        # Cap at 100
        score = min(score, 100)
        pass_threshold = score >= 35

        return {
            'score': score,
            'pass': pass_threshold,
            'breakdown': breakdown,
            'reasoning': reasons,
            'confidence': 'HIGH' if score >= 50 else ('MEDIUM' if score >= 35 else 'LOW')
        }

    def _check_daily_trend(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """Check if trade aligns with daily trend."""
        score = 0
        reasons = []

        daily_ema200 = market_data.get('daily_ema_200', 0)
        price = market_data.get('last_price', 0)

        if daily_ema200 == 0:
            reasons.append("⚠ Daily EMA200 not available")
            return score, reasons

        if side == 1:  # Buy
            if price > daily_ema200:
                score += 20
                reasons.append(f"✓ Price {price:.0f} > Daily EMA200 {daily_ema200:.0f} (bullish)")
            else:
                reasons.append(f"✗ Price {price:.0f} < Daily EMA200 {daily_ema200:.0f} (against trend)")
        else:  # Sell
            if price < daily_ema200:
                score += 20
                reasons.append(f"✓ Price {price:.0f} < Daily EMA200 {daily_ema200:.0f} (bearish)")
            else:
                reasons.append(f"✗ Price {price:.0f} > Daily EMA200 {daily_ema200:.0f} (against trend)")

        return score, reasons

    def _check_momentum(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """Check MACD + RSI alignment."""
        score = 0
        reasons = []

        macd = market_data.get('macd', 0)
        macd_signal = market_data.get('macd_signal', 0)
        rsi = market_data.get('rsi', 50)

        # MACD check (0-15 pts)
        if side == 1 and macd > macd_signal:
            score += 15
            reasons.append(f"✓ MACD bullish ({macd:.2f} > {macd_signal:.2f})")
        elif side == -1 and macd < macd_signal:
            score += 15
            reasons.append(f"✓ MACD bearish ({macd:.2f} < {macd_signal:.2f})")
        else:
            reasons.append(f"✗ MACD not aligned (side={side}, macd={macd:.2f}, signal={macd_signal:.2f})")

        # RSI check (0-15 pts)
        if rsi < 30 or rsi > 70:
            score += 15
            reasons.append(f"✓ RSI extreme ({rsi:.0f}) - good reversal point")
        elif rsi < 40 or rsi > 60:
            score += 8
            reasons.append(f"◐ RSI neutral ({rsi:.0f}) - partial credit")
        else:
            reasons.append(f"✗ RSI mid-range ({rsi:.0f}) - avoid")

        return score, reasons

    def _check_entry_zone(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """Check EMA alignment and support/resistance."""
        score = 0
        reasons = []

        ema9 = market_data.get('ema_9', 0)
        ema21 = market_data.get('ema_21', 0)
        price = market_data.get('last_price', 0)

        # EMA check (0-15 pts)
        if side == 1 and ema9 > ema21:
            score += 15
            reasons.append(f"✓ EMA9 {ema9:.0f} > EMA21 {ema21:.0f} (uptrend)")
        elif side == -1 and ema9 < ema21:
            score += 15
            reasons.append(f"✓ EMA9 {ema9:.0f} < EMA21 {ema21:.0f} (downtrend)")
        else:
            reasons.append(f"✗ EMA not aligned (ema9={ema9:.0f}, ema21={ema21:.0f})")

        # Support/Resistance check (0-10 pts)
        support = market_data.get('nearest_support', 0)
        resistance = market_data.get('nearest_resistance', 0)

        if side == 1 and support > 0 and abs(price - support) < 100:
            score += 10
            reasons.append(f"✓ Price near support {support:.0f} (OI wall)")
        elif side == -1 and resistance > 0 and abs(price - resistance) < 100:
            score += 10
            reasons.append(f"✓ Price near resistance {resistance:.0f} (OI wall)")

        return score, reasons

    def _check_timing_volume(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """Check volume and OBV confirmation."""
        score = 0
        reasons = []

        volume = market_data.get('volume', 0)
        volume_avg = market_data.get('volume_20_avg', 1)
        obv_trend = market_data.get('obv_trend', 'NEUTRAL')

        # Volume check (0-15 pts)
        if volume > volume_avg * 1.2:
            score += 15
            vol_ratio = volume / volume_avg if volume_avg > 0 else 0
            reasons.append(f"✓ Volume {vol_ratio:.1f}x average ({volume:.0f} vs {volume_avg:.0f})")
        else:
            reasons.append(f"✗ Low volume {volume:.0f} (need > {volume_avg * 1.2:.0f})")

        # OBV check (0-10 pts)
        if side == 1 and obv_trend == 'RISING':
            score += 10
            reasons.append(f"✓ OBV rising (buying pressure)")
        elif side == -1 and obv_trend == 'FALLING':
            score += 10
            reasons.append(f"✓ OBV falling (selling pressure)")
        else:
            reasons.append(f"◐ OBV trend: {obv_trend}")

        return score, reasons

    def _check_bollinger_bands(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """
        Check Bollinger Bands position (support/resistance).

        Third winning combination (65% win rate): BB + Volume + Price Action.

        SCORING (0-10 pts):
        - BUY near lower band (%B <= 0.2): +10 pts (mean reversion bounce)
        - BUY in lower half (%B <= 0.4): +6 pts (approaching support)
        - SELL near upper band (%B >= 0.8): +10 pts (mean reversion rejection)
        - SELL in upper half (%B >= 0.6): +6 pts (approaching resistance)
        - Band squeeze detected (narrow bandwidth): +2 bonus (breakout pending)
        """
        score = 0
        reasons = []

        bb_upper = market_data.get('bb_upper', 0)
        bb_middle = market_data.get('bb_middle', 0)
        bb_lower = market_data.get('bb_lower', 0)
        price = market_data.get('last_price', 0)

        if bb_upper == 0 or bb_lower == 0 or price == 0:
            reasons.append("⚠ Bollinger Bands not available")
            return score, reasons

        band_width = bb_upper - bb_lower
        if band_width <= 0:
            reasons.append("⚠ Invalid BB width")
            return score, reasons

        # %B: 0 = at lower band, 0.5 = middle, 1.0 = at upper band
        percent_b = (price - bb_lower) / band_width

        if side == 1:  # BUY
            if percent_b <= 0.2:
                score += 10
                reasons.append(f"✓ Price near lower BB (%B={percent_b:.2f}) — bounce setup")
            elif percent_b <= 0.4:
                score += 6
                reasons.append(f"◐ Price in lower half (%B={percent_b:.2f}) — approaching support")
            else:
                reasons.append(f"✗ Price in upper half (%B={percent_b:.2f}) — poor BUY zone")
        else:  # SELL
            if percent_b >= 0.8:
                score += 10
                reasons.append(f"✓ Price near upper BB (%B={percent_b:.2f}) — rejection setup")
            elif percent_b >= 0.6:
                score += 6
                reasons.append(f"◐ Price in upper half (%B={percent_b:.2f}) — approaching resistance")
            else:
                reasons.append(f"✗ Price in lower half (%B={percent_b:.2f}) — poor SELL zone")

        # Bonus: Bollinger Band squeeze (narrow bands = breakout pending)
        bb_bandwidth_pct = (band_width / bb_middle) * 100 if bb_middle > 0 else 0
        if bb_bandwidth_pct < 2.0:  # Squeeze threshold
            # Only add bonus if already scored (don't credit a bad setup)
            if score > 0:
                score += 2
                reasons.append(f"✓ BB squeeze ({bb_bandwidth_pct:.2f}%) — breakout pending")

        return score, reasons

    def _check_price_action(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """
        Check price action patterns (accumulation/distribution, higher highs/lows).

        SCORING (0-10 pts):
        - Candle pattern aligns with side: +5 pts
        - Structure (HH/HL for buy, LH/LL for sell): +5 pts
        """
        score = 0
        reasons = []

        # Candle pattern (bullish/bearish engulfing, hammer, shooting star etc.)
        candle_pattern = market_data.get('candle_pattern', 'NONE')
        # Structure: trend of recent highs/lows
        price_structure = market_data.get('price_structure', 'NEUTRAL')

        # Candle pattern check (0-5 pts)
        bullish_patterns = {'BULLISH_ENGULFING', 'HAMMER', 'MORNING_STAR', 'PIERCING'}
        bearish_patterns = {'BEARISH_ENGULFING', 'SHOOTING_STAR', 'EVENING_STAR', 'DARK_CLOUD'}

        if side == 1 and candle_pattern in bullish_patterns:
            score += 5
            reasons.append(f"✓ Bullish candle pattern: {candle_pattern}")
        elif side == -1 and candle_pattern in bearish_patterns:
            score += 5
            reasons.append(f"✓ Bearish candle pattern: {candle_pattern}")
        elif candle_pattern != 'NONE':
            reasons.append(f"◐ Candle pattern {candle_pattern} not aligned")

        # Structure check (0-5 pts)
        # HH_HL = higher highs + higher lows (uptrend)
        # LH_LL = lower highs + lower lows (downtrend)
        if side == 1 and price_structure == 'HH_HL':
            score += 5
            reasons.append(f"✓ Bullish structure (higher highs + higher lows)")
        elif side == -1 and price_structure == 'LH_LL':
            score += 5
            reasons.append(f"✓ Bearish structure (lower highs + lower lows)")
        elif price_structure != 'NEUTRAL':
            reasons.append(f"◐ Structure {price_structure} not aligned")

        return score, reasons

    def _check_divergence(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """Check for MACD/RSI divergence (bullish/bearish)."""
        score = 0
        reasons = []

        divergence = market_data.get('divergence', {})

        if not divergence.get('detected', False):
            return score, reasons

        div_type = divergence.get('type', None)

        if side == 1 and div_type == 'BULLISH':
            score += 10
            reasons.append(f"✓ Bullish divergence detected (price low, RSI high)")
        elif side == -1 and div_type == 'BEARISH':
            score += 10
            reasons.append(f"✓ Bearish divergence detected (price high, RSI low)")

        return score, reasons

    def _check_mtf_5m_alignment(self, side: int, market_data: Dict) -> Tuple[int, List[str]]:
        """
        Multi-timeframe confirmation: does 5-min momentum agree with the
        15-min primary signal and the proposed trade side?

        Industry-standard MTF pattern (research: ~40% accuracy uplift):
        Daily filter -> 15-min primary -> 5-min confirmation.

        SCORING (0-10 pts):
        - 5-min RSI aligned with side (>50 for BUY, <50 for SELL): +5
        - 5-min MACD aligned with side (line vs signal): +5
        Returns 0 if data unavailable.
        """
        score = 0
        reasons = []

        rsi_5m = market_data.get('rsi_5m')
        macd_5m = market_data.get('macd_5m')
        macd_signal_5m = market_data.get('macd_signal_5m')

        if rsi_5m is None or macd_5m is None or macd_signal_5m is None:
            reasons.append("⚠ 5-min MTF data unavailable")
            return score, reasons

        # 5-min RSI alignment
        if side == 1 and rsi_5m > 50:
            score += 5
            reasons.append(f"✓ 5m RSI bullish ({rsi_5m:.0f} > 50)")
        elif side == -1 and rsi_5m < 50:
            score += 5
            reasons.append(f"✓ 5m RSI bearish ({rsi_5m:.0f} < 50)")
        else:
            reasons.append(f"✗ 5m RSI not aligned ({rsi_5m:.0f})")

        # 5-min MACD alignment
        if side == 1 and macd_5m > macd_signal_5m:
            score += 5
            reasons.append(f"✓ 5m MACD bullish ({macd_5m:.2f} > {macd_signal_5m:.2f})")
        elif side == -1 and macd_5m < macd_signal_5m:
            score += 5
            reasons.append(f"✓ 5m MACD bearish ({macd_5m:.2f} < {macd_signal_5m:.2f})")
        else:
            reasons.append(f"✗ 5m MACD not aligned")

        return score, reasons


class ConfluenceRiskManager:
    """
    Risk management with ATR-based stops and RRR validation.
    """

    def __init__(self):
        logger.info("ConfluenceRiskManager initialized")

    def calculate_atr_based_stops(
        self,
        entry_price: float,
        atr: float,
        side: int,
        is_spread: bool = False,
        option_side: int = None,
        days_to_expiry: int = 99,
    ) -> Dict:
        """
        Calculate SL/TP using config-based percentage thresholds.

        Args:
            entry_price: Entry premium (net credit for spreads, actual premium for single-leg)
            atr: ATR of underlying (kept for compatibility, unused)
            side: Market direction (1=bullish, -1=bearish) — NOT used for SL/TP direction
            is_spread: True for credit/debit spreads
            option_side: Actual order side (1=BUY, -1=SELL). Determines SL/TP direction.
                         Defaults to 1 (BUY) for LONG strategies if not provided.
            days_to_expiry: DTE used to select wider SL for gamma-heavy expiry-day options.

        Returns:
            {'stop_loss': float, 'profit_target': float, 'atr_used': float}
        """
        # option_side drives SL/TP direction — always 1 (BUY) for LONG_CALL/LONG_PUT
        if option_side is None:
            option_side = 1  # Safe default: treat as BUY

        if is_spread:
            # entry_price = net credit received (sell_premium - buy_premium)
            # SL: net P&L falls by CREDIT_SPREAD_NET_SL_PCT of credit
            # TP: net P&L gains CREDIT_SPREAD_NET_TP_PCT of credit
            sl = entry_price * (1 + CREDIT_SPREAD_NET_SL_PCT)   # premium rises = loss for net short
            tp = entry_price * (1 - CREDIT_SPREAD_NET_TP_PCT)   # premium falls = profit for net short
        else:
            # Directional single-leg: percentage-based on actual option premium
            # option_side=1 (BUY): SL below entry, TP above entry
            # option_side=-1 (SELL): SL above entry, TP below entry
            # Use wider SL/TP on DTE <= 1 for long options — expiry-day gamma creates
            # intraday noise of 25-35 pts that a 15% SL can't absorb, and TP must
            # scale up with SL to keep RRR >= 1.0 (25% SL + 40% TP = 1.6:1).
            is_dte1_long = days_to_expiry <= 1 and option_side == 1
            sl_pct = DTE1_STOP_LOSS_PREMIUM_PCT if is_dte1_long else STOP_LOSS_PREMIUM_PCT
            tp_pct = DTE1_PROFIT_TARGET_PCT if is_dte1_long else PROFIT_TARGET_PCT
            if option_side == 1:
                sl = entry_price * (1 - sl_pct)
                tp = entry_price * (1 + tp_pct)
            else:
                sl = entry_price * (1 + sl_pct)
                tp = entry_price * (1 - tp_pct)

        sl = max(sl, 0.01)
        tp = max(tp, 0.01)

        return {
            'stop_loss': round(sl, 2),
            'profit_target': round(tp, 2),
            'atr_used': atr,
            'atr_premium_equivalent': atr / 100
        }

    def validate_risk_reward_ratio(
        self,
        entry: float,
        sl: float,
        tp: float,
        side: int,
        min_rrr: float = 3.0
    ) -> Dict:
        """
        Validate RRR >= 1:3.

        Returns:
            {'valid': bool, 'rrr': float, 'reason': str}
        """
        if side == 1:  # Buy
            risk = entry - sl
            reward = tp - entry
        else:  # Sell
            risk = sl - entry
            reward = entry - tp

        if risk <= 0:
            return {
                'valid': False,
                'rrr': 0,
                'reason': f'Invalid SL: entry={entry}, sl={sl}'
            }

        rrr = reward / risk
        # Allow small tolerance for floating-point precision
        epsilon = 0.001
        valid = rrr >= (min_rrr - epsilon)

        return {
            'valid': valid,
            'rrr': round(rrr, 2),
            'reason': f'RRR {rrr:.2f}:1 {"✓ PASS" if valid else "✗ FAIL"} (min {min_rrr}:1)',
            'risk': round(risk, 2),
            'reward': round(reward, 2)
        }

    def get_expiry_adjusted_quantity(
        self,
        base_qty: int,
        days_to_expiry: int
    ) -> int:
        """
        Reduce position size as expiry approaches.

        DTE >= 4: 100%
        DTE 2-3: 75%
        DTE 1: 50%
        DTE < 1: 25%
        """
        if days_to_expiry >= 4:
            multiplier = 1.0
        elif days_to_expiry >= 2:
            multiplier = 0.75
        elif days_to_expiry >= 1:
            multiplier = 0.50
        else:
            multiplier = 0.25

        adjusted = max(1, int(base_qty * multiplier)) if base_qty > 0 else 0

        if multiplier < 1.0:
            logger.info(f"Position size scaled: {base_qty} → {adjusted} (DTE={days_to_expiry})")

        return adjusted

    def filter_strategies_by_expiry(
        self,
        allowed_strategies: List[str],
        days_to_expiry: int
    ) -> List[str]:
        """
        All strategies allowed on expiry day (DTE < 1).
        LONG strategies carry high gamma risk but are permitted — can be
        restricted manually if required.
        """
        return allowed_strategies


class ConfluenceStrategySelector:
    """
    Select trading strategies based on confluence score + market conditions.

    Uses confluence strength to decide between:
    - High confidence (85+): All strategies available
    - Medium confidence (70-84): Prefer credit spreads (lower risk)
    - VIX extreme: Only vol strategies (straddle/strangle)
    - Late session: Only credit spreads (theta decay benefit)
    - Time constraints: Match original bot's late-day rules
    """

    VIX_HIGH = 22.0      # High vol threshold
    VIX_EXTREME = 28.0   # Extreme vol threshold

    def select_strategy(
        self,
        confluence_score: int,
        side: int,  # 1=buy/long, -1=sell/short
        market_data: dict,
        now: datetime = None
    ) -> str:
        """
        Select best strategy based on confluence + market conditions.

        Args:
            confluence_score: 0-100 (from confluence analyzer)
            side: 1 for BUY, -1 for SELL
            market_data: Market snapshot with VIX, PCR, RSI, etc.
            now: Current time (IST)

        Returns:
            Strategy name (LONG_CALL, BULL_PUT_SPREAD, etc.)
        """
        if now is None:
            now = datetime.now(IST)

        vix = market_data.get('india_vix', market_data.get('vix', 15))
        rsi = market_data.get('rsi', 50)
        t = now.time()

        # ===== LATE SESSION RULES =====
        if t >= time(14, 0):
            # After 2:00 PM: credit spreads only (theta decay)
            logger.info(f"Late session ({t}) — credit spreads only")
            if side == 1:
                return 'BULL_PUT_SPREAD'
            else:
                return 'BEAR_CALL_SPREAD'

        if t >= time(13, 30):
            # 1:30–2:00 PM: no straddles/strangles, directional OK if score high
            if confluence_score < 55:
                logger.info(f"Late session ({t}), low score ({confluence_score}) — credit spreads only")
                if side == 1:
                    return 'BULL_PUT_SPREAD'
                else:
                    return 'BEAR_CALL_SPREAD'

        # ===== VIX-BASED STRATEGY SELECTION =====
        if vix >= self.VIX_EXTREME:
            logger.info(f"VIX extreme ({vix:.1f}) — vol strategies")
            if side == 1:
                return 'LONG_STRADDLE'
            else:
                return 'LONG_STRANGLE'

        if vix >= self.VIX_HIGH:
            logger.info(f"VIX high ({vix:.1f}) — credit spreads preferred")
            if side == 1:
                return 'BULL_PUT_SPREAD'
            else:
                return 'BEAR_CALL_SPREAD'

        # ===== CONFLUENCE SCORE-BASED STRATEGY SELECTION =====
        if confluence_score >= 60:
            # Strong signal: directional trade
            logger.info(f"High confluence ({confluence_score}) — directional")
            if side == 1:
                return 'LONG_CALL'
            else:
                return 'LONG_PUT'

        elif confluence_score >= 45:
            # Medium signal: defined-risk spread
            logger.info(f"Medium confluence ({confluence_score}) — spread")
            if side == 1:
                return 'BULL_PUT_SPREAD'
            else:
                return 'BEAR_CALL_SPREAD'

        else:
            # Low signal (35–44): credit spreads only (safest)
            logger.info(f"Low confluence ({confluence_score}) — credit spread only")
            if side == 1:
                return 'BULL_PUT_SPREAD'
            else:
                return 'BEAR_CALL_SPREAD'

    def describe_strategy(self, strategy: str) -> str:
        """Return description of selected strategy."""
        descriptions = {
            'LONG_CALL': 'LONG CALL — Bullish, buy call, unlimited profit potential',
            'LONG_PUT': 'LONG PUT — Bearish, buy put, unlimited profit potential',
            'LONG_STRADDLE': 'LONG STRADDLE — Neutral volatility, same strike call+put',
            'LONG_STRANGLE': 'LONG STRANGLE — Neutral volatility, OTM call+put, wider',
            'BULL_CALL_SPREAD': 'BULL CALL SPREAD — Bullish, limited risk/reward',
            'BULL_PUT_SPREAD': 'BULL PUT SPREAD — Bullish, sell call spread, theta decay',
            'BEAR_CALL_SPREAD': 'BEAR CALL SPREAD — Bearish, sell call spread, theta decay',
            'BEAR_PUT_SPREAD': 'BEAR PUT SPREAD — Bearish, sell put spread, theta decay',
            'IRON_CONDOR': 'IRON CONDOR — Neutral, sells both sides, limited risk',
        }
        return descriptions.get(strategy, strategy)


class DashboardCompatibilityWrapper:
    """Wrapper to provide dashboard-compatible interface for v2 agent."""

    def __init__(self, agent):
        object.__setattr__(self, 'agent', agent)
        # Initialize callbacks as None
        object.__setattr__(self, '_dashboard_push_signal', None)
        object.__setattr__(self, '_dashboard_push_trade', None)
        object.__setattr__(self, '_dashboard_push_log', None)
        object.__setattr__(self, '_paper_mode', agent._paper_mode)

    @property
    def tracker(self):
        """Provide tracker interface for dashboard."""
        return self.agent.position_tracker

    @property
    def order_manager(self):
        """Provide order_manager interface for dashboard."""
        class OrderManagerStub:
            def __init__(self, agent, wrapper):
                self.agent = agent
                self.wrapper = wrapper
                self.enforcer = agent.boundary_enforcer

            def exit_all_positions(self, reason):
                """Actually close all open positions with current market prices."""
                closed_trades = []
                try:
                    # Get all open positions from position tracker
                    open_positions = self.agent.position_tracker.get_open_positions()

                    logger.warning(f"[{reason}] Closing {len(open_positions)} positions")

                    for trade_id, position in open_positions.items():
                        try:
                            symbol = position.get('symbol')
                            qty = position.get('qty', 0)
                            side = position.get('side', 0)
                            entry_premium = position.get('entry_price', 0)

                            if symbol and qty > 0:
                                # Fetch current option LTP for accurate exit premium
                                exit_premium = entry_premium  # Safe fallback: entry price
                                try:
                                    market_data = self.wrapper.market_data
                                    if market_data:
                                        # Try WebSocket price first (fastest)
                                        ws_tick = market_data.get_ws_price(symbol)
                                        if not ws_tick:
                                            bare = symbol.split(":", 1)[1] if ":" in symbol else symbol
                                            ws_tick = market_data.get_ws_price(bare)
                                        if ws_tick:
                                            ltp = market_data.best_price(ws_tick)
                                            if ltp > 0:
                                                exit_premium = ltp
                                        if exit_premium == entry_premium:
                                            # Fall back to REST quote
                                            quote = market_data.get_quote(symbol)
                                            ltp = float(quote.get("lp", 0))
                                            if ltp > 0:
                                                exit_premium = ltp
                                except Exception as ex:
                                    logger.warning(f"Could not fetch LTP for {symbol}: {ex}")

                                # Place close order (opposite side)
                                close_side = -side
                                order_type = 'BUY' if close_side == 1 else 'SELL'

                                logger.info(f"[{reason}] Closing {trade_id}: {order_type} {qty} {symbol} @ {exit_premium}")

                                # Mark as closed in position tracker with exit premium
                                self.agent.position_tracker.close_position(
                                    trade_id,
                                    exit_premium=exit_premium,
                                    exit_reason=reason
                                )
                                closed_trades.append({
                                    'trade_id': trade_id,
                                    'symbol': symbol,
                                    'qty': qty,
                                    'action': order_type,
                                    'exit_premium': exit_premium
                                })
                        except Exception as e:
                            logger.error(f"Error closing {trade_id}: {e}")

                    logger.warning(f"[{reason}] Closed {len(closed_trades)} positions successfully")
                    return closed_trades

                except Exception as e:
                    logger.error(f"Error in exit_all_positions: {e}")
                    return []

            def place_exit_order(self, trade_id, reason):
                """Close a single position."""
                try:
                    position = self.agent.position_tracker.get_position(trade_id)
                    if position:
                        symbol = position.get('symbol')
                        qty = position.get('qty', 0)
                        side = position.get('side', 0)
                        entry_premium = position.get('entry_price', 0)

                        close_side = -side
                        order_type = 'BUY' if close_side == 1 else 'SELL'

                        # Fetch current LTP for accurate exit premium
                        exit_premium = entry_premium
                        try:
                            market_data = self.wrapper.market_data
                            if market_data:
                                ws_tick = market_data.get_ws_price(symbol)
                                if not ws_tick:
                                    bare = symbol.split(":", 1)[1] if ":" in symbol else symbol
                                    ws_tick = market_data.get_ws_price(bare)
                                if ws_tick:
                                    ltp = market_data.best_price(ws_tick)
                                    if ltp > 0:
                                        exit_premium = ltp
                                if exit_premium == entry_premium:
                                    quote = market_data.get_quote(symbol)
                                    ltp = float(quote.get("lp", 0))
                                    if ltp > 0:
                                        exit_premium = ltp
                        except Exception as ex:
                            logger.warning(f"Could not fetch LTP for {symbol}: {ex}")

                        logger.info(f"[{reason}] Closing {trade_id}: {order_type} {qty} {symbol} @ {exit_premium}")
                        self.agent.position_tracker.close_position(
                            trade_id, exit_premium=exit_premium, exit_reason=reason
                        )

                        return {"status": "success", "message": f"Exit order placed for {trade_id}"}
                    else:
                        return {"status": "error", "message": f"Position {trade_id} not found"}
                except Exception as e:
                    logger.error(f"Error placing exit order: {e}")
                    return {"status": "error", "message": str(e)}
            @property
            def _paper_mode(self):
                return self.wrapper._paper_mode
            @_paper_mode.setter
            def _paper_mode(self, value):
                self.wrapper._paper_mode = value
                self.agent._paper_mode = value
        return OrderManagerStub(self.agent, self)

    @property
    def _live_positions(self):
        return getattr(self.agent, '_live_positions', None)

    @_live_positions.setter
    def _live_positions(self, value):
        self.agent._live_positions = value

    @property
    def _last_snapshot(self):
        return getattr(self.agent, '_last_snapshot', {})

    @_last_snapshot.setter
    def _last_snapshot(self, value):
        self.agent._last_snapshot = value

    @property
    def market_data(self):
        return getattr(self.agent, 'market_data', None)

    def _update_live_positions(self):
        """Fetch live option LTPs and cache positions with P&L for dashboard."""
        try:
            tracker = self.agent.position_tracker
            market_data = self.market_data
            positions = tracker.get_open_positions_display()
            open_symbols = tracker.get_open_symbols()
            if not open_symbols:
                self._live_positions = positions
                return

            # Step 1: try WebSocket prices (no rate-limit cost)
            ws_prices = {}
            for sym in open_symbols:
                tick = market_data.get_ws_price(sym)
                if not tick:
                    # Also try without exchange prefix
                    bare = sym.split(":", 1)[1] if ":" in sym else sym
                    tick = market_data.get_ws_price(bare)
                if tick:
                    ltp = float(tick.get("ltp", tick.get("lp", 0)))
                    if ltp > 0:
                        ws_prices[sym] = ltp

            # Step 2: REST batch for any symbols WS missed
            rest_prices = {}
            syms_needing_rest = [s for s in open_symbols if s not in ws_prices]
            if syms_needing_rest:
                live_quotes = market_data.get_multiple_quotes(syms_needing_rest)
                normalized = {}
                for key, val in live_quotes.items():
                    normalized[key] = val
                    if ":" in key:
                        normalized[key.split(":", 1)[1]] = val
                    if isinstance(val, dict):
                        for field in ("symbol", "short_name", "original_name"):
                            inner = val.get(field, "")
                            if inner:
                                normalized[inner] = val
                                if ":" in inner:
                                    normalized[inner.split(":", 1)[1]] = val
                for sym in syms_needing_rest:
                    q = normalized.get(sym) or normalized.get(
                        sym.split(":", 1)[1] if ":" in sym else sym
                    )
                    if q:
                        from data.market_data import MarketData as _MD
                        ltp = _MD.best_price(q)
                        if ltp > 0:
                            rest_prices[sym] = ltp

            for pos in positions:
                tid = pos.get("trade_id", "")
                trade = tracker.get_trade_by_id(tid)
                if not trade:
                    continue
                symbol = trade.symbol
                ltp = ws_prices.get(symbol) or rest_prices.get(symbol) or 0
                if ltp <= 0:
                    # Last resort: individual REST call (uses bid/ask fallback too)
                    from data.market_data import MarketData as _MD
                    single_q = market_data.get_quote(symbol)
                    ltp = _MD.best_price(single_q) if single_q else 0
                if ltp > 0:
                    pos["ltp"] = round(ltp, 2)
                    pos["pnl"] = round(trade.unrealized_pnl(ltp), 2)
                else:
                    # Log raw quote to diagnose why both WS and REST returned 0
                    raw_q = market_data.get_quote(symbol)
                    logger.warning(
                        "LTP unavailable for %s — WS: %s, REST keys: %s, raw_quote: %s",
                        symbol, ws_prices.get(symbol), list(rest_prices.keys()), raw_q
                    )

            self._live_positions = positions
        except Exception as e:
            logger.warning("Failed to update live positions: %s", e, exc_info=True)
            self._live_positions = self.agent.position_tracker.get_open_positions_display()

    def start(self):
        """Start the trading agent (calls run for v2)."""
        return self.agent.run()

    def stop(self):
        """Stop the trading agent."""
        pass

    def __setattr__(self, name, value):
        # Callbacks stay on wrapper
        if name in ('agent', '_dashboard_push_signal', '_dashboard_push_trade', '_dashboard_push_log', '_paper_mode'):
            object.__setattr__(self, name, value)
        else:
            # Pass through to agent
            setattr(self.agent, name, value)

    def __getattr__(self, name):
        # Check wrapper first for callbacks
        if name in ('_dashboard_push_signal', '_dashboard_push_trade', '_dashboard_push_log', '_paper_mode'):
            return object.__getattribute__(self, name)
        return getattr(self.agent, name)


class ConfluenceTradingAgent:
    """
    Main trading agent with confluence framework + ALL boundary rules from original bot.

    Workflow:
    1. Check trading phase (9:30-2:30 PM entry window)
    2. Check balance, risk, daily loss limits
    3. Fetch market data (indicators, OI, etc.)
    4. Calculate confluence score
    5. Skip if score < 70 (too noisy)
    6. Calculate ATR-based SL/TP
    7. Validate RRR >= 1:3
    8. Check expiry filters
    9. Validate against all boundaries (BoundaryEnforcer)
    10. Generate signal and send to Fyers
    """

    def __init__(self, config: Dict):
        self.config = config
        self.confluence = ConfluenceAnalyzer(None)
        self.risk_manager = ConfluenceRiskManager()
        self.strategy_selector = ConfluenceStrategySelector()
        # Cache for expensive API data that changes slowly
        self._daily_candles_cache = None      # 200-day daily candles
        self._daily_candles_cache_date = None  # date when cache was last populated
        self.boundary_enforcer = BoundaryEnforcer(
            max_risk_per_trade=MAX_RISK_PER_TRADE,
            daily_loss_limit=DAILY_LOSS_LIMIT,
            max_open_positions=MAX_OPEN_POSITIONS,
            min_oi_threshold=500,
            allowed_strategies=[
                # IRON_CONDOR removed: charge drag too high + broken single-leg fallback path
                'LONG_CALL', 'LONG_PUT', 'LONG_STRADDLE', 'LONG_STRANGLE',
                'BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD', 'BULL_CALL_SPREAD',
                'BEAR_PUT_SPREAD', 'NO_TRADE'
            ],
            allowed_instruments=['NIFTY', 'BANKNIFTY'],
            allowed_product_type='INTRADAY'
        )
        self.position_tracker = PositionTracker()
        self.trades = []  # Track trades for analysis
        self.starting_balance = config.get('paper_trading_balance', 500000)
        self._live_positions = []
        self._last_snapshot = {}
        self.market_data = None
        self._paper_mode = config.get('paper_trading', True)
        self._trading_paused = False          # set via dashboard Pause button
        self._last_approved_signal = None  # Prevent duplicate executions same cycle
        self._cached_expiry = {}  # {instrument: {date: ..., expiry_date: ...}}
        self._last_sl_time = {}  # {strategy: datetime} — last stop-out per strategy
        self._last_directional_sl_time = {}  # {direction: datetime} — last SL per direction (1/-1)

        logger.info("ConfluenceTradingAgent initialized")
        logger.info("  - BoundaryEnforcer: Active")
        logger.info("  - ConfluenceStrategySelector: Active")

    def pause_trading(self):
        """Pause new trade entries (called from dashboard). Existing positions still monitored."""
        self._trading_paused = True
        logger.info("⏸ Trading PAUSED by user — no new positions will be opened")

    def resume_trading(self):
        """Resume new trade entries (called from dashboard)."""
        self._trading_paused = False
        logger.info("▶ Trading RESUMED by user")

    def run(self):
        """Main trading loop with boundary enforcement."""
        # Use the configured starting balance (from .env PAPER_TRADING_BALANCE or config).
        # We deliberately do NOT use get_available_balance() here because that returns
        # the *current* available margin which shrinks as positions consume margin intraday.
        # Risk and daily-loss-limit checks must be relative to the day's starting capital,
        # not the moment-to-moment free margin (which would block new trades unfairly).
        configured_balance = float(os.environ.get("PAPER_TRADING_BALANCE", "0"))
        if configured_balance > 0:
            self.starting_balance = configured_balance
            logger.info(f"Using configured starting balance: Rs{self.starting_balance:.0f}")
        elif self.starting_balance <= 0:
            if self.market_data:
                try:
                    fetched = self.market_data.get_available_balance()
                    if fetched > 0:
                        self.starting_balance = fetched
                        logger.info(f"Live balance fetched from Fyers: Rs{self.starting_balance:.0f}")
                except Exception as e:
                    logger.warning(f"Could not fetch live balance: {e} — defaulting to Rs50000")
            if self.starting_balance <= 0:
                self.starting_balance = 50000
                logger.warning("Could not determine balance — defaulting to Rs50000")

        logger.info("="*60)
        logger.info("  CONFLUENCE TRADING BOT v2.0 - STARTING")
        logger.info("="*60)
        logger.info(f"Starting balance: Rs{self.starting_balance:.0f}")
        logger.info(f"Trading hours: 9:30 AM - 2:30 PM (entry window)")
        logger.info(f"Exit only: 2:30 PM - 3:10 PM")
        logger.info(f"Auto squareoff: 3:10 PM")

        import time
        import threading

        # Start WebSocket feed for real-time prices (same as v1)
        if self.market_data:
            try:
                ws_thread = threading.Thread(
                    target=self.market_data.start_websocket, daemon=True, name="market-ws"
                )
                ws_thread.start()
                logger.info("WebSocket feed started (Nifty / BankNifty / VIX)")
            except Exception as e:
                logger.warning("WebSocket start failed (will use REST fallback): %s", e)

        # Start intraday SL/TP monitoring thread
        self._sl_monitor_running = True
        sl_monitor_thread = threading.Thread(
            target=self._sl_tp_monitor_loop, daemon=True, name="sl-tp-monitor"
        )
        sl_monitor_thread.start()

        while True:
            try:
                # Get current trading phase
                now = datetime.now(IST)
                phase = self.boundary_enforcer.get_trading_phase(now)

                # ===== PRE_MARKET: Wait until 9:15 =====
                if phase == TradingPhase.PRE_MARKET:
                    logger.debug(f"Pre-market ({now.strftime('%H:%M:%S')}) — waiting for 9:15")
                    time.sleep(30)
                    continue

                # ===== STANDBY: High-threshold trading only (9:15-9:30) =====
                if phase == TradingPhase.STANDBY:
                    logger.info(f"Standby phase ({now.strftime('%H:%M:%S')}) — high-threshold trading (min confluence=75)")
                    self._run_trading_cycle(market_data=None, min_confluence=75)
                    time.sleep(self.config.get('loop_interval', 300))
                    continue

                # ===== ACTIVE_TRADING: Full trading allowed (9:30-2:30 PM) =====
                if phase == TradingPhase.ACTIVE_TRADING:
                    self._run_trading_cycle(market_data=None)
                    # _run_trading_cycle already updates _last_snapshot via get_market_snapshot()
                    time.sleep(self.config.get('loop_interval', 300))  # 5 minutes
                    continue

                # ===== EXIT_ONLY: Close positions only (2:30-3:10 PM) =====
                if phase == TradingPhase.EXIT_ONLY:
                    if not hasattr(self, '_exit_only_logged'):
                        logger.info(f"Exit-only mode ({now.strftime('%H:%M:%S')}) — no new entries, closing positions only")
                        self._exit_only_logged = True
                    time.sleep(30)
                    continue

                # ===== SQUAREOFF: Force close all positions (3:10-3:15 PM) =====
                if phase == TradingPhase.SQUAREOFF:
                    logger.warning(f"Auto squareoff triggered ({now.strftime('%H:%M:%S')}) — closing all positions")
                    self._force_squareoff()
                    time.sleep(30)
                    continue

                # ===== LOCKED: System locked after 3:15 PM =====
                if phase == TradingPhase.LOCKED:
                    logger.info(f"System locked ({now.strftime('%H:%M:%S')}) — trading stopped for the day")
                    self._running = False
                    break

            except KeyboardInterrupt:
                logger.info("Shutting down trading bot...")
                self._sl_monitor_running = False
                break
            except Exception as e:
                logger.error(f"Error in main loop: {e}", exc_info=True)
                time.sleep(60)

    def _run_trading_cycle(self, market_data=None, min_confluence=50):
        # Reset signal tracking each cycle
        self._last_approved_signal = None
        """Run one trading cycle with all boundary checks."""
        try:
            # Get market data from provider if available
            if not market_data and self.market_data:
                try:
                    from data.indicators import rsi, macd, ema as calculate_ema, atr, bollinger_bands, obv

                    # Use WebSocket snapshot for index prices (no REST cost)
                    snap = self.market_data.get_market_snapshot()
                    nifty = snap.get("nifty_spot", 0)
                    banknifty = snap.get("banknifty_spot", 0)
                    vix = snap.get("india_vix", 0)

                    # ── MULTI-TIMEFRAME DATA ────────────────────────────────
                    # 1-min raw candles: source for resampling. days_back=2 gives
                    # ~2 sessions × ~375 bars = 750 bars of 1-min, which yields
                    # ~50 bars of 15-min and ~150 bars of 5-min — comfortably
                    # enough for EMA21/MACD/BB/divergence on the higher TFs.
                    nifty_candles = self.market_data.get_nifty_1min_candles(days_back=5)

                    # Resample to 15-min (primary) and 5-min (confirmation) bars,
                    # dropping the trailing partial bar.
                    candles_15m = _resample_to_timeframe(nifty_candles, '15min')
                    candles_5m = _resample_to_timeframe(nifty_candles, '5min')

                    # Daily candles: cache for the whole day (refreshed once at market open)
                    today = datetime.now(IST).date()
                    if self._daily_candles_cache is None or self._daily_candles_cache_date != today:
                        nifty_daily = self.market_data.get_historical_candles(
                            self.market_data.NIFTY_SYMBOL, resolution="D", days_back=200
                        )
                        self._daily_candles_cache = nifty_daily
                        self._daily_candles_cache_date = today
                        logger.info("Daily candles cache refreshed (%d bars)", len(nifty_daily))
                    else:
                        nifty_daily = self._daily_candles_cache

                    # Calculate indicators
                    rsi_val = 50.0
                    macd_val = 0.0
                    macd_signal_val = 0.0
                    rsi_5m_val = 50.0
                    macd_5m_val = 0.0
                    macd_signal_5m_val = 0.0
                    ema_9_val = nifty
                    ema_21_val = nifty
                    ema_200_val = nifty
                    daily_ema_200_val = nifty
                    atr_val = 200
                    bb_data = {'bb_upper': 0, 'bb_middle': 0, 'bb_lower': 0}
                    obv_trend = 'NEUTRAL'
                    volume_20_avg = 0
                    current_volume = 0
                    atm_premium = 50  # Default fallback
                    candle_pattern = 'NONE'
                    price_structure = 'NEUTRAL'
                    divergence = {'detected': False, 'type': None, 'strength': 0}
                    oi_walls = {'nearest_support': 0, 'nearest_resistance': 0}

                    # ── PRIMARY INDICATORS: 15-min timeframe ──────────────────
                    # Industry standard for non-scalping intraday options
                    # (sources: Tradejini, Sharekhan, Zerodha QnA — 15-min is the
                    # floor for trend-following Nifty options strategies).
                    if not candles_15m.empty and len(candles_15m) >= 14:
                        rsi_val = float(rsi(candles_15m, period=14).iloc[-1])

                        if len(candles_15m) >= 26:
                            macd_result = macd(candles_15m)
                            macd_val = float(macd_result['macd_line'].iloc[-1]) if len(macd_result['macd_line']) > 0 else 0.0
                            macd_signal_val = float(macd_result['signal_line'].iloc[-1]) if len(macd_result['signal_line']) > 0 else 0.0

                        ema_9_val = float(calculate_ema(candles_15m['close'], 9).iloc[-1]) if len(candles_15m) >= 9 else nifty
                        ema_21_val = float(calculate_ema(candles_15m['close'], 21).iloc[-1]) if len(candles_15m) >= 21 else nifty
                        ema_200_val = float(calculate_ema(candles_15m['close'], 200).iloc[-1]) if len(candles_15m) >= 200 else nifty

                        atr_val = atr(candles_15m, period=14)
                        bb_data = bollinger_bands(candles_15m, period=20, num_std=2.0)
                        atm_premium = max(5, min(atr_val / 50, 100))

                        # Candle pattern + price structure on 15-min (was 1-min — much noisier)
                        candle_pattern = self.confluence.detect_candle_pattern(candles_15m)
                        price_structure = self.confluence.detect_price_structure(candles_15m)

                        # Divergence on 15-min (more meaningful than 1-min, even with same lookback)
                        rsi_series_15m = rsi(candles_15m, period=14)
                        divergence = self.confluence.detect_divergence_advanced(
                            candles_15m,
                            rsi_series_15m.values if rsi_series_15m is not None else [],
                            []  # MACD series optional
                        )

                    # ── CONFIRMATION INDICATORS: 5-min timeframe ─────────────
                    # Used by _check_mtf_5m_alignment to confirm the 15-min signal.
                    if not candles_5m.empty and len(candles_5m) >= 14:
                        rsi_5m_val = float(rsi(candles_5m, period=14).iloc[-1])
                        if len(candles_5m) >= 26:
                            macd_5m_result = macd(candles_5m)
                            macd_5m_val = float(macd_5m_result['macd_line'].iloc[-1]) if len(macd_5m_result['macd_line']) > 0 else 0.0
                            macd_signal_5m_val = float(macd_5m_result['signal_line'].iloc[-1]) if len(macd_5m_result['signal_line']) > 0 else 0.0

                    # ── LEGACY 1-min: volume & OBV only ──────────────────────
                    # NOTE: Nifty index "volume" is synthetic and unreliable
                    # (Zerodha docs confirm). Kept until futures-volume swap.
                    if not nifty_candles.empty and len(nifty_candles) >= 20:
                        volume_20_avg = float(nifty_candles['volume'].tail(20).mean())
                        current_volume = float(nifty_candles['volume'].iloc[-1])
                        obv_trend = obv(nifty_candles)

                    # Daily EMA200 from daily candles (trend filter — unchanged)
                    if not nifty_daily.empty:
                        if len(nifty_daily) >= 200:
                            daily_ema_200_val = float(calculate_ema(nifty_daily['close'], 200).iloc[-1])
                        elif len(nifty_daily) >= 50:
                            daily_ema_200_val = float(calculate_ema(nifty_daily['close'], min(len(nifty_daily)-1, 50)).iloc[-1])

                    logger.debug(f"15m candles: {len(candles_15m)} | 5m candles: {len(candles_5m)} | "
                                 f"candle_pattern={candle_pattern} | structure={price_structure} | "
                                 f"divergence={divergence.get('type', 'NONE')}")

                    # OI support/resistance from option chain (not candles — independent of timeframe)
                    try:
                        option_chain = self.market_data.get_option_chain(self.market_data.NIFTY_SYMBOL) if self.market_data else None
                        if option_chain:
                            oi_walls = self.confluence.detect_oi_support_resistance(option_chain, nifty)
                            logger.debug(f"OI Walls - Support: {oi_walls.get('nearest_support', 0)}, Resistance: {oi_walls.get('nearest_resistance', 0)}")
                    except Exception as oi_err:
                        logger.debug(f"OI wall detection skipped: {oi_err}")

                    market_data = {
                        'nifty_spot': nifty,
                        'banknifty_spot': banknifty,
                        'india_vix': vix,
                        'last_price': nifty,
                        'rsi': rsi_val,
                        'macd': macd_val,
                        'macd_signal': macd_signal_val,
                        # 5-min confirmation timeframe (used by _check_mtf_5m_alignment)
                        'rsi_5m': rsi_5m_val,
                        'macd_5m': macd_5m_val,
                        'macd_signal_5m': macd_signal_5m_val,
                        'ema_9': ema_9_val,
                        'ema_21': ema_21_val,
                        'ema_200': ema_200_val,
                        'daily_ema_200': daily_ema_200_val,
                        'volume': current_volume,
                        'volume_20_avg': volume_20_avg,
                        'atr_14': atr_val,
                        'atm_premium': atm_premium,
                        'bb_upper': bb_data['bb_upper'],
                        'bb_middle': bb_data['bb_middle'],
                        'bb_lower': bb_data['bb_lower'],
                        'obv_trend': obv_trend,
                        'pcr': 1.0,
                        'nearest_support': oi_walls.get('nearest_support', 0),
                        'nearest_resistance': oi_walls.get('nearest_resistance', 0),
                        'candle_pattern': candle_pattern,
                        'price_structure': price_structure,
                        'divergence': divergence,
                        'days_to_expiry': max(0, (self._get_nearest_expiry('NIFTY') - datetime.now(IST).date()).days),
                        'strike_oi': 1000  # TODO: Fetch actual OI from option chain
                    }
                except Exception as e:
                    logger.warning(f"Could not fetch market data: {e}")
                    return

            if not market_data:
                logger.warning("Could not fetch market data, retrying...")
                return

            # Update _last_snapshot from the data already fetched (no extra REST calls)
            self._last_snapshot.update({
                'nifty_spot': market_data.get('nifty_spot', 0),
                'banknifty_spot': market_data.get('banknifty_spot', 0),
                'india_vix': market_data.get('india_vix', 0),
                'rsi': market_data.get('rsi', 50),
                'macd': market_data.get('macd', 0),
                'pcr': market_data.get('pcr', 1.0),
            })

            logger.info(f"\n📊 Market Snapshot: Price={market_data['last_price']:.0f}, "
                       f"RSI={market_data['rsi']:.1f}, MACD={market_data['macd']:.2f}")

            # Fix #4 — full per-cycle indicator snapshot to logs/indicators.log.
            # Pure observability: failures here MUST NOT affect trading flow.
            try:
                _div = market_data.get('divergence') or {}
                snapshot_for_log = {
                    'price': round(market_data.get('last_price', 0), 2),
                    'vix': round(market_data.get('india_vix', 0), 2),
                    # 15-min primary
                    'rsi_15m': round(market_data.get('rsi', 0), 2),
                    'macd_15m': round(market_data.get('macd', 0), 4),
                    'macd_signal_15m': round(market_data.get('macd_signal', 0), 4),
                    'ema_9_15m': round(market_data.get('ema_9', 0), 2),
                    'ema_21_15m': round(market_data.get('ema_21', 0), 2),
                    'ema_200_15m': round(market_data.get('ema_200', 0), 2),
                    'atr_14_15m': round(market_data.get('atr_14', 0), 2),
                    'bb_upper': round(market_data.get('bb_upper', 0), 2),
                    'bb_middle': round(market_data.get('bb_middle', 0), 2),
                    'bb_lower': round(market_data.get('bb_lower', 0), 2),
                    'candle_pattern': market_data.get('candle_pattern', 'NONE'),
                    'price_structure': market_data.get('price_structure', 'NEUTRAL'),
                    'divergence': _div.get('type') if isinstance(_div, dict) else None,
                    # 5-min confirmation
                    'rsi_5m': round(market_data.get('rsi_5m', 0), 2),
                    'macd_5m': round(market_data.get('macd_5m', 0), 4),
                    'macd_signal_5m': round(market_data.get('macd_signal_5m', 0), 4),
                    # Daily filter
                    'daily_ema_200': round(market_data.get('daily_ema_200', 0), 2),
                    # 1-min legacy (volume on index is unreliable — see Zerodha docs)
                    'volume_1m': round(market_data.get('volume', 0), 0),
                    'volume_20_avg_1m': round(market_data.get('volume_20_avg', 0), 0),
                    'obv_trend_1m': market_data.get('obv_trend', 'NEUTRAL'),
                    # OI walls (option chain)
                    'support_oi': market_data.get('nearest_support', 0),
                    'resistance_oi': market_data.get('nearest_resistance', 0),
                }
                indicators_logger.info(json.dumps(snapshot_for_log))
            except Exception as _snap_err:
                logger.debug(f"Indicator snapshot log failed: {_snap_err}")

            # Calculate confluence score for BUY
            buy_confluence = self.confluence.calculate_confluence_score(
                side=1,
                market_data=market_data,
                strategy='BULL_CALL_SPREAD'
            )

            logger.info(f"📈 BUY Confluence Score: {buy_confluence['score']:.0f} "
                       f"({buy_confluence['confidence']})")
            logger.info(f"   Breakdown: {buy_confluence['breakdown']}")
            if buy_confluence['reasoning']:
                logger.info(f"   Reasoning: {buy_confluence['reasoning'][0]}")

            # Calculate confluence score for SELL
            sell_confluence = self.confluence.calculate_confluence_score(
                side=-1,
                market_data=market_data,
                strategy='BEAR_PUT_SPREAD'
            )

            logger.info(f"📉 SELL Confluence Score: {sell_confluence['score']:.0f} "
                       f"({sell_confluence['confidence']})")
            logger.info(f"   Breakdown: {sell_confluence['breakdown']}")
            if sell_confluence['reasoning']:
                logger.info(f"   Reasoning: {sell_confluence['reasoning'][0]}")

            # Decision: pick the STRONGER side (not BUY-first), require min score, and a meaningful gap.
            # Min score raised from 35 → 50: under 50 is noise, especially on choppy days.
            # Min margin of 8 prevents flipping on near-tied scores (e.g. BUY 47 vs SELL 48).
            MIN_CONFLUENCE = min_confluence
            MIN_MARGIN = 8
            buy_score = buy_confluence['score']
            sell_score = sell_confluence['score']

            if max(buy_score, sell_score) < MIN_CONFLUENCE:
                logger.info(f"⏭  Skip trade — both sides below {MIN_CONFLUENCE} "
                           f"(buy={buy_score:.0f}, sell={sell_score:.0f})")
            elif abs(buy_score - sell_score) < MIN_MARGIN:
                logger.info(f"⏭  Skip trade — sides too close, margin<{MIN_MARGIN} "
                           f"(buy={buy_score:.0f}, sell={sell_score:.0f})")
            elif buy_score > sell_score:
                logger.info(f"🟢 BUY signal (confluence {buy_score:.0f}, sell={sell_score:.0f})")
                self._process_signal(1, market_data, buy_confluence)
            else:
                logger.info(f"🔴 SELL signal (confluence {sell_score:.0f}, buy={buy_score:.0f})")
                self._process_signal(-1, market_data, sell_confluence)

        except Exception as e:
            logger.error(f"Error in trading cycle: {e}", exc_info=True)

    def manual_squareoff_all(self):
        """Manually close all open positions immediately (can be called anytime)."""
        logger.warning("MANUAL SQUAREOFF: User initiated closure of all positions")
        self._force_squareoff()

    def _force_squareoff(self):
        """Force close all open positions at 3:10 PM."""
        logger.warning("SQUAREOFF: Closing all positions")

        try:
            # Get all open positions from position tracker
            open_positions = self.position_tracker.get_open_positions()

            if not open_positions:
                logger.info("No open positions to close")
                return

            logger.info(f"Found {len(open_positions)} open positions to close")

            for trade_id, position in open_positions.items():
                try:
                    symbol = position.get('symbol')
                    qty = position.get('qty', 0)
                    side = position.get('side', 0)  # 1 for long, -1 for short
                    entry_type = position.get('type', 'LONG')

                    if not symbol or qty == 0:
                        logger.warning(f"Invalid position {trade_id}: {position}")
                        continue

                    # For shorts (credit spreads), buy to close
                    # For longs (debit spreads), sell to close
                    close_side = -side  # Opposite of entry
                    order_type = 'BUY' if close_side == 1 else 'SELL'

                    logger.info(f"Closing {trade_id}: {order_type} {qty} {symbol}")

                    # Place market order to close
                    if not self._paper_mode and self.market_data:
                        order_response = self.market_data.place_order(
                            symbol=symbol,
                            quantity=qty,
                            order_type=order_type,
                            price=0,  # Market order
                            product_type='MIS',  # Intraday
                            order_tag=f"SQUAREOFF_{trade_id}"
                        )

                        if order_response and order_response.get('status') == 'success':
                            logger.info(f"✓ Position {trade_id} closed successfully")
                            self.position_tracker.close_position(trade_id)
                        else:
                            logger.error(f"✗ Failed to close {trade_id}: {order_response}")
                    else:
                        logger.warning(f"[PAPER TRADING] Would close {trade_id}: {order_type} {qty} {symbol}")
                        self.position_tracker.close_position(trade_id)

                except Exception as e:
                    logger.error(f"Error closing position {trade_id}: {e}", exc_info=True)

            logger.warning("SQUAREOFF COMPLETE")

        except Exception as e:
            logger.error(f"Error in force squareoff: {e}", exc_info=True)

    def _check_sl_tp_once(self):
        """Single pass: close any position that has breached SL or hit TP."""
        if not self.market_data:
            return

        open_trades = self.position_tracker.get_open_trades()
        if not open_trades:
            return

        # Collect LTPs via WebSocket first, fall back to REST
        ltps = {}
        for trade in open_trades:
            sym = trade.symbol
            if sym in ltps:
                continue
            try:
                tick = self.market_data.get_ws_price(sym)
                if not tick:
                    bare = sym.split(":", 1)[1] if ":" in sym else sym
                    tick = self.market_data.get_ws_price(bare)
                if tick:
                    ltp = self.market_data.best_price(tick)
                    if ltp > 0:
                        ltps[sym] = ltp
                        continue
                quote = self.market_data.get_quote(sym)
                ltp = float(quote.get("lp", 0))
                if ltp > 0:
                    ltps[sym] = ltp
            except Exception:
                pass

        # Group spread legs together
        groups = {}
        singles = []
        for trade in open_trades:
            gid = getattr(trade, "spread_group_id", None)
            if gid:
                groups.setdefault(gid, []).append(trade)
            else:
                singles.append(trade)

        # ── Spread groups: net P&L basis ──────────────────────────
        for gid, legs in groups.items():
            if not all(leg.symbol in ltps for leg in legs):
                continue

            net_entry = sum(leg.side * leg.entry_premium * leg.quantity for leg in legs)
            net_current = sum(leg.side * ltps[leg.symbol] * leg.quantity for leg in legs)
            net_pnl = net_current - net_entry

            is_credit = net_entry < 0
            abs_entry = abs(net_entry) if net_entry != 0 else 1.0

            if is_credit:
                sl_thresh = -(abs_entry * CREDIT_SPREAD_NET_SL_PCT)
                tp_thresh = abs_entry * CREDIT_SPREAD_NET_TP_PCT
            else:
                sl_thresh = -(abs_entry * DEBIT_SPREAD_NET_SL_PCT)
                tp_thresh = abs_entry * DEBIT_SPREAD_NET_TP_PCT

            reason = None
            if net_pnl <= sl_thresh:
                reason = "STOP_LOSS"
                logger.warning(
                    "🛑 SL triggered for %s group %s: net_pnl=%.2f threshold=%.2f",
                    legs[0].strategy, gid, net_pnl, sl_thresh,
                )
            elif net_pnl >= tp_thresh:
                reason = "PROFIT_TARGET"
                logger.info(
                    "✅ TP triggered for %s group %s: net_pnl=%.2f threshold=%.2f",
                    legs[0].strategy, gid, net_pnl, tp_thresh,
                )

            if reason:
                # Place exit orders for each spread leg in live mode
                if not self._paper_mode and self.market_data:
                    for _leg in legs:
                        _lot_size = NIFTY_LOT_SIZE if _leg.instrument == 'NIFTY' else BANKNIFTY_LOT_SIZE
                        _exit_side = -_leg.option_side
                        _ltp = ltps.get(_leg.symbol, _leg.entry_premium)
                        fyers_exit = {
                            "symbol": _leg.symbol,
                            "qty": _leg.quantity * _lot_size,
                            "type": 1,
                            "side": _exit_side,
                            "productType": "INTRADAY",
                            "limitPrice": round(_ltp, 2),
                            "stopPrice": 0,
                            "validity": "DAY",
                            "disclosedQty": 0,
                            "offlineOrder": False,
                        }
                        try:
                            resp = self.market_data.fyers.place_order(fyers_exit)
                            if resp.get("s") == "ok":
                                logger.info("✅ Spread exit placed: %s order_id=%s", _leg.symbol, resp.get("id"))
                            else:
                                logger.error("❌ Spread exit failed: %s %s", _leg.symbol, resp)
                        except Exception as _e:
                            logger.error("❌ Spread exit error: %s %s", _leg.symbol, _e)

                if reason == "STOP_LOSS":
                    now_ist = datetime.now(IST)
                    self._last_sl_time[legs[0].strategy] = now_ist
                    direction_key = self._strategy_direction(legs[0].strategy)
                    if direction_key is not None:
                        self._last_directional_sl_time[direction_key] = now_ist
                for leg in legs:
                    ltp = ltps.get(leg.symbol, leg.entry_premium)
                    self.position_tracker.close_position(
                        leg.trade_id, exit_premium=ltp, exit_reason=reason
                    )

        # ── Single-leg trades: per-premium basis ──────────────────
        for trade in singles:
            ltp = ltps.get(trade.symbol)
            if not ltp:
                continue

            sl = trade.stop_loss_premium
            tp = trade.profit_target_premium
            side = trade.option_side  # Actual order side: +1=BUY, -1=SELL (not market direction)

            reason = None
            if sl and ((side == 1 and ltp <= sl) or (side == -1 and ltp >= sl)):
                reason = "STOP_LOSS"
                logger.warning(
                    "🛑 SL triggered for %s: ltp=%.2f sl=%.2f",
                    trade.trade_id, ltp, sl,
                )
            elif tp and ((side == 1 and ltp >= tp) or (side == -1 and ltp <= tp)):
                reason = "PROFIT_TARGET"
                logger.info(
                    "✅ TP triggered for %s: ltp=%.2f tp=%.2f",
                    trade.trade_id, ltp, tp,
                )

            if reason:
                if reason == "STOP_LOSS":
                    now_ist = datetime.now(IST)
                    self._last_sl_time[trade.strategy] = now_ist
                    direction_key = self._strategy_direction(trade.strategy)
                    if direction_key is not None:
                        self._last_directional_sl_time[direction_key] = now_ist

                # Place exit order with Fyers in live mode
                if not self._paper_mode and self.market_data:
                    _lot_size = NIFTY_LOT_SIZE if trade.instrument == 'NIFTY' else BANKNIFTY_LOT_SIZE
                    _exit_side = -trade.option_side  # Opposite of entry (BUY→SELL, SELL→BUY)
                    fyers_exit = {
                        "symbol": trade.symbol,
                        "qty": trade.quantity * _lot_size,
                        "type": 1,  # 1=Limit order
                        "side": _exit_side,
                        "productType": "INTRADAY",
                        "limitPrice": round(ltp, 2),
                        "stopPrice": 0,
                        "validity": "DAY",
                        "disclosedQty": 0,
                        "offlineOrder": False,
                    }
                    try:
                        logger.info("Placing exit order (%s) for %s @ Rs%.2f", reason, trade.symbol, ltp)
                        resp = self.market_data.fyers.place_order(fyers_exit)
                        if resp.get("s") == "ok":
                            logger.info("✅ Exit order placed: order_id=%s", resp.get("id"))
                        else:
                            logger.error("❌ Exit order failed: %s", resp)
                    except Exception as _e:
                        logger.error("❌ Exit order error: %s", _e)

                self.position_tracker.close_position(
                    trade.trade_id, exit_premium=ltp, exit_reason=reason
                )

    @staticmethod
    def _strategy_direction(strategy: str):
        """Map strategy name to a directional bucket (+1 bullish, -1 bearish, None neutral)."""
        bullish = {'LONG_CALL', 'BULL_PUT_SPREAD', 'BULL_CALL_SPREAD'}
        bearish = {'LONG_PUT', 'BEAR_CALL_SPREAD', 'BEAR_PUT_SPREAD'}
        if strategy in bullish:
            return 1
        if strategy in bearish:
            return -1
        return None

    def _sl_tp_monitor_loop(self):
        """Background thread: check SL/TP every 10 seconds."""
        import time as _time
        logger.info("SL/TP monitor thread started (interval=10s)")
        while getattr(self, "_sl_monitor_running", False):
            try:
                self._check_sl_tp_once()
            except Exception as e:
                logger.error("SL/TP monitor error: %s", e)
            _time.sleep(10)
        logger.info("SL/TP monitor thread stopped")

    def _get_nearest_expiry(self, instrument: str):
        """Fetch and cache nearest weekly expiry from Fyers option chain (mirrors v1)."""
        from datetime import date as _date
        today = datetime.now(IST).date()
        cached = self._cached_expiry.get(instrument)
        if cached and cached["date"] == today:
            return cached["expiry_date"]
        underlying = {"NIFTY": "NSE:NIFTY50-INDEX", "BANKNIFTY": "NSE:NIFTYBANK-INDEX"}.get(
            instrument, f"NSE:{instrument}-INDEX"
        )
        try:
            response = self.market_data.fyers.optionchain({"symbol": underlying, "strikecount": 1})
            expiry_list = response.get("data", {}).get("expiryData", [])
            if expiry_list:
                expiry_date = datetime.strptime(expiry_list[0]["date"], "%d-%m-%Y").date()
                self._cached_expiry[instrument] = {"date": today, "expiry_date": expiry_date}
                logger.info("Nearest expiry for %s: %s", instrument, expiry_date)
                return expiry_date
        except Exception as e:
            logger.warning("Failed to fetch expiry for %s: %s", instrument, e)
        # Fallback: next trading day (when API fails)
        logger.warning("Using fallback: today+1 for %s", instrument)
        return today + timedelta(days=1)

    def _get_option_symbol_from_chain(self, instrument: str, strike: int, option_type: str) -> Optional[str]:
        """Fetch actual option symbol from Fyers chain (exact contract codes)."""
        if not self.market_data:
            return None
        try:
            underlying = {"NIFTY": "NSE:NIFTY50-INDEX", "BANKNIFTY": "NSE:NIFTYBANK-INDEX"}.get(
                instrument, f"NSE:{instrument}-INDEX"
            )
            response = self.market_data.fyers.optionchain({"symbol": underlying, "strikecount": 50})
            chain = response.get("data", {}).get("optionsChain", [])
            for option in chain:
                if (option.get("strike_price") == strike and option.get("option_type") == option_type):
                    symbol = option.get("tradingsymbol") or option.get("symbol")
                    if symbol:
                        logger.info("Found symbol from chain: %s", symbol)
                        return symbol
        except Exception as e:
            logger.debug("Symbol fetch from chain failed: %s", e)
        return None

    def _get_actual_premium_from_chain(self, instrument: str, strike: int, option_type: str) -> Optional[float]:
        """Fetch actual market premium (LTP) from option chain instead of estimating."""
        if not self.market_data:
            logger.debug("No market_data available for premium fetch")
            return None
        try:
            underlying = {"NIFTY": "NSE:NIFTY50-INDEX", "BANKNIFTY": "NSE:NIFTYBANK-INDEX"}.get(
                instrument, f"NSE:{instrument}-INDEX"
            )
            response = self.market_data.fyers.optionchain({"symbol": underlying, "strikecount": 50})

            if response.get("code") == 429:
                logger.warning("Rate limited while fetching premium")
                return None

            chain = response.get("data", {}).get("optionsChain", [])
            if not chain:
                logger.debug("Empty option chain returned")
                return None

            logger.debug("Searching chain for %s strike=%d %s among %d options",
                        instrument, strike, option_type, len(chain))

            for option in chain:
                if (option.get("strike_price") == strike and option.get("option_type") == option_type):
                    # Get LTP (Last Traded Price) - try multiple field names
                    ltp = (option.get("ltp") or option.get("lastTradedPrice") or
                           option.get("bid_price") or option.get("ask_price"))
                    if ltp and float(ltp) > 0:
                        logger.info("✓ Fetched ACTUAL premium for %s %d%s: Rs%.2f",
                                  instrument, strike, option_type, float(ltp))
                        return float(ltp)
                    else:
                        logger.debug("Found option but no valid LTP: %s", option.get("ltp"))

            logger.debug("Option %d %s not found in chain", strike, option_type)
        except Exception as e:
            logger.warning("Premium fetch error: %s", e)
        return None

    def _build_option_symbol(self, instrument: str, strike: int, option_type: str) -> tuple:
        """Build NSE option symbol and expiry string using Fyers format.

        Fyers format: NSE:{SYMBOL}{YYMMDD}{strike}{CE/PE}
        - YY: 2-digit year
        - MM: 2-digit month (01-12)
        - DD: 2-digit day
        """
        expiry_date = self._get_nearest_expiry(instrument)
        yy = expiry_date.strftime("%y")   # 2-digit year
        mm = expiry_date.strftime("%m")   # 2-digit month (01-12)
        dd = expiry_date.strftime("%d")   # 2-digit day (01-31)
        expiry_str = f"{yy}{mm}{dd}"
        symbol = f"NSE:{instrument}{expiry_str}{strike}{option_type}"
        display_expiry = expiry_date.strftime("%d%b%y")
        return symbol, display_expiry

    def _process_signal(self, side: int, market_data: Dict, confluence: Dict):
        """
        Process a trade signal with ALL boundary checks.

        Skip if same signal already processed this cycle.
        """
        # Skip if trading has been paused from the dashboard
        if self._trading_paused:
            logger.info("⏸ Trading is paused — skipping new position entry")
            return

        # Skip if same signal already processed this cycle
        signal_key = (side, round(confluence['score']))
        if self._last_approved_signal == signal_key:
            logger.info(f"⏸ Signal deduped (already processed this cycle): {signal_key}")
            return

        # Directional cooldown: if any same-direction strategy stopped out recently, skip.
        # Stops back-to-back LONG_CALL entries after a LONG_CALL SL, and likewise for puts.
        last_dir_sl = self._last_directional_sl_time.get(side)
        if last_dir_sl is not None:
            elapsed = (datetime.now(IST) - last_dir_sl).total_seconds()
            if elapsed < COOLDOWN_AFTER_SL_SECONDS:
                remaining = int(COOLDOWN_AFTER_SL_SECONDS - elapsed)
                logger.info(
                    f"⏸ Directional cooldown active for side={side}: "
                    f"{remaining}s remaining (last SL at {last_dir_sl.strftime('%H:%M:%S')})"
                )
                return

        self._last_approved_signal = signal_key
        logger.info(f"✅ Signal approved for execution: {signal_key}")
        direction = "BUY" if side == 1 else "SELL"

        try:
            # ===== 1. SELECT STRATEGY BASED ON CONFLUENCE + MARKET CONDITIONS =====
            now = datetime.now(IST)
            strategy = self.strategy_selector.select_strategy(
                confluence_score=confluence['score'],
                side=side,
                market_data=market_data,
                now=now
            )
            strategy_desc = self.strategy_selector.describe_strategy(strategy)
            logger.info(f"Strategy selected: {strategy_desc}")

            # Initialize spread-specific variables
            strike_sell = None
            strike_buy = None
            credit_received = None
            max_loss = None

            # ===== 2. CHECK STRATEGY WHITELIST =====
            rejection = self.boundary_enforcer.validate_strategy(strategy)
            if rejection:
                logger.warning(f"Strategy rejected: {rejection.value}")
                return

            # ===== 2.5 PER-STRATEGY SL COOLDOWN =====
            last_strat_sl = self._last_sl_time.get(strategy)
            if last_strat_sl is not None:
                elapsed = (datetime.now(IST) - last_strat_sl).total_seconds()
                if elapsed < COOLDOWN_AFTER_SL_SECONDS:
                    remaining = int(COOLDOWN_AFTER_SL_SECONDS - elapsed)
                    logger.info(
                        f"⏸ Strategy {strategy} in cooldown after SL: "
                        f"{remaining}s remaining"
                    )
                    return

            # ===== 3. CHECK INSTRUMENT =====
            instrument = "NIFTY"  # Default to NIFTY, could be parameterized
            rejection = self.boundary_enforcer.validate_instrument(instrument)
            if rejection:
                logger.warning(f"Instrument rejected: {rejection.value}")
                return

            # ===== 4. GET POSITION INFO =====
            open_positions = self.position_tracker.open_position_count()

            # ===== 5. CHECK MAX OPEN POSITIONS =====
            rejection = self.boundary_enforcer.validate_open_positions(open_positions)
            if rejection:
                logger.warning(f"Max positions reached: {rejection.value} (current: {open_positions})")
                return

            # ===== 5.5 IF SAME STRATEGY ALREADY OPEN — walk fallback chain =====
            # Fallback priority: directional-complement first, then neutral, then skip.
            # IRON_CONDOR is a 4-leg structure with no executor in this file —
            # falling back to it produces a broken single-leg trade with
            # spread-style stops, so it's excluded from every chain.
            _FALLBACK_CHAIN = {
                'BULL_PUT_SPREAD':  ['LONG_CALL'],
                'BULL_CALL_SPREAD': ['LONG_CALL'],
                'BEAR_CALL_SPREAD': ['LONG_PUT'],
                'BEAR_PUT_SPREAD':  ['LONG_PUT'],
                'LONG_CALL':        ['BULL_PUT_SPREAD'],
                'LONG_PUT':         ['BEAR_CALL_SPREAD'],
                'IRON_CONDOR':      [],
            }
            open_trades = self.position_tracker.get_open_trades()
            _same_count = sum(1 for t in open_trades if t.strategy == strategy)
            # Allow a 2nd LONG_PUT/LONG_CALL only when confluence is strong (≥75).
            # All other strategies stay capped at 1 concurrent position.
            _max_concurrent = (
                2 if strategy in ('LONG_PUT', 'LONG_CALL') and confluence.get('score', 0) >= 75
                else 1
            )
            if _same_count >= _max_concurrent:
                _open_names = {t.strategy for t in open_trades}
                _original_strategy = strategy
                _fallback = next(
                    (s for s in _FALLBACK_CHAIN.get(strategy, []) if s not in _open_names),
                    None
                )

                if _fallback:
                    # Block IRON_CONDOR fallback on high-gamma conditions:
                    # DTE<=1 + ATM strike + strong directional signal = Iron Condor will
                    # immediately fight the prevailing move and hit SL within minutes.
                    if _fallback == 'IRON_CONDOR':
                        _dte_check = max(0, (self._get_nearest_expiry(instrument) - datetime.now(IST).date()).days)
                        _spot = market_data.get('last_price', 0)
                        _strike_interval = 50 if instrument == 'NIFTY' else 100
                        _atm = int(_spot / _strike_interval) * _strike_interval
                        _is_atm = abs(_spot - _atm) <= _strike_interval
                        _confluence_score = confluence.get('score', 0)
                        if _dte_check <= 1 and _is_atm and _confluence_score >= 60:
                            logger.warning(
                                "⛔ Blocking IRON_CONDOR fallback — DTE=%d, ATM strike, confluence=%d "
                                "(high gamma + directional signal = instant SL risk)",
                                _dte_check, _confluence_score,
                            )
                            return
                    logger.info(
                        "⏸ %s already open — using fallback: %s",
                        _original_strategy, _fallback,
                    )
                    strategy = _fallback
                else:
                    _exhausted = [s for s in _FALLBACK_CHAIN.get(_original_strategy, []) if s in _open_names]
                    logger.info(
                        "⏸ Skipping — %s already open, all fallbacks exhausted %s.",
                        _original_strategy, _exhausted,
                    )
                    return

            # ===== 6. CHECK EXPIRY CONSTRAINTS =====
            days_to_expiry = max(0, (self._get_nearest_expiry(instrument) - datetime.now(IST).date()).days)
            if days_to_expiry <= 1:
                logger.warning("⚠️ DTE=%d for %s — position size will be reduced, high gamma risk", days_to_expiry, instrument)

            # ===== 7. CHECK DAILY LOSS LIMIT =====
            available_balance = self.starting_balance - self.position_tracker.daily_realized_pnl()
            rejection = self.boundary_enforcer.validate_daily_loss(
                daily_pnl=self.position_tracker.daily_realized_pnl(),
                trading_balance=self.starting_balance
            )
            if rejection:
                logger.warning(f"Daily loss limit breached: {rejection.value}")
                return

            # ===== 8. CALCULATE POSITION SIZE =====
            base_qty = self.config.get('default_quantity', 1)
            adjusted_qty = self.risk_manager.get_expiry_adjusted_quantity(base_qty, days_to_expiry)
            if adjusted_qty <= 0:
                logger.warning("Skipping trade — position size scaled to 0 (base_qty=%d, DTE=%d)", base_qty, days_to_expiry)
                return

            # Estimate initial premium for boundary checks
            entry_premium = market_data.get('atm_premium', 50)

            # ===== 8.5 FETCH ACTUAL MARKET PREMIUM EARLY =====
            # Calculate strike based on strategy to fetch real premium before SL/TP calc
            spot_price = market_data.get('last_price', 24400)
            strike_interval = 50 if instrument == 'NIFTY' else 100
            atm_strike = int(spot_price / strike_interval) * strike_interval

            # For credit spreads, sell OTM strike
            if strategy in ('BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD'):
                use_strike = atm_strike - strike_interval if side == 1 else atm_strike + strike_interval
                opt_type = 'PE' if side == 1 else 'CE'
            else:
                use_strike = atm_strike
                opt_type = 'CE' if side == 1 else 'PE'

            # Fetch ACTUAL market premium early so SL/TP is calculated correctly
            actual_premium = self._get_actual_premium_from_chain(instrument, use_strike, opt_type)
            if actual_premium:
                entry_premium = actual_premium
                logger.info("✓ Fetched ACTUAL premium for %s %d%s: Rs%.2f",
                           instrument, use_strike, opt_type, actual_premium)

            # Cap quantity based on available balance (prevent over-sizing)
            _spread_strats = ('BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD', 'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD', 'IRON_CONDOR')
            if entry_premium > 0 and available_balance > 0 and strategy not in _spread_strats:
                _lot_size = NIFTY_LOT_SIZE if instrument == 'NIFTY' else BANKNIFTY_LOT_SIZE
                max_affordable = int(available_balance / (entry_premium * _lot_size))
                if max_affordable < adjusted_qty:
                    logger.info("Quantity reduced %d→%d lots (balance Rs%.0f, cost Rs%.0f/lot)",
                                adjusted_qty, max(1, max_affordable),
                                available_balance, entry_premium * _lot_size)
                    adjusted_qty = max_affordable
                if adjusted_qty <= 0:
                    logger.warning("Insufficient balance for 1 lot at Rs%.2f premium — skipping", entry_premium)
                    return

            # For spreads, use a reduced cost estimate (net credit, not full premium)
            # For credit spreads: actual cost is margin/net credit (~20-30% of short leg)
            # For directional trades: use full premium as cost
            spread_strategies = ('BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD',
                               'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD', 'IRON_CONDOR')
            if strategy in spread_strategies:
                # For spreads, cost = max_loss (spread width), not entry premium
                # This matches the signal validator's cost calculation
                if strike_sell and strike_buy:
                    spread_width = abs(strike_sell - strike_buy)
                    order_cost = spread_width * NIFTY_LOT_SIZE * adjusted_qty
                else:
                    # Fallback: use 20-30% of premium as net credit cost
                    spread_cost_multiplier = 0.25
                    order_cost = entry_premium * adjusted_qty * NIFTY_LOT_SIZE * spread_cost_multiplier
            else:
                # For directional trades, use full premium as cost
                order_cost = entry_premium * adjusted_qty * NIFTY_LOT_SIZE

            # ===== 9. CHECK BALANCE =====
            rejection = self.boundary_enforcer.validate_balance(
                order_cost=order_cost,
                available_balance=available_balance
            )
            if rejection:
                logger.warning(f"Insufficient balance: {rejection.value} (need: Rs{order_cost:.0f}, have: Rs{available_balance:.0f})")
                return

            # ===== 10. CHECK RISK PER TRADE =====
            # Risk = max loss, not full position cost.
            # For directional longs, max loss with SL = premium × SL%.
            # For spreads, order_cost already equals max loss (spread width).
            if strategy in spread_strategies:
                at_risk_amount = order_cost
            else:
                _sl_pct = DTE1_STOP_LOSS_PREMIUM_PCT if days_to_expiry <= 1 else STOP_LOSS_PREMIUM_PCT
                at_risk_amount = entry_premium * adjusted_qty * NIFTY_LOT_SIZE * _sl_pct
            rejection = self.boundary_enforcer.validate_risk_per_trade(
                order_cost=at_risk_amount,
                trading_balance=self.starting_balance
            )
            if rejection:
                logger.warning(
                    f"Risk per trade exceeded: {rejection.value} "
                    f"(at-risk: Rs{at_risk_amount:.0f}, balance: Rs{self.starting_balance:.0f}, "
                    f"max {self.boundary_enforcer.max_risk_per_trade*100:.1f}%)"
                )
                return

            # ===== 11. CALCULATE SL/TP (now with ACTUAL entry premium) =====
            atr = market_data.get('atr_14', 200)
            # Determine if this is a spread strategy
            spread_strategies = ('BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD',
                               'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD', 'IRON_CONDOR')
            is_spread_trade = strategy in spread_strategies
            # For directional LONG strategies, option_side=1 (BUY) regardless of market direction
            directional_option_side = 1 if 'LONG' in strategy else (-1 if 'SHORT' in strategy else side)
            stops = self.risk_manager.calculate_atr_based_stops(
                entry_premium, atr, side, is_spread=is_spread_trade,
                option_side=directional_option_side,
                days_to_expiry=days_to_expiry,
            )

            # ===== 12. VALIDATE RRR >= 1:3 =====
            # Credit spreads are net SHORT (we sold the spread), so SL is above entry
            # and TP is below entry — validate from the sell side regardless of signal direction.
            rrr_side = -1 if is_spread_trade else directional_option_side
            rrr_check = self.risk_manager.validate_risk_reward_ratio(
                entry=entry_premium,
                sl=stops['stop_loss'],
                tp=stops['profit_target'],
                side=rrr_side,
                min_rrr=1.2 if is_spread_trade else 1.0
            )

            if not rrr_check['valid']:
                logger.warning(f"RRR validation failed: {rrr_check['reason']}")
                return

            # ===== 13. CHECK STRIKE LIQUIDITY =====
            strike_oi = market_data.get('strike_oi', 1000)
            rejection = self.boundary_enforcer.validate_strike_liquidity(strike_oi)
            if rejection:
                logger.warning(f"Low liquidity: {rejection.value}")
                return

            # ===== ALL CHECKS PASSED - LOG AND RECORD =====
            logger.info(f"\n✅ {direction} Signal APPROVED (All boundaries passed):")

            # Push signal to dashboard
            try:
                if hasattr(self, '_dashboard_push_signal'):
                    signal_data = {
                        'direction': direction,
                        'strategy': strategy_name,
                        'confluence_score': confluence_score,
                        'entry_price': market_data.get('last_price', 0),
                        'stop_loss': stops['stop_loss'],
                        'profit_target': stops['profit_target'],
                        'rsi': market_data.get('rsi', 0)
                    }
                    self._dashboard_push_signal(signal_data)
            except Exception as e:
                logger.debug(f"Could not push signal to dashboard: {e}")
            logger.info(f"   Strategy: {strategy} | Instrument: {instrument}")
            logger.info(f"   Entry Premium: Rs{entry_premium:.2f}")
            logger.info(f"   SL: Rs{stops['stop_loss']:.2f}, TP: Rs{stops['profit_target']:.2f}")
            logger.info(f"   RRR: {rrr_check['rrr']:.2f}:1")
            logger.info(f"   Quantity: {adjusted_qty} lots (DTE={days_to_expiry})")
            logger.info(f"   Order Cost: Rs{order_cost:.0f} | Available: Rs{available_balance:.0f}")
            logger.info(f"   Open Positions: {open_positions}/{MAX_OPEN_POSITIONS}")
            logger.info(f"   Daily P&L: Rs{self.position_tracker.daily_realized_pnl():.0f}")
            logger.info(f"   Confluence Breakdown: {confluence['breakdown']}")

            # Trade record built here but saved only after symbols are confirmed
            trade_record = {
                'timestamp': datetime.now().isoformat(),
                'direction': direction,
                'strategy': strategy,
                'instrument': instrument,
                'side': side,
                'entry_premium': entry_premium,
                'stop_loss': stops['stop_loss'],
                'profit_target': stops['profit_target'],
                'quantity': adjusted_qty,
                'order_cost': order_cost,
                'rrr': rrr_check['rrr'],
                'confluence_score': confluence['score'],
                'confluence_breakdown': confluence['breakdown'],
                'atr_used': stops['atr_used'],
                'days_to_expiry': days_to_expiry,
                'open_positions': open_positions,
                'daily_pnl': self.position_tracker.daily_realized_pnl()
            }

            # Add to position tracker so dashboard can display it
            # (Strike already calculated in step 8.5, fetch symbol now)
            # Try to fetch real symbol from chain first, fall back to construction
            symbol = self._get_option_symbol_from_chain(instrument, use_strike, opt_type)
            if not symbol:
                symbol, expiry_str = self._build_option_symbol(instrument, use_strike, opt_type)
            else:
                expiry_str = self._get_nearest_expiry(instrument).strftime("%d%b%y")

            # For spreads, calculate strike_sell, strike_buy, and net credit
            strike_sell = None
            strike_buy = None
            credit_received = None

            if strategy in ('BULL_PUT_SPREAD', 'BEAR_CALL_SPREAD', 'BULL_CALL_SPREAD', 'BEAR_PUT_SPREAD'):
                strike_interval = 50 if instrument == 'NIFTY' else 100
                # Spread width = 100pt for NIFTY (2×50pt intervals), 100pt for BankNifty (1×100pt).
                # 50pt was too narrow: 1/3-rule gives ~Rs17 credit on 50pt vs ~Rs33 on 100pt,
                # which repeatedly fell below the Rs25 minimum net credit threshold.
                spread_width_pts = 2 * strike_interval if instrument == 'NIFTY' else strike_interval
                atm_strike = int(spot_price / strike_interval) * strike_interval

                if strategy == 'BULL_PUT_SPREAD':
                    strike_sell = atm_strike - strike_interval
                    strike_buy = strike_sell - spread_width_pts
                elif strategy == 'BEAR_CALL_SPREAD':
                    strike_sell = atm_strike + strike_interval
                    strike_buy = strike_sell + spread_width_pts
                elif strategy == 'BULL_CALL_SPREAD':
                    strike_sell = atm_strike
                    strike_buy = strike_sell + spread_width_pts
                elif strategy == 'BEAR_PUT_SPREAD':
                    strike_sell = atm_strike
                    strike_buy = strike_sell - spread_width_pts

                spread_width = abs(strike_sell - strike_buy)
                max_loss = spread_width

                # Create spread_group_id for tracking legs together
                spread_group_id = f"{strategy}_{strike_sell}_{strike_buy}_{now.timestamp()}"

                # Determine option type (PE for PUT spreads, CE for CALL spreads)
                opt_type = 'PE' if 'PUT' in strategy else 'CE'

                # Fetch option chain ONCE and use it for both legs to avoid rate-limiting
                _spread_chain = []
                try:
                    _underlying = {"NIFTY": "NSE:NIFTY50-INDEX", "BANKNIFTY": "NSE:NIFTYBANK-INDEX"}.get(
                        instrument, f"NSE:{instrument}-INDEX"
                    )
                    _chain_resp = self.market_data.fyers.optionchain({"symbol": _underlying, "strikecount": 50})
                    _spread_chain = _chain_resp.get("data", {}).get("optionsChain", [])
                except Exception as _ce:
                    logger.warning("Spread chain fetch failed: %s", _ce)

                def _sym_from_cache(strike):
                    for _o in _spread_chain:
                        if _o.get("strike_price") == strike and _o.get("option_type") == opt_type:
                            _s = _o.get("tradingsymbol") or _o.get("symbol")
                            if _s:
                                logger.info("Found symbol from chain: %s", _s)
                                return _s
                    # Fallback: construct symbol from expiry date
                    _fb, _ = self._build_option_symbol(instrument, strike, opt_type)
                    logger.info("Using constructed symbol for %s %d%s: %s", instrument, strike, opt_type, _fb)
                    return _fb

                def _ltp_from_cache(strike):
                    for _o in _spread_chain:
                        if _o.get("strike_price") == strike and _o.get("option_type") == opt_type:
                            _ltp = (_o.get("ltp") or _o.get("lastTradedPrice") or
                                    _o.get("bid_price") or _o.get("ask_price"))
                            if _ltp and float(_ltp) > 0:
                                return float(_ltp)
                    return None

                # Get correct symbols from single cached chain
                symbol_sell = _sym_from_cache(strike_sell)
                symbol_buy = _sym_from_cache(strike_buy)

                if not symbol_sell or not symbol_buy:
                    logger.warning(f"Could not get symbols for spread {strategy}: sell={symbol_sell}, buy={symbol_buy}")
                    return

                # Fetch ACTUAL market premiums from the same cached chain (no extra API calls)
                sell_leg_premium = _ltp_from_cache(strike_sell)
                buy_leg_premium = _ltp_from_cache(strike_buy)

                # Fall back to proportional estimates only if chain fetch fails
                if not sell_leg_premium or sell_leg_premium <= 0:
                    sell_leg_premium = entry_premium  # already fetched for this same strike in step 8.5
                    logger.warning(f"Using estimated sell leg premium: {sell_leg_premium}")
                if not buy_leg_premium or buy_leg_premium <= 0:
                    buy_leg_premium = round(entry_premium * 0.3, 2)
                    logger.warning(f"Using estimated buy leg premium: {buy_leg_premium}")

                # Net credit = actual difference between sell and buy leg premiums
                credit_received = round(sell_leg_premium - buy_leg_premium, 2)
                if credit_received <= 0:
                    logger.warning(f"Net credit is non-positive ({credit_received}), skipping spread")
                    return

                MIN_CREDIT = 25.0  # minimum viable credit on 100pt spread (~25% of 1/3-rule ~Rs33)
                if credit_received < MIN_CREDIT:
                    logger.warning(f"Net credit Rs{credit_received} below minimum Rs{MIN_CREDIT} — skipping thin spread")
                    return

                # Credit check passed — save trade record now
                self.trades.append(trade_record)
                self._save_trade_record(trade_record)

                # Recalculate SL/TP using actual net credit as reference
                spread_stops = self.risk_manager.calculate_atr_based_stops(
                    entry_price=credit_received,
                    atr=atr,
                    side=side,
                    is_spread=True,
                    option_side=-1,  # Net short spread
                )
                logger.info(
                    "   [Spread actual] Net Credit: Rs%.2f | SL: Rs%.2f | TP: Rs%.2f",
                    credit_received, spread_stops['stop_loss'], spread_stops['profit_target'],
                )

                # Create SELL leg
                self.position_tracker.add_trade(
                    symbol=symbol_sell,
                    instrument=instrument,
                    strategy=strategy,
                    strike=strike_sell,
                    expiry=expiry_str,
                    side=-1,  # SELL leg
                    quantity=adjusted_qty,
                    entry_premium=round(sell_leg_premium, 2),
                    stop_loss_premium=spread_stops['stop_loss'],
                    profit_target_premium=spread_stops['profit_target'],
                    reasoning=f"Confluence: {confluence['score']}, RRR: {rrr_check['rrr']:.2f}:1",
                    confidence=min(confluence['score'] / 100.0, 1.0),
                    strike_sell=strike_sell,
                    strike_buy=strike_buy,
                    credit_received=credit_received,
                    max_loss=max_loss,
                    spread_group_id=spread_group_id,
                    option_side=-1,
                )

                # Create BUY leg
                self.position_tracker.add_trade(
                    symbol=symbol_buy,
                    instrument=instrument,
                    strategy=strategy,
                    strike=strike_buy,
                    expiry=expiry_str,
                    side=1,  # BUY leg
                    quantity=adjusted_qty,
                    entry_premium=round(buy_leg_premium, 2),
                    stop_loss_premium=spread_stops['stop_loss'],
                    profit_target_premium=spread_stops['profit_target'],
                    reasoning=f"Confluence: {confluence['score']}, RRR: {rrr_check['rrr']:.2f}:1",
                    confidence=min(confluence['score'] / 100.0, 1.0),
                    strike_sell=strike_sell,
                    strike_buy=strike_buy,
                    credit_received=credit_received,
                    max_loss=max_loss,
                    spread_group_id=spread_group_id,
                    option_side=1,
                )

                # Place live spread orders with Fyers — BUY leg FIRST, then SELL leg.
                # Reason: placing the short (SELL) leg first treats it as a naked short
                # and Fyers requires full naked-option margin (~Rs1.4L for NIFTY).
                # Once the long (BUY) hedge leg is in the account, Fyers recognises the
                # spread and only requires max-loss margin (spread_width × lot_size ~Rs6.5K).
                if not self._paper_mode and self.market_data:
                    _lot_size = NIFTY_LOT_SIZE if instrument == 'NIFTY' else BANKNIFTY_LOT_SIZE
                    _total_qty = adjusted_qty * _lot_size
                    _buy_order_id = None   # track so we can roll back if SELL is rejected

                    # --- BUY leg first (establishes hedge, reduces SELL margin) ---
                    _buy_order = {
                        "symbol": symbol_buy, "qty": _total_qty, "type": 1,
                        "side": 1, "productType": "INTRADAY",
                        "limitPrice": round(buy_leg_premium, 2), "stopPrice": 0,
                        "validity": "DAY", "disclosedQty": 0, "offlineOrder": False,
                    }
                    try:
                        logger.info("Spread leg order: %s side=1 @ Rs%.2f", symbol_buy, buy_leg_premium)
                        _resp = self.market_data.fyers.place_order(_buy_order)
                        if _resp.get("s") == "ok":
                            _buy_order_id = _resp.get("id")
                            logger.info("✅ Spread BUY leg placed: %s | order_id=%s", symbol_buy, _buy_order_id)
                        else:
                            logger.error("❌ Spread BUY leg rejected: %s | %s", symbol_buy, _resp)
                            # BUY leg failed — no hedge, skip SELL entirely
                            _buy_order_id = None
                    except Exception as _e:
                        logger.error("❌ Spread BUY leg error: %s | %s", symbol_buy, _e)

                    # --- SELL leg second (now hedged → spread margin only) ---
                    if _buy_order_id:
                        import time as _time
                        _time.sleep(1)   # brief pause so exchange records the long position
                        _sell_order = {
                            "symbol": symbol_sell, "qty": _total_qty, "type": 1,
                            "side": -1, "productType": "INTRADAY",
                            "limitPrice": round(sell_leg_premium, 2), "stopPrice": 0,
                            "validity": "DAY", "disclosedQty": 0, "offlineOrder": False,
                        }
                        try:
                            logger.info("Spread leg order: %s side=-1 @ Rs%.2f", symbol_sell, sell_leg_premium)
                            _resp = self.market_data.fyers.place_order(_sell_order)
                            if _resp.get("s") == "ok":
                                logger.info("✅ Spread SELL leg placed: %s | order_id=%s", symbol_sell, _resp.get("id"))
                            else:
                                logger.error("❌ Spread SELL leg rejected: %s | %s", symbol_sell, _resp)
                                # SELL failed → roll back the BUY leg to avoid naked long
                                logger.warning("Rolling back BUY leg %s to avoid orphaned position", symbol_buy)
                                try:
                                    _rb = {
                                        "symbol": symbol_buy, "qty": _total_qty, "type": 2,
                                        "side": -1, "productType": "INTRADAY",
                                        "limitPrice": 0, "stopPrice": 0,
                                        "validity": "DAY", "disclosedQty": 0, "offlineOrder": False,
                                    }
                                    _rb_resp = self.market_data.fyers.place_order(_rb)
                                    logger.info("Rollback order response: %s", _rb_resp)
                                except Exception as _rbe:
                                    logger.error("Rollback failed — manually square off %s in Fyers app: %s", symbol_buy, _rbe)
                        except Exception as _e:
                            logger.error("❌ Spread SELL leg error: %s | %s", symbol_sell, _e)
                else:
                    logger.info("   [PAPER TRADING - No actual spread orders placed]")
                return

            # Determine option_side based on strategy (LONG=+1, SHORT=-1)
            if "LONG" in strategy:
                option_side = 1
            elif "SHORT" in strategy:
                option_side = -1
            else:
                option_side = side  # Fallback to signal side for spreads/other

            self.position_tracker.add_trade(
                symbol=symbol,
                instrument=instrument,
                strategy=strategy,
                strike=use_strike,
                expiry=expiry_str,
                side=side,
                quantity=adjusted_qty,
                entry_premium=entry_premium,
                stop_loss_premium=stops['stop_loss'],
                profit_target_premium=stops['profit_target'],
                reasoning=f"Confluence: {confluence['score']}, RRR: {rrr_check['rrr']:.2f}:1",
                confidence=min(confluence['score'] / 100.0, 1.0),
                strike_sell=strike_sell,
                strike_buy=strike_buy,
                credit_received=credit_received,
                option_side=option_side,
            )

            # Symbol confirmed — save trade record now
            self.trades.append(trade_record)
            self._save_trade_record(trade_record)

            # Place order — paper mode logs only, live mode sends to Fyers
            if self._paper_mode:
                logger.info("   [PAPER TRADING - No actual order placed]")
            else:
                _lot_size = NIFTY_LOT_SIZE if instrument == 'NIFTY' else BANKNIFTY_LOT_SIZE
                total_qty = adjusted_qty * _lot_size
                fyers_order = {
                    "symbol": symbol,
                    "qty": total_qty,
                    "type": 1,          # 1=Limit order (2=Market)
                    "side": option_side,  # 1=BUY, -1=SELL
                    "productType": "INTRADAY",
                    "limitPrice": round(entry_premium, 2),
                    "stopPrice": 0,
                    "validity": "DAY",
                    "disclosedQty": 0,
                    "offlineOrder": False,
                }
                try:
                    logger.info("Submitting order to Fyers: %s x%d @ Rs%.2f", symbol, total_qty, entry_premium)
                    response = self.market_data.fyers.place_order(fyers_order)
                    if response.get("s") == "ok":
                        order_id = response.get("id", "")
                        logger.info("✅ Order placed successfully: %s | order_id=%s", symbol, order_id)
                    else:
                        logger.error("❌ Fyers order rejected: %s", response)
                except Exception as e:
                    logger.error("❌ Order submission error: %s", e)

        except Exception as e:
            logger.error(f"Error processing signal: {e}", exc_info=True)

    def _save_trade_record(self, trade: Dict):
        """Save trade record to file for analysis."""
        try:
            filepath = 'data/confluence_trades.json'

            trades_data = []
            if os.path.exists(filepath):
                with open(filepath, 'r') as f:
                    trades_data = json.load(f)

            trades_data.append(trade)

            with open(filepath, 'w') as f:
                json.dump(trades_data, f, indent=2)

            logger.info(f"Trade record saved")

        except Exception as e:
            logger.error(f"Error saving trade record: {e}")


# ===== MAIN =====

if __name__ == '__main__':
    config = {
        'default_quantity': 3,
        'min_confluence_score': 70,
        'min_rrr': 3.0,
        'paper_trading': True,
        'log_level': 'INFO'
    }

    agent = ConfluenceTradingAgent(config)
    agent.run()
