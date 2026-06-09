#!/bin/bash
# Quick Start Script for Confluence Bot v2.0
#
# Usage:
#   ./START_CONFLUENCE_BOT.sh          # Start confluence bot only
#   ./START_CONFLUENCE_BOT.sh original  # Start original bot only
#   ./START_CONFLUENCE_BOT.sh compare   # Compare both bots

set -e

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║  CONFLUENCE TRADING BOT v2.0 - Quick Start                ║${NC}"
echo -e "${BLUE}║  A/B Testing Framework Against Original Bot               ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Check if Python is available
if ! command -v python3 &> /dev/null; then
    echo -e "${YELLOW}⚠ Python3 not found. Please install Python 3.8+${NC}"
    exit 1
fi

# Get current date
CURRENT_DATE=$(date +"%Y-%m-%d")
echo -e "${GREEN}📅 Current Date: $CURRENT_DATE${NC}"
echo ""

# Check what to run
RUN_MODE="${1:-confluence}"

case $RUN_MODE in
    confluence)
        echo -e "${GREEN}🤖 Starting CONFLUENCE BOT v2.0 (Standalone)${NC}"
        echo -e "${YELLOW}   This bot runs independently without touching the original bot${NC}"
        echo ""
        echo -e "${BLUE}Features:${NC}"
        echo "  ✓ Multi-timeframe confluence scoring (0-100)"
        echo "  ✓ ATR-based adaptive stops"
        echo "  ✓ Expiry day protection (no long options)"
        echo "  ✓ RRR >= 1:3 enforcement"
        echo "  ✓ Volume & OBV confirmation"
        echo ""
        echo -e "${YELLOW}Expected Improvements:${NC}"
        echo "  Win Rate:     41% → 55-60%"
        echo "  Trades/Day:   29  → 5-7"
        echo "  RRR:          0.89:1 → 1:3+"
        echo "  April 21 Loss: ₹16,935 → ₹4,665"
        echo ""
        echo -e "${GREEN}Starting bot...${NC}"
        python3 agent/confluence_trading_bot_v2.py
        ;;

    original)
        echo -e "${GREEN}🤖 Starting ORIGINAL BOT${NC}"
        echo -e "${YELLOW}   Running the original trading agent${NC}"
        echo ""
        python3 -m agent.trading_agent
        ;;

    compare)
        echo -e "${GREEN}📊 Comparing Both Bots${NC}"
        echo ""
        if [ -z "$2" ]; then
            echo -e "${YELLOW}   Comparing results for: $CURRENT_DATE${NC}"
            python3 run_both_bots.py --compare --date "$CURRENT_DATE"
        else
            echo -e "${YELLOW}   Comparing results for: $2${NC}"
            python3 run_both_bots.py --compare --date "$2"
        fi
        ;;

    alternate)
        DAYS="${2:-5}"
        echo -e "${GREEN}📊 A/B Testing Mode - Alternate Days${NC}"
        echo -e "${YELLOW}   Original bot on odd days, Confluence bot on even days${NC}"
        echo -e "${YELLOW}   Duration: $DAYS days${NC}"
        echo ""
        python3 run_both_bots.py --mode alternate --days "$DAYS"
        ;;

    help|--help|-h)
        echo -e "${BLUE}Usage:${NC}"
        echo "  $0 [command] [args]"
        echo ""
        echo -e "${BLUE}Commands:${NC}"
        echo "  confluence          Start Confluence Bot v2 (default)"
        echo "  original            Start Original Bot"
        echo "  compare [date]      Compare results (default: today)"
        echo "  alternate [days]    Run alternate days test (default: 5 days)"
        echo ""
        echo -e "${BLUE}Examples:${NC}"
        echo "  # Start confluence bot"
        echo "  $0 confluence"
        echo ""
        echo "  # Run A/B test for 10 days"
        echo "  $0 alternate 10"
        echo ""
        echo "  # Compare April 21 results"
        echo "  $0 compare 2026-04-21"
        echo ""
        ;;

    *)
        echo -e "${YELLOW}⚠ Unknown command: $RUN_MODE${NC}"
        echo "   Use '$0 help' for usage information"
        exit 1
        ;;
esac

echo ""
echo -e "${GREEN}✓ Done${NC}"
