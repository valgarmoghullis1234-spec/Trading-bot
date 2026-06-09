"""
Options Trading Bot — Entry Point

Starts the trading agent and web dashboard together.
Usage:
    python main.py              # Full mode: agent + dashboard
    python main.py --dashboard  # Dashboard only (no trading)
    python main.py --paper      # Paper trading mode (log signals, no real orders)
"""

import argparse
import logging
import signal
import sys
import threading
import time
from pathlib import Path

# Ensure project root is on path
sys.path.insert(0, str(Path(__file__).parent))

from config import (
    DASHBOARD_HOST,
    DASHBOARD_PORT,
    AGENT_LOG,
    LOG_DIR,
    PAPER_TRADING_BALANCE,
    activate_profile,
    get_active_profile,
)


class _TeeStream:
    """Writes to both the original stream and a log file simultaneously."""
    def __init__(self, original, log_file):
        self._orig = original
        self._log = log_file

    def write(self, data):
        self._orig.write(data)
        self._log.write(data)
        self._log.flush()

    def flush(self):
        self._orig.flush()
        self._log.flush()

    def __getattr__(self, name):
        return getattr(self._orig, name)


def setup_logging():
    """Configure root and module loggers, and tee all stdout/stderr to a session log."""
    import io
    from datetime import datetime

    LOG_DIR.mkdir(exist_ok=True)

    # Per-run session log: logs/session_YYYYMMDD_HHMMSS.log
    session_log_path = LOG_DIR / f"session_{datetime.now().strftime('%Y%m%d_%H%M%S')}.log"
    session_log_file = open(session_log_path, "w", encoding="utf-8", errors="replace", buffering=1)

    # Tee stdout and stderr so every print() and traceback is captured too
    if hasattr(sys.stdout, 'buffer'):
        sys.stdout = _TeeStream(
            io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', errors='replace'),
            session_log_file,
        )
        sys.stderr = _TeeStream(
            io.TextIOWrapper(sys.stderr.buffer, encoding='utf-8', errors='replace'),
            session_log_file,
        )
    else:
        sys.stdout = _TeeStream(sys.stdout, session_log_file)
        sys.stderr = _TeeStream(sys.stderr, session_log_file)

    root = logging.getLogger()
    root.setLevel(logging.INFO)

    # Clear any existing handlers to avoid duplicate log lines
    root.handlers.clear()

    # Suppress noisy werkzeug access logs (GET /api/live every 3s)
    logging.getLogger("werkzeug").setLevel(logging.WARNING)

    console = logging.StreamHandler(sys.stdout)
    console.setLevel(logging.INFO)
    console.setFormatter(logging.Formatter(
        "%(asctime)s | %(name)-20s | %(levelname)-7s | %(message)s",
        datefmt="%H:%M:%S",
    ))
    root.addHandler(console)

    # agent.log — persistent rolling log (appended across runs)
    file_handler = logging.FileHandler(str(AGENT_LOG), encoding='utf-8')
    file_handler.setLevel(logging.DEBUG)
    file_handler.setFormatter(logging.Formatter(
        "%(asctime)s | %(name)s | %(levelname)s | %(message)s"
    ))
    root.addHandler(file_handler)

    logging.getLogger("main").info("Session log: %s", session_log_path)


def start_dashboard(agent=None):
    """Start the Flask dashboard in a background thread."""
    from dashboard.app import app, socketio

    # Store agent reference so /api/live can read from it directly
    if agent:
        app.config["TRADING_AGENT"] = agent

    # Square-off is handled directly in /api/squareoff route
    # via app.config["TRADING_AGENT"] — no socket relay needed

    def run():
        socketio.run(
            app,
            host=DASHBOARD_HOST,
            port=DASHBOARD_PORT,
            debug=False,
            use_reloader=False,
            allow_unsafe_werkzeug=True,
        )

    thread = threading.Thread(target=run, daemon=True, name="dashboard")
    thread.start()
    logging.getLogger("main").info(
        "Dashboard running at http://localhost:%d", DASHBOARD_PORT
    )
    return thread


def start_agent(fyers_client, paper_mode=False, use_v2=False):
    """Initialize and start the trading agent."""
    import config  # access module-level values AFTER activate_profile()

    if use_v2:
        from agent.confluence_trading_bot_v2 import ConfluenceTradingAgent, DashboardCompatibilityWrapper
        from data.market_data import MarketData
        agent = ConfluenceTradingAgent({'paper_trading': paper_mode, 'paper_trading_balance': config.PAPER_TRADING_BALANCE})
        agent.market_data = MarketData(fyers_client)
        agent = DashboardCompatibilityWrapper(agent)
    else:
        from agent.trading_agent import TradingAgent
        agent = TradingAgent(fyers_client)

    if paper_mode:
        # In paper mode, disable actual order placement and use simulated balance
        balance = config.PAPER_TRADING_BALANCE
        logging.getLogger("main").info(
            "PAPER TRADING MODE — no real orders, simulated balance: %.0f", balance
        )
        agent.order_manager._paper_mode = True
        agent.tracker.set_daily_balance(balance)
        agent._paper_mode = True

    return agent


def run_dashboard_integration(agent):
    """Wire the trading agent to push updates to the dashboard."""
    from dashboard.app import (
        push_market_update,
        push_agent_status,
        push_log,
        push_trade_event,
        push_signal_event,
        push_positions,
        set_paper_mode,
    )
    from core.boundary_enforcer import TradingPhase

    # Wire agent's dashboard push callbacks
    agent._dashboard_push_signal = push_signal_event
    agent._dashboard_push_trade = push_trade_event
    agent._dashboard_push_log = push_log
    set_paper_mode(agent._paper_mode)

    def dashboard_updater():
        """Background thread that pushes cached agent state to dashboard every 5 seconds."""
        bridge_logger = logging.getLogger("dashboard_bridge")
        bridge_logger.info("Dashboard bridge thread started")
        tick = 0
        while True:
            try:
                # Push agent status
                phase = agent.order_manager.enforcer.get_trading_phase()
                status_map = {
                    TradingPhase.PRE_MARKET: "STANDBY",
                    TradingPhase.STANDBY: "OBSERVING",
                    TradingPhase.ACTIVE_TRADING: "ACTIVE",
                    TradingPhase.EXIT_ONLY: "EXIT_ONLY",
                    TradingPhase.SQUAREOFF: "EXIT_ONLY",
                    TradingPhase.LOCKED: "LOCKED",
                }
                push_agent_status(status_map.get(phase, "STANDBY"))

                # ── REST refresh every 15 s (3 ticks × 5 s) ──────────────
                # Full REST refresh: index snapshot + SL/TARGET/entry fields.
                # Guards against zero-price responses overwriting good cache.
                if tick % 3 == 0:
                    try:
                        if agent.market_data:
                            snap = agent.market_data.get_market_snapshot()
                            if snap.get("nifty_spot", 0) > 0:
                                agent._last_snapshot.update(snap)
                                agent._update_live_positions()
                                # Subscribe any newly opened option symbols to WebSocket
                                # so subsequent ticks get real-time LTPs for free.
                                open_syms = agent.tracker.get_open_symbols()
                                if open_syms:
                                    agent.market_data.subscribe_symbols(open_syms)
                            else:
                                bridge_logger.warning(
                                    "Market snapshot returned zero prices — skipping update "
                                "(Fyers API may be rate-limiting or unavailable)"
                            )
                    except Exception as e:
                        bridge_logger.warning("Live refresh error: %s", e, exc_info=True)

                # ── WebSocket LTP patch — runs every tick (every 5 s) ─────
                # For every open position, overwrite the cached LTP/P&L with
                # the latest WebSocket tick (if one has arrived).  This makes
                # position LTPs update as fast as the WebSocket sends data
                # (~1 s) without making extra REST calls.
                if agent._live_positions and agent.market_data:
                    try:
                        for pos in agent._live_positions:
                            tid = pos.get("trade_id", "")
                            trade = agent.tracker.get_trade_by_id(tid)
                            if not trade:
                                continue
                            ws_tick = agent.market_data.get_ws_price(trade.symbol)
                            if not ws_tick:
                                bare = trade.symbol.split(":", 1)[1] if ":" in trade.symbol else trade.symbol
                                ws_tick = agent.market_data.get_ws_price(bare)
                            if ws_tick:
                                ltp = agent.market_data.best_price(ws_tick)
                                if ltp > 0:
                                    pos["ltp"] = round(ltp, 2)
                                    pos["pnl"] = round(trade.unrealized_pnl(ltp), 2)
                        # Second pass: update spread summary LTP and P&L from updated legs
                        for pos in agent._live_positions:
                            if not pos.get("is_spread_summary"):
                                continue
                            gid = pos.get("spread_group_id")
                            leg_positions = [p for p in agent._live_positions if p.get("spread_group_id") == gid and p.get("is_spread_leg")]
                            if not leg_positions:
                                continue
                            pos["pnl"] = round(sum(p.get("pnl", 0) for p in leg_positions), 2)
                            net_ltp_value = 0.0
                            total_qty = 0
                            for lp in leg_positions:
                                leg_trade = agent.tracker.get_trade_by_id(lp["trade_id"])
                                if leg_trade:
                                    leg_ltp = lp.get("ltp", leg_trade.entry_premium)
                                    net_ltp_value += leg_trade.side * leg_ltp * leg_trade.quantity
                                    total_qty = leg_trade.quantity
                            if total_qty > 0:
                                pos["ltp"] = round(abs(net_ltp_value) / total_qty, 2)
                    except Exception as e:
                        bridge_logger.debug("WS LTP patch error: %s", e)

                # Push index prices to dashboard
                snap = agent._last_snapshot
                if snap:
                    push_market_update(
                        nifty=snap.get("nifty_spot", 0),
                        banknifty=snap.get("banknifty_spot", 0),
                        vix=snap.get("india_vix", 0),
                        pcr=snap.get("pcr", 0),
                    )

                # Push live positions (LTPs already patched from WS above)
                positions = agent._live_positions or agent.tracker.get_open_positions_display()
                push_positions(positions)

            except Exception as e:
                bridge_logger.warning("Dashboard update error: %s", e)

            tick += 1
            time.sleep(5)

    thread = threading.Thread(target=dashboard_updater, daemon=True, name="dashboard-bridge")
    thread.start()
    return thread


def main():
    parser = argparse.ArgumentParser(description="Options Trading Bot — NSE Intraday")
    parser.add_argument("--dashboard", action="store_true", help="Run dashboard only")
    parser.add_argument("--paper", action="store_true", help="Paper trading mode")
    parser.add_argument("--v2", action="store_true", help="Use confluence bot v2 instead of original")
    args = parser.parse_args()

    # Activate config profile BEFORE any other module reads settings
    profile = "paper" if args.paper else "live"
    activate_profile(profile)

    setup_logging()
    logger = logging.getLogger("main")

    logger.info("=" * 60)
    logger.info("  OPTIONS TRADING BOT — Starting")
    logger.info("=" * 60)
    logger.info("Config profile: %s", profile.upper())
    if args.v2:
        logger.info("Agent: Confluence Bot v2")

    if args.dashboard:
        logger.info("Dashboard-only mode")
        start_dashboard()
        try:
            while True:
                time.sleep(1)
        except KeyboardInterrupt:
            logger.info("Shutting down dashboard")
            sys.exit(0)
        return

    # Full mode: authenticate and start everything
    from fyers_auth import get_authenticated_client

    logger.info("Authenticating with Fyers...")
    try:
        fyers_client = get_authenticated_client()
    except Exception as e:
        logger.error("Authentication failed: %s", e)
        logger.error("Run 'python fyers_auth.py' first to authenticate.")
        sys.exit(1)

    logger.info("Authentication successful")

    # Initialize agent
    agent = start_agent(fyers_client, paper_mode=args.paper, use_v2=args.v2)

    # Start dashboard
    start_dashboard(agent)

    # Wire dashboard updates
    run_dashboard_integration(agent)

    # Graceful shutdown
    def shutdown(signum, frame):
        logger.info("Shutdown signal received")
        agent.stop()
        logger.info("Agent stopped. Exiting.")
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    logger.info("Bot is live. Press Ctrl+C to stop.")
    logger.info("Dashboard: http://localhost:%d", DASHBOARD_PORT)

    # Start trading agent (blocking)
    try:
        agent.start()
        # Agent stopped (market closed/locked) — keep Flask dashboard alive until manual stop
        logger.info("Trading stopped for the day. Dashboard still live at http://localhost:%d — Ctrl+C to exit.", DASHBOARD_PORT)
        while True:
            time.sleep(60)
    except KeyboardInterrupt:
        shutdown(None, None)


if __name__ == "__main__":
    main()
