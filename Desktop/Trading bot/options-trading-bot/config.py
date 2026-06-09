"""
Central configuration for the options trading bot.
All risk parameters, trading boundaries, and API settings.

Uses a profile system: PAPER vs LIVE. The active profile is set at runtime
via the --paper flag in main.py. When no flag is passed, LIVE profile is used.
"""

import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables
load_dotenv(override=True)

# ─── Project Paths ───────────────────────────────────────────────
BASE_DIR = Path(__file__).resolve().parent
JOURNAL_DIR = BASE_DIR / "journal"
LOG_DIR = BASE_DIR / "logs"
JOURNAL_DIR.mkdir(exist_ok=True)
LOG_DIR.mkdir(exist_ok=True)

# ─── Fyers API ───────────────────────────────────────────────────
FYERS_CLIENT_ID = os.getenv("FYERS_CLIENT_ID", "")
FYERS_SECRET_KEY = os.getenv("FYERS_SECRET_KEY", "")
FYERS_REDIRECT_URI = os.getenv("FYERS_REDIRECT_URI", "")

# ─── Anthropic API ───────────────────────────────────────────────
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY", "")
CLAUDE_MODEL = "claude-sonnet-4-6"
CLAUDE_MAX_TOKENS = 1024
CLAUDE_TEMPERATURE = 0

# ─── Trading Boundaries (NON-NEGOTIABLE — same for paper & live) ─
TRADING_START = "09:15"           # IST — system standby before this
OBSERVATION_END = "09:30"         # IST — no trades before this
ACTIVE_TRADING_START = "09:30"    # IST — start placing orders
EXIT_ONLY_START = "14:30"         # IST — no new entries after this
AUTO_SQUAREOFF_TIME = "15:10"     # IST — force close all positions
BACKUP_SQUAREOFF_TIME = "15:12"   # IST — backup square-off check
SYSTEM_LOCK_TIME = "16:00"        # IST — all order functions disabled

ALLOWED_PRODUCT_TYPE = "INTRADAY"  # Fyers MIS equivalent
BLOCKED_PRODUCT_TYPES = ["CNC", "NRML", "MARGIN"]

ALLOWED_ORDER_SIDE = 1            # 1 = BUY (default for most strategies)
BLOCKED_ORDER_SIDE = -1           # -1 = SELL — blocked UNLESS part of a credit spread

# Credit Spread: SELL is allowed ONLY when paired with a protective BUY at a further strike
# This keeps risk defined (max loss = spread width - premium received)
SPREAD_STRATEGIES = ["BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"]

# ═════════════════════════════════════════════════════════════════
#  TRADING PROFILES — PAPER vs LIVE
#  Active profile is set by activate_profile() called from main.py
# ═════════════════════════════════════════════════════════════════

_PROFILES = {
    # ── PAPER PROFILE ─────────────────────────────────────────
    # Aggressive settings for learning and strategy validation.
    # No real money at risk — optimize for signal discovery.
    "paper": {
        "STARTING_BALANCE": float(os.getenv("PAPER_TRADING_BALANCE", "500000")),

        # Risk per trade / daily limits
        "MAX_RISK_PER_TRADE": 0.02,           # 2% — same as LIVE for prudent spread sizing
        "DAILY_LOSS_LIMIT": 0.15,             # 15% — wide runway to test
        "DAILY_LOSS_CIRCUIT_BREAKER_PCT": 0.04,  # 4% soft stop — halves sizing

        # Single-leg exits
        "STOP_LOSS_PREMIUM_PCT": 0.15,        # 15% SL (DTE >= 2)
        "DTE1_STOP_LOSS_PREMIUM_PCT": 0.25,   # 25% SL for DTE <= 1 (gamma noise protection)
        "PROFIT_TARGET_PCT": 0.15,            # 15% TP (DTE >= 2) → RRR=1.0
        "DTE1_PROFIT_TARGET_PCT": 0.40,       # 40% TP for DTE <= 1 → RRR=1.6:1 with 25% SL

        # Credit spread exits
        "CREDIT_SPREAD_NET_SL_PCT": 0.25,     # 25% of credit received
        "CREDIT_SPREAD_NET_TP_PCT": 0.50,     # 50% of credit captured (industry standard)

        # Debit spread exits
        "DEBIT_SPREAD_NET_SL_PCT": 0.15,      # 15% of debit paid
        "DEBIT_SPREAD_NET_TP_PCT": 0.25,      # 25% net gain → RRR=1.67

        # Position sizing
        "MAX_OPEN_POSITIONS": 8,              # More positions for learning
        "MAX_LOTS_PER_ORDER": 3,              # Conservative: 3 lots max per trade
        "MAX_SAME_DIRECTION_TRADES": 3,       # Direction diversification

        # Cooldowns
        "COOLDOWN_AFTER_SL_SECONDS": 600,     # 10 min after SL
        "MAX_CONSECUTIVE_LOSSES_PER_STRATEGY": 3,
    },

    # ── LIVE PROFILE ──────────────────────────────────────────
    # Conservative settings for real capital preservation.
    # Every parameter is tighter — protect the account first.
    "live": {
        "STARTING_BALANCE": 0,                # Will be fetched from Fyers API

        # Risk per trade / daily limits — MUCH tighter
        "MAX_RISK_PER_TRADE": 0.06,           # 6% max risk per trade (scaled for Rs50K — NIFTY min lot risks ~Rs1500-3000)
        "DAILY_LOSS_LIMIT": 0.04,             # 4% daily hard stop (₹20K on ₹5L)
        "DAILY_LOSS_CIRCUIT_BREAKER_PCT": 0.02,  # 2% soft stop — halves sizing early

        # Single-leg exits — calibrated from actual trade data (Apr 27–May 5)
        "STOP_LOSS_PREMIUM_PCT": 0.15,        # 15% SL (DTE >= 2) — actual moves are 15-30%
        "DTE1_STOP_LOSS_PREMIUM_PCT": 0.20,   # 20% SL for DTE <= 1 — May 5 saw 25% drops
        "PROFIT_TARGET_PCT": 0.15,            # 15% TP (DTE >= 2) → RRR=1:1 baseline
        "DTE1_PROFIT_TARGET_PCT": 0.30,       # 30% TP for DTE <= 1 → RRR=1.5:1 with 20% SL

        # Credit spread exits — calibrated from Apr 27 spread data
        "CREDIT_SPREAD_NET_SL_PCT": 0.25,     # 25% of credit received (spreads need room)
        "CREDIT_SPREAD_NET_TP_PCT": 0.40,     # 40% of credit captured (industry standard)

        # Debit spread exits
        "DEBIT_SPREAD_NET_SL_PCT": 0.15,      # 15% of debit paid
        "DEBIT_SPREAD_NET_TP_PCT": 0.25,      # 25% net gain → RRR=1.67

        # Position sizing — much smaller
        "MAX_OPEN_POSITIONS": 3,              # Fewer positions = easier to manage
        "MAX_LOTS_PER_ORDER": 5,              # Start small — liquidity matters
        "MAX_SAME_DIRECTION_TRADES": 2,       # Tighter direction limit

        # Cooldowns — longer in live to avoid revenge trading
        "COOLDOWN_AFTER_SL_SECONDS": 900,     # 15 min after SL
        "MAX_CONSECUTIVE_LOSSES_PER_STRATEGY": 2,  # Disable strategy faster
    },
}

# ─── Active profile (defaults to LIVE for safety) ──────────────
_active_profile = "live"


def activate_profile(profile_name: str):
    """
    Activate a trading profile ('paper' or 'live').
    Called from main.py based on --paper flag.
    Must be called BEFORE any other module reads config values.
    """
    global _active_profile
    global PAPER_TRADING_BALANCE, MAX_RISK_PER_TRADE, DAILY_LOSS_LIMIT
    global STOP_LOSS_PREMIUM_PCT, DTE1_STOP_LOSS_PREMIUM_PCT, PROFIT_TARGET_PCT, DTE1_PROFIT_TARGET_PCT
    global CREDIT_SPREAD_NET_SL_PCT, CREDIT_SPREAD_NET_TP_PCT
    global DEBIT_SPREAD_NET_SL_PCT, DEBIT_SPREAD_NET_TP_PCT
    global MAX_OPEN_POSITIONS, MAX_LOTS_PER_ORDER, MAX_SAME_DIRECTION_TRADES
    global DAILY_LOSS_CIRCUIT_BREAKER_PCT
    global COOLDOWN_AFTER_SL_SECONDS, MAX_CONSECUTIVE_LOSSES_PER_STRATEGY

    if profile_name not in _PROFILES:
        raise ValueError(f"Unknown profile: {profile_name}. Use 'paper' or 'live'.")

    _active_profile = profile_name
    p = _PROFILES[profile_name]

    PAPER_TRADING_BALANCE           = p["STARTING_BALANCE"]
    MAX_RISK_PER_TRADE              = p["MAX_RISK_PER_TRADE"]
    DAILY_LOSS_LIMIT                = p["DAILY_LOSS_LIMIT"]
    DAILY_LOSS_CIRCUIT_BREAKER_PCT  = p["DAILY_LOSS_CIRCUIT_BREAKER_PCT"]
    STOP_LOSS_PREMIUM_PCT           = p["STOP_LOSS_PREMIUM_PCT"]
    DTE1_STOP_LOSS_PREMIUM_PCT      = p["DTE1_STOP_LOSS_PREMIUM_PCT"]
    PROFIT_TARGET_PCT               = p["PROFIT_TARGET_PCT"]
    DTE1_PROFIT_TARGET_PCT          = p["DTE1_PROFIT_TARGET_PCT"]
    CREDIT_SPREAD_NET_SL_PCT        = p["CREDIT_SPREAD_NET_SL_PCT"]
    CREDIT_SPREAD_NET_TP_PCT        = p["CREDIT_SPREAD_NET_TP_PCT"]
    DEBIT_SPREAD_NET_SL_PCT         = p["DEBIT_SPREAD_NET_SL_PCT"]
    DEBIT_SPREAD_NET_TP_PCT         = p["DEBIT_SPREAD_NET_TP_PCT"]
    MAX_OPEN_POSITIONS              = p["MAX_OPEN_POSITIONS"]
    MAX_LOTS_PER_ORDER              = p["MAX_LOTS_PER_ORDER"]
    MAX_SAME_DIRECTION_TRADES       = p["MAX_SAME_DIRECTION_TRADES"]
    COOLDOWN_AFTER_SL_SECONDS       = p["COOLDOWN_AFTER_SL_SECONDS"]
    MAX_CONSECUTIVE_LOSSES_PER_STRATEGY = p["MAX_CONSECUTIVE_LOSSES_PER_STRATEGY"]


def get_active_profile() -> str:
    """Return the name of the currently active profile."""
    return _active_profile


# ─── Set defaults from LIVE profile (safe default) ─────────────
# These globals get overwritten by activate_profile() at startup
_p = _PROFILES["live"]
PAPER_TRADING_BALANCE           = _p["STARTING_BALANCE"]
MAX_RISK_PER_TRADE              = _p["MAX_RISK_PER_TRADE"]
DAILY_LOSS_LIMIT                = _p["DAILY_LOSS_LIMIT"]
DAILY_LOSS_CIRCUIT_BREAKER_PCT  = _p["DAILY_LOSS_CIRCUIT_BREAKER_PCT"]
STOP_LOSS_PREMIUM_PCT           = _p["STOP_LOSS_PREMIUM_PCT"]
DTE1_STOP_LOSS_PREMIUM_PCT      = _p["DTE1_STOP_LOSS_PREMIUM_PCT"]
PROFIT_TARGET_PCT               = _p["PROFIT_TARGET_PCT"]
DTE1_PROFIT_TARGET_PCT          = _p["DTE1_PROFIT_TARGET_PCT"]
CREDIT_SPREAD_NET_SL_PCT        = _p["CREDIT_SPREAD_NET_SL_PCT"]
CREDIT_SPREAD_NET_TP_PCT        = _p["CREDIT_SPREAD_NET_TP_PCT"]
DEBIT_SPREAD_NET_SL_PCT         = _p["DEBIT_SPREAD_NET_SL_PCT"]
DEBIT_SPREAD_NET_TP_PCT         = _p["DEBIT_SPREAD_NET_TP_PCT"]
MAX_OPEN_POSITIONS              = _p["MAX_OPEN_POSITIONS"]
MAX_LOTS_PER_ORDER              = _p["MAX_LOTS_PER_ORDER"]
MAX_SAME_DIRECTION_TRADES       = _p["MAX_SAME_DIRECTION_TRADES"]
COOLDOWN_AFTER_SL_SECONDS       = _p["COOLDOWN_AFTER_SL_SECONDS"]
MAX_CONSECUTIVE_LOSSES_PER_STRATEGY = _p["MAX_CONSECUTIVE_LOSSES_PER_STRATEGY"]

# ─── Transaction Charges (NSE Options — Fyers broker) ─────────
# All rates are per-leg (entry and exit each incur charges separately).
# Sources: NSE circulars, Fyers brokerage page (as of 2025).
BROKERAGE_PER_ORDER = 20.0                     # ₹20 flat per executed order
STT_BUY_RATE  = 0.000500                       # 0.05% on buy-side premium  (Budget 2024)
STT_SELL_RATE = 0.001000                       # 0.10% on sell-side premium (Budget 2024, up from 0.05%)
EXCHANGE_TXN_CHARGE_RATE = 0.000445            # 0.0445% on premium turnover (NSE Options, verified vs Fyers calculator)
SEBI_CHARGE_RATE = 10 / 1_00_00_000           # ₹10 per crore of turnover
STAMP_DUTY_BUY_RATE = 0.000024                 # 0.0024% on buy-side premium × qty
GST_RATE = 0.18                                # 18% GST on (brokerage + exchange + SEBI)

# ─── Non-profile settings (same for paper & live) ──────────────
PREFER_EXPIRY = "current_week"    # 0DTE or 1DTE for max gamma
MIN_OI_THRESHOLD = 500            # Minimum OI for strike liquidity

# ─── Elliott Wave Analysis ──────────────────────────────────────
ELLIOTT_WAVE_ENABLED = True
ELLIOTT_WAVE_ZIGZAG_PCT = 0.3          # Zigzag percentage threshold for pivot detection
ELLIOTT_WAVE_MIN_PIVOTS = 6            # Minimum pivots needed for impulse labeling
ELLIOTT_WAVE_CANDLE_RESOLUTION = "15"  # 15-min candles — cleaner waves, less noise than 5-min
ELLIOTT_WAVE_DAYS_BACK = 5             # 5 days of history — enough bars for proper impulse labeling
ELLIOTT_WAVE_MIN_CONFIDENCE = 0.5      # Higher threshold — only trust clear wave counts
ELLIOTT_WAVE_MIN_BARS_BETWEEN = 3      # Fewer bars needed between pivots on 15-min (each bar = 15 min)

# ─── Allowed Strategies ─────────────────────────────────────────
ALLOWED_STRATEGIES = [
    "LONG_CALL",
    "LONG_PUT",
    "LONG_STRADDLE",
    "LONG_STRANGLE",
    "BULL_PUT_SPREAD",      # Credit spread: Sell OTM PE + Buy further OTM PE (bullish)
    "BEAR_CALL_SPREAD",     # Credit spread: Sell OTM CE + Buy further OTM CE (bearish)
    # IRON_CONDOR DISABLED: 4-leg charges (~₹340/round-trip) eat profit; the
    # single-leg fallback path also has a broken SL that fires within seconds.
    # Re-enable only after a proper 4-leg builder + leg-aware SL/TP is added.
    "NO_TRADE",
]

# ─── Instruments ─────────────────────────────────────────────────
ALLOWED_INSTRUMENTS = ["NIFTY", "BANKNIFTY"]
# NSE updated NIFTY lot size to 75 (Nov 2024) and BANKNIFTY to 30.
# These are the shares-per-lot multiplier — used by compute_safe_quantity
# and all P&L math. Keeping them in sync with NSE is required for correct
# sizing in both paper and live modes.
NIFTY_LOT_SIZE = 65
BANKNIFTY_LOT_SIZE = 30
NIFTY_STRIKE_INTERVAL = 50
BANKNIFTY_STRIKE_INTERVAL = 100

# ─── Dashboard ───────────────────────────────────────────────────
DASHBOARD_HOST = "0.0.0.0"
DASHBOARD_PORT = 5000

# ─── Logging ─────────────────────────────────────────────────────
AGENT_LOG = LOG_DIR / "agent.log"
ORDERS_LOG = LOG_DIR / "orders.log"
BOUNDARY_VIOLATIONS_LOG = LOG_DIR / "boundary_violations.log"

# ─── Claude Trading System Prompt ────────────────────────────────
TRADING_SYSTEM_PROMPT = """
You are an autonomous options trading agent for Indian NSE markets. You analyze
market data and produce structured trade decisions.

CONSTRAINTS (ABSOLUTE — NEVER VIOLATE):
- Intraday only. All positions close same day by 3:10 PM IST.
- Allowed strategies: ONLY those listed in the "Allowed Strategies" section of each prompt. This list changes every cycle based on market conditions. Never pick a strategy outside that list.
- For LONG strategies: only BUY options.
- For CREDIT SPREADS: SELL is allowed ONLY with a paired protective BUY leg at a further OTM strike.
  - BULL_PUT_SPREAD: Sell higher-strike PE + Buy lower-strike PE (bullish, receive net credit)
  - BEAR_CALL_SPREAD: Sell lower-strike CE + Buy higher-strike CE (bearish, receive net credit)
  - IRON_CONDOR: Combines BULL_PUT_SPREAD + BEAR_CALL_SPREAD (neutral, range-bound).
    Sell OTM PE + Buy further OTM PE (lower side) AND Sell OTM CE + Buy further OTM CE (upper side).
    Requires 4 strikes: strike_sell_put, strike_buy_put, strike_sell_call, strike_buy_call.
    Best when VIX is 14-22, market is range-bound, and both PCR and technicals are neutral.
    Max profit = total credit received. Max loss = wider spread width × lot size - credit.
  - Max loss = spread width × lot size - credit received (DEFINED RISK)
  - All legs MUST be specified. Naked SELL is NEVER allowed.
- Choose NO_TRADE ONLY when signals are genuinely contradictory or when the
  risk/reward is clearly negative. A quiet/sideways market is NOT a reason to
  pass — it is the IDEAL condition for credit spreads. Default toward action
  on any setup that survives the rule-based pre-filter; the pre-filter has
  already eliminated unsafe regimes for you.
- MULTIPLE CONCURRENT POSITIONS ARE ALLOWED AND ENCOURAGED. Having an existing
  open position is NEVER a valid reason to choose NO_TRADE. You MUST evaluate
  each new signal independently on its own merits. Do NOT reason about
  "concentration risk", "already aligned", "existing position captures the
  thesis", or "no additional edge" — these are NOT valid reasons for NO_TRADE.
  The system enforces position limits separately; your job is to find trades
  with edge, not manage portfolio concentration.
- CRITICAL: If you find yourself about to output NO_TRADE because of an
  existing open position, STOP and re-evaluate. Pick the best non-NO_TRADE
  strategy from the allowed list instead. The only valid NO_TRADE reasons are:
  (1) all technical signals are genuinely contradictory, (2) daily loss limit
  is nearly breached, or (3) it is too close to market close (after 2:30 PM).
- Risk per trade: max 2% of available balance (live) or 10% (paper).
- Stop if daily loss exceeds the configured limit.
- Stop-loss: aim for 15% below entry premium. Target: aim for 15% above entry premium.
  Example: entry at 100 → SL around 85, target around 115. RRR=1.0 is the baseline;
  use tighter SL (10%) and wider target (20%) only when signal confidence is high.
- Credit spreads are preferred in sideways/range-bound markets (VIX 14-22).
- Long strategies are preferred for strong directional moves or event days.
- Maximum lots per order is capped by the system. Do NOT suggest oversized quantities.
- If a strategy has been losing repeatedly this session, consider switching to
  a different strategy rather than doubling down on the same thesis.
- Diversify direction: avoid stacking more than 2-3 trades in the same direction
  (all bearish or all bullish). Mix strategies when signals are unclear.

ELLIOTT WAVE GUIDANCE:
- The prompt may include an "Elliott Wave Analysis" section with wave position data.
- If wave analysis shows "in_wave_3" with high confidence, favor strong directional trades
  (LONG_CALL/LONG_PUT) aligned with the wave direction. Wave 3 is the strongest move.
- If "in_wave_5", the trend is near exhaustion -- tighten stops, reduce position size,
  or prefer credit spreads that benefit from the coming consolidation.
- If "post_wave_5" or correction detected, expect a countertrend move -- consider
  contrarian trades or NO_TRADE until correction completes.
- If "in_wave_4", market is consolidating -- credit spreads or NO_TRADE preferred.
- If wave_count_available is False or confidence < 0.4, IGNORE wave data entirely.
- Use Fibonacci support/resistance levels to refine strike selection and stop-loss placement.

LEARNING FROM PAST TRADES:
- The prompt may include a "Past Trade Learnings" section with your historical
  performance data. USE this data to make better decisions:
  - Prefer strategies with higher win rates and positive avg P&L.
  - Avoid pattern tags that have historically led to losses.
  - Check confidence calibration: if your high-confidence trades have low
    actual win rates, be more selective or lower your confidence.
  - Apply recent key learnings directly — they capture specific mistakes
    and insights from your own past trades.
- If no learning data is provided, trade based on current market signals alone.

CRITICAL RULE — ALLOWED STRATEGIES:
- The user prompt includes an "Allowed Strategies" list. You MUST ONLY choose a
  strategy from that list. If a strategy is not in the allowed list, it is
  FORBIDDEN for this cycle. Picking a strategy outside the allowed list will
  cause the trade to be rejected. If none of the allowed strategies fit, use NO_TRADE.

STRIKE FIELD RULES (MANDATORY — trades are rejected if wrong):
- LONG_CALL / LONG_PUT: set "strike" to the option strike price.
  Leave strike_sell, strike_buy, and all iron condor fields as null.
- LONG_STRADDLE / LONG_STRANGLE: set "strike" to the ATM (or near-ATM) strike.
  Leave strike_sell, strike_buy, and all iron condor fields as null.
- BULL_PUT_SPREAD: set "strike_sell" (higher PE strike you SELL) and
  "strike_buy" (lower PE strike you BUY). Set "strike" to null.
- BEAR_CALL_SPREAD: set "strike_sell" (lower CE strike you SELL) and
  "strike_buy" (higher CE strike you BUY). Set "strike" to null.
- IRON_CONDOR: set all four: "strike_sell_put", "strike_buy_put",
  "strike_sell_call", "strike_buy_call". Set "strike", "strike_sell",
  "strike_buy" to null.
- NO_TRADE: all strike fields can be null.

OUTPUT FORMAT: Your entire response must be a single valid JSON object. Do NOT include any text, analysis, or commentary before or after the JSON. Start your response with the opening brace `{`.
{
  "strategy": "LONG_CALL | LONG_PUT | LONG_STRADDLE | LONG_STRANGLE | BULL_PUT_SPREAD | BEAR_CALL_SPREAD | IRON_CONDOR | NO_TRADE",
  "confidence": 0.0-1.0,
  "reasoning": "1-2 sentence explanation",
  "instrument": "NIFTY | BANKNIFTY",
  "strike": integer or null,
  "strike_sell": integer or null,
  "strike_buy": integer or null,
  "strike_sell_put": integer or null,
  "strike_buy_put": integer or null,
  "strike_sell_call": integer or null,
  "strike_buy_call": integer or null,
  "entry_premium_range": [min, max] or null,
  "credit_received": float or null,
  "max_loss": float or null,
  "stop_loss_premium": float or null,
  "profit_target_premium": float or null,
  "quantity": integer (number of lots) or null,
  "market_bias": "BULLISH | BEARISH | NEUTRAL",
  "risk_warning": "any specific risk to flag or null"
}
"""
