"""
Post-Trade Analyzer — calls Claude after each trade close for learning analysis.

Uses agent/claude_client.py's get_post_trade_analysis method, then writes
the structured result to the trade journal and updates performance stats.
"""

import logging
import re
from typing import Optional

from agent.claude_client import ClaudeClient
from learning.trade_journal import write_trade_entry
from learning.performance_tracker import update_performance_summary

logger = logging.getLogger("post_trade_analyzer")


class PostTradeAnalyzer:
    """Runs post-trade analysis via Claude and records learnings."""

    def __init__(self, claude_client: Optional[ClaudeClient] = None):
        self.claude = claude_client or ClaudeClient()

    def _parse_analysis(self, analysis_text: str) -> dict:
        """
        Parse Claude's post-trade analysis into structured fields.

        Expected format from Claude:
        1. What did this trade teach us? ...
        2. What would you do differently? ...
        3. A single key learning sentence
        4. Pattern tags: #tag1, #tag2, ...
        """
        key_learning = ""
        pattern_tags = []
        post_analysis = analysis_text

        lines = analysis_text.strip().splitlines()

        for line in lines:
            stripped = line.strip()
            # Key learning (item 3)
            if stripped.startswith("3.") or stripped.lower().startswith(
                "**key learning"
            ):
                key_learning = re.sub(r"^3[\.\)]\s*", "", stripped)
                key_learning = re.sub(
                    r"^\*\*[Kk]ey [Ll]earning[:\*]*\s*", "", key_learning
                ).strip()

            # Pattern tags (item 4)
            if "#" in stripped and (
                stripped.startswith("4.") or "tag" in stripped.lower()
                or stripped.startswith("#")
            ):
                tags = re.findall(r"#([\w-]+)", stripped)
                if tags:
                    pattern_tags = tags

        # Fallback: extract any tags from the full text if none found
        if not pattern_tags:
            pattern_tags = re.findall(r"#([\w-]+)", analysis_text)

        if not key_learning:
            # Use last non-empty line as fallback
            for line in reversed(lines):
                if line.strip() and not line.strip().startswith("#"):
                    key_learning = line.strip()
                    break

        return {
            "post_analysis": post_analysis,
            "key_learning": key_learning,
            "pattern_tags": pattern_tags,
        }

    def analyze_and_record(
        self,
        trade_data: dict,
        market_context: dict,
        claude_reasoning: str = "",
        claude_confidence: float = 0.0,
    ) -> int:
        """
        Run full post-trade analysis pipeline:
        1. Call Claude for post-trade analysis
        2. Parse the analysis into structured fields
        3. Write journal entry
        4. Update performance summary

        Args:
            trade_data: Trade details dict (instrument, strategy, strike, expiry,
                        entry_premium, exit_premium, pnl, pnl_pct, outcome,
                        entry_time, exit_time)
            market_context: Market conditions at entry (nifty_spot, india_vix,
                           pcr, rsi_1min, macd_signal, atm_ce_premium, atm_pe_premium)
            claude_reasoning: Claude's original reasoning for the trade
            claude_confidence: Claude's original confidence (0-1)

        Returns:
            The trade ID assigned to the journal entry.
        """
        logger.info(
            "Running post-trade analysis for %s %s trade",
            trade_data.get("instrument"),
            trade_data.get("strategy"),
        )

        # Step 1: Get Claude's post-trade analysis
        analysis_text = self.claude.get_post_trade_analysis(
            trade_data=trade_data,
            market_context=market_context,
        )
        logger.debug("Claude analysis: %s", analysis_text[:200])

        # Step 2: Parse into structured fields
        parsed = self._parse_analysis(analysis_text)

        # Step 3: Write to journal
        trade_id = write_trade_entry(
            trade_data=trade_data,
            market_context=market_context,
            claude_reasoning=claude_reasoning,
            claude_confidence=claude_confidence,
            post_trade_analysis=parsed["post_analysis"],
            key_learning=parsed["key_learning"],
            pattern_tags=parsed["pattern_tags"],
        )

        # Step 4: Update performance summary
        try:
            stats = update_performance_summary()
            logger.info(
                "Performance updated after Trade #%d — "
                "win rate: %.1f%%, cumulative P&L: ₹%.2f",
                trade_id,
                stats["win_rate"],
                stats["cumulative_pnl"],
            )
        except Exception as e:
            logger.error("Failed to update performance summary: %s", e)

        return trade_id
