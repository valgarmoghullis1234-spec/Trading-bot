"""
Event Calendar — Tracks market-moving events for India.

RBI policy dates, Union Budget, major earnings, expiry days.
Used to determine if today is an "event day" for straddle/strangle strategies.
"""

from datetime import date, datetime

import pytz

IST = pytz.timezone("Asia/Kolkata")

# ─── Known Event Dates (Update periodically) ────────────────────

RBI_POLICY_DATES_2026 = [
    date(2026, 2, 6),    # Feb policy
    date(2026, 4, 8),    # Apr policy
    date(2026, 6, 5),    # Jun policy
    date(2026, 8, 7),    # Aug policy
    date(2026, 10, 2),   # Oct policy
    date(2026, 12, 4),   # Dec policy
]

BUDGET_DATES_2026 = [
    date(2026, 2, 1),    # Union Budget
]

# Weekly expiry days: Thursday for Nifty, Wednesday for BankNifty (as of 2026)
# These are now same-day; Nifty weekly expiry is on Thursday

MAJOR_EVENTS_2026 = {
    date(2026, 1, 26): "Republic Day (market closed)",
    date(2026, 2, 1): "Union Budget 2026",
    date(2026, 2, 6): "RBI Monetary Policy",
    date(2026, 3, 14): "Holi (market closed)",
    date(2026, 4, 8): "RBI Monetary Policy",
    date(2026, 4, 14): "Ambedkar Jayanti / Tamil New Year",
    date(2026, 5, 1): "May Day (market closed)",
    date(2026, 6, 5): "RBI Monetary Policy",
    date(2026, 8, 7): "RBI Monetary Policy",
    date(2026, 8, 15): "Independence Day (market closed)",
    date(2026, 10, 2): "Gandhi Jayanti / RBI Policy",
    date(2026, 11, 4): "Diwali (Muhurat trading)",
    date(2026, 12, 4): "RBI Monetary Policy",
    date(2026, 12, 25): "Christmas (market closed)",
}


def is_event_day(check_date: date = None) -> tuple[bool, str]:
    """
    Check if the given date is a market-moving event day.

    Returns:
        (is_event: bool, description: str)
    """
    if check_date is None:
        check_date = datetime.now(IST).date()

    # Check RBI policy
    if check_date in RBI_POLICY_DATES_2026:
        return True, "RBI Monetary Policy Decision"

    # Check Budget
    if check_date in BUDGET_DATES_2026:
        return True, "Union Budget 2026"

    # Check other major events
    if check_date in MAJOR_EVENTS_2026:
        return True, MAJOR_EVENTS_2026[check_date]

    return False, ""


def is_expiry_day(check_date: date = None) -> bool:
    """
    Check if today is a weekly expiry day.
    Nifty weekly expiry: Thursday (weekday 3)
    """
    if check_date is None:
        check_date = datetime.now(IST).date()
    return check_date.weekday() == 3  # Thursday


def get_days_to_expiry(from_date: date = None) -> int:
    """
    Calculate days to the next weekly expiry (Thursday).
    Returns 0 on expiry day itself.
    """
    if from_date is None:
        from_date = datetime.now(IST).date()

    weekday = from_date.weekday()
    # Thursday = 3
    if weekday <= 3:
        return 3 - weekday
    else:
        return 7 - weekday + 3


def get_current_week_expiry(from_date: date = None) -> date:
    """Get the date of the current week's expiry (Thursday)."""
    if from_date is None:
        from_date = datetime.now(IST).date()

    days_ahead = get_days_to_expiry(from_date)
    return from_date + __import__("datetime").timedelta(days=days_ahead)
