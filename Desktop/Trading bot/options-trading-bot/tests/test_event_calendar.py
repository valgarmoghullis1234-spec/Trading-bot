"""Unit tests for event calendar."""

import pytest
from datetime import date
from data.event_calendar import is_event_day, is_expiry_day, get_days_to_expiry, get_current_week_expiry


class TestEventDay:
    def test_rbi_policy_is_event(self):
        is_event, desc = is_event_day(date(2026, 4, 8))
        assert is_event is True
        assert "RBI" in desc

    def test_budget_is_event(self):
        is_event, desc = is_event_day(date(2026, 2, 1))
        assert is_event is True
        assert "Budget" in desc

    def test_regular_day_not_event(self):
        is_event, desc = is_event_day(date(2026, 4, 7))
        assert is_event is False
        assert desc == ""


class TestExpiryDay:
    def test_thursday_is_expiry(self):
        # 2026-04-02 is Thursday
        assert is_expiry_day(date(2026, 4, 2)) is True

    def test_friday_not_expiry(self):
        assert is_expiry_day(date(2026, 4, 3)) is False

    def test_wednesday_not_expiry(self):
        assert is_expiry_day(date(2026, 4, 1)) is False


class TestDaysToExpiry:
    def test_thursday_is_zero(self):
        assert get_days_to_expiry(date(2026, 4, 2)) == 0

    def test_monday(self):
        assert get_days_to_expiry(date(2026, 3, 30)) == 3

    def test_friday(self):
        # Friday (weekday 4) to next Thursday = 6 days
        assert get_days_to_expiry(date(2026, 4, 3)) == 6

    def test_wednesday(self):
        assert get_days_to_expiry(date(2026, 4, 1)) == 1


class TestCurrentWeekExpiry:
    def test_from_monday(self):
        assert get_current_week_expiry(date(2026, 3, 30)) == date(2026, 4, 2)

    def test_from_thursday(self):
        assert get_current_week_expiry(date(2026, 4, 2)) == date(2026, 4, 2)

    def test_from_friday(self):
        assert get_current_week_expiry(date(2026, 4, 3)) == date(2026, 4, 9)


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
