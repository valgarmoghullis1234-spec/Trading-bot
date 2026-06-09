"""
Elliott Wave Analysis Module -- Pivot detection, wave labeling, Fibonacci levels.

Detects impulse (5-wave) and corrective (A-B-C) patterns on price data.
All functions are pure computation (no API calls, no side effects).

Input: DataFrame with columns [timestamp, open, high, low, close, volume]
"""

import logging
from typing import Optional

import numpy as np
import pandas as pd

logger = logging.getLogger("elliott_wave")

# ─── Fibonacci Constants ────────────────────────────────────────
FIB_RATIOS = {
    "0.236": 0.236,
    "0.382": 0.382,
    "0.500": 0.500,
    "0.618": 0.618,
    "0.786": 0.786,
    "1.000": 1.000,
    "1.272": 1.272,
    "1.618": 1.618,
    "2.000": 2.000,
    "2.618": 2.618,
}


# ─── Pivot Detection ────────────────────────────────────────────

def detect_pivots(
    df: pd.DataFrame,
    pct_threshold: float = 0.3,
    column: str = "close",
) -> list[dict]:
    """
    Detect swing pivots using a percentage-based zigzag filter.

    Walks the price series and confirms a HIGH pivot when price drops
    from the running high by >= pct_threshold%, and a LOW pivot when
    price rises from the running low by >= pct_threshold%.

    Args:
        df: DataFrame with at least a 'close' column
        pct_threshold: Minimum % move to confirm a pivot (default 0.3%)
        column: Price column to use

    Returns:
        List of pivot dicts: {"index", "timestamp", "price", "type"}
        where type is "HIGH" or "LOW"
    """
    if df.empty or len(df) < 3:
        return []

    prices = df[column].values
    timestamps = df["timestamp"].values if "timestamp" in df.columns else df.index.values
    threshold_mult = pct_threshold / 100.0

    pivots = []
    direction = None  # None until first significant move detected
    last_pivot_price = prices[0]
    last_pivot_idx = 0
    running_high = prices[0]
    running_high_idx = 0
    running_low = prices[0]
    running_low_idx = 0

    for i in range(1, len(prices)):
        price = prices[i]

        if price > running_high:
            running_high = price
            running_high_idx = i
        if price < running_low:
            running_low = price
            running_low_idx = i

        if direction is None:
            # Determine initial direction from first significant move
            up_move = (running_high - prices[0]) / prices[0]
            down_move = (prices[0] - running_low) / prices[0]

            if up_move >= threshold_mult:
                # First significant move is up -- origin is a LOW
                pivots.append({
                    "index": 0,
                    "timestamp": timestamps[0],
                    "price": float(prices[0]),
                    "type": "LOW",
                })
                direction = "up"
                running_low = price
                running_low_idx = i
            elif down_move >= threshold_mult:
                # First significant move is down -- origin is a HIGH
                pivots.append({
                    "index": 0,
                    "timestamp": timestamps[0],
                    "price": float(prices[0]),
                    "type": "HIGH",
                })
                direction = "down"
                running_high = price
                running_high_idx = i
            continue

        if direction == "up":
            # Looking for a HIGH pivot (price drops from running high)
            drop = (running_high - price) / running_high
            if drop >= threshold_mult:
                pivots.append({
                    "index": int(running_high_idx),
                    "timestamp": timestamps[running_high_idx],
                    "price": float(running_high),
                    "type": "HIGH",
                })
                direction = "down"
                running_low = price
                running_low_idx = i

        elif direction == "down":
            # Looking for a LOW pivot (price rises from running low)
            rise = (price - running_low) / running_low if running_low > 0 else 0
            if rise >= threshold_mult:
                pivots.append({
                    "index": int(running_low_idx),
                    "timestamp": timestamps[running_low_idx],
                    "price": float(running_low),
                    "type": "LOW",
                })
                direction = "up"
                running_high = price
                running_high_idx = i

    return pivots


def refine_pivots(
    pivots: list[dict],
    min_bars_between: int = 5,
) -> list[dict]:
    """
    Post-filter pivots to remove whipsaws.

    Enforces minimum bar spacing between pivots and ensures
    alternating HIGH/LOW pattern.

    Args:
        pivots: Raw pivot list from detect_pivots()
        min_bars_between: Minimum bars between consecutive pivots

    Returns:
        Cleaned pivot list
    """
    if len(pivots) <= 1:
        return pivots

    refined = [pivots[0]]

    for p in pivots[1:]:
        last = refined[-1]

        # Enforce minimum spacing
        if abs(p["index"] - last["index"]) < min_bars_between:
            # Keep the more extreme pivot of the same type
            if p["type"] == last["type"]:
                if p["type"] == "HIGH" and p["price"] > last["price"]:
                    refined[-1] = p
                elif p["type"] == "LOW" and p["price"] < last["price"]:
                    refined[-1] = p
            # Different type but too close -- keep the new one only if
            # the move is significant enough (already passed zigzag filter)
            else:
                refined.append(p)
            continue

        # Enforce alternating pattern
        if p["type"] == last["type"]:
            # Same type -- keep the more extreme one
            if p["type"] == "HIGH" and p["price"] > last["price"]:
                refined[-1] = p
            elif p["type"] == "LOW" and p["price"] < last["price"]:
                refined[-1] = p
        else:
            refined.append(p)

    return refined


# ─── Wave Rule Validation ───────────────────────────────────────

def validate_impulse_rules(waves: dict, direction: str) -> tuple[bool, list[str]]:
    """
    Validate the three inviolable rules of Elliott Wave impulse patterns.

    Rules:
        1. Wave 2 cannot retrace beyond the start of Wave 1
        2. Wave 3 cannot be the shortest of waves 1, 3, and 5
        3. Wave 4 cannot enter Wave 1 price territory

    Args:
        waves: Dict mapping wave number (0-5) to pivot dict
        direction: "bullish" or "bearish"

    Returns:
        (all_valid, list of violation strings)
    """
    violations = []

    w0 = waves[0]["price"]  # origin
    w1 = waves[1]["price"]  # end of wave 1
    w2 = waves[2]["price"]  # end of wave 2
    w3 = waves[3]["price"]  # end of wave 3
    w4 = waves[4]["price"]  # end of wave 4
    w5 = waves[5]["price"]  # end of wave 5

    wave1_len = abs(w1 - w0)
    wave3_len = abs(w3 - w2)
    wave5_len = abs(w5 - w4)

    if direction == "bullish":
        # Rule 1: Wave 2 cannot go below Wave 0 (origin)
        if w2 <= w0:
            violations.append("Rule 1: Wave 2 retraces beyond Wave 1 origin")

        # Rule 3: Wave 4 cannot go below Wave 1 end
        if w4 <= w1:
            violations.append("Rule 3: Wave 4 overlaps Wave 1 price territory")

    else:  # bearish
        # Rule 1: Wave 2 cannot go above Wave 0 (origin)
        if w2 >= w0:
            violations.append("Rule 1: Wave 2 retraces beyond Wave 1 origin")

        # Rule 3: Wave 4 cannot go above Wave 1 end
        if w4 >= w1:
            violations.append("Rule 3: Wave 4 overlaps Wave 1 price territory")

    # Rule 2: Wave 3 cannot be the shortest
    if wave3_len < wave1_len and wave3_len < wave5_len:
        violations.append("Rule 2: Wave 3 is the shortest impulse wave")

    return len(violations) == 0, violations


def check_guidelines(waves: dict, direction: str) -> list[str]:
    """
    Check soft guidelines (informative, not invalidating).

    Args:
        waves: Dict mapping wave number (0-5) to pivot dict
        direction: "bullish" or "bearish"

    Returns:
        List of observation strings
    """
    observations = []

    w0 = waves[0]["price"]
    w1 = waves[1]["price"]
    w2 = waves[2]["price"]
    w3 = waves[3]["price"]
    w4 = waves[4]["price"]
    w5 = waves[5]["price"]

    wave1_len = abs(w1 - w0)
    wave3_len = abs(w3 - w2)
    wave5_len = abs(w5 - w4)

    # Wave 2 retracement of Wave 1
    if wave1_len > 0:
        w2_retrace = abs(w2 - w1) / wave1_len
        if 0.5 <= w2_retrace <= 0.786:
            observations.append(f"Wave 2 retracement: {w2_retrace:.1%} (typical range)")
        elif w2_retrace < 0.382:
            observations.append(f"Wave 2 shallow retrace: {w2_retrace:.1%} (strong trend)")
        elif w2_retrace > 0.786:
            observations.append(f"Wave 2 deep retrace: {w2_retrace:.1%} (weak start)")

    # Wave 3 extension
    if wave1_len > 0:
        w3_extension = wave3_len / wave1_len
        if w3_extension > 1.618:
            observations.append(f"Wave 3 extended: {w3_extension:.1f}x Wave 1 (strong impulse)")
        elif w3_extension < 1.0:
            observations.append(f"Wave 3 shorter than Wave 1: {w3_extension:.1f}x (unusual)")

    # Wave 4 retracement of Wave 3
    if wave3_len > 0:
        w4_retrace = abs(w4 - w3) / wave3_len
        if w4_retrace <= 0.382:
            observations.append(f"Wave 4 shallow: {w4_retrace:.1%} retrace of Wave 3 (strong trend)")
        elif w4_retrace > 0.5:
            observations.append(f"Wave 4 deep: {w4_retrace:.1%} retrace of Wave 3")

    # Wave 5 vs Wave 1
    if wave1_len > 0:
        w5_ratio = wave5_len / wave1_len
        if 0.9 <= w5_ratio <= 1.1:
            observations.append("Wave 5 approximately equals Wave 1 (classic)")
        elif w5_ratio > 1.618:
            observations.append(f"Wave 5 extended: {w5_ratio:.1f}x Wave 1")

    return observations


# ─── Fibonacci Level Computation ────────────────────────────────

def compute_fibonacci_levels(waves: dict, direction: str) -> dict:
    """
    Compute key Fibonacci retracement and extension levels from labeled waves.

    Args:
        waves: Dict mapping wave number (0-5) to pivot dict
        direction: "bullish" or "bearish"

    Returns:
        Dict with support levels, resistance levels, and wave targets
    """
    w0 = waves[0]["price"]
    w1 = waves[1]["price"]
    w2 = waves[2]["price"]
    w3 = waves[3]["price"]
    w4 = waves[4]["price"]
    w5 = waves[5]["price"]

    wave1_len = abs(w1 - w0)
    wave3_len = abs(w3 - w2)

    support = []
    resistance = []

    if direction == "bullish":
        # Support: Fibonacci retracements of the full impulse
        full_move = w5 - w0
        for ratio in [0.236, 0.382, 0.500, 0.618, 0.786]:
            support.append(round(w5 - full_move * ratio, 2))

        # Resistance: Wave 5 extensions
        for ratio in [1.0, 1.272, 1.618]:
            resistance.append(round(w4 + wave1_len * ratio, 2))

        # Wave 5 targets (projections from Wave 4)
        wave5_targets = [
            round(w4 + wave1_len * 0.618, 2),
            round(w4 + wave1_len * 1.0, 2),
            round(w4 + wave1_len * 1.618, 2),
        ]

        # Correction targets (A-B-C after impulse)
        correction_targets = [
            round(w5 - full_move * 0.382, 2),
            round(w5 - full_move * 0.500, 2),
            round(w5 - full_move * 0.618, 2),
        ]
    else:
        # Bearish -- mirror
        full_move = w0 - w5
        for ratio in [0.236, 0.382, 0.500, 0.618, 0.786]:
            resistance.append(round(w5 + full_move * ratio, 2))

        for ratio in [1.0, 1.272, 1.618]:
            support.append(round(w4 - wave1_len * ratio, 2))

        wave5_targets = [
            round(w4 - wave1_len * 0.618, 2),
            round(w4 - wave1_len * 1.0, 2),
            round(w4 - wave1_len * 1.618, 2),
        ]

        correction_targets = [
            round(w5 + full_move * 0.382, 2),
            round(w5 + full_move * 0.500, 2),
            round(w5 + full_move * 0.618, 2),
        ]

    # Wave retracement percentages
    w2_retrace_pct = abs(w2 - w1) / wave1_len if wave1_len > 0 else 0
    w4_retrace_pct = abs(w4 - w3) / wave3_len if wave3_len > 0 else 0

    return {
        "wave_2_retrace_pct": round(w2_retrace_pct, 3),
        "wave_4_retrace_pct": round(w4_retrace_pct, 3),
        "wave_5_targets": wave5_targets,
        "correction_targets": correction_targets,
        "support_levels": sorted(support),
        "resistance_levels": sorted(resistance),
    }


# ─── Wave Labeling ──────────────────────────────────────────────

def _determine_current_position(
    pivots: list[dict],
    waves: dict,
    direction: str,
    last_price: float,
) -> tuple[str, float]:
    """
    Determine where the market is right now relative to the labeled waves.

    Returns:
        (position_string, progress_float)
    """
    w5 = waves[5]["price"]
    w4 = waves[4]["price"]
    w3 = waves[3]["price"]
    w2 = waves[2]["price"]
    w1 = waves[1]["price"]
    w0 = waves[0]["price"]

    wave5_len = abs(w5 - w4)
    last_pivot = pivots[-1]

    if direction == "bullish":
        if last_price > w5:
            return "post_wave_5", 1.0
        if last_pivot["type"] == "HIGH" and last_pivot["price"] == w5:
            return "post_wave_5", 1.0
        if last_pivot["type"] == "LOW" and last_pivot["index"] >= waves[4]["index"]:
            # We're between wave 4 and wave 5
            if wave5_len > 0:
                target_w5 = w4 + abs(w1 - w0)  # Wave 5 ~ Wave 1
                progress = (last_price - w4) / (target_w5 - w4) if target_w5 != w4 else 0.5
                return "in_wave_5", min(max(progress, 0.0), 1.0)
            return "in_wave_5", 0.5
        if last_pivot["type"] == "HIGH" and last_pivot["index"] >= waves[3]["index"]:
            # After wave 3 high, in wave 4 correction
            w3_len = abs(w3 - w2)
            if w3_len > 0:
                progress = abs(last_price - w3) / (w3_len * 0.382) if w3_len > 0 else 0.5
                return "in_wave_4", min(max(progress, 0.0), 1.0)
            return "in_wave_4", 0.5
        if last_pivot["type"] == "LOW" and last_pivot["index"] >= waves[2]["index"]:
            # After wave 2 low, in wave 3
            w1_len = abs(w1 - w0)
            target_w3 = w2 + w1_len * 1.618
            if target_w3 != w2:
                progress = (last_price - w2) / (target_w3 - w2)
                return "in_wave_3", min(max(progress, 0.0), 1.0)
            return "in_wave_3", 0.5
    else:
        # Bearish mirror
        if last_price < w5:
            return "post_wave_5", 1.0
        if last_pivot["type"] == "LOW" and last_pivot["price"] == w5:
            return "post_wave_5", 1.0
        if last_pivot["type"] == "HIGH" and last_pivot["index"] >= waves[4]["index"]:
            if wave5_len > 0:
                target_w5 = w4 - abs(w1 - w0)
                progress = (w4 - last_price) / (w4 - target_w5) if target_w5 != w4 else 0.5
                return "in_wave_5", min(max(progress, 0.0), 1.0)
            return "in_wave_5", 0.5
        if last_pivot["type"] == "LOW" and last_pivot["index"] >= waves[3]["index"]:
            w3_len = abs(w3 - w2)
            if w3_len > 0:
                progress = abs(last_price - w3) / (w3_len * 0.382)
                return "in_wave_4", min(max(progress, 0.0), 1.0)
            return "in_wave_4", 0.5
        if last_pivot["type"] == "HIGH" and last_pivot["index"] >= waves[2]["index"]:
            w1_len = abs(w1 - w0)
            target_w3 = w2 - w1_len * 1.618
            if target_w3 != w2:
                progress = (w2 - last_price) / (w2 - target_w3)
                return "in_wave_3", min(max(progress, 0.0), 1.0)
            return "in_wave_3", 0.5

    return "uncertain", 0.5


def label_impulse_waves(
    pivots: list[dict],
    last_price: float,
    max_attempts: int = 3,
) -> Optional[dict]:
    """
    Attempt to label the most recent pivots as a 5-wave impulse.

    Requires at least 6 pivots (origin + 5 wave endpoints).
    Tries from the most recent pivots, shifting backwards on failure.

    Args:
        pivots: Refined pivot list
        last_price: Current market price
        max_attempts: Number of shifted windows to try

    Returns:
        Dict with wave_type, waves, valid, violations, current_position, progress
        or None if no valid labeling found
    """
    if len(pivots) < 6:
        return None

    for attempt in range(min(max_attempts, len(pivots) - 5)):
        end_idx = len(pivots) - attempt
        start_idx = end_idx - 6

        if start_idx < 0:
            break

        candidate = pivots[start_idx:end_idx]

        # Determine direction from the first two pivots
        if candidate[0]["type"] == "LOW" and candidate[1]["type"] == "HIGH":
            direction = "bullish"
        elif candidate[0]["type"] == "HIGH" and candidate[1]["type"] == "LOW":
            direction = "bearish"
        else:
            continue  # Invalid alternation

        # Verify alternating pattern
        expected_types = (
            ["LOW", "HIGH", "LOW", "HIGH", "LOW", "HIGH"]
            if direction == "bullish"
            else ["HIGH", "LOW", "HIGH", "LOW", "HIGH", "LOW"]
        )
        if [p["type"] for p in candidate] != expected_types:
            continue

        # Assign waves
        waves = {i: candidate[i] for i in range(6)}

        # Validate rules
        is_valid, violations = validate_impulse_rules(waves, direction)

        if is_valid or attempt == max_attempts - 1:
            position, progress = _determine_current_position(
                pivots, waves, direction, last_price
            )
            return {
                "wave_type": f"impulse_{direction}",
                "direction": direction,
                "waves": waves,
                "valid": is_valid,
                "violations": violations,
                "current_position": position,
                "progress": round(progress, 2),
            }

    return None


def label_corrective_waves(
    pivots: list[dict],
    prior_impulse: dict,
) -> Optional[dict]:
    """
    After a 5-wave impulse, attempt to label an A-B-C correction.

    Requires at least 3 pivots after the impulse wave 5 endpoint.

    Args:
        pivots: Full pivot list
        prior_impulse: Result from label_impulse_waves()

    Returns:
        Dict with corrective wave labeling, or None
    """
    if not prior_impulse or not prior_impulse.get("valid"):
        return None

    w5_idx = prior_impulse["waves"][5]["index"]
    direction = prior_impulse["direction"]

    # Find pivots after wave 5
    post_pivots = [p for p in pivots if p["index"] > w5_idx]

    if len(post_pivots) < 3:
        return None

    # A-B-C: for bullish impulse, correction is down-up-down
    abc = post_pivots[:3]

    if direction == "bullish":
        expected = ["LOW", "HIGH", "LOW"]
    else:
        expected = ["HIGH", "LOW", "HIGH"]

    if [p["type"] for p in abc] != expected:
        return None

    corr_direction = "bearish" if direction == "bullish" else "bullish"

    return {
        "wave_type": f"corrective_{corr_direction}",
        "direction": corr_direction,
        "waves": {"A": abc[0], "B": abc[1], "C": abc[2]},
        "valid": True,
    }


# ─── Top-Level Orchestrator ────────────────────────────────────

def analyze_elliott_waves(
    df: pd.DataFrame,
    pct_threshold: float = 0.3,
    min_bars_between: int = 5,
) -> dict:
    """
    Full Elliott Wave analysis pipeline.

    Detects pivots, labels impulse/corrective waves, computes Fibonacci
    levels, and determines current market position.

    Args:
        df: DataFrame with columns [timestamp, open, high, low, close, volume]
        pct_threshold: Zigzag percentage threshold for pivot detection
        min_bars_between: Minimum bars between pivots

    Returns:
        Dict with wave analysis results ready for Claude prompt injection
    """
    empty_result = {
        "wave_count_available": False,
        "wave_type": None,
        "current_position": "unknown",
        "wave_progress": 0.0,
        "confidence": 0.0,
        "fib_support": [],
        "fib_resistance": [],
        "wave_5_target": None,
        "correction_target": None,
        "violations": [],
        "guidelines": [],
        "pivot_count": 0,
        "summary": "Insufficient data for wave analysis",
    }

    if df.empty or len(df) < 50:
        return empty_result

    last_price = float(df["close"].iloc[-1])

    # Step 1: Detect pivots
    pivots = detect_pivots(df, pct_threshold=pct_threshold)
    pivots = refine_pivots(pivots, min_bars_between=min_bars_between)

    if len(pivots) < 6:
        empty_result["pivot_count"] = len(pivots)
        empty_result["summary"] = f"Only {len(pivots)} pivots detected (need 6+)"
        return empty_result

    # Step 2: Label impulse waves
    impulse = label_impulse_waves(pivots, last_price)
    if impulse is None:
        empty_result["pivot_count"] = len(pivots)
        empty_result["summary"] = "No valid impulse wave pattern detected"
        return empty_result

    direction = impulse["direction"]
    waves = impulse["waves"]
    is_valid = impulse["valid"]

    # Step 3: Compute Fibonacci levels
    fib = compute_fibonacci_levels(waves, direction)

    # Step 4: Check guidelines
    guidelines = check_guidelines(waves, direction)

    # Step 5: Label corrective waves (if impulse complete)
    corrective = label_corrective_waves(pivots, impulse)

    # Step 6: Compute confidence
    confidence = 1.0
    if not is_valid:
        confidence -= 0.33 * len(impulse["violations"])
    # Penalize for guideline deviations (soft)
    deviation_count = sum(
        1 for g in guidelines
        if "unusual" in g.lower() or "weak" in g.lower() or "deep" in g.lower()
    )
    confidence -= 0.05 * deviation_count
    confidence = max(0.0, min(1.0, confidence))

    # Adjust position if correction detected
    current_position = impulse["current_position"]
    if corrective:
        current_position = "in_correction"

    # Step 7: Build summary
    direction_label = "Bullish" if direction == "bullish" else "Bearish"
    w5_target = fib["wave_5_targets"][1] if fib["wave_5_targets"] else None
    corr_target = fib["correction_targets"][1] if fib["correction_targets"] else None

    # Progress-aware position description (avoids misleading "near exhaustion"
    # wording when wave 5 is just starting at 0% progress)
    progress = impulse["progress"]
    if current_position == "in_wave_5":
        if progress < 0.3:
            pos_text = "starting Wave 5 (early continuation — trend still intact)"
        elif progress < 0.7:
            pos_text = "in Wave 5 (mid-move)"
        else:
            pos_text = "late Wave 5 (near exhaustion — reversal risk)"
    elif current_position == "in_wave_3":
        if progress < 0.5:
            pos_text = "early Wave 3 (strongest impulse building)"
        else:
            pos_text = "late Wave 3 (impulse maturing)"
    else:
        position_desc = {
            "in_wave_4": "in Wave 4 (consolidation)",
            "post_wave_5": "completed 5-wave impulse (correction expected)",
            "in_correction": "in A-B-C correction",
            "uncertain": "position uncertain",
        }
        pos_text = position_desc.get(current_position, current_position)

    summary = (
        f"{direction_label} impulse: {pos_text}. "
        f"Progress: {impulse['progress']:.0%}. "
    )
    if current_position in ("in_wave_5", "in_wave_3"):
        summary += f"Wave 5 target: {w5_target}. "
    if current_position in ("post_wave_5", "in_correction"):
        summary += f"Correction target: {corr_target}. "
    summary += f"Confidence: {confidence:.0%}."

    return {
        "wave_count_available": True,
        "wave_type": impulse["wave_type"],
        "direction": direction,
        "current_position": current_position,
        "wave_progress": impulse["progress"],
        "confidence": round(confidence, 2),
        "fib_support": fib["support_levels"],
        "fib_resistance": fib["resistance_levels"],
        "wave_5_target": w5_target,
        "correction_target": corr_target,
        "wave_2_retrace_pct": fib["wave_2_retrace_pct"],
        "wave_4_retrace_pct": fib["wave_4_retrace_pct"],
        "violations": impulse["violations"],
        "guidelines": guidelines,
        "pivot_count": len(pivots),
        "has_correction": corrective is not None,
        "summary": summary,
    }
