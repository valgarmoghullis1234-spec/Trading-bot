"""
Test script for newly implemented confluence indicators.
Tests: candle patterns, price structure, divergence detection, OI walls.
"""

import pandas as pd
import numpy as np
import sys
import os

# Add parent directory to path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from agent.confluence_trading_bot_v2 import ConfluenceAnalyzer

# Mock market data provider
class MockMarketDataProvider:
    pass

def create_test_candles():
    """Create realistic test OHLCV data."""
    dates = pd.date_range('2024-01-01', periods=100, freq='1min')
    data = {
        'open': np.random.normal(24200, 50, 100),
        'high': np.random.normal(24250, 50, 100),
        'low': np.random.normal(24150, 50, 100),
        'close': np.random.normal(24200, 50, 100),
        'volume': np.random.normal(1000000, 100000, 100)
    }
    df = pd.DataFrame(data, index=dates)

    # Ensure OHLCV integrity (high > low, etc.)
    for idx in df.index:
        df.loc[idx, 'high'] = max(df.loc[idx, ['open', 'high', 'close']].values)
        df.loc[idx, 'low'] = min(df.loc[idx, ['open', 'low', 'close']].values)

    return df

def create_bullish_engulfing():
    """Create candles showing bullish engulfing pattern."""
    df = create_test_candles()
    # Last 2 candles: red candle followed by green engulfing
    df.iloc[-2] = {'open': 24300, 'high': 24350, 'low': 24200, 'close': 24250, 'volume': 500000}
    df.iloc[-1] = {'open': 24200, 'high': 24400, 'low': 24180, 'close': 24380, 'volume': 600000}
    return df

def create_bearish_engulfing():
    """Create candles showing bearish engulfing pattern."""
    df = create_test_candles()
    # Last 2 candles: green candle followed by red engulfing
    # Green candle: open 24100, close 24300
    # Red candle: must open above 24300 and close below 24100 to engulf
    df.iloc[-2] = {'open': 24100, 'high': 24320, 'low': 24090, 'close': 24300, 'volume': 500000}
    df.iloc[-1] = {'open': 24320, 'high': 24330, 'low': 24050, 'close': 24080, 'volume': 600000}
    return df

def create_hammer():
    """Create candles showing hammer pattern."""
    df = create_test_candles()
    # Hammer: small body at top (around 50), long lower wick (200+), little upper wick
    # open=24200, close=24250 (body=50), low=24000 (wick=200), high=24260 (wick=10)
    df.iloc[-1] = {'open': 24200, 'high': 24260, 'low': 24000, 'close': 24250, 'volume': 500000}
    return df

def create_shooting_star():
    """Create candles showing shooting star pattern."""
    df = create_test_candles()
    # Shooting star: small body at bottom (around 50), long upper wick (200+), little lower wick
    # open=24250, close=24200 (body=50), high=24400 (wick=150), low=24180 (wick=20)
    df.iloc[-1] = {'open': 24250, 'high': 24400, 'low': 24180, 'close': 24200, 'volume': 500000}
    return df

def create_uptrend():
    """Create candles showing uptrend (HH_HL)."""
    df = create_test_candles()
    price = 24100
    for i in range(10):
        price += 10 + np.random.normal(0, 5)
        df.iloc[-(10-i)] = {
            'open': price - 5,
            'high': price + 10,
            'low': price - 15,
            'close': price,
            'volume': 500000
        }
    return df

def create_downtrend():
    """Create candles showing downtrend (LH_LL)."""
    df = create_test_candles()
    price = 24300
    for i in range(10):
        price -= 10 + np.random.normal(0, 5)
        df.iloc[-(10-i)] = {
            'open': price + 5,
            'high': price + 15,
            'low': price - 10,
            'close': price,
            'volume': 500000
        }
    return df

def test_candle_patterns():
    """Test candle pattern detection."""
    print("\n" + "="*60)
    print("TESTING CANDLE PATTERN DETECTION")
    print("="*60)

    analyzer = ConfluenceAnalyzer(MockMarketDataProvider())

    tests = [
        ("Bullish Engulfing", create_bullish_engulfing(), "BULLISH_ENGULFING"),
        ("Bearish Engulfing", create_bearish_engulfing(), "BEARISH_ENGULFING"),
        ("Hammer", create_hammer(), "HAMMER"),
        ("Shooting Star", create_shooting_star(), "SHOOTING_STAR"),
    ]

    for name, candles, expected in tests:
        result = analyzer.detect_candle_pattern(candles)
        status = "PASS" if result == expected else "FAIL"
        print(f"[{status}] {name:20} | Expected: {expected:20} Got: {result}")

def test_price_structure():
    """Test price structure detection (HH/HL vs LH/LL)."""
    print("\n" + "="*60)
    print("TESTING PRICE STRUCTURE DETECTION")
    print("="*60)

    analyzer = ConfluenceAnalyzer(MockMarketDataProvider())

    tests = [
        ("Uptrend (HH_HL)", create_uptrend(), "HH_HL"),
        ("Downtrend (LH_LL)", create_downtrend(), "LH_LL"),
    ]

    for name, candles, expected in tests:
        result = analyzer.detect_price_structure(candles)
        status = "PASS" if result == expected else "FAIL"
        print(f"[{status}] {name:20} | Expected: {expected:10} Got: {result}")

def test_divergence():
    """Test divergence detection."""
    print("\n" + "="*60)
    print("TESTING DIVERGENCE DETECTION")
    print("="*60)

    analyzer = ConfluenceAnalyzer(MockMarketDataProvider())

    # Create RSI that diverges from price (for testing)
    df = create_test_candles()
    rsi_values = np.random.uniform(30, 70, len(df))

    result = analyzer.detect_divergence_advanced(df, rsi_values, [])
    print(f"Divergence detected: {result['detected']}")
    print(f"Type: {result.get('type', 'None')}")
    print(f"Strength: {result.get('strength', 0)}/10")
    print(f"Description: {result.get('description', 'N/A')}")
    print("[PASS] Divergence detection executed without error")

def test_oi_walls():
    """Test OI wall detection."""
    print("\n" + "="*60)
    print("TESTING OI WALL DETECTION")
    print("="*60)

    analyzer = ConfluenceAnalyzer(MockMarketDataProvider())

    # Mock option chain
    option_chain = {
        'calls': [
            {'strike': 24200, 'oi': 5000000},
            {'strike': 24250, 'oi': 8000000},
            {'strike': 24300, 'oi': 3000000},
        ],
        'puts': [
            {'strike': 24100, 'oi': 7000000},
            {'strike': 24150, 'oi': 4000000},
            {'strike': 24200, 'oi': 2000000},
        ]
    }

    current_price = 24200
    result = analyzer.detect_oi_support_resistance(option_chain, current_price)

    print(f"Current Price: {current_price}")
    print(f"Nearest Support: {result['nearest_support']}")
    print(f"Nearest Resistance: {result['nearest_resistance']}")
    print(f"Support Details: {result['support_detail']}")
    print(f"Resistance Details: {result['resistance_detail']}")

    if result['nearest_support'] > 0 and result['nearest_resistance'] > 0:
        print("[PASS] OI walls detected correctly")
    else:
        print("[FAIL] OI walls not detected")

if __name__ == '__main__':
    print("\n" + "="*60)
    print("CONFLUENCE INDICATOR TEST SUITE")
    print("="*60)

    test_candle_patterns()
    test_price_structure()
    test_divergence()
    test_oi_walls()

    print("\n" + "="*60)
    print("TEST SUITE COMPLETED")
    print("="*60 + "\n")
