"""
Trade Journal — writes structured trade entries to journal/trade_learnings.md.
"""

import json
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

from config import JOURNAL_DIR

logger = logging.getLogger("trade_journal")

JOURNAL_FILE = JOURNAL_DIR / "trade_learnings.md"

HEADER = """# Trade Journal — Options Trading Bot

> Auto-generated trade log with Claude's reasoning and post-trade analysis.

---
"""


def _ensure_journal_exists() -> None:
    """Create journal file with header if it doesn't exist."""
    JOURNAL_DIR.mkdir(parents=True, exist_ok=True)
    if not JOURNAL_FILE.exists():
        JOURNAL_FILE.write_text(HEADER, encoding="utf-8")


def _get_next_trade_id() -> int:
    """Parse the journal file and return the next trade ID."""
    _ensure_journal_exists()
    content = JOURNAL_FILE.read_text(encoding="utf-8")
    # Find all "## Trade #N" patterns
    ids = []
    for line in content.splitlines():
        if line.startswith("## Trade #"):
            try:
                id_str = line.split("#")[2].split("|")[0].strip()
                ids.append(int(id_str))
            except (IndexError, ValueError):
                continue
    return max(ids, default=0) + 1


def write_trade_entry(
    trade_data: dict,
    market_context: dict,
    claude_reasoning: str = "",
    claude_confidence: float = 0.0,
    post_trade_analysis: str = "",
    key_learning: str = "",
    pattern_tags: Optional[list] = None,
) -> int:
    """
    Append a structured trade entry to the journal.

    Args:
        trade_data: Dict with keys: instrument, strategy, strike, expiry,
                    entry_premium, exit_premium, pnl, pnl_pct, outcome,
                    entry_time, exit_time, quantity
        market_context: Dict with keys: nifty_spot, india_vix, pcr,
                        rsi_1min, macd_signal, atm_ce_premium, atm_pe_premium
        claude_reasoning: Claude's original reasoning for the trade
        claude_confidence: Claude's confidence score (0-1)
        post_trade_analysis: Post-trade analysis text from Claude
        key_learning: Single sentence takeaway
        pattern_tags: List of pattern tag strings (without #)

    Returns:
        The trade ID assigned to this entry.
    """
    _ensure_journal_exists()

    trade_id = _get_next_trade_id()
    date_str = trade_data.get("date", datetime.now().strftime("%Y-%m-%d"))
    entry_time = trade_data.get("entry_time", "N/A")
    exit_time = trade_data.get("exit_time", "N/A")
    instrument = trade_data.get("instrument", "NIFTY")
    strategy = trade_data.get("strategy", "N/A")
    strike = trade_data.get("strike", "N/A")
    expiry = trade_data.get("expiry", "N/A")
    entry_premium = trade_data.get("entry_premium", 0)
    exit_premium = trade_data.get("exit_premium", 0)
    pnl = trade_data.get("pnl", 0)
    pnl_pct = trade_data.get("pnl_pct", 0)
    outcome = trade_data.get("outcome", "N/A")

    nifty_spot = market_context.get("nifty_spot", "N/A")
    vix = market_context.get("india_vix", "N/A")
    pcr = market_context.get("pcr", "N/A")
    rsi = market_context.get("rsi_1min", "N/A")
    macd = market_context.get("macd_signal", "N/A")
    atm_ce = market_context.get("atm_ce_premium", "N/A")
    atm_pe = market_context.get("atm_pe_premium", "N/A")

    confidence_pct = round(claude_confidence * 100, 1)
    pnl_sign = "+" if pnl_pct >= 0 else ""
    tags_str = " ".join(f"#{t}" for t in (pattern_tags or []))

    entry = f"""
## Trade #{trade_id} | {date_str} | {entry_time} → {exit_time}

**Instrument:** {instrument}
**Strategy:** {strategy}
**Strike:** {strike} | **Expiry:** {expiry}
**Entry Premium:** ₹{entry_premium} | **Exit Premium:** ₹{exit_premium}
**P&L:** ₹{pnl} ({pnl_sign}{pnl_pct:.1f}%)
**Outcome:** {outcome}

**Market Context at Entry:**
- Nifty Spot: {nifty_spot} | VIX: {vix} | PCR: {pcr}
- RSI (1-min): {rsi} | MACD: {macd}
- ATM CE: ₹{atm_ce} | ATM PE: ₹{atm_pe}

**Claude's Reasoning:** {claude_reasoning}
**Claude's Confidence:** {confidence_pct}%

**Post-Trade Analysis:**
{post_trade_analysis}

**Key Learning:** {key_learning}
**Pattern Tag:** {tags_str}

---
"""

    with open(JOURNAL_FILE, "a", encoding="utf-8") as f:
        f.write(entry)

    logger.info("Trade #%d written to journal", trade_id)
    return trade_id
