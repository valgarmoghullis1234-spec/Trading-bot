"""
Basic market data fetch test — validates Fyers API connectivity.

Run this after completing authentication:
    python -m tests.test_market_data_fetch

This is NOT a unit test — it's an integration smoke test that hits the live Fyers API.
"""

import sys
from pathlib import Path

# Add project root to path
sys.path.insert(0, str(Path(__file__).parent.parent))


def test_fetch_nifty_spot():
    """Fetch Nifty 50 spot price via Fyers API."""
    from fyers_auth import get_authenticated_client

    fyers = get_authenticated_client()

    # Fetch Nifty 50 quote
    data = {"symbols": "NSE:NIFTY50-INDEX"}
    response = fyers.quotes(data)

    print(f"\n{'='*50}")
    print("NIFTY 50 SPOT PRICE TEST")
    print(f"{'='*50}")

    if response.get("s") == "ok":
        quote = response["d"][0]["v"]
        print(f"  Symbol:     {quote.get('symbol', 'N/A')}")
        print(f"  LTP:        ₹{quote.get('lp', 'N/A')}")
        print(f"  Open:       ₹{quote.get('open_price', 'N/A')}")
        print(f"  High:       ₹{quote.get('high_price', 'N/A')}")
        print(f"  Low:        ₹{quote.get('low_price', 'N/A')}")
        print(f"  Prev Close: ₹{quote.get('prev_close_price', 'N/A')}")
        print(f"  Change:     {quote.get('ch', 'N/A')} ({quote.get('chp', 'N/A')}%)")
        print(f"\n  ✓ Nifty spot fetch successful")
        return True
    else:
        print(f"  ✗ Failed: {response}")
        return False


def test_fetch_banknifty_spot():
    """Fetch BankNifty spot price."""
    from fyers_auth import get_authenticated_client

    fyers = get_authenticated_client()

    data = {"symbols": "NSE:NIFTYBANK-INDEX"}
    response = fyers.quotes(data)

    print(f"\n{'='*50}")
    print("BANKNIFTY SPOT PRICE TEST")
    print(f"{'='*50}")

    if response.get("s") == "ok":
        quote = response["d"][0]["v"]
        print(f"  Symbol: {quote.get('symbol', 'N/A')}")
        print(f"  LTP:    ₹{quote.get('lp', 'N/A')}")
        print(f"\n  ✓ BankNifty spot fetch successful")
        return True
    else:
        print(f"  ✗ Failed: {response}")
        return False


def test_fetch_profile():
    """Validate authentication by fetching user profile."""
    from fyers_auth import get_authenticated_client

    fyers = get_authenticated_client()
    profile = fyers.get_profile()

    print(f"\n{'='*50}")
    print("USER PROFILE TEST")
    print(f"{'='*50}")

    if profile.get("s") == "ok":
        data = profile.get("data", {})
        print(f"  Name:     {data.get('name', 'N/A')}")
        print(f"  Email:    {data.get('email_id', 'N/A')}")
        print(f"  FY ID:    {data.get('fy_id', 'N/A')}")
        print(f"\n  ✓ Profile fetch successful")
        return True
    else:
        print(f"  ✗ Failed: {profile}")
        return False


def test_fetch_funds():
    """Fetch available balance / funds."""
    from fyers_auth import get_authenticated_client

    fyers = get_authenticated_client()
    funds = fyers.funds()

    print(f"\n{'='*50}")
    print("FUNDS / BALANCE TEST")
    print(f"{'='*50}")

    if funds.get("s") == "ok":
        fund_data = funds.get("fund_limit", [])
        for item in fund_data:
            if item.get("title") == "Total Balance":
                print(f"  Total Balance: ₹{item.get('equityAmount', 'N/A')}")
            elif item.get("title") == "Available Balance":
                print(f"  Available:     ₹{item.get('equityAmount', 'N/A')}")
        print(f"\n  ✓ Funds fetch successful")
        return True
    else:
        print(f"  ✗ Failed: {funds}")
        return False


def test_fetch_option_chain():
    """Fetch Nifty option chain (basic test)."""
    from fyers_auth import get_authenticated_client

    fyers = get_authenticated_client()

    data = {
        "symbol": "NSE:NIFTY50-INDEX",
        "strikecount": 5,
        "timestamp": "",
    }
    response = fyers.optionchain(data)

    print(f"\n{'='*50}")
    print("OPTION CHAIN TEST (NIFTY, 5 strikes)")
    print(f"{'='*50}")

    if response.get("s") == "ok":
        chain = response.get("data", {}).get("optionsChain", [])
        print(f"  Strikes returned: {len(chain)}")
        if chain:
            first = chain[0]
            print(f"  Sample: {first.get('symbol', 'N/A')} | "
                  f"Strike: {first.get('strike_price', 'N/A')} | "
                  f"OI: {first.get('oi', 'N/A')}")
        print(f"\n  ✓ Option chain fetch successful")
        return True
    else:
        print(f"  ✗ Failed: {response}")
        return False


if __name__ == "__main__":
    import logging
    logging.basicConfig(level=logging.INFO)

    print("\n" + "=" * 60)
    print("  FYERS API CONNECTIVITY SMOKE TEST")
    print("=" * 60)
    print("  This test hits the LIVE Fyers API.")
    print("  Make sure you have authenticated first (python fyers_auth.py)")
    print("=" * 60)

    results = []
    for test_fn in [
        test_fetch_profile,
        test_fetch_funds,
        test_fetch_nifty_spot,
        test_fetch_banknifty_spot,
        test_fetch_option_chain,
    ]:
        try:
            results.append((test_fn.__name__, test_fn()))
        except Exception as e:
            print(f"\n  ✗ {test_fn.__name__} EXCEPTION: {e}")
            results.append((test_fn.__name__, False))

    print(f"\n{'='*50}")
    print("RESULTS SUMMARY")
    print(f"{'='*50}")
    for name, passed in results:
        status = "✓ PASS" if passed else "✗ FAIL"
        print(f"  {status}  {name}")

    passed = sum(1 for _, p in results if p)
    print(f"\n  {passed}/{len(results)} tests passed")
