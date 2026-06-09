#!/usr/bin/env python3
"""
A/B Testing Script - Run Original Bot vs Confluence Bot v2
===========================================================

This script allows you to run both trading bots in parallel or on alternate days,
comparing their performance metrics.

USAGE:
  python run_both_bots.py --mode alternate --days 5
  python run_both_bots.py --mode parallel
  python run_both_bots.py --compare

MODES:
  alternate: Run original bot on odd days, confluence bot on even days
  parallel:  Run both bots simultaneously (different threads)
  compare:   Compare historical results of both bots
"""

import argparse
import json
import logging
from datetime import datetime, timedelta
import os
import subprocess
import sys
from pathlib import Path
from typing import Dict, List

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(name)s | %(levelname)s | %(message)s'
)
logger = logging.getLogger(__name__)


class BotComparison:
    """Compare performance of both bots."""

    def __init__(self):
        self.original_trades_file = 'options-trading-bot/data/trades/trades_*.json'
        self.confluence_trades_file = 'options-trading-bot/data/confluence_trades.json'

    def calculate_metrics(self, trades: List[Dict]) -> Dict:
        """
        Calculate key metrics from trades.

        Returns:
            {
                'total_trades': int,
                'wins': int,
                'losses': int,
                'win_rate': float,
                'total_pnl': float,
                'avg_pnl': float,
                'best_trade': float,
                'worst_trade': float,
                'avg_confluence_score': float
            }
        """
        if not trades:
            return self._empty_metrics()

        wins = len([t for t in trades if t.get('pnl', 0) > 0])
        losses = len([t for t in trades if t.get('pnl', 0) < 0])
        total_pnl = sum(t.get('pnl', 0) for t in trades)
        pnls = [t.get('pnl', 0) for t in trades]

        avg_confluence = 0
        if any('confluence_score' in t for t in trades):
            confluence_scores = [t['confluence_score'] for t in trades if 'confluence_score' in t]
            avg_confluence = sum(confluence_scores) / len(confluence_scores) if confluence_scores else 0

        return {
            'total_trades': len(trades),
            'wins': wins,
            'losses': losses,
            'win_rate': (wins / len(trades) * 100) if trades else 0,
            'total_pnl': total_pnl,
            'avg_pnl': total_pnl / len(trades) if trades else 0,
            'best_trade': max(pnls) if pnls else 0,
            'worst_trade': min(pnls) if pnls else 0,
            'avg_confluence_score': avg_confluence
        }

    def _empty_metrics(self) -> Dict:
        return {
            'total_trades': 0,
            'wins': 0,
            'losses': 0,
            'win_rate': 0,
            'total_pnl': 0,
            'avg_pnl': 0,
            'best_trade': 0,
            'worst_trade': 0,
            'avg_confluence_score': 0
        }

    def load_trades(self, filepath: str) -> List[Dict]:
        """Load trades from JSON file."""
        try:
            with open(filepath, 'r') as f:
                return json.load(f)
        except FileNotFoundError:
            logger.warning(f"Trade file not found: {filepath}")
            return []

    def compare_bots(self, date_str: str = None) -> Dict:
        """
        Compare both bots performance.

        Args:
            date_str: Date to compare (YYYY-MM-DD), defaults to today

        Returns:
            Comparison metrics
        """
        if not date_str:
            date_str = datetime.now().strftime('%Y-%m-%d')

        logger.info(f"\n{'='*70}")
        logger.info(f"BOT COMPARISON REPORT - {date_str}")
        logger.info(f"{'='*70}\n")

        # Load original bot trades
        original_file = f'options-trading-bot/data/trades/trades_{date_str.replace("-", "-")}.json'
        original_trades = self.load_trades(original_file)
        original_metrics = self.calculate_metrics(original_trades)

        # Load confluence bot trades
        confluence_trades = self.load_trades(self.confluence_trades_file)
        # Filter by date
        confluence_trades_today = [
            t for t in confluence_trades
            if t.get('timestamp', '').startswith(date_str)
        ]
        confluence_metrics = self.calculate_metrics(confluence_trades_today)

        # Display comparison
        self._print_comparison(original_metrics, confluence_metrics)

        return {
            'date': date_str,
            'original_bot': original_metrics,
            'confluence_bot': confluence_metrics,
            'advantage': self._calculate_advantage(original_metrics, confluence_metrics)
        }

    def _print_comparison(self, original: Dict, confluence: Dict):
        """Pretty print comparison."""

        print(f"\n{'METRIC':<25} {'ORIGINAL BOT':<20} {'CONFLUENCE BOT':<20} {'ADVANTAGE':<15}")
        print("-" * 80)

        metrics = [
            ('Total Trades', 'total_trades'),
            ('Win Rate %', 'win_rate'),
            ('Total P&L', 'total_pnl'),
            ('Avg P&L/Trade', 'avg_pnl'),
            ('Best Trade', 'best_trade'),
            ('Worst Trade', 'worst_trade'),
        ]

        for label, key in metrics:
            orig_val = original[key]
            conf_val = confluence[key]

            if isinstance(orig_val, float):
                orig_str = f"₹{orig_val:,.0f}" if 'P&L' in label or 'Trade' in label else f"{orig_val:.1f}%"
                conf_str = f"₹{conf_val:,.0f}" if 'P&L' in label or 'Trade' in label else f"{conf_val:.1f}%"
            else:
                orig_str = str(orig_val)
                conf_str = str(conf_val)

            # Calculate advantage
            if 'P&L' in label or 'Avg' in label:
                advantage = "✓ Confluence" if conf_val > orig_val else "✗ Original"
            elif 'Rate' in label:
                advantage = "✓ Confluence" if conf_val > orig_val else "✗ Original"
            else:
                advantage = ""

            print(f"{label:<25} {orig_str:>19} {conf_str:>19} {advantage:>14}")

        print()

    def _calculate_advantage(self, original: Dict, confluence: Dict) -> Dict:
        """Calculate which bot performed better."""
        wins = 0

        if confluence['total_pnl'] > original['total_pnl']:
            wins += 1
        if confluence['win_rate'] > original['win_rate']:
            wins += 1
        if confluence['avg_pnl'] > original['avg_pnl']:
            wins += 1

        return {
            'wins': wins,
            'advantages': [
                'Higher Total P&L' if confluence['total_pnl'] > original['total_pnl'] else None,
                'Higher Win Rate' if confluence['win_rate'] > original['win_rate'] else None,
                'Better Avg P&L' if confluence['avg_pnl'] > original['avg_pnl'] else None
            ]
        }


class BotRunner:
    """Run bots in different modes."""

    def __init__(self):
        self.original_bot_file = 'options-trading-bot/agent/trading_agent.py'
        self.confluence_bot_file = 'options-trading-bot/agent/confluence_trading_bot_v2.py'

    def run_original_bot(self):
        """Run original trading bot."""
        logger.info("Starting ORIGINAL BOT...")
        try:
            subprocess.run(
                ['python', '-m', 'agent.trading_agent'],
                cwd='options-trading-bot'
            )
        except Exception as e:
            logger.error(f"Error running original bot: {e}")

    def run_confluence_bot(self):
        """Run confluence bot v2."""
        logger.info("Starting CONFLUENCE BOT v2...")
        try:
            subprocess.run(
                ['python', 'agent/confluence_trading_bot_v2.py'],
                cwd='options-trading-bot'
            )
        except Exception as e:
            logger.error(f"Error running confluence bot: {e}")

    def run_alternate_days(self, num_days: int = 5):
        """
        Run bots on alternate days.

        Day 1 (odd): Original Bot
        Day 2 (even): Confluence Bot
        Day 3 (odd): Original Bot
        etc.
        """
        logger.info(f"Running bots for {num_days} days (alternating)...")

        comparison = BotComparison()
        results = []

        for day in range(1, num_days + 1):
            date_today = datetime.now() - timedelta(days=num_days-day)
            date_str = date_today.strftime('%Y-%m-%d')

            if day % 2 == 1:  # Odd days
                logger.info(f"\nDay {day} ({date_str}): Running ORIGINAL BOT")
                self.run_original_bot()
            else:  # Even days
                logger.info(f"\nDay {day} ({date_str}): Running CONFLUENCE BOT")
                self.run_confluence_bot()

            # Compare at end of day
            comparison_result = comparison.compare_bots(date_str)
            results.append(comparison_result)

        # Summary
        self._print_summary(results)

    def run_parallel(self):
        """Run both bots simultaneously (not recommended without isolation)."""
        logger.info("Running both bots in PARALLEL...")
        logger.warning("⚠ Parallel mode may cause conflicts. Consider using alternate mode instead.")

        import threading

        thread1 = threading.Thread(target=self.run_original_bot, name="Original Bot")
        thread2 = threading.Thread(target=self.run_confluence_bot, name="Confluence Bot")

        thread1.start()
        thread2.start()

        thread1.join()
        thread2.join()

        logger.info("Both bots completed")

    def _print_summary(self, results: List[Dict]):
        """Print overall comparison summary."""
        logger.info(f"\n{'='*70}")
        logger.info(f"OVERALL SUMMARY - {len(results)} Days")
        logger.info(f"{'='*70}\n")

        original_total_pnl = sum(r['original_bot']['total_pnl'] for r in results)
        confluence_total_pnl = sum(r['confluence_bot']['total_pnl'] for r in results)

        original_avg_wr = sum(r['original_bot']['win_rate'] for r in results) / len(results)
        confluence_avg_wr = sum(r['confluence_bot']['win_rate'] for r in results) / len(results)

        logger.info(f"Original Bot:    ₹{original_total_pnl:,.0f} | {original_avg_wr:.1f}% WR")
        logger.info(f"Confluence Bot:  ₹{confluence_total_pnl:,.0f} | {confluence_avg_wr:.1f}% WR")
        logger.info(f"\nAdvantage: {'Confluence Bot ✓' if confluence_total_pnl > original_total_pnl else 'Original Bot'}")


# ===== MAIN =====

def main():
    parser = argparse.ArgumentParser(
        description='A/B Test Trading Bots',
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  python run_both_bots.py --mode alternate --days 5
  python run_both_bots.py --compare --date 2026-04-21
  python run_both_bots.py --confluence
        """
    )

    parser.add_argument(
        '--mode',
        choices=['alternate', 'parallel'],
        default='alternate',
        help='Run mode (default: alternate)'
    )

    parser.add_argument(
        '--days',
        type=int,
        default=5,
        help='Number of days to run (for alternate mode)'
    )

    parser.add_argument(
        '--compare',
        action='store_true',
        help='Compare results from both bots'
    )

    parser.add_argument(
        '--date',
        type=str,
        default=None,
        help='Date to compare (YYYY-MM-DD)'
    )

    parser.add_argument(
        '--original',
        action='store_true',
        help='Run only original bot'
    )

    parser.add_argument(
        '--confluence',
        action='store_true',
        help='Run only confluence bot'
    )

    args = parser.parse_args()

    runner = BotRunner()

    if args.compare:
        comp = BotComparison()
        comp.compare_bots(args.date)

    elif args.original:
        runner.run_original_bot()

    elif args.confluence:
        runner.run_confluence_bot()

    elif args.mode == 'alternate':
        runner.run_alternate_days(args.days)

    elif args.mode == 'parallel':
        runner.run_parallel()

    else:
        parser.print_help()


if __name__ == '__main__':
    main()
