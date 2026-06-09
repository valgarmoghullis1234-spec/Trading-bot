"""
Performance Tracker — aggregates trade stats and updates journal/performance_summary.md.
"""

import logging
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from typing import Optional

from config import JOURNAL_DIR

logger = logging.getLogger("performance_tracker")

JOURNAL_FILE = JOURNAL_DIR / "trade_learnings.md"
SUMMARY_FILE = JOURNAL_DIR / "performance_summary.md"


def _parse_trades() -> list[dict]:
    """Parse all trades from trade_learnings.md."""
    if not JOURNAL_FILE.exists():
        return []

    content = JOURNAL_FILE.read_text(encoding="utf-8")
    trades = []
    blocks = re.split(r"(?=## Trade #)", content)

    for block in blocks:
        if not block.strip().startswith("## Trade #"):
            continue

        trade = {}
        # Trade ID and date
        header_match = re.search(
            r"## Trade #(\d+) \| (\S+) \| (\S+) → (\S+)", block
        )
        if header_match:
            trade["id"] = int(header_match.group(1))
            trade["date"] = header_match.group(2)
            trade["entry_time"] = header_match.group(3)
            trade["exit_time"] = header_match.group(4)

        # Instrument
        m = re.search(r"\*\*Instrument:\*\*\s*(\S+)", block)
        if m:
            trade["instrument"] = m.group(1)

        # Strategy
        m = re.search(r"\*\*Strategy:\*\*\s*(\S+)", block)
        if m:
            trade["strategy"] = m.group(1)

        # P&L
        m = re.search(r"\*\*P&L:\*\*\s*₹([\-\d.]+)\s*\(([\-+\d.]+)%\)", block)
        if m:
            trade["pnl"] = float(m.group(1))
            trade["pnl_pct"] = float(m.group(2))

        # Outcome
        m = re.search(r"\*\*Outcome:\*\*\s*(\S+)", block)
        if m:
            trade["outcome"] = m.group(1)

        # Claude confidence
        m = re.search(r"\*\*Claude's Confidence:\*\*\s*([\d.]+)%", block)
        if m:
            trade["confidence"] = float(m.group(1))

        # Pattern tags
        m = re.search(r"\*\*Pattern Tag:\*\*\s*(.*)", block)
        if m:
            trade["tags"] = [
                t.strip() for t in m.group(1).split("#") if t.strip()
            ]

        if "id" in trade:
            trades.append(trade)

    return trades


def compute_stats(trades: list[dict]) -> dict:
    """Compute aggregate performance statistics from parsed trades."""
    if not trades:
        return {
            "total_trades": 0,
            "win_rate": 0.0,
            "avg_pnl": 0.0,
            "cumulative_pnl": 0.0,
            "best_strategy": "N/A",
            "worst_pattern": "N/A",
            "high_conf_win_rate": "N/A",
            "daily_stats": [],
        }

    total = len(trades)
    wins = sum(1 for t in trades if t.get("outcome") in ("WIN", "PROFIT"))
    win_rate = (wins / total * 100) if total > 0 else 0.0

    pnls = [t.get("pnl", 0) for t in trades]
    cumulative_pnl = sum(pnls)
    avg_pnl = cumulative_pnl / total if total > 0 else 0.0

    # Best strategy by total P&L
    strategy_pnl = defaultdict(float)
    for t in trades:
        strategy_pnl[t.get("strategy", "UNKNOWN")] += t.get("pnl", 0)
    best_strategy = max(strategy_pnl, key=strategy_pnl.get) if strategy_pnl else "N/A"

    # Worst losing pattern tag
    tag_pnl = defaultdict(float)
    for t in trades:
        for tag in t.get("tags", []):
            tag_pnl[tag] += t.get("pnl", 0)
    worst_pattern = min(tag_pnl, key=tag_pnl.get) if tag_pnl else "N/A"

    # High-confidence win rate (confidence >= 70%)
    high_conf = [t for t in trades if t.get("confidence", 0) >= 70]
    if high_conf:
        hc_wins = sum(1 for t in high_conf if t.get("outcome") in ("WIN", "PROFIT"))
        high_conf_win_rate = f"{hc_wins / len(high_conf) * 100:.1f}%"
    else:
        high_conf_win_rate = "N/A"

    # Daily stats
    daily = defaultdict(lambda: {"trades": 0, "wins": 0, "losses": 0, "pnl": 0.0})
    for t in trades:
        d = t.get("date", "unknown")
        daily[d]["trades"] += 1
        daily[d]["pnl"] += t.get("pnl", 0)
        if t.get("outcome") in ("WIN", "PROFIT"):
            daily[d]["wins"] += 1
        elif t.get("outcome") in ("LOSS",):
            daily[d]["losses"] += 1

    # Build daily rows sorted by date
    cum = 0.0
    daily_stats = []
    for date_key in sorted(daily.keys()):
        info = daily[date_key]
        cum += info["pnl"]
        daily_stats.append(
            {
                "date": date_key,
                "trades": info["trades"],
                "wins": info["wins"],
                "losses": info["losses"],
                "daily_pnl": info["pnl"],
                "cumulative_pnl": cum,
            }
        )

    return {
        "total_trades": total,
        "win_rate": win_rate,
        "avg_pnl": avg_pnl,
        "cumulative_pnl": cumulative_pnl,
        "best_strategy": best_strategy,
        "worst_pattern": worst_pattern,
        "high_conf_win_rate": high_conf_win_rate,
        "daily_stats": daily_stats,
    }


def update_performance_summary() -> dict:
    """
    Parse all trades, compute stats, and rewrite performance_summary.md.

    Returns:
        The computed stats dict.
    """
    JOURNAL_DIR.mkdir(parents=True, exist_ok=True)
    trades = _parse_trades()
    stats = compute_stats(trades)

    # Build daily log rows
    daily_rows = ""
    for d in stats["daily_stats"]:
        daily_rows += (
            f"| {d['date']} | {d['trades']} | {d['wins']} | {d['losses']} "
            f"| ₹{d['daily_pnl']:.2f} | ₹{d['cumulative_pnl']:.2f} |\n"
        )

    summary = f"""# Performance Summary — Options Trading Bot

> Auto-updated daily with aggregated stats and Claude confidence calibration.
> Last updated: {datetime.now().strftime("%Y-%m-%d %H:%M:%S")} IST

---

## Lifetime Stats

| Metric | Value |
|---|---|
| Total Trades | {stats['total_trades']} |
| Win Rate | {stats['win_rate']:.1f}% |
| Avg P&L per Trade | ₹{stats['avg_pnl']:.2f} |
| Cumulative P&L | ₹{stats['cumulative_pnl']:.2f} |
| Best Strategy | {stats['best_strategy']} |
| Worst Pattern | {stats['worst_pattern']} |
| High-Confidence Win Rate | {stats['high_conf_win_rate']} |

---

## Daily Log

| Date | Trades | Wins | Losses | Daily P&L | Cumulative P&L |
|---|---|---|---|---|---|
{daily_rows}
---
"""

    SUMMARY_FILE.write_text(summary, encoding="utf-8")
    logger.info(
        "Performance summary updated: %d trades, %.1f%% win rate, ₹%.2f cumulative",
        stats["total_trades"],
        stats["win_rate"],
        stats["cumulative_pnl"],
    )
    return stats
