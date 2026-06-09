"""
Claude AI Client — Anthropic API wrapper for trade decision-making.

Builds the market data prompt, calls Claude, parses JSON response.
Handles retries, validation, and error logging.
"""

import json
import logging
from typing import Optional

import anthropic

from config import (
    ANTHROPIC_API_KEY,
    CLAUDE_MODEL,
    CLAUDE_MAX_TOKENS,
    CLAUDE_TEMPERATURE,
    TRADING_SYSTEM_PROMPT,
)

logger = logging.getLogger("claude_client")


class ClaudeClient:
    """Wraps the Anthropic SDK for trading signal generation."""

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or ANTHROPIC_API_KEY
        if not self.api_key:
            raise ValueError("ANTHROPIC_API_KEY not set. Add it to .env file.")
        self.client = anthropic.Anthropic(api_key=self.api_key)
        self.model = CLAUDE_MODEL
        self.max_tokens = CLAUDE_MAX_TOKENS
        self.temperature = CLAUDE_TEMPERATURE

    def build_market_prompt(self, market_data: dict, learning_context: str = "") -> str:
        """
        Build the user message containing all market data for Claude to analyze.

        Args:
            market_data: Dict with all collected signals (see config for schema)
            learning_context: Formatted string of past trade learnings to inject
        """
        learning_block = f"\n{learning_context}\n" if learning_context else ""

        return f"""Analyze the following real-time Indian market data and provide a trade decision.

## Current Market Data (IST: {market_data.get('time_ist', 'N/A')})

### Index Prices
- Nifty 50 Spot: {market_data.get('nifty_spot', 'N/A')}
- BankNifty Spot: {market_data.get('banknifty_spot', 'N/A')}
- India VIX: {market_data.get('india_vix', 'N/A')}

### Option Chain Analysis
- Put-Call Ratio (PCR): {market_data.get('pcr', 'N/A')}
- Max Pain Strike: {market_data.get('max_pain', 'N/A')}
- Highest Call OI Strike (Resistance): {market_data.get('top_call_oi_strike', 'N/A')}
- Highest Put OI Strike (Support): {market_data.get('top_put_oi_strike', 'N/A')}

### Technical Indicators (1-min candles)
- RSI (14-period): {market_data.get('rsi_1min', 'N/A')}
- MACD Signal: {market_data.get('macd_signal', 'N/A')}
- MACD Histogram: {market_data.get('macd_histogram', 'N/A')}
- EMA 9: {market_data.get('ema_9', 'N/A')}
- EMA 21: {market_data.get('ema_21', 'N/A')}

### Option Premiums
- ATM Strike: {market_data.get('atm_strike', 'N/A')}
- ATM CE Premium: ₹{market_data.get('atm_ce_premium', 'N/A')}
- ATM PE Premium: ₹{market_data.get('atm_pe_premium', 'N/A')}
- Days to Expiry: {market_data.get('days_to_expiry', 'N/A')}

### Account & Risk
- Available Balance: ₹{market_data.get('available_balance', 'N/A')}
- Open Positions: {market_data.get('open_positions', [])}
  (NOTE: Open positions do NOT prevent new trades. Evaluate new signals independently.)
- Today's P&L: ₹{market_data.get('daily_pnl', 0)}
- Trades Today: {len(market_data.get('recent_trades_today', []))}

### Elliott Wave Analysis
- Wave Count Available: {market_data.get('elliott_wave', {}).get('wave_count_available', False)}
- Current Position: {market_data.get('elliott_wave', {}).get('current_position', 'N/A')}
- Wave Type: {market_data.get('elliott_wave', {}).get('wave_type', 'N/A')}
- Wave Progress: {market_data.get('elliott_wave', {}).get('wave_progress', 'N/A')}
- Wave Confidence: {market_data.get('elliott_wave', {}).get('confidence', 'N/A')}
- Fibonacci Support: {market_data.get('elliott_wave', {}).get('fib_support', 'N/A')}
- Fibonacci Resistance: {market_data.get('elliott_wave', {}).get('fib_resistance', 'N/A')}
- Wave 5 Target: {market_data.get('elliott_wave', {}).get('wave_5_target', 'N/A')}
- Correction Target: {market_data.get('elliott_wave', {}).get('correction_target', 'N/A')}
- Wave Summary: {market_data.get('wave_summary', 'N/A')}

### Event Context
- Event Day: {market_data.get('is_event_day', False)}
- Event: {market_data.get('event_description', 'None')}

### Pre-Filter Guidance (from rule-based selector)
- Allowed Strategies: {market_data.get('allowed_strategies', 'N/A')}
- Selector Rationale:
{market_data.get('strategy_context', 'N/A')}

CRITICAL: You MUST pick your strategy ONLY from the Allowed Strategies list above.
Any strategy not in this list will be REJECTED by the validator. If you believe a
non-allowed strategy would be better, choose the best alternative FROM the allowed
list instead, or use NO_TRADE as a last resort.

For BULL_PUT_SPREAD / BEAR_CALL_SPREAD: you MUST populate strike_sell AND strike_buy.
For IRON_CONDOR: you MUST populate strike_sell_put, strike_buy_put, strike_sell_call, strike_buy_call.
Missing strike fields will cause the trade to be REJECTED.

The Allowed Strategies list has already been filtered by VIX, PCR, event-day,
time-of-day, Elliott Wave, and historical performance rules. Trust these
rule-based thresholds — do NOT invent stricter ones. Choose NO_TRADE only when
the data genuinely warrants it, not out of generic caution. IMPORTANT: Existing
open positions are NOT a reason for NO_TRADE — evaluate each cycle independently.
{learning_block}
Respond with ONLY a valid JSON trade decision object."""

    def get_trade_signal(
        self, market_data: dict, max_retries: int = 1, learning_context: str = ""
    ) -> Optional[dict]:
        """
        Call Claude API with market data and get a structured trade signal.

        Args:
            market_data: Complete market data dict
            max_retries: Number of retries on JSON parse failure
            learning_context: Past trade learnings to inject into prompt

        Returns:
            Parsed JSON signal dict, or None if failed
        """
        prompt = self.build_market_prompt(market_data, learning_context=learning_context)

        for attempt in range(max_retries + 1):
            try:
                logger.info(
                    "Calling Claude (attempt %d/%d) for trade signal",
                    attempt + 1,
                    max_retries + 1,
                )

                response = self.client.messages.create(
                    model=self.model,
                    max_tokens=self.max_tokens,
                    temperature=self.temperature,
                    system=TRADING_SYSTEM_PROMPT,
                    messages=[{"role": "user", "content": prompt}],
                )

                text = response.content[0].text.strip()

                # Strip any preamble text before the JSON object
                json_start = text.find("{")
                if json_start > 0:
                    text = text[json_start:]
                logger.debug("Claude raw response: %s", text)

                # Parse JSON — handle markdown code blocks
                if text.startswith("```"):
                    text = text.split("\n", 1)[1] if "\n" in text else text[3:]
                    text = text.rsplit("```", 1)[0].strip()

                signal = json.loads(text)
                logger.info(
                    "Signal received: strategy=%s, confidence=%.2f",
                    signal.get("strategy", "UNKNOWN"),
                    signal.get("confidence", 0),
                )
                return signal

            except json.JSONDecodeError as e:
                logger.warning(
                    "JSON parse failed (attempt %d): %s | Raw: %s",
                    attempt + 1,
                    e,
                    text[:200] if 'text' in dir() else "N/A",
                )
                if attempt < max_retries:
                    continue
                return None

            except anthropic.APIError as e:
                logger.error("Claude API error: %s", e)
                return None

            except Exception as e:
                logger.error("Unexpected error calling Claude: %s", e)
                return None

        return None

    def get_post_trade_analysis(
        self, trade_data: dict, market_context: dict
    ) -> str:
        """
        Call Claude after a trade closes to get learning/analysis.

        Args:
            trade_data: Trade entry/exit details and P&L
            market_context: Market conditions at entry time

        Returns:
            Analysis text string
        """
        prompt = f"""Analyze this completed options trade and provide learning insights.

## Trade Details
- Strategy: {trade_data.get('strategy')}
- Instrument: {trade_data.get('instrument')}
- Strike: {trade_data.get('strike')}
- Entry Premium: ₹{trade_data.get('entry_premium')}
- Exit Premium: ₹{trade_data.get('exit_premium')}
- P&L: ₹{trade_data.get('pnl')} ({trade_data.get('pnl_pct', 0):.1f}%)
- Outcome: {trade_data.get('outcome')}
- Entry Time: {trade_data.get('entry_time')}
- Exit Time: {trade_data.get('exit_time')}

## Market Context at Entry
- Nifty Spot: {market_context.get('nifty_spot')}
- VIX: {market_context.get('india_vix')}
- PCR: {market_context.get('pcr')}
- RSI: {market_context.get('rsi_1min')}
- MACD: {market_context.get('macd_signal')}
- Elliott Wave Position: {market_context.get('wave_position', 'N/A')}
- Wave Summary: {market_context.get('wave_summary', 'N/A')}

## Original Reasoning
{trade_data.get('reasoning', 'N/A')}

Provide:
1. What did this trade teach us? (1-2 sentences)
2. What would you do differently? (1-2 sentences)
3. A single key learning sentence
4. 2-3 pattern tags (e.g., #vix-spike, #false-breakout, #event-trade)

Keep it concise."""

        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=512,
                temperature=0,
                messages=[{"role": "user", "content": prompt}],
            )
            return response.content[0].text.strip()
        except Exception as e:
            logger.error("Post-trade analysis error: %s", e)
            return f"Analysis unavailable: {e}"
