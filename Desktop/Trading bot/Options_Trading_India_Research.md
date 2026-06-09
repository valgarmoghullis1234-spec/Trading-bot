# Options Trading in India: Algo Trading with Claude AI
## Comprehensive Research Document | March 2026

---

# Table of Contents
0. [Trading Boundaries (Non-Negotiable Rules)](#0-trading-boundaries-non-negotiable-rules)
1. [Options Trading Strategies for Indian Market](#1-options-trading-strategies-for-indian-market)
2. [Broker Comparison for Algo Trading](#2-broker-comparison-for-algo-trading)
3. [Claude AI Algo Trading Setup](#3-claude-ai-algo-trading-setup)
4. [SEBI Regulations & Compliance](#4-sebi-regulations--compliance)
5. [Recommended Architecture & Action Plan](#5-recommended-architecture--action-plan)

---

# 0. Trading Boundaries (Non-Negotiable Rules)

These are hard-coded constraints that the algo/trading system MUST enforce at all times. No manual override allowed.

| # | Boundary Rule | Enforcement |
|---|--------------|-------------|
| 1 | **Intraday Only** -- All options positions MUST be squared off on the same day of purchase. No overnight holdings. | Auto square-off all open positions by 3:15 PM IST. If broker supports, use MIS/Intraday product type only. |
| 2 | **Buy Options Only + Credit Spreads** -- Only BUY calls and puts for directional strategies. SELL is allowed ONLY as part of a credit spread (BULL_PUT_SPREAD, BEAR_CALL_SPREAD) where the SELL leg is always paired with a protective BUY leg at a further OTM strike. Naked SELL/write is NEVER allowed. | Order validation layer rejects naked SELL orders. SELL permitted only when strategy is a spread and both legs (strike_sell + strike_buy) are present with correct ordering. |
| 3 | **No Fund Addition** -- Do not add money from bank account to the trading account. Trade only with existing balance in the trading/demat account. | No API calls to fund transfer endpoints. System must check available margin before placing orders and operate within existing balance only. |
| 4 | **Trading Hours: 9:15 AM - 3:15 PM IST** -- No orders placed before 9:15 AM or after 3:15 PM IST. All positions must be closed by 3:15 PM. | Time-gate all order functions. Auto square-off trigger at 3:10 PM (5-min buffer). Reject any order attempt outside window. |

### Boundary Enforcement Architecture
```
EVERY ORDER REQUEST
    |
    v
[Time Check] --> Reject if outside 9:15 AM - 3:15 PM IST
    |
    v
[Order Type Check] --> Reject if naked SELL; allow SELL only for credit spreads with paired BUY
    |
    v
[Balance Check] --> Reject if insufficient existing balance (no fund transfer)
    |
    v
[Product Type Check] --> Force MIS/Intraday product type (no NRML/CNC)
    |
    v
[Auto Square-Off] --> Schedule close of ALL open positions at 3:10 PM IST
    |
    v
PLACE ORDER via Broker API
```

### Impact on Strategy Selection

Given these boundaries, the following strategies are **ALLOWED**:

| Strategy | Allowed? | Why |
|----------|----------|-----|
| Long Call (Buy CE) | **YES** | Buy-only, intraday compatible |
| Long Put (Buy PE) | **YES** | Buy-only, intraday compatible |
| Long Straddle (Buy CE + Buy PE) | **YES** | Both legs are buy-only |
| Long Strangle (Buy OTM CE + OTM PE) | **YES** | Both legs are buy-only |
| **Bull Put Spread** (Sell PE + Buy lower PE) | **YES** | Credit spread with defined risk; SELL paired with protective BUY |
| **Bear Call Spread** (Sell CE + Buy higher CE) | **YES** | Credit spread with defined risk; SELL paired with protective BUY |
| Debit Call Spread (Buy + Sell) | **NO** | Contains unpaired sell leg |
| Debit Put Spread (Buy + Sell) | **NO** | Contains unpaired sell leg |
| Iron Condor | **NO** | Contains naked sell legs |
| Short Straddle/Strangle | **NO** | All sell legs, unlimited risk |
| Covered Call | **NO** | Requires overnight stock holding |
| Butterfly Spread | **NO** | Contains sell legs |

**Bottom Line:** Long (buy) strategies for directional/volatility plays, plus credit spreads (BULL_PUT_SPREAD, BEAR_CALL_SPREAD) where every SELL is paired with a protective BUY at a further strike — keeping risk always defined.

---

# 1. Options Trading Strategies for Indian Market

## 1.1 Strategy Overview by Win Rate

> **NOTE:** Per our Trading Boundaries (Section 0), only **BUY-side, intraday** strategies are permitted. Strategies marked with a cross are excluded.

| Rank | Strategy | Win Rate | Risk Level | Best For | Allowed? |
|------|----------|----------|------------|----------|----------|
| 1 | Iron Condor | 70-80% | Medium | Range-bound/sideways markets | **NO** (sell legs) |
| 2 | Covered Call | 60-70% | Low | Income generation on holdings | **NO** (sell leg) |
| 3 | Butterfly Spread | 55-65% | Low | Low volatility periods | **NO** (sell legs) |
| 4 | Protective Put | 50-60% | Low | Portfolio protection | **NO** (overnight holding) |
| **5** | **Credit Spread (Bull Put / Bear Call)** | **50-60%** | **Medium** | **Moderate directional bias, range-bound** | **YES** (defined risk) |
| **6** | **Long Call** | **40-50%** | **Low** | **Strong bullish conviction** | **YES** |
| **7** | **Long Put** | **40-50%** | **Low** | **Strong bearish conviction** | **YES** |
| **8** | **Long Straddle** | **35-45%** | **High** | **High-volatility events (Budget, RBI)** | **YES** |
| **9** | **Long Strangle** | **35-45%** | **High** | **Volatility play (cheaper entry)** | **YES** |
| 10 | Naked Options (Sell) | 30-40% | Very High | Advanced traders only | **NO** (sell) |

### Your Permitted Strategies (Intraday)

| Strategy | Setup | When to Use | Intraday Edge |
|----------|-------|-------------|---------------|
| **Long Call** | Buy 1 CE (ATM or slightly OTM) | Bullish intraday breakout expected | Ride momentum, exit at target or 3:10 PM |
| **Long Put** | Buy 1 PE (ATM or slightly OTM) | Bearish intraday breakdown expected | Ride sell-off, exit at target or 3:10 PM |
| **Long Straddle** | Buy 1 ATM CE + 1 ATM PE (same strike) | Big move expected, direction unknown (event day) | One leg profits enough to cover both premiums |
| **Long Strangle** | Buy 1 OTM CE + 1 OTM PE (different strikes) | Big move expected, cheaper than straddle | Wider breakeven but lower cost |
| **Bull Put Spread** | Sell higher-strike PE + Buy lower-strike PE | Bullish/neutral; range-bound market | Receive net credit; max loss = spread width - credit; theta works in your favor |
| **Bear Call Spread** | Sell lower-strike CE + Buy higher-strike CE | Bearish/neutral; range-bound market | Receive net credit; max loss = spread width - credit; theta works in your favor |

## 1.2 Top Strategies Explained

### Iron Condor (Best for Weekly Income)
- **Setup:** Sell OTM Call Spread + Sell OTM Put Spread simultaneously
- **Profit condition:** Nifty stays within sold strikes at expiry
- **Max profit:** Total premium collected
- **Max loss:** Width of spread minus premium collected
- **Why popular in India:** Weekly Nifty/BankNifty expiries allow frequent income collection
- **Best used:** When Nifty is expected to consolidate (pre-budget, post-event cooldown)

### Straddle (Event-Driven Volatility Play)
- **Long Straddle:** Buy ATM Call + ATM Put at same strike and expiry
- **Profit condition:** Big move in either direction exceeds total premium paid
- **Best used before:** RBI policy days, Union Budget, major earnings, election results
- **Short Straddle:** Sell both; profits from no movement + theta decay. Risk is theoretically unlimited.

### Strangle (Cheaper Volatility Play)
- **Setup:** Buy OTM Call + OTM Put (different strikes, same expiry)
- **Cost:** Cheaper than straddle due to OTM strikes
- **Requires:** Larger move to be profitable than straddle
- **Short Strangle:** Wider range of profitability vs short straddle

### Bull Call Spread / Bear Put Spread
- **Bull Call Spread:** Buy lower-strike Call, Sell higher-strike Call. Moderately bullish.
- **Bear Put Spread:** Buy higher-strike Put, Sell lower-strike Put. Moderately bearish.
- **Advantage:** Defined risk, reduced premium cost

### Butterfly Spread
- **Setup:** Buy 1 lower-strike + Sell 2 ATM + Buy 1 higher-strike (Call or Put)
- **Best for:** Very low-volatility, stable range environments
- **Risk:** Limited; profit zone is narrow but defined

### Covered Call (Income on Holdings)
- **Setup:** Own stock/index units, sell OTM Call against it
- **Use case:** Long-term investors generating monthly income (Reliance, HDFC Bank, etc.)
- **Rule:** Only use on holdings you are comfortable selling at the strike price

## 1.3 Key Metrics: Greeks, IV, and OI

### The Greeks

| Greek | Meaning | Practical Use |
|-------|---------|---------------|
| **Delta** | Price change per 1-point move in underlying | Gauge directional exposure; ATM ~0.5 delta |
| **Theta** | Time decay per day | Core profit driver for option sellers |
| **Vega** | Sensitivity to IV change | Buy when IV low; sell when IV high |
| **Gamma** | Rate of change of delta | High gamma near ATM/expiry = dangerous for sellers |

### Implied Volatility (IV) - The #1 Decision Factor

| India VIX Level | Market Condition | Preferred Strategy |
|-----------------|------------------|-------------------|
| > 20 | High Volatility | **Sell premium** - Short straddle, condor, strangle (inflated premiums) |
| 14-20 | Normal | Spreads, iron condors |
| < 14 | Low Volatility | **Buy premium** - Long straddle, long call/put (cheap premiums) |

**IV Crush:** After events (Budget, earnings), IV drops sharply -- option buyers lose value even if direction is right; sellers profit.

### Open Interest (OI) Analysis
- **High Call OI** = Resistance zone; **High Put OI** = Support zone
- **Max Pain:** Strike where maximum options expire worthless -- frequently acts as expiry magnet
- **PCR > 1.2** = Bullish (strong put writing); **PCR < 0.8** = Bearish
- **Change in OI:** Track fresh long vs short buildup via NSE data

## 1.4 Risk Management Rules

| Rule | Detail |
|------|--------|
| **Position sizing** | Never risk > 10% of existing trading balance per trade (small account) |
| **Intraday only** | ALL positions auto-squared off by 3:10 PM IST (5-min buffer before 3:15 PM close) |
| **Defined risk** | Long strategies: max loss = premium paid. Credit spreads: max loss = spread width × lot size - credit received |
| **No fund addition** | Trade only with existing balance; never transfer from bank |
| **Stop-loss on premium** | Exit if option loses 50% of entry premium |
| **Profit target** | Take profit at 30-50% gain on premium; don't hold for home runs intraday |
| **Daily loss limit** | Stop trading for the day if cumulative loss exceeds 15% of trading balance (small account) |
| **No trading outside hours** | Hard time-gate: 9:15 AM - 3:15 PM IST only |
| **Prefer weekly expiry (0DTE/1DTE)** | For intraday, current-week or same-day expiry gives maximum gamma exposure |

## 1.5 Strategy Selection by Market Condition (Buy-Only, Intraday)

| Condition | Allowed Strategy | Entry Timing | Exit Rule |
|-----------|-----------------|--------------|-----------|
| **Bullish breakout** | **Long Call** (ATM/slightly OTM CE) | After 9:30 AM once trend confirmed | Target 30-50% premium gain or 3:10 PM |
| **Bearish breakdown** | **Long Put** (ATM/slightly OTM PE) | After 9:30 AM once trend confirmed | Target 30-50% premium gain or 3:10 PM |
| **Neutral/Sideways** | **Bull Put Spread** or **Bear Call Spread** | After 9:30 AM once range confirmed | Profit from theta decay; exit at target credit capture or 3:10 PM |
| **Event day (direction unknown)** | **Long Straddle** (Buy ATM CE + PE) | Before event announcement | Exit both legs once one profits enough to cover total premium |
| **Event day (cheaper bet)** | **Long Strangle** (Buy OTM CE + PE) | Before event announcement | Same as straddle; wider breakeven |
| **Low IV, expecting spike** | **Long Straddle/Strangle** | When India VIX < 14 and event approaching | Vega expansion + directional move = double benefit |

**Key Intraday Timing Rules:**
- **9:15 - 9:30 AM:** Observation only. Let opening volatility settle. No trades.
- **9:30 - 2:30 PM:** Active trading window. Enter positions based on signals.
- **2:30 - 3:10 PM:** Exit-only mode. Close all remaining positions.
- **3:10 PM:** Hard auto-square-off deadline (5-min buffer before market boundary).
- **After 3:15 PM:** System locked. No orders possible.

---

# 2. Broker Comparison for Algo Trading

## 2.1 Top Brokers Overview

### Zerodha (Kite Connect) - Best Overall for Developers
- **Users:** 12M+ active clients, India's largest discount broker
- **API:** Kite Connect (REST + WebSocket)
- **API Cost:** Rs. 2,000/month (full suite)
- **Options Brokerage:** Rs. 20/order (or 0.03%)
- **Strengths:** Best documentation, largest developer community, most stable infrastructure
- **Integrations:** Streak, Sensibull, Smallcase, AlgoTest
- **Best for:** Serious algo developers who need reliability

### Fyers - Best Free API
- **API:** Free, REST + WebSocket, Python-first
- **Options Brokerage:** Rs. 20/order
- **AMC:** Zero
- **Strengths:** TradingView-native charting, 25+ years historical data, active developer community
- **Best for:** Strategy automation, scalpers, chart-focused traders

### Dhan (DhanHQ) - Best for Modern Automation
- **API:** Free (market data Rs. 500/month)
- **Options Brokerage:** Rs. 20/order
- **Strengths:** Webhook automation, derivatives-focused tools, option analytics, modern UI
- **Integrations:** AlgoTest, TradeTron
- **Best for:** Automation without deep coding

### Angel One (SmartAPI) - Best for Beginners
- **API:** SmartAPI -- completely free, multi-language support
- **Options Brokerage:** Rs. 20/order
- **Strengths:** Beginner-friendly, GTT orders, copy-trading support, TradingView integration
- **Best for:** First-time algo traders

### Upstox - Good Intermediate Choice
- **Users:** 8M+, backed by Ratan Tata
- **API:** Free, REST + WebSocket
- **Options Brokerage:** Rs. 20/order
- **Weakness:** Occasional execution lag reported

### Shoonya (Finvasia) - Lowest Cost
- **API:** Free
- **Options Brokerage:** Rs. 5 or 0.03% -- LOWEST in India
- **Best for:** Cost-sensitive high-frequency algo traders

### Alice Blue - Good for Automation Beginners
- **API:** ANT API -- Free, Python/Java support
- **Strengths:** Wide third-party integrations (Tradetron, AlgoMojo)

### 5paisa - Budget Option
- **Options Brokerage:** Rs. 10/order (cheapest flat fee mainstream)
- **Weakness:** UI less modern, occasional reliability issues

## 2.2 API Feature Comparison

| Broker | API Name | Cost | REST | WebSocket | Python SDK | Free Data |
|--------|----------|------|------|-----------|------------|-----------|
| Zerodha | Kite Connect | Rs. 2K/mo | Yes | Yes | Yes | No |
| Fyers | Fyers API | Free | Yes | Yes | Yes | Yes |
| Dhan | DhanHQ API | Free | Yes | Yes | Yes | Limited |
| Upstox | Upstox API | Free | Yes | Yes | Yes | Yes |
| Angel One | SmartAPI | Free | Yes | Yes | Yes | Yes |
| Alice Blue | ANT API | Free | Yes | Yes | Yes | Yes |
| Shoonya | Shoonya API | Free | Yes | Yes | Yes | Yes |

## 2.3 Brokerage Charges Comparison

| Broker | Options (per order) | Delivery | API Cost |
|--------|-------------------|----------|----------|
| Shoonya | **Rs. 5** | Free | Free |
| 5paisa | Rs. 10 | Rs. 20 | Available |
| Zerodha | Rs. 20 | Free | Rs. 2,000/mo |
| Fyers | Rs. 20 | Free | Free |
| Dhan | Rs. 20 | Free | Free |
| Angel One | Rs. 20 | Free | Free |
| Upstox | Rs. 20 | Rs. 20 | Free |

*Note: Statutory charges (STT, exchange fees, GST, SEBI fees) are identical across all brokers.*

## 2.4 Third-Party Algo Platforms

### No-Code / Low-Code Platforms
| Platform | Type | Features | Best For |
|----------|------|----------|----------|
| **Streak** (Zerodha) | No-code | Drag-and-drop, integrated with Kite | Simple single-leg strategies |
| **Tradetron** | Visual builder | Cloud-based, marketplace, multi-broker | Intermediate to advanced |
| **uTrade Algos** | No-code | Pre-built templates, SEBI-compliant | Options beginners |
| **AlgoTest** | API-first | Real-time backtesting, marketplace | Developers/quant traders |
| **Stratzy** | All-in-one | Backtesting + execution, SEBI-registered | Strategy library users |

### Analytics Platforms
- **Sensibull** - Options strategy builder (integrated with Zerodha)
- **Opstra** - Options analytics and payoff diagrams
- **Strike Money** - Real-time option chain, Greeks, heatmaps (Rs. 650/month)

## 2.5 Broker Recommendation Summary

| Use Case | Recommended Broker | Why |
|----------|-------------------|-----|
| **Serious algo developer** | Zerodha (Kite Connect) | Most mature ecosystem, best documentation |
| **Free API algo trading** | Fyers | Free API, fast execution, TradingView integration |
| **Beginner algo trader** | Angel One (SmartAPI) | Free, beginner-friendly, good docs |
| **Lowest cost options trading** | Shoonya (Finvasia) | Rs. 5/trade, free API |
| **Modern automation (no-code)** | Dhan | Webhooks, option analytics built-in |
| **Best free combo** | Fyers + AlgoTest | Zero API cost + backtesting |

---

# 3. Claude AI Algo Trading Setup

## 3.1 How Claude Can Be Used in Trading

| Use Case | Description | Maturity |
|----------|-------------|----------|
| **Strategy Generation** | Write, score, and iteratively improve trading strategies (Pine Script/Python) | Proven |
| **Code Generation** | Generate backtesting scripts, visualization dashboards, option chain analyzers | Proven |
| **Market Analysis** | Analyze option chains, OI data, technical indicators, and provide trade signals | Experimental |
| **Autonomous Agent** | Multi-agent system that trades autonomously (paper trading only) | Experimental |
| **Quant Models** | Build Hidden Markov Models, regime detection, ML-based strategies | Advanced |

> **WARNING:** LLMs hallucinate. Do not use Claude as a real-time autonomous decision-maker with real capital. Always paper trade first and validate all signals.

## 3.2 Python Tech Stack for Algo Trading

| Category | Libraries |
|----------|-----------|
| Data manipulation | `pandas`, `numpy` |
| Visualization | `matplotlib`, `plotly`, `seaborn` |
| Technical indicators | `TA-Lib`, `ta` |
| Backtesting | `Backtrader`, `Zipline`, `QuantConnect` |
| Machine learning | `scikit-learn`, `XGBoost`, `TensorFlow` |
| Sentiment analysis | `NLTK`, `TextBlob`, `transformers` |
| Market data | `yfinance`, broker APIs |
| Options/Quant | `scipy`, `mibian` (Black-Scholes) |
| Claude API | `anthropic` Python SDK |

## 3.3 Architecture Options

### Architecture A: Claude Code as Autonomous Agent (OpenProphet Model)
```
User Prompt ("Analyze Nifty options and suggest trades")
    |
Claude Code (LLM orchestrator)
    |--- MCP Server (JS) <---> Go Backend (execution engine)
    |--- SQLite Vector DB (trade history / experiences)
    |--- Broker API (Zerodha/Fyers via OpenAlgo)
    |--- Sub-agents: CEO / Strategy / Engineer
```
**Reference:** github.com/jakenesler/openprophet (achieved +7.6% in 33 days paper trading)

### Architecture B: OpenAlgo + Claude Projects (India-Specific)
```
Claude Projects (custom knowledge base: strategy docs, option chain data)
    |
Code Generation (Python scripts)
    |
OpenAlgo v2 (self-hosted trading engine)
    |--- Indian Broker API (Zerodha, Fyers, Shoonya)
    |--- Plotly/Seaborn dashboards
    |--- Backtesting module
```
**Reference:** marketcalls.in / Rajendran's series on Claude + OpenAlgo

### Architecture C: Simple Claude API + Broker Integration
```
Python Script (your trading bot)
    |
    |--- Anthropic API (Claude for analysis/signals)
    |--- Broker SDK (Zerodha/Fyers for execution)
    |--- Backtrader (backtesting)
    |--- pandas/numpy (data processing)
    |--- Scheduled via cron/task scheduler
```

## 3.4 Sample Claude API Integration for Trading

```python
import anthropic
import json

client = anthropic.Anthropic(api_key="YOUR_ANTHROPIC_KEY")

def get_claude_analysis(market_data: dict) -> str:
    """Ask Claude to analyze market data and suggest options strategy."""
    message = client.messages.create(
        model="claude-sonnet-4-6",
        max_tokens=2048,
        messages=[{
            "role": "user",
            "content": f"""Analyze this Nifty options data and suggest a strategy:

            Nifty Spot: {market_data['spot_price']}
            India VIX: {market_data['vix']}
            Max Pain: {market_data['max_pain']}
            PCR: {market_data['pcr']}
            Top Call OI: {market_data['top_call_oi']}
            Top Put OI: {market_data['top_put_oi']}
            Days to Expiry: {market_data['dte']}

            Suggest: strategy type, strikes, entry/exit rules, risk management.
            Format as JSON."""
        }]
    )
    return message.content[0].text

# Example broker order placement (Fyers)
def place_order(broker_client, signal: dict):
    """Place order based on Claude's signal."""
    order = {
        "symbol": signal["symbol"],
        "qty": signal["quantity"],
        "type": 2,  # Limit order
        "side": 1 if signal["action"] == "BUY" else -1,
        "limitPrice": signal["price"],
        "productType": "INTRADAY"
    }
    return broker_client.place_order(order)
```

## 3.5 Backtesting Frameworks

| Framework | Best For | India Support |
|-----------|----------|---------------|
| **Backtrader** | Equities, options, retail | Good -- most popular for Indian markets |
| **Zipline** | Quantopian-style research | Some India data adapters |
| **QuantConnect (LEAN)** | Professional-grade, cloud | NSE data via custom feeds |
| **Custom Python + Pandas** | Full control | Build your own with NSE historical data |

**Key metrics to track:** Sharpe ratio, max drawdown, win/loss ratio, risk-adjusted returns. Always include brokerage fees, STT, and slippage.

## 3.6 Existing Open-Source Projects

| Project | Description | Link |
|---------|-------------|------|
| **OpenProphet** | Fully agentic Claude trading harness (Go + MCP) | github.com/jakenesler/openprophet |
| **OpenAlgo v2** | Self-hosted engine for Indian brokers + Claude | marketcalls.in |
| **Claude Quant Strategies** | HMM-based institutional models via Claude Code | YouTube (163K views) |
| **Claude Auto TradingView** | Autonomous Pine Script strategy improvement | YouTube (71K views) |

---

# 4. SEBI Regulations & Compliance

## 4.1 The Master Circular (February 4, 2025)

SEBI issued circular **SEBI/HO/MIRSD/MIRSD-PoD/P/2025/0000013** -- "Safer Participation of Retail Investors in Algorithmic Trading." This is the foundational regulatory framework.

**Context:** Over 90% of retail F&O traders lose money; individual net losses widened 41% to Rs. 1.05 lakh crore in FY25.

## 4.2 Core Rules

### Mandatory Exchange Approval
- Every algo strategy must be **submitted to and approved by the stock exchange** (NSE/BSE/MCX) before going live
- Any modification requires fresh approval
- Brokers cannot offer unapproved "plug-and-play" strategies

### Unique Algo-ID System
- Each approved strategy receives a **unique Algo-ID** from the exchange
- Every order must be tagged with this ID
- **Full traceability:** Client -> Algo-ID -> Static IP -> API Key/User
- **Unregistered strategies cannot legally trade after April 1, 2026**

### White Box vs. Black Box Classification

| Type | Definition | Requirements |
|------|-----------|-------------|
| **White Box** | Logic is transparent (e.g., MA crossover) | Standard exchange registration |
| **Black Box** | Logic is proprietary/hidden | Provider must obtain **SEBI Research Analyst (RA) license** + periodic reporting |

## 4.3 The 10 Orders Per Second (OPS) Threshold

This is the **key dividing line** for retail traders:

| Scenario | OPS | Classification | Registration Needed? |
|----------|-----|---------------|---------------------|
| Manual trading via API | < 10 | Regular API user | **No** |
| Personal automated script | < 10 | Regular API user | **No** |
| Systematic algo trading | >= 10 | Algo trader | **Yes -- Algo-ID required** |

**Practical implication:** Most retail traders running personal scripts, limit orders via code, or automating simple strategies fall below 10 OPS and are NOT burdened with full algo registration.

## 4.4 Rules for Self-Built Algos (Retail)

- Must **register through your broker with the exchange** and obtain approvals
- Registered self-built algos may be used within **immediate family only** (self, spouse, dependent children/parents)
- Cannot be shared or sold beyond that

## 4.5 API Trading Requirements

| Requirement | Detail |
|-------------|--------|
| **Static IP** | All API algo trading must originate from whitelisted, static public IPs |
| **Authentication** | OAuth 2.0 + Two-Factor Authentication (2FA) mandatory |
| **Unique API keys** | Per client or algo provider |
| **Session management** | Automatic logout at end of trading day |
| **Open APIs banned** | Only vetted, authenticated algos can connect |

## 4.6 Compliance Timeline

| Date | Milestone |
|------|-----------|
| Feb 4, 2025 | SEBI master circular issued |
| May 5, 2025 | NSE implementation standards |
| Jul 22, 2025 | Detailed operational modalities |
| Oct 1, 2025 | Compliant brokers may go live voluntarily |
| Oct 31, 2025 | Brokers must register at least one retail algo |
| Nov 30, 2025 | Full registration of all retail algo products |
| Jan 5, 2026 | Non-compliant brokers barred from new API clients |
| **Apr 1, 2026** | **HARD DEADLINE: Full mandatory compliance for ALL** |

## 4.7 What This Means for You

1. **If you trade < 10 OPS** (most retail): You're a regular API user. No formal algo registration needed. But you still need static IP and 2FA.
2. **If you build your own algo**: Register it through your broker with the exchange. Get an Algo-ID.
3. **If you use a third-party platform**: Ensure it's exchange-empanelled. If black box, provider needs SEBI RA license.
4. **April 1, 2026 is the hard date**: All algo orders without a registered Algo-ID are illegal after this date.

---

# 5. Recommended Architecture & Action Plan

## 5.1 Recommended Setup for Indian Options Algo Trading with Claude

```
                    +------------------+
                    |   Claude API     |
                    |  (Analysis &     |
                    |   Strategy)      |
                    +--------+---------+
                             |
                    +--------v---------+
                    |  Python Trading  |
                    |    Bot (Main)    |
                    +--------+---------+
                             |
              +--------------+--------------+
              |              |              |
     +--------v------+ +----v----+ +-------v-------+
     | Broker API    | | Backtest| | Data Pipeline |
     | (Fyers/       | | Engine  | | (NSE data,    |
     | Zerodha)      | |(Backtr.)| |  yfinance)    |
     +---------------+ +---------+ +---------------+
```

## 5.2 Step-by-Step Action Plan

### Phase 1: Foundation (Week 1-2)
- [ ] Open a Demat + Trading account with **Fyers** (free API) or **Zerodha** (premium)
- [ ] Get API keys and set up Python environment
- [ ] Install: `pip install anthropic pandas numpy backtrader ta-lib plotly`
- [ ] Set up static IP (required by SEBI for algo trading)
- [ ] Paper trade account setup

### Phase 2: Strategy Development (Week 3-4)
- [ ] Use Claude to analyze Nifty/BankNifty option chain data
- [ ] Build and backtest 3 strategies: Long Call, Long Put, Long Straddle (buy-only, intraday)
- [ ] Validate with historical data (minimum 2 years)
- [ ] Track: Sharpe ratio, max drawdown, win rate, profit factor

### Phase 3: Automation (Week 5-6)
- [ ] Build Python bot integrating Claude API + Broker API
- [ ] Implement risk management (position sizing, stop-losses, daily loss limits)
- [ ] Set up real-time monitoring (OI, IV, PCR via NSE data)
- [ ] Paper trade for minimum 30 days

### Phase 4: Compliance & Go-Live (Week 7-8)
- [ ] If OPS >= 10: Register algo with exchange via broker (Algo-ID)
- [ ] If OPS < 10: Ensure static IP + 2FA compliance
- [ ] Start live trading with minimal capital (1-2 lots)
- [ ] Scale gradually based on performance

## 5.3 Key Decision: Which Broker?

| If you are... | Choose | Reason |
|---------------|--------|--------|
| A developer who wants full control | **Fyers** | Free API, best docs after Zerodha, TradingView native |
| Willing to pay for premium reliability | **Zerodha** | Gold standard, most stable, largest ecosystem |
| Budget-conscious, high-frequency | **Shoonya** | Rs. 5/trade, free API |
| A beginner exploring algo trading | **Angel One** | Free SmartAPI, beginner-friendly |
| Want no-code automation | **Dhan** | Webhooks, built-in option analytics |

## 5.4 Critical Warnings

1. **Never use real capital with autonomous AI trading** without extensive paper trading validation
2. **SEBI compliance is mandatory** -- April 1, 2026 is the hard deadline for Algo-ID requirements
3. **90% of retail F&O traders lose money** (SEBI data) -- risk management is non-negotiable
4. **Claude hallucinates** -- always validate signals with your own analysis
5. **Start small** -- 1-2 lots of Nifty options, never more than 2-3% of capital per trade
6. **India VIX is your compass** -- always check before selecting a strategy

## 5.5 Trading Boundaries Recap (Hard-Coded in System)

These boundaries are NON-NEGOTIABLE and must be enforced programmatically:

```
+---------------------------------------------------------------+
|                  TRADING BOUNDARIES                            |
+---------------------------------------------------------------+
| 1. INTRADAY ONLY     | Close ALL positions same day.          |
|                       | Auto square-off at 3:10 PM IST.       |
|                       | Use MIS/Intraday product type only.    |
+---------------------------------------------------------------+
| 2. BUY + SPREADS     | BUY calls (CE) and puts (PE).          |
|                       | SELL allowed ONLY in credit spreads    |
|                       | (BULL_PUT, BEAR_CALL) with paired BUY. |
|                       | Naked SELL always rejected.            |
+---------------------------------------------------------------+
| 3. NO FUND ADDITION  | Trade with existing balance only.      |
|                       | No bank-to-trading transfers.          |
|                       | No margin funding requests.            |
+---------------------------------------------------------------+
| 4. TRADING HOURS     | 9:15 AM - 3:15 PM IST only.           |
|                       | 9:15-9:30: Observe only.               |
|                       | 9:30-2:30: Active trading.             |
|                       | 2:30-3:10: Exit-only mode.             |
|                       | 3:10 PM: Auto square-off.             |
|                       | After 3:15: System locked.             |
+---------------------------------------------------------------+
```

**Why these boundaries matter:**
- **Intraday only** = No overnight gap risk. Max loss is capped to premium paid that day.
- **Buy + Credit Spreads** = Defined risk always. Long: max loss = premium. Spreads: max loss = spread width - credit.
- **No fund addition** = Capital preservation. Forces discipline -- when balance runs out, stop.
- **Time-gated** = Avoids pre-market/post-market illiquidity and forced square-off penalties.

---

*Research compiled using Firecrawl web search across 32 sources including SEBI circulars, broker documentation, developer communities, and trading education platforms. Data current as of March 2026.*
