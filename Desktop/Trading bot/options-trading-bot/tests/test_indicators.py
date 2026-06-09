"""
Unit tests for technical indicators: RSI, MACD, EMA.
Uses synthetic price data to verify correctness.
"""

import pytest
import pandas as pd
import numpy as np

from data.indicators import rsi, macd, ema, sma, compute_ema_values, compute_all_indicators


def make_price_df(prices: list[float]) -> pd.DataFrame:
    """Create a minimal DataFrame from a list of close prices."""
    return pd.DataFrame({
        "timestamp": pd.date_range("2026-04-01 09:30", periods=len(prices), freq="min"),
        "open": prices,
        "high": [p + 1 for p in prices],
        "low": [p - 1 for p in prices],
        "close": prices,
        "volume": [1000] * len(prices),
    })


def make_trending_up(n: int = 100, start: float = 22000) -> pd.DataFrame:
    """Create an upward trending price series."""
    prices = [start + i * 2 + np.random.normal(0, 0.5) for i in range(n)]
    return make_price_df(prices)


def make_trending_down(n: int = 100, start: float = 22000) -> pd.DataFrame:
    """Create a downward trending price series."""
    prices = [start - i * 2 + np.random.normal(0, 0.5) for i in range(n)]
    return make_price_df(prices)


def make_flat(n: int = 100, value: float = 22000) -> pd.DataFrame:
    """Create a flat/sideways price series."""
    prices = [value + np.random.normal(0, 0.3) for _ in range(n)]
    return make_price_df(prices)


# ═══════════════════════════════════════════════════════════════════
# EMA / SMA
# ═══════════════════════════════════════════════════════════════════

class TestEMA:
    def test_ema_length_matches_input(self):
        df = make_flat(50)
        result = ema(df["close"], 9)
        assert len(result) == 50

    def test_ema_converges_to_value_on_flat(self):
        df = make_price_df([100.0] * 50)
        result = ema(df["close"], 9)
        assert abs(result.iloc[-1] - 100.0) < 0.01

    def test_shorter_ema_more_responsive(self):
        df = make_trending_up(50)
        ema_9 = ema(df["close"], 9)
        ema_21 = ema(df["close"], 21)
        # In uptrend, short EMA should be above long EMA
        assert ema_9.iloc[-1] > ema_21.iloc[-1]


class TestSMA:
    def test_sma_on_constant(self):
        series = pd.Series([10.0] * 20)
        result = sma(series, 5)
        assert result.iloc[-1] == 10.0

    def test_sma_first_values_are_nan(self):
        series = pd.Series(range(10), dtype=float)
        result = sma(series, 5)
        assert pd.isna(result.iloc[3])
        assert not pd.isna(result.iloc[4])


# ═══════════════════════════════════════════════════════════════════
# RSI
# ═══════════════════════════════════════════════════════════════════

class TestRSI:
    def test_rsi_range(self):
        """RSI should always be between 0 and 100."""
        df = make_trending_up(100)
        result = rsi(df, period=14)
        valid = result.dropna()
        assert (valid >= 0).all()
        assert (valid <= 100).all()

    def test_rsi_high_in_uptrend(self):
        """In strong uptrend, RSI should be > 60."""
        df = make_trending_up(100)
        result = rsi(df, period=14)
        assert result.iloc[-1] > 60

    def test_rsi_low_in_downtrend(self):
        """In strong downtrend, RSI should be < 40."""
        df = make_trending_down(100)
        result = rsi(df, period=14)
        assert result.iloc[-1] < 40

    def test_rsi_near_50_on_flat(self):
        """On flat market, RSI should hover around 50."""
        df = make_price_df([100.0] * 50)
        result = rsi(df, period=14)
        # With constant prices (no change), RSI is undefined / NaN
        # With tiny noise, it should be close to 50
        df2 = make_flat(100, 22000)
        result2 = rsi(df2, period=14)
        assert 30 < result2.iloc[-1] < 70

    def test_rsi_length(self):
        df = make_trending_up(50)
        result = rsi(df, period=14)
        assert len(result) == 50


# ═══════════════════════════════════════════════════════════════════
# MACD
# ═══════════════════════════════════════════════════════════════════

class TestMACD:
    def test_macd_returns_all_keys(self):
        df = make_trending_up(50)
        result = macd(df)
        assert "macd_line" in result
        assert "signal_line" in result
        assert "histogram" in result
        assert "signal_text" in result
        assert "macd_histogram_value" in result

    def test_macd_signal_text_values(self):
        df = make_trending_up(50)
        result = macd(df)
        assert result["signal_text"] in ["bullish_cross", "bearish_cross", "neutral"]

    def test_macd_positive_in_uptrend(self):
        """In strong uptrend, MACD line should be positive."""
        prices = [22000 + i * 5 for i in range(100)]  # Deterministic uptrend
        df = make_price_df(prices)
        result = macd(df)
        assert float(result["macd_line"].iloc[-1]) > 0

    def test_macd_negative_in_downtrend(self):
        """In strong downtrend, MACD line should be negative."""
        prices = [22000 - i * 5 for i in range(100)]  # Deterministic downtrend
        df = make_price_df(prices)
        result = macd(df)
        assert float(result["macd_line"].iloc[-1]) < 0

    def test_macd_series_lengths(self):
        df = make_trending_up(50)
        result = macd(df)
        assert len(result["macd_line"]) == 50
        assert len(result["signal_line"]) == 50
        assert len(result["histogram"]) == 50


# ═══════════════════════════════════════════════════════════════════
# compute_ema_values
# ═══════════════════════════════════════════════════════════════════

class TestComputeEMA:
    def test_default_periods(self):
        df = make_trending_up(50)
        result = compute_ema_values(df)
        assert "ema_9" in result
        assert "ema_21" in result

    def test_custom_periods(self):
        df = make_trending_up(50)
        result = compute_ema_values(df, periods=[5, 20, 50])
        assert "ema_5" in result
        assert "ema_20" in result
        assert "ema_50" in result

    def test_values_are_floats(self):
        df = make_trending_up(50)
        result = compute_ema_values(df)
        assert isinstance(result["ema_9"], float)
        assert isinstance(result["ema_21"], float)


# ═══════════════════════════════════════════════════════════════════
# compute_all_indicators
# ═══════════════════════════════════════════════════════════════════

class TestComputeAll:
    def test_returns_all_fields(self):
        df = make_trending_up(50)
        result = compute_all_indicators(df)
        assert "rsi_1min" in result
        assert "macd_signal" in result
        assert "macd_histogram" in result
        assert "ema_9" in result
        assert "ema_21" in result
        assert result["insufficient_data"] is False

    def test_insufficient_data_flag(self):
        df = make_trending_up(10)  # Less than 26 candles
        result = compute_all_indicators(df)
        assert result["insufficient_data"] is True

    def test_empty_df(self):
        df = pd.DataFrame()
        result = compute_all_indicators(df)
        assert result["insufficient_data"] is True
        assert result["rsi_1min"] == 50.0

    def test_values_are_rounded(self):
        df = make_trending_up(100)
        result = compute_all_indicators(df)
        # RSI rounded to 2 decimals
        rsi_str = str(result["rsi_1min"])
        if "." in rsi_str:
            assert len(rsi_str.split(".")[1]) <= 2


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
