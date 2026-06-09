"""
Signal Validator — Validates Claude's JSON signal against boundaries and reality.

Every signal from Claude must pass through here before any order is placed.
This is the second safety layer after BoundaryEnforcer.
"""

import logging
from typing import Optional

from config import (
    ALLOWED_STRATEGIES,
    ALLOWED_INSTRUMENTS,
    MIN_OI_THRESHOLD,
    MAX_RISK_PER_TRADE,
    NIFTY_LOT_SIZE,
    BANKNIFTY_LOT_SIZE,
    ELLIOTT_WAVE_MIN_CONFIDENCE,
    MAX_LOTS_PER_ORDER,
)

logger = logging.getLogger("signal_validator")


class SignalValidator:
    """Validates Claude's trade signal JSON before execution."""

    REQUIRED_FIELDS = [
        "strategy",
        "confidence",
        "reasoning",
        "instrument",
        "market_bias",
    ]

    TRADE_FIELDS = [
        "strike",
        "entry_premium_range",
        "quantity",
    ]

    def validate(self, signal: dict, market_data: dict) -> tuple[bool, str]:
        """
        Validate a Claude trade signal.

        Args:
            signal: Parsed JSON from Claude
            market_data: Current market data for cross-validation

        Returns:
            (is_valid: bool, reason: str)
        """
        # 1. Check required fields exist
        for field in self.REQUIRED_FIELDS:
            if field not in signal:
                return False, f"Missing required field: {field}"

        strategy = signal["strategy"]

        # 2. If NO_TRADE, it's valid — nothing else to check
        if strategy == "NO_TRADE":
            return True, "NO_TRADE signal — no action needed"

        # 3. Strategy must be allowed (global config + per-cycle restriction)
        if strategy not in ALLOWED_STRATEGIES:
            return False, f"Invalid strategy: {strategy}"

        # 3b. Strategy must also be in the per-cycle allowed list (from strategy selector)
        cycle_allowed = market_data.get("allowed_strategies", [])
        if cycle_allowed and strategy not in cycle_allowed:
            return False, f"Strategy {strategy} not allowed this cycle (allowed: {cycle_allowed})"

        # 4. Instrument must be allowed
        instrument = signal.get("instrument", "")
        if instrument not in ALLOWED_INSTRUMENTS:
            return False, f"Invalid instrument: {instrument}"

        # 5. Check trade-specific fields for actionable strategies
        # Credit spreads use strike_sell/strike_buy instead of strike
        is_spread = strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD")
        is_iron_condor = strategy == "IRON_CONDOR"
        for field in self.TRADE_FIELDS:
            if field == "strike" and (is_spread or is_iron_condor):
                if is_iron_condor:
                    for f in ("strike_sell_put", "strike_buy_put", "strike_sell_call", "strike_buy_call"):
                        if signal.get(f) is None:
                            return False, f"IRON_CONDOR requires {f}"
                elif signal.get("strike_sell") is None or signal.get("strike_buy") is None:
                    return False, f"{strategy} requires strike_sell and strike_buy"
                continue
            if signal.get(field) is None:
                return False, f"Missing trade field: {field}"

        # 6. Confidence must be reasonable
        confidence = signal.get("confidence", 0)
        if not isinstance(confidence, (int, float)) or confidence < 0 or confidence > 1:
            return False, f"Invalid confidence: {confidence}"

        # 7. Minimum confidence threshold (don't trade on low conviction)
        # Raised from 0.40 → 0.50 after observing that trades below 0.50
        # consistently lost money. Low-conviction trades waste capital.
        if confidence < 0.50:
            return False, f"Confidence too low: {confidence:.2f} (min 0.50)"

        # 8. Validate strike exists in option chain.
        # If Claude picks an off-grid strike (e.g. 24050 when chain has
        # 24000/24100), snap to the nearest valid strike with sufficient OI
        # instead of rejecting the whole signal.
        strike = signal.get("strike")
        if strike is not None:
            if not self._validate_strike_exists(strike, instrument, market_data):
                snapped = self._snap_to_nearest_strike(strike, instrument, market_data)
                if snapped is None:
                    return False, f"Strike {strike} not found and no nearby liquid strike"
                logger.info("Snapped strike %s → %s (nearest liquid)", strike, snapped)
                signal["strike"] = snapped
                strike = snapped

        # 9. Validate quantity is within risk limits
        quantity = signal.get("quantity", 0)
        if quantity is not None and quantity > 0:
            if not self._validate_quantity(signal, market_data):
                return False, "Quantity exceeds risk limits"

        # 10. Validate entry premium range makes sense
        premium_range = signal.get("entry_premium_range")
        if premium_range and isinstance(premium_range, list) and len(premium_range) == 2:
            if premium_range[0] > premium_range[1]:
                return False, "entry_premium_range min > max"
            if premium_range[0] <= 0:
                return False, "entry_premium_range must be positive"

        # 11. Strategy-specific validation
        valid, reason = self._validate_strategy_specific(signal, market_data)
        if not valid:
            return False, reason

        # 12. Elliott Wave cross-check (soft gate — warns, doesn't reject)
        wave_warning = self._cross_check_wave(signal, market_data)
        if wave_warning:
            existing = signal.get("risk_warning") or ""
            signal["risk_warning"] = f"{existing} | {wave_warning}".strip(" |")
            logger.info("Wave cross-check: %s", wave_warning)

        return True, "Signal validated"

    def _validate_strike_exists(
        self, strike: int, instrument: str, market_data: dict
    ) -> bool:
        """Check if the strike exists and has sufficient OI."""
        # If we have option chain data, validate against it
        chain = market_data.get("option_chain", [])
        if not chain:
            # No chain data — trust Claude but log warning
            logger.warning("No option chain data to validate strike %s", strike)
            return True

        for entry in chain:
            if entry.get("strike_price") == strike:
                oi = entry.get("oi", 0)
                if oi >= MIN_OI_THRESHOLD:
                    return True
                logger.warning(
                    "Strike %s has low OI: %d (min: %d)", strike, oi, MIN_OI_THRESHOLD
                )
                return False

        logger.warning("Strike %s not found in option chain", strike)
        return False

    def _snap_to_nearest_strike(
        self, strike: int, instrument: str, market_data: dict
    ) -> Optional[int]:
        """
        Find the closest strike in the option chain that has sufficient OI.
        Returns None if the chain is empty or no liquid strike exists within
        a reasonable distance.
        """
        chain = market_data.get("option_chain", [])
        if not chain:
            return None

        # Collect all liquid strikes (those meeting OI threshold)
        liquid = [
            entry.get("strike_price")
            for entry in chain
            if entry.get("strike_price") and entry.get("oi", 0) >= MIN_OI_THRESHOLD
        ]
        if not liquid:
            return None

        nearest = min(liquid, key=lambda s: abs(s - strike))
        # Reject if the nearest liquid strike is too far away (>5% of spot)
        # to avoid silently swapping in a wildly different strike.
        spot = market_data.get("nifty_spot" if instrument == "NIFTY" else "banknifty_spot", 0)
        if spot > 0 and abs(nearest - strike) / spot > 0.05:
            logger.warning(
                "Nearest liquid strike %s is too far from requested %s (>5%% of spot)",
                nearest, strike,
            )
            return None
        return nearest

    def _validate_quantity(self, signal: dict, market_data: dict) -> bool:
        """Ensure quantity doesn't exceed risk limits."""
        quantity = signal.get("quantity", 0)
        instrument = signal.get("instrument", "NIFTY")
        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE

        premium_range = signal.get("entry_premium_range", [0, 0])
        if not premium_range or len(premium_range) < 2:
            return True  # Can't validate without premium info

        max_premium = premium_range[1]
        total_cost = max_premium * lot_size * quantity
        available = market_data.get("available_balance", 0)
        trading_balance = market_data.get("trading_balance", available)

        # Check 2% risk limit
        if trading_balance > 0 and total_cost / trading_balance > MAX_RISK_PER_TRADE:
            logger.warning(
                "Quantity %d lots exceeds risk limit: cost=%.0f, balance=%.0f, risk=%.2f%%",
                quantity, total_cost, trading_balance,
                (total_cost / trading_balance) * 100,
            )
            return False

        # Check available balance
        if total_cost > available:
            logger.warning(
                "Insufficient balance for %d lots: cost=%.0f, available=%.0f",
                quantity, total_cost, available,
            )
            return False

        return True

    def _validate_strategy_specific(
        self, signal: dict, market_data: dict
    ) -> tuple[bool, str]:
        """Strategy-specific validation rules."""
        strategy = signal["strategy"]

        if strategy == "LONG_STRADDLE":
            atm_ce = market_data.get("atm_ce_premium", 0)
            atm_pe = market_data.get("atm_pe_premium", 0)
            if atm_ce <= 0 or atm_pe <= 0:
                return False, "Straddle requires both CE and PE premiums"

        if strategy in ("LONG_CALL", "LONG_PUT"):
            bias = signal.get("market_bias", "NEUTRAL")
            if strategy == "LONG_CALL" and bias == "BEARISH":
                return False, "LONG_CALL with BEARISH bias is contradictory"
            if strategy == "LONG_PUT" and bias == "BULLISH":
                return False, "LONG_PUT with BULLISH bias is contradictory"

        # ── Credit Spread Validation ──────────────────────────────
        if strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"):
            strike_sell = signal.get("strike_sell")
            strike_buy = signal.get("strike_buy")

            if not strike_sell or not strike_buy:
                return False, f"{strategy} requires both strike_sell and strike_buy"

            if strike_sell == strike_buy:
                return False, "Spread strikes must be different"

            credit = signal.get("credit_received")
            if credit is None or credit <= 0:
                return False, "Credit spread must have positive credit_received"

            max_loss = signal.get("max_loss")
            if max_loss is None or max_loss <= 0:
                return False, "Credit spread must specify max_loss"

            if strategy == "BULL_PUT_SPREAD":
                if signal.get("market_bias") == "BEARISH":
                    return False, "BULL_PUT_SPREAD with BEARISH bias is contradictory"
                if strike_buy >= strike_sell:
                    return False, "BULL_PUT_SPREAD: buy strike must be below sell strike"

            if strategy == "BEAR_CALL_SPREAD":
                if signal.get("market_bias") == "BULLISH":
                    return False, "BEAR_CALL_SPREAD with BULLISH bias is contradictory"
                if strike_buy <= strike_sell:
                    return False, "BEAR_CALL_SPREAD: buy strike must be above sell strike"

        # ── Iron Condor Validation ───────────────────────────────
        if strategy == "IRON_CONDOR":
            sp = signal.get("strike_sell_put")
            bp = signal.get("strike_buy_put")
            sc = signal.get("strike_sell_call")
            bc = signal.get("strike_buy_call")

            if not all([sp, bp, sc, bc]):
                return False, "IRON_CONDOR requires all 4 strikes"

            # Put side: buy_put < sell_put (bull put spread structure)
            if bp >= sp:
                return False, "IRON_CONDOR: buy_put must be below sell_put"

            # Call side: buy_call > sell_call (bear call spread structure)
            if bc <= sc:
                return False, "IRON_CONDOR: buy_call must be above sell_call"

            # Put strikes must be below call strikes (no overlap)
            if sp >= sc:
                return False, "IRON_CONDOR: put strikes must be below call strikes"

            if signal.get("market_bias") != "NEUTRAL":
                logger.info("IRON_CONDOR with non-NEUTRAL bias: %s", signal.get("market_bias"))

            credit = signal.get("credit_received")
            if credit is None or credit <= 0:
                return False, "IRON_CONDOR must have positive credit_received"

            max_loss = signal.get("max_loss")
            if max_loss is None or max_loss <= 0:
                return False, "IRON_CONDOR must specify max_loss"

            # entry_premium_range is recommended but not strictly required if credit_received is present
            premium_range = signal.get("entry_premium_range")
            if premium_range is None or (isinstance(premium_range, list) and len(premium_range) < 2):
                logger.warning("IRON_CONDOR missing entry_premium_range — will estimate from credit_received")

        return True, ""

    def compute_safe_quantity(
        self, signal: dict, market_data: dict
    ) -> int:
        """
        Calculate the maximum safe quantity (number of lots) based on risk limits.
        Can be used to override Claude's suggested quantity.
        """
        instrument = signal.get("instrument", "NIFTY")
        lot_size = NIFTY_LOT_SIZE if instrument == "NIFTY" else BANKNIFTY_LOT_SIZE

        premium_range = signal.get("entry_premium_range", [0, 0])

        # For IRON_CONDOR, if entry_premium_range is missing, estimate from strikes
        if signal.get("strategy") == "IRON_CONDOR" and (not premium_range or len(premium_range) < 2 or premium_range[1] <= 0):
            credit = signal.get("credit_received", 0)
            if credit > 0:
                premium_range = [credit * 0.8, credit]  # Range around expected credit
                logger.info("IRON_CONDOR: estimated entry_premium_range from credit_received: %s", premium_range)

        if not premium_range or len(premium_range) < 2 or premium_range[1] <= 0:
            return 0

        max_premium = premium_range[1]
        available = market_data.get("available_balance", 0)
        trading_balance = market_data.get("trading_balance", available)

        # Hard guard: if available balance is zero or negative, no trade
        if available <= 0:
            logger.warning(
                "Available balance is %.0f — cannot open new positions", available
            )
            return 0

        # Max cost = per-trade risk limit % of trading balance
        max_cost = trading_balance * MAX_RISK_PER_TRADE
        # Also can't exceed available balance (ensures total capital is never breached)
        max_cost = min(max_cost, available)

        cost_per_lot = max_premium * lot_size

        if cost_per_lot <= 0:
            return 0

        # For straddle/strangle, need to buy 2 legs
        strategy = signal.get("strategy", "")
        if strategy in ("LONG_STRADDLE", "LONG_STRANGLE"):
            cost_per_lot *= 2

        # For credit spreads, cost per lot = max loss = spread width
        if strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD"):
            max_loss_per_lot = signal.get("max_loss")
            if max_loss_per_lot and max_loss_per_lot > 0:
                cost_per_lot = max_loss_per_lot * lot_size
            else:
                # Estimate: spread width × lot_size
                if strategy == "BULL_PUT_SPREAD":
                    sb = signal.get("strike_sell")
                    bb = signal.get("strike_buy")
                else:  # BEAR_CALL_SPREAD
                    sb = signal.get("strike_sell")
                    bb = signal.get("strike_buy")
                width = abs(bb - sb)
                cost_per_lot = width * lot_size if width > 0 else cost_per_lot
                logger.info("%s: estimated cost_per_lot from spread width: %s", strategy, cost_per_lot)

        # For Iron Condor, cost per lot = max loss = wider spread width - credit
        # Use max_loss from signal if available, otherwise estimate from spread width
        if strategy == "IRON_CONDOR":
            max_loss_per_lot = signal.get("max_loss")
            if max_loss_per_lot and max_loss_per_lot > 0:
                cost_per_lot = max_loss_per_lot * lot_size
            else:
                # Estimate: wider spread width × lot_size
                sp = signal.get("strike_sell_put", 0)
                bp = signal.get("strike_buy_put", 0)
                sc = signal.get("strike_sell_call", 0)
                bc = signal.get("strike_buy_call", 0)
                put_width = abs(sp - bp)
                call_width = abs(bc - sc)
                wider = max(put_width, call_width)
                cost_per_lot = wider * lot_size

        safe_qty = max(0, int(max_cost // cost_per_lot))

        # For single-leg strategies (LONG_PUT, LONG_CALL), ensure minimum 1 lot if possible
        is_spread = strategy in ("BULL_PUT_SPREAD", "BEAR_CALL_SPREAD", "IRON_CONDOR")
        if not is_spread and safe_qty == 0 and cost_per_lot > 0:
            available = market_data.get("available_balance", 0)
            if available >= cost_per_lot:
                safe_qty = 1
                logger.info("%s: allowing 1 lot despite risk limit (single-leg strategy)", strategy)

        # Hard cap: prevent outsized positions (e.g. 66 lots on a single spread)
        if safe_qty > MAX_LOTS_PER_ORDER:
            logger.info(
                "Quantity capped: %d → %d (MAX_LOTS_PER_ORDER)", safe_qty, MAX_LOTS_PER_ORDER
            )
            safe_qty = MAX_LOTS_PER_ORDER

        return safe_qty

    def _cross_check_wave(
        self, signal: dict, market_data: dict
    ) -> Optional[str]:
        """
        Cross-check Claude's signal against Elliott Wave position.

        This is a soft gate: returns a warning string (appended to risk_warning)
        but does NOT reject the signal. Claude's decision is respected.

        Args:
            signal: Validated trade signal
            market_data: Current market data with elliott_wave key

        Returns:
            Warning string or None
        """
        wave = market_data.get("elliott_wave", {})
        if not wave.get("wave_count_available"):
            return None
        if wave.get("confidence", 0) < ELLIOTT_WAVE_MIN_CONFIDENCE:
            return None

        strategy = signal.get("strategy", "")
        position = wave.get("current_position", "")
        direction = wave.get("direction", "")

        # LONG_CALL during post-wave-5 of bullish impulse
        if strategy == "LONG_CALL" and position == "post_wave_5" and direction == "bullish":
            return "Wave analysis suggests bearish correction -- LONG_CALL may face headwinds"

        # LONG_PUT during post-wave-5 of bearish impulse
        if strategy == "LONG_PUT" and position == "post_wave_5" and direction == "bearish":
            return "Wave analysis suggests bullish correction -- LONG_PUT may face headwinds"

        # Directional trade during wave 4 consolidation
        if strategy in ("LONG_CALL", "LONG_PUT") and position in ("in_wave_4", "in_correction"):
            return "Wave 4/correction consolidation -- directional trade risky, credit spread may be better"

        # LONG_CALL in wave 5 of bullish (trend exhausting)
        if strategy == "LONG_CALL" and position == "in_wave_5" and direction == "bullish":
            progress = wave.get("wave_progress", 0)
            if progress > 0.7:
                return "Wave 5 nearly complete -- trend exhaustion risk, tighten stops"

        # LONG_PUT in wave 5 of bearish (trend exhausting)
        if strategy == "LONG_PUT" and position == "in_wave_5" and direction == "bearish":
            progress = wave.get("wave_progress", 0)
            if progress > 0.7:
                return "Wave 5 nearly complete -- trend exhaustion risk, tighten stops"

        return None
