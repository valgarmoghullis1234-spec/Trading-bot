"""
Flask + Flask-SocketIO Web Dashboard for Options Trading Bot.
Serves at localhost:5000. Provides real-time WebSocket updates
for market data, trades, signals, and logs.
"""

import json
import threading
import time
from datetime import datetime
from pathlib import Path
from flask import Flask, render_template, jsonify, request
from flask_socketio import SocketIO

app = Flask(__name__)
app.config["SECRET_KEY"] = "options-trading-bot-secret"
app.config["TEMPLATES_AUTO_RELOAD"] = True
app.config["SEND_FILE_MAX_AGE_DEFAULT"] = 0
app.jinja_env.auto_reload = True
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

# ---------------------------------------------------------------------------
# In-memory state (populated by the trading agent via push_* helpers)
# ---------------------------------------------------------------------------
_state = {
    "market": {
        "nifty": 0.0,
        "banknifty": 0.0,
        "vix": 0.0,
        "pcr": 0.0,
        "timestamp": "",
    },
    "agent_status": "STANDBY",  # STANDBY | OBSERVING | ACTIVE | EXIT_ONLY | LOCKED
    "positions": [],             # list of open position dicts
    "last_signal": None,         # last Claude signal dict
    "trades_today": [],          # list of completed trade dicts
    "cumulative_pnl": [],        # list of {"time": str, "pnl": float}
    "logs": [],                  # last 100 log lines
    "journal_entries": [],       # list of {"date","strategy","outcome","markdown"}
    "paper_mode": False,
}
_lock = threading.Lock()

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _build_journal_from_tracker(agent):
    """
    Build journal entries from ALL trade JSON files on disk (not just today's).
    This ensures journal entries persist across bot restarts and across days.
    Falls back to current tracker's closed trades if file reading fails.
    """
    try:
        from config import TRADES_DIR
        entries = []
        trade_files = sorted(Path(TRADES_DIR).glob("trades_*.json"))

        for trade_file in trade_files:
            try:
                data = json.loads(trade_file.read_text(encoding="utf-8"))
            except Exception:
                continue

            for td in data:
                # Only include closed trades
                if td.get("is_open", True):
                    continue

                pnl = td.get("pnl", 0)
                pnl_pct = td.get("pnl_pct", 0)
                pnl_sign = "+" if pnl >= 0 else ""
                confidence = td.get("confidence", 0)
                conf_pct = round(confidence * 100) if confidence and confidence <= 1 else round(confidence or 0)
                entry_prem = td.get("entry_premium", 0)
                exit_prem = td.get("exit_premium", 0) or 0

                md = (
                    f"**{td.get('instrument', '')} {td.get('strategy', '')}** | "
                    f"Strike: {td.get('strike', '')} | "
                    f"Entry: {entry_prem:.2f} → Exit: {exit_prem:.2f}\n\n"
                    f"P&L: {pnl_sign}{pnl:.2f} ({pnl_sign}{pnl_pct:.1f}%) | "
                    f"Confidence: {conf_pct}%\n\n"
                    f"**Reasoning:** {td.get('reasoning', 'N/A')}"
                )
                entries.append({
                    "date": td.get("entry_time", "N/A")[:16] if td.get("entry_time") else "N/A",
                    "strategy": td.get("strategy", ""),
                    "outcome": td.get("outcome", "PROFIT" if pnl >= 0 else "LOSS"),
                    "markdown": md,
                })

        return entries
    except Exception:
        return []


def _build_trades_from_tracker(agent):
    """Build trades list with spread breakdown.

    For multi-leg spreads: shows summary row + individual leg rows.
    For standalone trades: shows single row.
    """
    try:
        raw_closed = list(agent.tracker.get_closed_trades())
        raw_open = list(agent.tracker.get_open_trades())

        # Group trades by spread_group_id (None = standalone)
        from collections import OrderedDict
        groups: OrderedDict[str, list] = OrderedDict()
        for t in raw_closed + raw_open:
            key = getattr(t, "spread_group_id", None) or t.trade_id
            groups.setdefault(key, []).append(t)

        all_trades = []
        for _key, legs in groups.items():
            if len(legs) == 1:
                # Standalone trade — no grouping needed
                t = legs[0]
                is_open = getattr(t, "is_open", False)
                all_trades.append({
                    "trade_no": t.trade_id,
                    "timestamp": t.entry_time.strftime("%Y-%m-%d %H:%M:%S") if getattr(t, "entry_time", None) else "",
                    "strategy": t.strategy,
                    "instrument": t.instrument,
                    "strike": t.strike,
                    "expiry": t.expiry,
                    "entry": round(t.entry_premium, 2),
                    "exit": round(t.exit_premium or 0, 2) if not is_open else 0,
                    "gross_pnl": round(t.gross_pnl, 2) if not is_open else 0,
                    "charges": round(t.transaction_charges(), 2),
                    "pnl": round(t.pnl, 2) if not is_open else 0,
                    "outcome": "OPEN" if is_open else t.outcome,
                    "confidence": round(t.confidence * 100),
                    "is_spread": False,
                    "spread_group_id": None,
                })
            else:
                # Multi-leg spread — show summary + individual legs
                first = legs[0]
                spread_id = getattr(first, "spread_group_id", None) or first.trade_id
                is_open = any(getattr(t, "is_open", False) for t in legs)
                strikes = "/".join(str(t.strike) for t in legs)
                net_pnl = sum(t.pnl for t in legs) if not is_open else 0

                # Show net credit/debit as entry
                sell_legs = [t for t in legs if t.side == -1]
                buy_legs = [t for t in legs if t.side == 1]
                net_entry = round(
                    sum(t.entry_premium for t in sell_legs)
                    - sum(t.entry_premium for t in buy_legs), 2
                )
                net_exit = 0
                if not is_open:
                    net_exit = round(
                        sum(t.exit_premium or 0 for t in sell_legs)
                        - sum(t.exit_premium or 0 for t in buy_legs), 2
                    )

                outcome = "OPEN" if is_open else ("PROFIT" if net_pnl >= 0 else "LOSS")
                net_gross = sum(t.gross_pnl for t in legs) if not is_open else 0
                net_charges = round(sum(t.transaction_charges() for t in legs), 2)

                # Add SUMMARY row
                all_trades.append({
                    "trade_no": first.trade_id,
                    "timestamp": first.entry_time.strftime("%Y-%m-%d %H:%M:%S") if getattr(first, "entry_time", None) else "",
                    "strategy": first.strategy,
                    "instrument": first.instrument,
                    "strike": strikes,
                    "expiry": first.expiry,
                    "entry": net_entry,
                    "exit": net_exit,
                    "gross_pnl": round(net_gross, 2),
                    "charges": net_charges,
                    "pnl": round(net_pnl, 2),
                    "outcome": outcome,
                    "confidence": round(first.confidence * 100),
                    "is_spread": True,
                    "is_spread_summary": True,
                    "spread_group_id": spread_id,
                    "leg_count": len(legs),
                })

                # Add individual LEG rows
                for i, leg in enumerate(legs, 1):
                    all_trades.append({
                        "trade_no": f"{first.trade_id}_L{i}",
                        "timestamp": leg.entry_time.strftime("%Y-%m-%d %H:%M:%S") if getattr(leg, "entry_time", None) else "",
                        "strategy": f"{'SELL' if leg.side == -1 else 'BUY'} {leg.strike}",
                        "instrument": leg.instrument,
                        "strike": leg.strike,
                        "expiry": leg.expiry,
                        "entry": round(leg.entry_premium, 2),
                        "exit": round(leg.exit_premium or 0, 2) if not getattr(leg, "is_open", False) else 0,
                        "gross_pnl": round(leg.gross_pnl, 2) if not getattr(leg, "is_open", False) else 0,
                        "charges": round(leg.transaction_charges(), 2),
                        "pnl": round(leg.pnl, 2) if not getattr(leg, "is_open", False) else 0,
                        "outcome": "OPEN" if getattr(leg, "is_open", False) else leg.outcome,
                        "confidence": round(leg.confidence * 100),
                        "is_spread": True,
                        "is_spread_leg": True,
                        "parent_trade_no": first.trade_id,
                        "spread_group_id": spread_id,
                    })
        return all_trades
    except Exception:
        return _state.get("trades_today", [])


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/state")
def get_state():
    """Return full dashboard state as JSON (for initial page load)."""
    with _lock:
        return jsonify(_state)


@app.route("/api/live")
def get_live():
    """Return live data directly from the agent (bypasses _state)."""
    agent = app.config.get("TRADING_AGENT")
    if not agent:
        return jsonify({"error": "no agent"})

    from core.boundary_enforcer import TradingPhase
    phase = agent.order_manager.enforcer.get_trading_phase()
    status_map = {
        TradingPhase.PRE_MARKET: "STANDBY",
        TradingPhase.STANDBY: "OBSERVING",
        TradingPhase.ACTIVE_TRADING: "ACTIVE",
        TradingPhase.EXIT_ONLY: "EXIT_ONLY",
        TradingPhase.SQUAREOFF: "EXIT_ONLY",
        TradingPhase.LOCKED: "LOCKED",
    }

    snap = getattr(agent, "_last_snapshot", {})

    # Get cached live positions (updated by dashboard bridge every 15s)
    positions = getattr(agent, '_live_positions', None)
    if positions is None:
        try:
            positions = agent.tracker.get_open_positions_display()
        except Exception:
            positions = []

    trades_today = _build_trades_from_tracker(agent)

    # Build cumulative P&L from closed trades (survives page refresh)
    cum_pnl = _state.get("cumulative_pnl", [])
    if not cum_pnl:
        running = 0.0
        for t in trades_today:
            if t.get("outcome") not in ("OPEN", None):
                running += t.get("pnl", 0)
                cum_pnl.append({
                    "time": t.get("trade_no", ""),
                    "pnl": round(running, 2),
                })

    trading_paused = getattr(agent, "_trading_paused", False)

    return jsonify({
        "trading_paused": trading_paused,
        "market": {
            "nifty": round(snap.get("nifty_spot", 0), 2),
            "banknifty": round(snap.get("banknifty_spot", 0), 2),
            "vix": round(snap.get("india_vix", 0), 2),
            "pcr": round(snap.get("pcr", 0), 3),
            "nifty_chp": round(snap.get("nifty_chp", 0), 2),
            "banknifty_chp": round(snap.get("banknifty_chp", 0), 2),
            "vix_chp": round(snap.get("vix_chp", 0), 2),
            "nifty_ch": round(snap.get("nifty_ch", 0), 2),
            "banknifty_ch": round(snap.get("banknifty_ch", 0), 2),
            "vix_ch": round(snap.get("vix_ch", 0), 2),
            "timestamp": snap.get("timestamp", ""),
        },
        "agent_status": status_map.get(phase, "STANDBY"),
        "positions": positions,
        "paper_mode": getattr(agent, "_paper_mode", False),
        "starting_balance": (
            getattr(agent.tracker, "daily_starting_balance", 0)
            or getattr(agent, "starting_balance", 0)
            or 50000
        ),
        "last_signal": _state.get("last_signal"),
        "trades_today": trades_today,
        "cumulative_pnl": cum_pnl,
        "logs": _state.get("logs", []),
        # Prefer in-memory entries (which include rich post-trade analysis
        # markdown pushed by the agent), but fall back to a freshly-built
        # list from the tracker so the panel is never empty when closed
        # trades exist on disk.
        "journal_entries": (
            _state.get("journal_entries")
            or _build_journal_from_tracker(agent)
        ),
    })


@app.route("/api/squareoff", methods=["POST"])
def square_off_all():
    """
    Emergency square-off endpoint.
    Expects JSON body: {"confirm": true}
    """
    data = request.get_json(silent=True) or {}
    if not data.get("confirm"):
        return jsonify({"status": "error", "message": "Confirmation required"}), 400

    push_log("ORDER", "EMERGENCY SQUARE OFF ALL triggered from dashboard")

    # Call exit_all_positions directly via the agent reference
    agent = app.config.get("TRADING_AGENT")
    closed_count = 0
    if agent:
        try:
            results = agent.order_manager.exit_all_positions("EMERGENCY")
            closed_count = len(results)
            push_log("ORDER", f"Emergency square-off complete: {closed_count} positions closed")
        except Exception as e:
            push_log("ERROR", f"Square-off failed: {e}")
            return jsonify({"status": "error", "message": f"Square-off failed: {e}"}), 500
    else:
        push_log("ERROR", "No trading agent available for square-off")
        return jsonify({"status": "error", "message": "Trading agent not available"}), 503

    with _lock:
        _state["agent_status"] = "LOCKED"
        _state["positions"] = []

    socketio.emit("status_update", {"status": "LOCKED"})

    return jsonify({
        "status": "ok",
        "message": f"Square off complete — {closed_count} positions closed",
    })


@app.route("/api/trading/pause", methods=["POST"])
def pause_trading():
    """Pause new trade entries — existing positions still monitored for SL/TP."""
    agent = app.config.get("TRADING_AGENT")
    if not agent:
        return jsonify({"status": "error", "message": "Trading agent not available"}), 503
    agent.pause_trading()
    push_log("ORDER", "⏸ Trading paused by user from dashboard")
    return jsonify({"status": "ok", "trading_paused": True})


@app.route("/api/trading/resume", methods=["POST"])
def resume_trading():
    """Resume new trade entries."""
    agent = app.config.get("TRADING_AGENT")
    if not agent:
        return jsonify({"status": "error", "message": "Trading agent not available"}), 503
    agent.resume_trading()
    push_log("ORDER", "▶ Trading resumed by user from dashboard")
    return jsonify({"status": "ok", "trading_paused": False})


@app.route("/api/close-position", methods=["POST"])
def close_position():
    """
    Close a position or entire spread.
    Expects JSON body: either {"trade_id": "id"} or {"spread_group_id": "id"}
    """
    data = request.get_json(silent=True) or {}
    trade_id = data.get("trade_id")
    spread_group_id = data.get("spread_group_id")

    if not trade_id and not spread_group_id:
        return jsonify({"status": "error", "message": "trade_id or spread_group_id required"}), 400

    agent = app.config.get("TRADING_AGENT")
    if not agent:
        push_log("ERROR", "No trading agent available for close-position")
        return jsonify({"status": "error", "message": "Trading agent not available"}), 503

    try:
        if spread_group_id:
            # Close entire spread
            push_log("ORDER", f"Close spread requested for spread_group_id: {spread_group_id}")

            with _lock:
                positions = _state.get("positions", [])
                spread_positions = [p for p in positions if p.get("spread_group_id") == spread_group_id]

                if not spread_positions:
                    return jsonify({"status": "error", "message": f"Spread {spread_group_id} not found"}), 404

            # Close all legs of the spread
            closed_count = 0
            for pos in spread_positions:
                result = agent.order_manager.place_exit_order(pos.get("trade_id"), "MANUAL_CLOSE")
                if result:
                    closed_count += 1

            if closed_count > 0:
                push_log("ORDER", f"Spread {spread_group_id} closed successfully ({closed_count} legs)")
                return jsonify({
                    "status": "ok",
                    "message": f"Spread closed ({closed_count} legs)",
                })
            else:
                push_log("ERROR", f"Failed to close spread {spread_group_id}")
                return jsonify({"status": "error", "message": "Failed to close spread"}), 500

        else:
            # Close single position
            push_log("ORDER", f"Close position requested for trade_id: {trade_id}")

            with _lock:
                positions = _state.get("positions", [])
                position = next((p for p in positions if p.get("trade_id") == trade_id), None)

                if not position:
                    return jsonify({"status": "error", "message": f"Position {trade_id} not found"}), 404

            # Close the specific position via order_manager.place_exit_order
            result = agent.order_manager.place_exit_order(trade_id, "MANUAL_CLOSE")

            if result:
                push_log("ORDER", f"Position {trade_id} closed successfully")
                return jsonify({
                    "status": "ok",
                    "message": f"Position {trade_id} closed",
                })
            else:
                push_log("ERROR", f"Failed to close position {trade_id}")
                return jsonify({"status": "error", "message": f"Failed to close position"}), 500

    except Exception as e:
        push_log("ERROR", f"Failed to close position: {e}")
        return jsonify({"status": "error", "message": f"Failed to close: {e}"}), 500


# ---------------------------------------------------------------------------
# Push helpers  (called by the trading agent from any thread)
# ---------------------------------------------------------------------------

def push_market_update(nifty=0.0, banknifty=0.0, vix=0.0, pcr=0.0):
    """Push a market snapshot to all connected clients."""
    ts = datetime.now().strftime("%H:%M:%S")
    payload = {
        "nifty": round(nifty, 2),
        "banknifty": round(banknifty, 2),
        "vix": round(vix, 2),
        "pcr": round(pcr, 3),
        "timestamp": ts,
    }
    with _lock:
        _state["market"] = payload
    socketio.emit("market_update", payload)


def push_trade_event(trade: dict):
    """
    Push a completed trade. Expected keys:
    trade_no, strategy, instrument, strike, entry, exit, pnl,
    outcome (WIN/LOSS/BE), confidence
    """
    with _lock:
        _state["trades_today"].append(trade)
        # Update cumulative P&L series
        prev = _state["cumulative_pnl"][-1]["pnl"] if _state["cumulative_pnl"] else 0.0
        _state["cumulative_pnl"].append({
            "time": datetime.now().strftime("%H:%M:%S"),
            "pnl": round(prev + trade.get("pnl", 0), 2),
        })
    socketio.emit("trade_event", trade)


def push_signal_event(signal: dict):
    """
    Push a Claude signal. Expected keys:
    action, instrument, strike, confidence, reasoning, timestamp
    """
    with _lock:
        _state["last_signal"] = signal
    socketio.emit("signal_event", signal)


def push_positions(positions: list):
    """Replace current open positions list."""
    with _lock:
        _state["positions"] = positions
    socketio.emit("positions_update", positions)


def push_agent_status(status: str):
    """Update agent status badge."""
    with _lock:
        _state["agent_status"] = status
    socketio.emit("status_update", {"status": status})


def push_log(level: str, message: str):
    """
    Push a log line. level = INFO | SIGNAL | ORDER | REJECTION | ERROR
    """
    entry = {
        "level": level,
        "message": message,
        "timestamp": datetime.now().strftime("%H:%M:%S"),
    }
    with _lock:
        _state["logs"].append(entry)
        if len(_state["logs"]) > 100:
            _state["logs"] = _state["logs"][-100:]
    socketio.emit("log_event", entry)


def set_paper_mode(enabled: bool):
    """Set paper mode flag for dashboard display."""
    with _lock:
        _state["paper_mode"] = enabled


def push_journal_entry(entry: dict):
    """
    Push a journal entry. Expected keys:
    date, strategy, outcome, markdown
    """
    with _lock:
        _state["journal_entries"].append(entry)
    socketio.emit("journal_event", entry)


# ---------------------------------------------------------------------------
# Background market ticker (demo / heartbeat — replace with real feed)
# ---------------------------------------------------------------------------

def _market_heartbeat():
    """Emit market_update every 5 seconds with latest cached data."""
    while True:
        time.sleep(5)
        with _lock:
            payload = dict(_state["market"])
        payload["timestamp"] = datetime.now().strftime("%H:%M:%S")
        socketio.emit("market_update", payload)


# ---------------------------------------------------------------------------
# Socket.IO event handlers
# ---------------------------------------------------------------------------

@socketio.on("connect")
def handle_connect():
    """Send full state to newly connected client."""
    with _lock:
        socketio.emit("init_state", _state)


@socketio.on("request_state")
def handle_request_state():
    with _lock:
        socketio.emit("init_state", _state)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------

def run_dashboard(host="0.0.0.0", port=5000, debug=False):
    """Start the dashboard server (blocking)."""
    t = threading.Thread(target=_market_heartbeat, daemon=True)
    t.start()
    socketio.run(app, host=host, port=port, debug=debug, allow_unsafe_werkzeug=True)


if __name__ == "__main__":
    run_dashboard(debug=True)
