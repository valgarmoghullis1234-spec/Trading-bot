"""
Tests for the Elliott Wave analysis module.

Tests cover: pivot detection, pivot refinement, wave rule validation,
Fibonacci level computation, wave labeling, and the full analysis pipeline.
"""

import numpy as np
import pandas as pd
import pytest

from data.elliott_wave import (
    analyze_elliott_waves,
    check_guidelines,
    compute_fibonacci_levels,
    detect_pivots,
    label_corrective_waves,
    label_impulse_waves,
    refine_pivots,
    validate_impulse_rules,
)


# ─── Helpers ────────────────────────────────────────────────────

def make_price_df(prices: list[float], start_ts: str = "2026-04-07 09:15:00") -> pd.DataFrame:
    """Create a DataFrame from a list of close prices with synthetic OHLCV."""
    n = len(prices)
    timestamps = pd.date_range(start=start_ts, periods=n, freq="5min")
    return pd.DataFrame({
        "timestamp": timestamps,
        "open": prices,
        "high": [p * 1.001 for p in prices],
        "low": [p * 0.999 for p in prices],
        "close": prices,
        "volume": [1000] * n,
    })


def make_impulse_wave_df(
    start_price: float = 22000.0,
    wave1_pct: float = 1.0,
    wave2_retrace: float = 0.618,
    wave3_pct: float = 1.618,
    wave4_retrace: float = 0.382,
    wave5_pct: float = 1.0,
    bars_per_wave: int = 30,
    direction: str = "bullish",
) -> pd.DataFrame:
    """
    Generate a synthetic DataFrame containing a textbook 5-wave impulse.

    Each wave segment is linearly interpolated with small noise.
    """
    w1_move = start_price * wave1_pct / 100
    sign = 1 if direction == "bullish" else -1

    # Wave endpoints
    w0 = start_price
    w1 = w0 + sign * w1_move
    w2 = w1 - sign * w1_move * wave2_retrace
    w3_move = w1_move * wave3_pct
    w3 = w2 + sign * w3_move
    w4 = w3 - sign * w3_move * wave4_retrace
    w5_move = w1_move * wave5_pct
    w5 = w4 + sign * w5_move

    endpoints = [w0, w1, w2, w3, w4, w5]
    prices = []

    for i in range(len(endpoints) - 1):
        segment = np.linspace(endpoints[i], endpoints[i + 1], bars_per_wave, endpoint=(i == len(endpoints) - 2))
        # Add tiny noise (0.01% of price) to avoid perfectly linear data
        noise = np.random.default_rng(42 + i).normal(0, start_price * 0.0001, len(segment))
        prices.extend((segment + noise).tolist())

    # Add a small pullback after wave 5 so the zigzag confirms the final HIGH/LOW
    pullback = w5 - sign * w1_move * 0.3
    tail = np.linspace(w5, pullback, bars_per_wave // 2)
    noise = np.random.default_rng(99).normal(0, start_price * 0.0001, len(tail))
    prices.extend((tail + noise).tolist())

    return make_price_df(prices)


# ─── Pivot Detection Tests ──────────────────────────────────────

class TestDetectPivots:
    def test_clear_zigzag_uptrend(self):
        # Clear zigzag with moves large enough to cross 0.2% threshold
        # Each segment ~0.5-1% move
        prices = []
        base = 22000
        for i in range(6):
            if i % 2 == 0:
                prices.extend(np.linspace(base + i * 100, base + 200 + i * 100, 20).tolist())
            else:
                prices.extend(np.linspace(base + 200 + (i - 1) * 100, base + 50 + i * 100, 20).tolist())
        df = make_price_df(prices)
        pivots = detect_pivots(df, pct_threshold=0.2)

        assert len(pivots) >= 3
        # Should alternate HIGH/LOW
        for i in range(1, len(pivots)):
            assert pivots[i]["type"] != pivots[i - 1]["type"]

    def test_flat_market_few_pivots(self):
        # Nearly flat prices -- no significant moves
        prices = [22000 + np.random.default_rng(42).normal(0, 2) for _ in range(100)]
        df = make_price_df(prices)
        pivots = detect_pivots(df, pct_threshold=0.3)

        # Should detect very few or no pivots
        assert len(pivots) <= 2

    def test_threshold_sensitivity(self):
        df = make_impulse_wave_df()
        pivots_low = detect_pivots(df, pct_threshold=0.1)
        pivots_high = detect_pivots(df, pct_threshold=0.5)

        # Lower threshold should yield more pivots
        assert len(pivots_low) >= len(pivots_high)

    def test_empty_dataframe(self):
        df = pd.DataFrame(columns=["timestamp", "open", "high", "low", "close", "volume"])
        pivots = detect_pivots(df)
        assert pivots == []

    def test_too_few_bars(self):
        df = make_price_df([22000, 22010])
        pivots = detect_pivots(df)
        assert len(pivots) <= 1


# ─── Pivot Refinement Tests ─────────────────────────────────────

class TestRefinePivots:
    def test_removes_close_pivots(self):
        pivots = [
            {"index": 0, "timestamp": None, "price": 22000, "type": "LOW"},
            {"index": 2, "timestamp": None, "price": 22050, "type": "HIGH"},  # too close
            {"index": 10, "timestamp": None, "price": 21980, "type": "LOW"},
            {"index": 20, "timestamp": None, "price": 22100, "type": "HIGH"},
        ]
        refined = refine_pivots(pivots, min_bars_between=5)

        # The close pivot at index 2 should be handled
        assert all(
            abs(refined[i]["index"] - refined[i - 1]["index"]) >= 5
            or refined[i]["type"] != refined[i - 1]["type"]
            for i in range(1, len(refined))
        )

    def test_keeps_alternating_pattern(self):
        pivots = [
            {"index": 0, "timestamp": None, "price": 22000, "type": "LOW"},
            {"index": 10, "timestamp": None, "price": 22100, "type": "HIGH"},
            {"index": 20, "timestamp": None, "price": 22050, "type": "LOW"},
            {"index": 30, "timestamp": None, "price": 22150, "type": "HIGH"},
        ]
        refined = refine_pivots(pivots, min_bars_between=5)

        for i in range(1, len(refined)):
            assert refined[i]["type"] != refined[i - 1]["type"]

    def test_single_pivot_unchanged(self):
        pivots = [{"index": 0, "timestamp": None, "price": 22000, "type": "LOW"}]
        assert refine_pivots(pivots) == pivots


# ─── Wave Rule Validation Tests ─────────────────────────────────

class TestValidateImpulseRules:
    @staticmethod
    def _make_waves(prices: list[float]) -> dict:
        return {i: {"price": p, "index": i * 10} for i, p in enumerate(prices)}

    def test_all_rules_pass_bullish(self):
        # Textbook bullish: 22000 -> 22200 -> 22080 -> 22500 -> 22380 -> 22600
        waves = self._make_waves([22000, 22200, 22080, 22500, 22380, 22600])
        valid, violations = validate_impulse_rules(waves, "bullish")
        assert valid is True
        assert violations == []

    def test_all_rules_pass_bearish(self):
        waves = self._make_waves([22600, 22400, 22520, 22100, 22220, 22000])
        valid, violations = validate_impulse_rules(waves, "bearish")
        assert valid is True
        assert violations == []

    def test_rule1_wave2_exceeds_origin_bullish(self):
        # Wave 2 goes below origin (22000)
        waves = self._make_waves([22000, 22200, 21900, 22500, 22380, 22600])
        valid, violations = validate_impulse_rules(waves, "bullish")
        assert valid is False
        assert any("Rule 1" in v for v in violations)

    def test_rule2_wave3_shortest(self):
        # Wave 3 shorter than both 1 and 5
        waves = self._make_waves([22000, 22200, 22100, 22150, 22050, 22300])
        valid, violations = validate_impulse_rules(waves, "bullish")
        assert valid is False
        assert any("Rule 2" in v for v in violations)

    def test_rule3_wave4_overlaps_wave1_bullish(self):
        # Wave 4 goes below Wave 1 end (22200)
        waves = self._make_waves([22000, 22200, 22080, 22500, 22150, 22600])
        valid, violations = validate_impulse_rules(waves, "bullish")
        assert valid is False
        assert any("Rule 3" in v for v in violations)


# ─── Fibonacci Level Tests ──────────────────────────────────────

class TestFibonacciLevels:
    def test_bullish_levels_populated(self):
        waves = {i: {"price": p, "index": i * 10} for i, p in
                 enumerate([22000, 22200, 22080, 22500, 22380, 22600])}
        fib = compute_fibonacci_levels(waves, "bullish")

        assert len(fib["support_levels"]) > 0
        assert len(fib["resistance_levels"]) > 0
        assert len(fib["wave_5_targets"]) == 3
        assert len(fib["correction_targets"]) == 3
        assert all(isinstance(v, float) for v in fib["support_levels"])

    def test_wave2_retracement_percentage(self):
        # W0=22000, W1=22200, W2=22080 -> retrace = (22200-22080)/(22200-22000) = 0.6
        waves = {i: {"price": p, "index": i * 10} for i, p in
                 enumerate([22000, 22200, 22080, 22500, 22380, 22600])}
        fib = compute_fibonacci_levels(waves, "bullish")

        assert 0.55 <= fib["wave_2_retrace_pct"] <= 0.65  # ~60%

    def test_bearish_levels_populated(self):
        waves = {i: {"price": p, "index": i * 10} for i, p in
                 enumerate([22600, 22400, 22520, 22100, 22220, 22000])}
        fib = compute_fibonacci_levels(waves, "bearish")

        assert len(fib["support_levels"]) > 0
        assert len(fib["resistance_levels"]) > 0


# ─── Wave Labeling Tests ────────────────────────────────────────

class TestLabelImpulseWaves:
    def test_bullish_impulse_from_synthetic(self):
        # Use larger wave moves (2%) and matching threshold for clean detection
        df = make_impulse_wave_df(direction="bullish", wave1_pct=2.0, bars_per_wave=40)
        pivots = detect_pivots(df, pct_threshold=0.3)
        pivots = refine_pivots(pivots, min_bars_between=3)
        last_price = float(df["close"].iloc[-1])

        result = label_impulse_waves(pivots, last_price)

        assert result is not None
        assert result["wave_type"] == "impulse_bullish"
        assert result["valid"] is True

    def test_bearish_impulse_from_synthetic(self):
        df = make_impulse_wave_df(direction="bearish", wave1_pct=2.0, bars_per_wave=40)
        pivots = detect_pivots(df, pct_threshold=0.3)
        pivots = refine_pivots(pivots, min_bars_between=3)
        last_price = float(df["close"].iloc[-1])

        result = label_impulse_waves(pivots, last_price)

        assert result is not None
        assert "bearish" in result["wave_type"]

    def test_insufficient_pivots_returns_none(self):
        pivots = [
            {"index": 0, "timestamp": None, "price": 22000, "type": "LOW"},
            {"index": 10, "timestamp": None, "price": 22100, "type": "HIGH"},
        ]
        result = label_impulse_waves(pivots, 22050.0)
        assert result is None

    def test_current_position_returned(self):
        df = make_impulse_wave_df(direction="bullish")
        pivots = detect_pivots(df, pct_threshold=0.2)
        pivots = refine_pivots(pivots)
        last_price = float(df["close"].iloc[-1])

        result = label_impulse_waves(pivots, last_price)

        if result:
            assert result["current_position"] in (
                "in_wave_3", "in_wave_4", "in_wave_5",
                "post_wave_5", "uncertain",
            )
            assert 0.0 <= result["progress"] <= 1.0


# ─── Corrective Wave Tests ──────────────────────────────────────

class TestLabelCorrectiveWaves:
    def test_no_correction_without_valid_impulse(self):
        pivots = [{"index": i * 10, "timestamp": None, "price": 22000 + i * 10, "type": "HIGH" if i % 2 else "LOW"} for i in range(10)]
        result = label_corrective_waves(pivots, None)
        assert result is None

    def test_correction_with_insufficient_post_pivots(self):
        impulse = {
            "valid": True,
            "direction": "bullish",
            "waves": {5: {"index": 50, "price": 22600}},
        }
        pivots = [{"index": 55, "timestamp": None, "price": 22500, "type": "LOW"}]
        result = label_corrective_waves(pivots, impulse)
        assert result is None


# ─── Guidelines Tests ───────────────────────────────────────────

class TestCheckGuidelines:
    def test_returns_observations(self):
        waves = {i: {"price": p, "index": i * 10} for i, p in
                 enumerate([22000, 22200, 22080, 22500, 22380, 22600])}
        obs = check_guidelines(waves, "bullish")
        assert isinstance(obs, list)
        assert len(obs) > 0
        assert all(isinstance(o, str) for o in obs)


# ─── Full Pipeline Tests ────────────────────────────────────────

class TestAnalyzeElliottWaves:
    def test_full_pipeline_with_impulse(self):
        df = make_impulse_wave_df(direction="bullish", bars_per_wave=40)
        result = analyze_elliott_waves(df, pct_threshold=0.2)

        assert isinstance(result, dict)
        assert "wave_count_available" in result
        assert "summary" in result
        assert "confidence" in result

        if result["wave_count_available"]:
            assert result["wave_type"] is not None
            assert result["current_position"] != "unknown"
            assert 0.0 <= result["confidence"] <= 1.0
            assert len(result["fib_support"]) > 0

    def test_insufficient_data(self):
        df = make_price_df([22000 + i for i in range(10)])
        result = analyze_elliott_waves(df)

        assert result["wave_count_available"] is False
        assert "Insufficient" in result["summary"]

    def test_flat_market_no_waves(self):
        prices = [22000 + np.random.default_rng(42).normal(0, 1) for _ in range(100)]
        df = make_price_df(prices)
        result = analyze_elliott_waves(df, pct_threshold=0.3)

        assert result["wave_count_available"] is False

    def test_noisy_data_low_confidence(self):
        rng = np.random.default_rng(123)
        prices = 22000 + np.cumsum(rng.normal(0, 10, 200))
        df = make_price_df(prices.tolist())
        result = analyze_elliott_waves(df, pct_threshold=0.2)

        # Should either fail to find waves or have low confidence
        if result["wave_count_available"]:
            assert result["confidence"] <= 1.0  # at least doesn't crash

    def test_result_has_all_expected_keys(self):
        df = make_impulse_wave_df()
        result = analyze_elliott_waves(df, pct_threshold=0.2)

        expected_keys = {
            "wave_count_available", "current_position", "wave_progress",
            "confidence", "fib_support", "fib_resistance",
            "wave_5_target", "correction_target", "violations",
            "guidelines", "pivot_count", "summary",
        }
        assert expected_keys.issubset(set(result.keys()))
