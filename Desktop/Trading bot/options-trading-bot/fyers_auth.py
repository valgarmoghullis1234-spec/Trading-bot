"""
Fyers OAuth 2.0 Authentication Helper.

Fyers tokens expire daily. This module handles:
1. Generating the auth URL for initial login
2. Exchanging the auth code for an access token
3. Saving/loading tokens to disk for reuse within the day
4. Validating token by calling get_profile()

Usage:
    python fyers_auth.py          # Interactive: opens browser, you paste the redirect URL
    python fyers_auth.py --url <redirect_url>   # Non-interactive: pass redirect URL directly
"""

import json
import logging
import sys
from datetime import datetime
from pathlib import Path

import pytz

logger = logging.getLogger("fyers_auth")

IST = pytz.timezone("Asia/Kolkata")
TOKEN_FILE = Path(__file__).parent / ".fyers_token.json"


def get_auth_url(client_id: str, redirect_uri: str, secret_key: str) -> str:
    """Generate the Fyers OAuth login URL. User must open this in browser."""
    from fyers_apiv3 import fyersModel

    session = fyersModel.SessionModel(
        client_id=client_id,
        secret_key=secret_key,
        redirect_uri=redirect_uri,
        response_type="code",
        grant_type="authorization_code",
    )
    return session.generate_authcode()


def exchange_auth_code(
    client_id: str, secret_key: str, redirect_uri: str, auth_code: str
) -> str:
    """Exchange the auth code from redirect URL for an access token."""
    from fyers_apiv3 import fyersModel

    session = fyersModel.SessionModel(
        client_id=client_id,
        secret_key=secret_key,
        redirect_uri=redirect_uri,
        response_type="code",
        grant_type="authorization_code",
    )
    session.set_token(auth_code)
    response = session.generate_token()

    if response.get("s") != "ok":
        raise RuntimeError(f"Token generation failed: {response}")

    access_token = response["access_token"]
    save_token(access_token)
    return access_token


def save_token(access_token: str):
    """Save token with today's date so we know when it expires."""
    data = {
        "access_token": access_token,
        "date": datetime.now(IST).strftime("%Y-%m-%d"),
    }
    TOKEN_FILE.write_text(json.dumps(data))
    logger.info("Token saved to %s", TOKEN_FILE)


def load_token() -> str | None:
    """Load today's token if it exists. Returns None if expired (different day)."""
    if not TOKEN_FILE.exists():
        return None

    data = json.loads(TOKEN_FILE.read_text())
    today = datetime.now(IST).strftime("%Y-%m-%d")
    if data.get("date") != today:
        logger.info("Token expired (from %s, today is %s)", data.get("date"), today)
        return None

    return data.get("access_token")


def get_fyers_client(client_id: str, access_token: str):
    """Create and return a Fyers API client instance."""
    from fyers_apiv3 import fyersModel

    fyers = fyersModel.FyersModel(
        client_id=client_id,
        token=access_token,
        is_async=False,
        log_path=str(Path(__file__).parent / "logs"),
    )
    return fyers


def validate_token(fyers) -> bool:
    """Validate the token by calling get_profile(). Returns True if valid."""
    try:
        profile = fyers.get_profile()
        if profile.get("s") == "ok":
            name = profile.get("data", {}).get("name", "Unknown")
            logger.info("Fyers connection validated. User: %s", name)
            return True
        logger.warning("Profile check returned: %s", profile)
        return False
    except Exception as e:
        logger.error("Token validation failed: %s", e)
        return False


def extract_auth_code_from_url(redirect_url: str) -> str:
    """Extract the auth_code parameter from the Fyers redirect URL."""
    from urllib.parse import urlparse, parse_qs

    parsed = urlparse(redirect_url)
    params = parse_qs(parsed.query)

    if "auth_code" in params:
        return params["auth_code"][0]

    # Fyers sometimes puts it in the fragment
    if parsed.fragment:
        frag_params = parse_qs(parsed.fragment)
        if "auth_code" in frag_params:
            return frag_params["auth_code"][0]

    raise ValueError(
        f"Could not find auth_code in URL: {redirect_url}\n"
        "Expected format: ...?auth_code=XXXXX..."
    )


def interactive_auth(client_id: str, secret_key: str, redirect_uri: str) -> str:
    """
    Full interactive auth flow:
    1. Print auth URL
    2. User opens in browser, logs in, gets redirected
    3. User pastes the redirect URL
    4. We extract auth code and get token
    """
    auth_url = get_auth_url(client_id, redirect_uri, secret_key)
    print(f"\n{'='*60}")
    print("FYERS AUTHENTICATION")
    print(f"{'='*60}")
    print(f"\n1. Open this URL in your browser:\n\n{auth_url}\n")
    print("2. Log in with your Fyers credentials")
    print("3. After login, you'll be redirected. Copy the FULL redirect URL.")
    print(f"{'='*60}\n")

    redirect_url = input("Paste the redirect URL here: ").strip()
    auth_code = extract_auth_code_from_url(redirect_url)
    access_token = exchange_auth_code(client_id, secret_key, redirect_uri, auth_code)
    print(f"\nToken obtained and saved successfully.")
    return access_token


def get_authenticated_client():
    """
    Main entry point: returns an authenticated Fyers client.
    Tries saved token first, falls back to interactive auth.
    """
    from config import FYERS_CLIENT_ID, FYERS_SECRET_KEY, FYERS_REDIRECT_URI

    if not FYERS_CLIENT_ID or not FYERS_SECRET_KEY:
        raise RuntimeError(
            "FYERS_CLIENT_ID and FYERS_SECRET_KEY must be set in .env file. "
            "See .env.example for the template."
        )

    # Try loading today's saved token
    access_token = load_token()
    if access_token:
        fyers = get_fyers_client(FYERS_CLIENT_ID, access_token)
        if validate_token(fyers):
            logger.info("Using saved token for today")
            return fyers
        logger.warning("Saved token invalid, re-authenticating")

    # Interactive auth needed
    access_token = interactive_auth(
        FYERS_CLIENT_ID, FYERS_SECRET_KEY, FYERS_REDIRECT_URI
    )
    fyers = get_fyers_client(FYERS_CLIENT_ID, access_token)

    if not validate_token(fyers):
        raise RuntimeError("Authentication succeeded but token validation failed")

    return fyers


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)

    if "--url" in sys.argv:
        idx = sys.argv.index("--url") + 1
        if idx < len(sys.argv):
            from config import FYERS_CLIENT_ID, FYERS_SECRET_KEY, FYERS_REDIRECT_URI
            auth_code = extract_auth_code_from_url(sys.argv[idx])
            token = exchange_auth_code(
                FYERS_CLIENT_ID, FYERS_SECRET_KEY, FYERS_REDIRECT_URI, auth_code
            )
            print(f"Token saved. Run your bot now.")
        else:
            print("Usage: python fyers_auth.py --url <redirect_url>")
    else:
        client = get_authenticated_client()
        print("Authenticated successfully!")
