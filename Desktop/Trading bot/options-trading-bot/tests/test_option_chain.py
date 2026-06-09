"""
Unit tests for Option Chain analysis — PCR, Max Pain, OI.
Uses mock option chain data (no API needed).
"""

import pytest
from data.option_chain import OptionChainAnalyzer


def mock_chain():
    """Create a realistic mock option chain for Nifty around 22500."""
    return [
        # CE options
        {"strike_price": 22300, "option_type": "CE", "oi": 50000, "ltp": 250.0, "expiry": "03APR26"},
        {"strike_price": 22400, "option_type": "CE", "oi": 80000, "ltp": 170.0, "expiry": "03APR26"},
        {"strike_price": 22500, "option_type": "CE", "oi": 120000, "ltp": 100.0, "expiry": "03APR26"},
        {"strike_price": 22600, "option_type": "CE", "oi": 150000, "ltp": 55.0, "expiry": "03APR26"},
        {"strike_price": 22700, "option_type": "CE", "oi": 90000, "ltp": 25.0, "expiry": "03APR26"},
        # PE options
        {"strike_price": 22300, "option_type": "PE", "oi": 90000, "ltp": 20.0, "expiry": "03APR26"},
        {"strike_price": 22400, "option_type": "PE", "oi": 130000, "ltp": 45.0, "expiry": "03APR26"},
        {"strike_price": 22500, "option_type": "PE", "oi": 110000, "ltp": 95.0, "expiry": "03APR26"},
        {"strike_price": 22600, "option_type": "PE", "oi": 70000, "ltp": 160.0, "expiry": "03APR26"},
        {"strike_price": 22700, "option_type": "PE", "oi": 40000, "ltp": 240.0, "expiry": "03APR26"},
    ]


@pytest.fixture
def analyzer():
    """Create analyzer with a mock fyers client (not used in unit tests)."""
    return OptionChainAnalyzer(fyers_client=None)


class TestATMStrike:
    def test_exact_atm(self, analyzer):
        assert analyzer.get_atm_strike(22500.0, 50) == 22500

    def test_round_up(self, analyzer):
        assert analyzer.get_atm_strike(22530.0, 50) == 22550

    def test_round_down(self, analyzer):
        assert analyzer.get_atm_strike(22510.0, 50) == 22500

    def test_banknifty_interval(self, analyzer):
        assert analyzer.get_atm_strike(48750.0, 100) == 48800
        assert analyzer.get_atm_strike(48700.0, 100) == 48700


class TestPCR:
    def test_pcr_calculation(self, analyzer):
        chain = mock_chain()
        pcr = analyzer.compute_pcr(chain)
        # Total CE OI = 50000+80000+120000+150000+90000 = 490000
        # Total PE OI = 90000+130000+110000+70000+40000 = 440000
        expected = round(440000 / 490000, 3)
        assert pcr == expected

    def test_pcr_empty_chain(self, analyzer):
        assert analyzer.compute_pcr([]) == 0.0

    def test_pcr_no_calls(self, analyzer):
        chain = [{"strike_price": 22500, "option_type": "PE", "oi": 1000}]
        assert analyzer.compute_pcr(chain) == 0.0


class TestMaxPain:
    def test_max_pain_returns_valid_strike(self, analyzer):
        chain = mock_chain()
        mp = analyzer.compute_max_pain(chain)
        assert mp in [22300, 22400, 22500, 22600, 22700]

    def test_max_pain_empty_chain(self, analyzer):
        assert analyzer.compute_max_pain([]) == 0

    def test_max_pain_is_integer(self, analyzer):
        chain = mock_chain()
        mp = analyzer.compute_max_pain(chain)
        assert isinstance(mp, int)


class TestTopOI:
    def test_top_call_oi(self, analyzer):
        chain = mock_chain()
        result = analyzer.get_top_oi_strikes(chain)
        # Highest CE OI is 150000 at 22600
        assert result["top_call_oi_strike"] == 22600
        assert result["top_call_oi"] == 150000

    def test_top_put_oi(self, analyzer):
        chain = mock_chain()
        result = analyzer.get_top_oi_strikes(chain)
        # Highest PE OI is 130000 at 22400
        assert result["top_put_oi_strike"] == 22400
        assert result["top_put_oi"] == 130000

    def test_empty_chain(self, analyzer):
        result = analyzer.get_top_oi_strikes([])
        assert result["top_call_oi_strike"] == 0
        assert result["top_put_oi_strike"] == 0


class TestATMPremiums:
    def test_atm_premiums(self, analyzer):
        chain = mock_chain()
        result = analyzer.get_atm_premiums(chain, 22500)
        assert result["atm_ce_premium"] == 100.0
        assert result["atm_pe_premium"] == 95.0

    def test_missing_strike(self, analyzer):
        chain = mock_chain()
        result = analyzer.get_atm_premiums(chain, 22800)
        assert result["atm_ce_premium"] == 0.0
        assert result["atm_pe_premium"] == 0.0


class TestStrikeOI:
    def test_get_specific_strike_oi(self, analyzer):
        chain = mock_chain()
        assert analyzer.get_strike_oi(chain, 22500, "CE") == 120000
        assert analyzer.get_strike_oi(chain, 22500, "PE") == 110000

    def test_missing_strike(self, analyzer):
        chain = mock_chain()
        assert analyzer.get_strike_oi(chain, 99999, "CE") == 0


class TestExpiry:
    def test_get_expiry_dates(self, analyzer):
        chain = mock_chain()
        expiries = analyzer.get_expiry_dates(chain)
        assert "03APR26" in expiries


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
