"""
Strategy Selector — Pre-filters strategies before Claude call.

Uses VIX levels, Put-Call Ratio, event day rules, and time-of-day
to narrow down which strategies Claude should consider.
"""

import logging
from datetime import datetime
from typing import Optional

import pytz

from config import ALLOWED_STRATEGIES, ELLIOTT_WAVE_MIN_CONFIDENCE

IST = pytz.timezone("Asia/Kolkata")
logger = logging.getLogger("strategy_selector")

# ─── VIX Regime Thresholds ──────────────────────────────────────
VIX_LOW = 13.0       # Low vol — directional plays preferred
VIX_HIGH = 22.0      # High vol — straddles/strangles or no trade
VIX_EXTREME = 28.0   # Extreme vol — NO_TRADE unless very high conviction

# ─── PCR Thresholds ─────────────────────────────────────────────
# NIFTY's PCR routinely sits in 0.6–0.9 for sustained periods, so the prior
# 0.7 / 1.3 band silently killed both bullish strategies whenever PCR drifted
# slightly bearish. Widened to 0.55 / 1.45 so only meaningfully skewed
# sentiment removes a directional side.
PCR_BEARISH = 0.55   # Below 0.55 = strongly bearish call skew
PCR_BULLISH = 1.45   # Above 1.45 = strongly bullish put skew (contrarian)


class StrategySelector:
    """
    Pre-filters the set of allowed strategies based on current market
    conditions before sending context to Claude. This reduces Claude's
    decision space and prevents nonsensical strategy suggestions.

    Supports performance-based weighting: strategies with poor historical
    performance can be deprioritized (removed from candidates when better
    alternatives exist).
    """

    # Strategy score below this threshold gets removed if better options exist
    POOR_PERFORMANCE_THRESHOLD = 0.3

    def __init__(
        self,
        allowed_strategies: Optional[list] = None,
        vix_low: float = VIX_LOW,
        vix_high: float = VIX_HIGH,
        vix_extreme: float = VIX_EXTREME,
        pcr_bearish: float = PCR_BEARISH,
        pcr_bullish: float = PCR_BULLISH,
    ):
        self.all_strategies = allowed_strategies or list(ALLOWED_STRATEGIES)
        self.vix_low = vix_low
        self.vix_high = vix_high
        self.vix_extreme = vix_extreme
        self.pcr_bearish = pcr_bearish
        self.pcr_bullish = pcr_bullish
        self._strategy_scores: dict[str, float] = {}

    def set_strategy_scores(self, scores: dict[str, float]) -> None:
        """
        Update performance scores from LearningContext.
        Called once per cycle by the trading agent.

        Args:
            scores: Dict of {strategy_name: score} where score is 0.0-1.0
        """
        self._strategy_scores = scores
        if scores:
            logger.info("Strategy scores updated: %s", scores)

    def select(self, market_data: dict) -> list[str]:
        """
        Return a filtered list of strategies suitable for current conditions.

        Args:
            market_data: Dict with keys like india_vix, pcr, is_event_day, etc.

        Returns:
            List of strategy names Claude should consider.
        """
        vix = market_data.get("india_vix", 0)
        pcr = market_data.get("pcr", 1.0)
        is_event_day = market_data.get("is_event_day", False)
        now = market_data.get("now") or datetime.now(IST)

        candidates = set(self.all_strategies)

        # Always keep NO_TRADE as an option
        candidates.add("NO_TRADE")

        # ── VIX-based filtering ─────────────────────────────────
        candidates = self._filter_by_vix(candidates, vix)

        # ── PCR-based filtering ─────────────────────────────────
        candidates = self._filter_by_pcr(candidates, pcr)

        # ── Event day rules ─────────────────────────────────────
        candidates = self._filter_by_event_day(candidates, is_event_day, vix)

        # ── Time-of-day rules ───────────────────────────────────
        candidates = self._filter_by_time(candidates, now)

        # ── RSI-based filtering ─────────────────────────────────
        candidates = self._filter_by_rsi(candidates, market_data)

        # ── Elliott Wave filtering ─────────────────────────────
        candidates = self._filter_by_wave(candidates, market_data)

        # ── Performance-based filtering ────────────────────────
        candidates = self._filter_by_performance(candidates)

        result = sorted(candidates)
        logger.info(
            "Strategy selection: VIX=%.1f PCR=%.2f event=%s -> %s",
            vix, pcr, is_event_day, result,
        )
        return result

    def _filter_by_vix(self, candidates: set, vix: float) -> set:
        """Filter strategies based on VIX regime."""
        if vix <= 0:
            return candidates

        if vix >= self.vix_extreme:
            # Extreme volatility — vol strategies + credit spreads (higher premiums)
            # Credit spreads benefit from elevated VIX (fatter premiums collected)
            # and have defined risk, so they're safe even in high-vol regimes.
            logger.warning("VIX extreme (%.1f) — restricting to vol + credit spread strategies", vix)
            return candidates & {
                "LONG_STRADDLE", "LONG_STRANGLE",
                "BULL_PUT_SPREAD", "BEAR_CALL_SPREAD",
                "IRON_CONDOR",
                "NO_TRADE",
            }

        if vix >= self.vix_high:
            # High vol — straddles/strangles + credit spreads all viable
            # Directional plays (naked calls/puts) too risky with big swings
            candidates.discard("LONG_CALL")
            candidates.discard("LONG_PUT")
            return candidates

        if vix <= self.vix_low:
            # Low vol — directional + credit spreads preferred
            # Straddles/strangles useless (no movement expected)
            candidates.discard("LONG_STRADDLE")
            candidates.discard("LONG_STRANGLE")
            return candidates

        # Normal vol (14-20) — IDEAL for credit spreads + all strategies
        return candidates

    def _filter_by_pcr(self, candidates: set, pcr: float) -> set:
        """Filter strategies based on Put-Call Ratio."""
        if pcr <= 0:
            return candidates

        if pcr < self.pcr_bearish:
            # Low PCR = excess calls = bearish sentiment
            candidates.discard("LONG_CALL")
            candidates.discard("BULL_PUT_SPREAD")  # Bullish spread not suitable
            candidates.discard("IRON_CONDOR")       # Put side would fight bearish sentiment
            logger.info("PCR bearish (%.2f) — removed bullish strategies + IRON_CONDOR", pcr)

        elif pcr > self.pcr_bullish:
            # High PCR = excess puts = bullish contrarian signal
            candidates.discard("LONG_PUT")
            candidates.discard("BEAR_CALL_SPREAD")  # Bearish spread not suitable
            candidates.discard("IRON_CONDOR")        # Call side would fight bullish sentiment
            logger.info("PCR bullish (%.2f) — removed bearish strategies + IRON_CONDOR", pcr)

        return candidates

    def _filter_by_event_day(
        self, candidates: set, is_event_day: bool, vix: float
    ) -> set:
        """
        On event days (RBI policy, budget, FOMC, expiry),
        prefer volatility strategies or NO_TRADE.
        """
        if not is_event_day:
            return candidates

        logger.info("Event day detected — favoring vol strategies")

        # On event days with already-high VIX, prefer NO_TRADE
        if vix >= self.vix_high:
            return candidates & {"LONG_STRADDLE", "LONG_STRANGLE", "NO_TRADE"}

        # On event days with normal VIX, keep straddle/strangle + NO_TRADE
        # but also allow directional if PCR filter already removed them
        return candidates

    def _filter_by_time(self, candidates: set, now: datetime) -> set:
        """
        Late-day filtering:
        - After 1:30 PM: avoid straddles/strangles (theta decay, not enough time)
        - After 2:00 PM: avoid naked directional (LONG_CALL/PUT) — only credit
          spreads allowed (they benefit from theta decay and are lower risk)
        """
        t = now.time()

        from datetime import time as dt_time

        if t >= dt_time(14, 0):
            # Last 30 min before exit-only: only credit spreads + NO_TRADE
            candidates.discard("LONG_CALL")
            candidates.discard("LONG_PUT")
            candidates.discard("LONG_STRADDLE")
            candidates.discard("LONG_STRANGLE")
            logger.info("Late session (after 14:00) — directional trades removed, credit spreads only")
        elif t >= dt_time(13, 30):
            candidates.discard("LONG_STRADDLE")
            candidates.discard("LONG_STRANGLE")
            logger.info("Late session — removed straddle/strangle")

        return candidates

    def _filter_by_rsi(self, candidates: set, market_data: dict) -> set:
        """
        Filter strategies based on RSI extremes.

        - RSI > 80 (overbought): remove LONG_CALL — buying calls at extreme
          overbought levels has poor risk/reward. Credit spreads selling calls are OK.
        - RSI < 20 (oversold): remove LONG_PUT — buying puts at extreme
          oversold levels has poor risk/reward. Credit spreads selling puts are OK.
        """
        rsi = market_data.get("rsi_1min", market_data.get("rsi", 50))

        if rsi <= 0:
            return candidates  # no RSI data

        if rsi > 80:
            candidates.discard("LONG_CALL")
            logger.info("RSI overbought (%.1f) — removed LONG_CALL", rsi)

        if rsi < 20:
            candidates.discard("LONG_PUT")
            logger.info("RSI oversold (%.1f) — removed LONG_PUT", rsi)

        return candidates

    def _filter_by_wave(self, candidates: set, market_data: dict) -> set:
        """
        Filter strategies based on Elliott Wave position.

        Only acts when wave data is available and confidence is sufficient.
        Wave 3 favors directional trades aligned with direction.
        Wave 5 / post-wave-5 disfavors same-direction directional trades.
        Wave 4 / correction favors credit spreads over naked directional.
        """
        wave = market_data.get("elliott_wave", {})

        if not wave.get("wave_count_available"):
            return candidates
        if wave.get("confidence", 0) < ELLIOTT_WAVE_MIN_CONFIDENCE:
            return candidates

        position = wave.get("current_position", "")
        direction = wave.get("direction", "")

        if position == "in_wave_3":
            # Strong directional move — IRON_CONDOR would get run over on one side
            candidates.discard("IRON_CONDOR")
            if direction == "bullish":
                candidates.discard("LONG_PUT")
                candidates.discard("BEAR_CALL_SPREAD")
                logger.info("Wave 3 bullish — removed bearish strategies + IRON_CONDOR")
            elif direction == "bearish":
                candidates.discard("LONG_CALL")
                candidates.discard("BULL_PUT_SPREAD")
                logger.info("Wave 3 bearish — removed bullish strategies + IRON_CONDOR")

        elif position == "in_wave_5":
            # Trend near exhaustion -- keep all but log warning
            logger.info("Wave 5 detected — directional trades carry reversal risk")

        elif position == "post_wave_5":
            # Correction expected — log warning but let Claude decide
            # Removing strategies here was too aggressive when combined with VIX filtering
            logger.info("Post-wave-5 %s — correction expected, Claude will factor this in", direction)

        elif position in ("in_wave_4", "in_correction"):
            # Range-bound — log preference but let Claude decide
            logger.info("Wave 4 / correction — credit spreads preferred over directional")

        return candidates

    def _filter_by_performance(self, candidates: set) -> set:
        """
        Remove consistently poor-performing strategies if better alternatives exist.
        Only acts when we have performance data (scores from LearningContext).
        Never removes ALL non-NO_TRADE strategies — always keeps at least one.
        """
        if not self._strategy_scores:
            return candidates

        trading_candidates = candidates - {"NO_TRADE"}
        if len(trading_candidates) <= 1:
            return candidates  # nothing to filter

        # Find strategies with scores below threshold
        poor = {
            s for s in trading_candidates
            if s in self._strategy_scores
            and self._strategy_scores[s] < self.POOR_PERFORMANCE_THRESHOLD
        }

        # Only remove poor strategies if we'd still have at least one trading option
        if poor and len(trading_candidates - poor) >= 1:
            for s in poor:
                candidates.discard(s)
                logger.info(
                    "Removed %s (score=%.2f) due to poor past performance",
                    s, self._strategy_scores[s],
                )

        return candidates

    def get_strategy_context(self, market_data: dict, selected: list = None) -> str:
        """
        Return a human-readable string describing strategy filtering
        rationale. Appended to Claude prompt for transparency.
        """
        vix = market_data.get("india_vix", 0)
        pcr = market_data.get("pcr", 1.0)
        is_event_day = market_data.get("is_event_day", False)
        if selected is None:
            selected = self.select(market_data)

        lines = [f"Pre-filtered strategies: {', '.join(selected)}"]

        if vix >= self.vix_extreme:
            lines.append(f"VIX is extreme ({vix:.1f}, >={self.vix_extreme}) — only vol plays or NO_TRADE")
        elif vix >= self.vix_high:
            lines.append(f"VIX is elevated ({vix:.1f}, >={self.vix_high}) — vol strategies preferred")
        elif vix <= self.vix_low:
            lines.append(f"VIX is low ({vix:.1f}, <={self.vix_low}) — directional strategies preferred")
        elif vix > 0:
            lines.append(
                f"VIX is normal ({vix:.1f}, between {self.vix_low} and {self.vix_high}) — "
                f"all strategies viable; credit spreads ideal in this range"
            )

        if pcr < self.pcr_bearish:
            lines.append(f"PCR bearish ({pcr:.2f}) — market sentiment negative")
        elif pcr > self.pcr_bullish:
            lines.append(f"PCR bullish ({pcr:.2f}) — contrarian bullish signal")

        if is_event_day:
            lines.append("Event day — expect elevated volatility")

        # Add Elliott Wave context if available
        wave = market_data.get("elliott_wave", {})
        if wave.get("wave_count_available") and wave.get("confidence", 0) >= ELLIOTT_WAVE_MIN_CONFIDENCE:
            lines.append(
                f"Elliott Wave: {wave.get('current_position')} "
                f"({wave.get('wave_type')}, confidence={wave.get('confidence', 0):.2f})"
            )

        # Add performance context if available
        if self._strategy_scores:
            scored = [
                f"{s} (score={self._strategy_scores[s]:.2f})"
                for s in selected
                if s in self._strategy_scores and s != "NO_TRADE"
            ]
            if scored:
                lines.append(f"Performance scores: {', '.join(scored)}")

        return "\n".join(lines)
