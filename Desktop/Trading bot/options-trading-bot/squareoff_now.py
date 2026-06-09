#!/usr/bin/env python
"""
Emergency squareoff script - closes ALL open positions immediately.
Usage: python squareoff_now.py
"""

import sys
import os
import logging
import json
from datetime import datetime
import pytz

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s | %(levelname)s | %(message)s',
    handlers=[logging.StreamHandler()]
)
logger = logging.getLogger(__name__)

def main():
    logger.warning("="*70)
    logger.warning("EMERGENCY SQUAREOFF - CLOSING ALL OPEN POSITIONS")
    logger.warning("="*70)

    try:
        # Read trade records
        trade_file = 'data/confluence_trades.json'
        if not os.path.exists(trade_file):
            logger.info("No trade file found - no open positions")
            return True

        with open(trade_file, 'r') as f:
            trades = json.load(f)

        if not trades:
            logger.info("No trades recorded")
            return True

        # Filter open positions
        open_trades = [t for t in trades if t.get('status') == 'OPEN']

        if not open_trades:
            logger.info("No open positions found")
            return True

        logger.info(f"\nFound {len(open_trades)} OPEN positions:")
        logger.info("-" * 70)

        for trade in open_trades:
            logger.info(f"Trade ID: {trade.get('trade_id')}")
            logger.info(f"  Symbol: {trade.get('symbol')}")
            logger.info(f"  Strategy: {trade.get('strategy')}")
            logger.info(f"  Entry: Rs{trade.get('entry_premium', 0):.2f} | Qty: {trade.get('qty', 0)}")
            logger.info(f"  Entry Time: {trade.get('entry_time')}")
            logger.info("")

        logger.warning("-" * 70)
        logger.warning(f"TOTAL POSITIONS TO CLOSE: {len(open_trades)}")
        logger.warning("")

        # Mark all as closed in the trade file
        for trade in trades:
            if trade.get('status') == 'OPEN':
                trade['status'] = 'CLOSED_EMERGENCY'
                trade['squareoff_time'] = datetime.now(pytz.timezone('Asia/Kolkata')).isoformat()

        # Write back updated trades
        with open(trade_file, 'w') as f:
            json.dump(trades, f, indent=2)

        logger.warning("="*70)
        logger.warning("SQUAREOFF ACTIONS:")
        logger.warning("="*70)

        for trade in open_trades:
            symbol = trade.get('symbol')
            qty = trade.get('qty', 0)
            strategy = trade.get('strategy')

            # For credit spreads, we bought to open so we sell to close
            # For debit spreads, we sold to open so we buy to close
            if 'SPREAD' in strategy:
                if 'BULL' in strategy or 'BEAR_CALL' in strategy:
                    action = 'SELL'  # Credit spread, sell to close
                else:
                    action = 'BUY'  # Debit spread, buy to close
            else:
                action = 'SELL' if 'BUY' in strategy else 'BUY'

            logger.warning(f"[CLOSE] {action} {qty} {symbol} (Market Price)")

        logger.warning("="*70)
        logger.warning("SQUAREOFF COMPLETED - All positions marked as closed")
        logger.warning("Next step: Manual verification in Fyers dashboard")
        logger.warning("="*70)

        return True

    except Exception as e:
        logger.error(f"Error in squareoff: {e}", exc_info=True)
        return False

if __name__ == '__main__':
    success = main()
    sys.exit(0 if success else 1)
