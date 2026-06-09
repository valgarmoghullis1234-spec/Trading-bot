"""
Learning Context Builder — reads past trade learnings and builds
structured context for Claude's decision-making prompts.

This closes the feedback loop: trades are analyzed post-close,
learnings are stored, and this module injects them back into
future trading decisions.
"""

import logging
from collections import defaultdict
from typing import Optional

from learning.performance_tracker import _parse_trades

logger = logging.getLogger("learning_context")


class LearningContext:
    """
    Reads trade history and builds actionable context that gets
    injected into Claude's market analysis prompt.
    """

    # How many recent key learnings to include in the prompt
    MAX_RECENT_LEARNINGS = 5
    # Minimum trades for a strategy/tag stat to be meaningful
    MIN_TRADES_FOR_STAT = 2

    def __init__(self):
        self._cached_trades: list[dict] = []
        self._cached_context: str = ""
        self._last_trade_count: int = 0

    def refresh(self) -> None:
        """Re-read trades from journal. Call once per cycle, not per prompt."""
        self._cached_trades = _parse_trades()
        trade_count = len(self._cached_trades)
        if trade_count != self._last_trade_count:
            self._cached_context = self._build_context(self._cached_trades)
            self._last_trade_count = trade_count
            logger.info(
                "Learning context refreshed: %d trades loaded", trade_count
            )

    def get_prompt_section(self) -> str:
        """
        Return the formatted learning context for injection into
        Claude's market prompt. Returns empty string if no trades yet.
        """
        if not self._cached_trades:
            return ""
        return self._cached_context

    def get_strategy_scores(self) -> dict[str, float]:
        """
        Return a performance score per strategy for strategy weighting.
        Score = win_rate * 0.6 + avg_pnl_normalized * 0.4
        Range: 0.0 (worst) to 1.0 (best). Strategies with < MIN_TRADES
        return 0.5 (neutral).
        """
        if not self._cached_trades:
            return {}

        strategy_stats = self._compute_strategy_stats(self._cached_trades)
        scores = {}

        for strategy, stats in strategy_stats.items():
            if stats["total"] < self.MIN_TRADES_FOR_STAT:
                scores[strategy] = 0.5  # neutral — not enough data
                continue

            win_rate = stats["wins"] / stats["total"]

            # Normalize avg P&L to 0-1 range using sigmoid-like scaling.
            # Widened denominator from 2000 → 10000 so a single ₹2k loss no
            # longer collapses a strategy's pnl_score from 0.5 to 0.025 and
            # pushes it under POOR_PERFORMANCE_THRESHOLD on a 2-trade sample.
            avg_pnl = stats["total_pnl"] / stats["total"]
            pnl_score = max(0.0, min(1.0, 0.5 + avg_pnl / 10000))

            score = round(win_rate * 0.6 + pnl_score * 0.4, 3)
            # Floor at 0.35 so a bad streak doesn't permanently
            # disable a strategy — give it a chance to recover
            scores[strategy] = max(score, 0.35)

        return scores

    def get_confidence_calibration(self) -> dict:
        """
        Compare Claude's confidence levels to actual outcomes.
        Returns calibration data: {bucket: {confidence_range, actual_win_rate, trades}}.
        """
        if not self._cached_trades:
            return {}

        buckets = {
            "low": {"range": "0-50%", "min": 0, "max": 50, "wins": 0, "total": 0},
            "medium": {"range": "50-70%", "min": 50, "max": 70, "wins": 0, "total": 0},
            "high": {"range": "70-85%", "min": 70, "max": 85, "wins": 0, "total": 0},
            "very_high": {"range": "85-100%", "min": 85, "max": 100, "wins": 0, "total": 0},
        }

        for trade in self._cached_trades:
            conf = trade.get("confidence", 0)
            outcome = trade.get("outcome", "")
            for bucket in buckets.values():
                if bucket["min"] <= conf < bucket["max"]:
                    bucket["total"] += 1
                    if outcome in ("WIN", "PROFIT"):
                        bucket["wins"] += 1
                    break

        result = {}
        for name, bucket in buckets.items():
            if bucket["total"] >= self.MIN_TRADES_FOR_STAT:
                actual_wr = round(bucket["wins"] / bucket["total"] * 100, 1)
                result[name] = {
                    "confidence_range": bucket["range"],
                    "actual_win_rate": f"{actual_wr}%",
                    "trades": bucket["total"],
                }

        return result

    # ─── Internal builders ──────────────────────────────────────

    def _build_context(self, trades: list[dict]) -> str:
        """Build the full learning context string for prompt injection."""
        if not trades:
            return ""

        sections = []

        # Section 1: Strategy performance
        strategy_section = self._build_strategy_section(trades)
        if strategy_section:
            sections.append(strategy_section)

        # Section 2: Pattern tag insights
        pattern_section = self._build_pattern_section(trades)
        if pattern_section:
            sections.append(pattern_section)

        # Section 3: Confidence calibration
        calibration_section = self._build_calibration_section(trades)
        if calibration_section:
            sections.append(calibration_section)

        # Section 4: Recent key learnings
        learning_section = self._build_recent_learnings(trades)
        if learning_section:
            sections.append(learning_section)

        if not sections:
            return ""

        return (
            "\n### Past Trade Learnings (Feedback Loop)\n"
            "Use these insights to make better decisions. "
            "Prefer strategies that have worked; avoid repeating mistakes.\n\n"
            + "\n\n".join(sections)
        )

    def _build_strategy_section(self, trades: list[dict]) -> str:
        """Build strategy performance summary."""
        stats = self._compute_strategy_stats(trades)
        if not stats:
            return ""

        lines = ["**Strategy Performance:**"]
        for strategy, s in sorted(
            stats.items(), key=lambda x: x[1]["total_pnl"], reverse=True
        ):
            if s["total"] < self.MIN_TRADES_FOR_STAT:
                continue
            wr = round(s["wins"] / s["total"] * 100, 1)
            avg = round(s["total_pnl"] / s["total"], 2)
            lines.append(
                f"- {strategy}: {s['total']} trades, "
                f"{wr}% win rate, avg P&L ₹{avg}"
            )

        return "\n".join(lines) if len(lines) > 1 else ""

    def _build_pattern_section(self, trades: list[dict]) -> str:
        """Build pattern tag insights — what contexts win/lose."""
        tag_stats = defaultdict(lambda: {"wins": 0, "losses": 0, "total": 0, "pnl": 0.0})

        for trade in trades:
            for tag in trade.get("tags", []):
                tag_stats[tag]["total"] += 1
                tag_stats[tag]["pnl"] += trade.get("pnl", 0)
                if trade.get("outcome") in ("WIN", "PROFIT"):
                    tag_stats[tag]["wins"] += 1
                elif trade.get("outcome") in ("LOSS",):
                    tag_stats[tag]["losses"] += 1

        # Only include tags with enough data
        meaningful = {
            k: v for k, v in tag_stats.items()
            if v["total"] >= self.MIN_TRADES_FOR_STAT
        }
        if not meaningful:
            return ""

        # Split into winning and losing patterns.
        # Require ≥4 trades AND ≥70% loss-rate before labeling a tag "AVOID" —
        # previously a single 2/2 losing day could permanently blacklist a
        # pattern in Claude's prompt and suppress otherwise-valid trades.
        winning = {
            k: v for k, v in meaningful.items()
            if v["total"] >= 4 and v["wins"] / v["total"] >= 0.6
        }
        losing = {
            k: v for k, v in meaningful.items()
            if v["total"] >= 4 and v["losses"] / v["total"] >= 0.7
        }

        lines = ["**Pattern Insights:**"]
        if winning:
            tags = ", ".join(
                f"#{k} ({v['wins']}/{v['total']} wins)"
                for k, v in sorted(winning.items(), key=lambda x: x[1]["pnl"], reverse=True)
            )
            lines.append(f"- Winning patterns: {tags}")

        if losing:
            tags = ", ".join(
                f"#{k} ({v['losses']}/{v['total']} losses)"
                for k, v in sorted(losing.items(), key=lambda x: x[1]["pnl"])
            )
            lines.append(f"- Losing patterns (AVOID): {tags}")

        return "\n".join(lines) if len(lines) > 1 else ""

    def _build_calibration_section(self, trades: list[dict]) -> str:
        """Build confidence calibration feedback."""
        calibration = self.get_confidence_calibration()
        if not calibration:
            return ""

        lines = ["**Confidence Calibration:**"]
        for name, data in calibration.items():
            lines.append(
                f"- {data['confidence_range']} confidence → "
                f"actual win rate {data['actual_win_rate']} "
                f"({data['trades']} trades)"
            )

        # Add actionable nudge
        for name, data in calibration.items():
            actual = float(data["actual_win_rate"].rstrip("%"))
            range_parts = data["confidence_range"].split("-")
            midpoint = (float(range_parts[0].rstrip("%")) + float(range_parts[1].rstrip("%"))) / 2
            if actual < midpoint - 15:
                lines.append(
                    f"  ⚠ You are OVERCONFIDENT in the {data['confidence_range']} range. "
                    f"Lower your confidence or be more selective."
                )
            elif actual > midpoint + 15:
                lines.append(
                    f"  ✓ You are UNDERCONFIDENT in the {data['confidence_range']} range. "
                    f"You can trust this signal more."
                )

        return "\n".join(lines) if len(lines) > 1 else ""

    def _build_recent_learnings(self, trades: list[dict]) -> str:
        """Extract recent key learnings from journal entries."""
        # Re-parse full journal to get key learnings (not in _parse_trades)
        from config import JOURNAL_DIR
        import re

        journal_file = JOURNAL_DIR / "trade_learnings.md"
        if not journal_file.exists():
            return ""

        content = journal_file.read_text(encoding="utf-8")
        blocks = re.split(r"(?=## Trade #)", content)

        learnings = []
        for block in reversed(blocks):
            if not block.strip().startswith("## Trade #"):
                continue

            m = re.search(r"\*\*Key Learning:\*\*\s*(.+)", block)
            if m:
                learning = m.group(1).strip()
                if learning and learning.lower() not in ("n/a", "none", ""):
                    # Extract trade ID for reference
                    id_match = re.search(r"## Trade #(\d+)", block)
                    tid = id_match.group(1) if id_match else "?"
                    learnings.append(f"- [Trade #{tid}] {learning}")

            if len(learnings) >= self.MAX_RECENT_LEARNINGS:
                break

        if not learnings:
            return ""

        return (
            "**Recent Key Learnings:**\n"
            + "\n".join(learnings)
        )

    @staticmethod
    def _compute_strategy_stats(trades: list[dict]) -> dict:
        """Compute per-strategy win/loss/P&L stats."""
        stats = defaultdict(
            lambda: {"wins": 0, "losses": 0, "total": 0, "total_pnl": 0.0}
        )
        for trade in trades:
            strategy = trade.get("strategy", "UNKNOWN")
            stats[strategy]["total"] += 1
            stats[strategy]["total_pnl"] += trade.get("pnl", 0)
            if trade.get("outcome") in ("WIN", "PROFIT"):
                stats[strategy]["wins"] += 1
            elif trade.get("outcome") in ("LOSS",):
                stats[strategy]["losses"] += 1
        return dict(stats)
