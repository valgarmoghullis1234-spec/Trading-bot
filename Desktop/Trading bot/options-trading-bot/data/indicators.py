"""
Technical Indicators Module — RSI, MACD, EMA on 1-minute candles.

All calculations use pandas for performance.
Input: DataFrame with columns [timestamp, open, high, low, close, volume]
"""

import pandas as pd
import numpy as np


def ema(series: pd.Series, period: int) -> pd.Series:
    """Calculate Exponential Moving Average."""
    return series.ewm(span=period, adjust=False).mean()


def sma(series: pd.Series, period: int) -> pd.Series:
    """Calculate Simple Moving Average."""
    return series.rolling(window=period).mean()


def rsi(df: pd.DataFrame, period: int = 14, column: str = "close") -> pd.Series:
    """
    Calculate Relative Strength Index (RSI).

    Args:
        df: DataFrame with price data
        period: RSI lookback period (default 14)
        column: Column to use for calculation

    Returns:
        Series of RSI values (0-100)
    """
    delta = df[column].diff()
    gain = delta.where(delta > 0, 0.0)
    loss = -delta.where(delta < 0, 0.0)

    avg_gain = gain.ewm(alpha=1 / period, min_periods=period).mean()
    avg_loss = loss.ewm(alpha=1 / period, min_periods=period).mean()

    rs = avg_gain / avg_loss
    rsi_values = 100 - (100 / (1 + rs))
    return rsi_values


def macd(
    df: pd.DataFrame,
    fast: int = 12,
    slow: int = 26,
    signal: int = 9,
    column: str = "close",
) -> dict:
    """
    Calculate MACD (Moving Average Convergence Divergence).

    Returns:
        dict with keys: macd_line, signal_line, histogram, signal_text
        signal_text: "bullish_cross" | "bearish_cross" | "neutral"
    """
    close = df[column]
    ema_fast = ema(close, fast)
    ema_slow = ema(close, slow)

    macd_line = ema_fast - ema_slow
    signal_line = ema(macd_line, signal)
    histogram = macd_line - signal_line

    # Determine signal
    if len(histogram) >= 2:
        current = histogram.iloc[-1]
        previous = histogram.iloc[-2]

        if previous <= 0 and current > 0:
            signal_text = "bullish_cross"
        elif previous >= 0 and current < 0:
            signal_text = "bearish_cross"
        else:
            signal_text = "neutral"
    else:
        signal_text = "neutral"

    return {
        "macd_line": macd_line,
        "signal_line": signal_line,
        "histogram": histogram,
        "signal_text": signal_text,
        "macd_histogram_value": float(histogram.iloc[-1]) if len(histogram) > 0 else 0.0,
    }


def compute_ema_values(df: pd.DataFrame, periods: list[int] = None, column: str = "close") -> dict:
    """
    Compute EMA values for given periods.

    Args:
        df: DataFrame with price data
        periods: List of EMA periods (default [9, 21])
        column: Column to use

    Returns:
        dict like {"ema_9": 22450.5, "ema_21": 22430.2}
    """
    if periods is None:
        periods = [9, 21]

    result = {}
    for p in periods:
        ema_series = ema(df[column], p)
        result[f"ema_{p}"] = float(ema_series.iloc[-1]) if len(ema_series) > 0 else 0.0
    return result


def atr(df: pd.DataFrame, period: int = 14) -> float:
    """Calculate Average True Range."""
    high_low = df['high'] - df['low']
    high_close = np.abs(df['high'] - df['close'].shift())
    low_close = np.abs(df['low'] - df['close'].shift())

    tr = pd.concat([high_low, high_close, low_close], axis=1).max(axis=1)
    atr_value = tr.rolling(window=period).mean()

    return float(atr_value.iloc[-1]) if len(atr_value) > 0 else 0.0


def bollinger_bands(df: pd.DataFrame, period: int = 20, num_std: float = 2.0) -> dict:
    """Calculate Bollinger Bands."""
    sma_val = sma(df['close'], period)
    std_val = df['close'].rolling(window=period).std()

    bb_upper = sma_val + (std_val * num_std)
    bb_lower = sma_val - (std_val * num_std)

    return {
        'bb_upper': float(bb_upper.iloc[-1]) if len(bb_upper) > 0 else 0.0,
        'bb_middle': float(sma_val.iloc[-1]) if len(sma_val) > 0 else 0.0,
        'bb_lower': float(bb_lower.iloc[-1]) if len(bb_lower) > 0 else 0.0,
    }


def obv(df: pd.DataFrame) -> str:
    """Calculate On-Balance Volume trend."""
    obv_val = (np.sign(df['close'].diff()) * df['volume']).fillna(0).cumsum()

    if len(obv_val) < 5:
        return 'NEUTRAL'

    recent = obv_val.iloc[-5:].values
    if recent[-1] > recent[0]:
        return 'RISING'
    elif recent[-1] < recent[0]:
        return 'FALLING'
    else:
        return 'NEUTRAL'


def compute_all_indicators(df: pd.DataFrame) -> dict:
    """
    Compute all technical indicators needed for the trading agent.

    Args:
        df: DataFrame with 1-min candles [timestamp, open, high, low, close, volume]

    Returns:
        dict with all indicator values ready for Claude analysis
    """
    if df.empty or len(df) < 26:
        return {
            "rsi_1min": 50.0,
            "macd_signal": "neutral",
            "macd_histogram": 0.0,
            "ema_9": 0.0,
            "ema_21": 0.0,
            "insufficient_data": True,
        }

    rsi_values = rsi(df, period=14)
    macd_data = macd(df, fast=12, slow=26, signal=9)
    ema_values = compute_ema_values(df, periods=[9, 21])

    return {
        "rsi_1min": round(float(rsi_values.iloc[-1]), 2),
        "macd_signal": macd_data["signal_text"],
        "macd_histogram": round(macd_data["macd_histogram_value"], 4),
        "ema_9": round(ema_values["ema_9"], 2),
        "ema_21": round(ema_values["ema_21"], 2),
        "insufficient_data": False,
    }
