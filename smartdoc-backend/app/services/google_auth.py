"""OpenID Connect Google dengan endpoints tetap dan validasi token server-side."""
import asyncio
import base64
import hashlib
import hmac
from urllib.parse import urlencode

import httpx
import jwt
from pydantic import EmailStr, TypeAdapter, ValidationError
from app.core.config import settings

AUTHORIZE_URL = "https://accounts.google.com/o/oauth2/v2/auth"
TOKEN_URL = "https://oauth2.googleapis.com/token"
JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs"
ISSUERS = ("https://accounts.google.com", "accounts.google.com")
_keys = jwt.PyJWKClient(JWKS_URL, cache_jwk_set=True, lifespan=3600, timeout=5)
_email = TypeAdapter(EmailStr)


class GoogleAuthError(Exception):
    """Kode aman; tidak membawa respons provider atau credentials."""
    def __init__(self, code="invalid"):
        self.code = code
        super().__init__(code)


def proof(purpose: str, state: str, binding: str) -> str:
    raw = hmac.new(settings.JWT_ACCESS_SECRET.encode(), f"google:{purpose}:{state}:{binding}".encode(), hashlib.sha256).digest()
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def authorization_url(state: str, binding: str) -> str:
    verifier = proof("pkce", state, binding)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).rstrip(b"=").decode()
    return AUTHORIZE_URL + "?" + urlencode(dict(client_id=settings.GOOGLE_CLIENT_ID,
        redirect_uri=settings.GOOGLE_REDIRECT_URI, response_type="code", scope="openid email profile",
        state=state, nonce=proof("nonce", state, binding), code_challenge=challenge,
        code_challenge_method="S256", prompt="select_account"))


def validate_id_token(token: str, nonce: str) -> dict:
    try:
        header = jwt.get_unverified_header(token)
        if header.get("alg") != "RS256" or not isinstance(header.get("kid"), str):
            raise GoogleAuthError()
        key = _keys.get_signing_key_from_jwt(token).key
        claims = jwt.decode(token, key, algorithms=["RS256"], audience=settings.GOOGLE_CLIENT_ID,
            issuer=ISSUERS, options={"require": ["exp", "iat", "iss", "aud", "sub", "nonce", "email", "email_verified"]})
        if (claims["aud"] != settings.GOOGLE_CLIENT_ID
                or claims.get("azp", settings.GOOGLE_CLIENT_ID) != settings.GOOGLE_CLIENT_ID
                or type(claims["exp"]) is not int or type(claims["iat"]) is not int
                or claims["exp"] <= claims["iat"]
                or not isinstance(claims["sub"], str) or not 1 <= len(claims["sub"]) <= 255
                or claims["email_verified"] is not True or not isinstance(claims["nonce"], str)
                or not hmac.compare_digest(claims["nonce"], nonce)
                or not isinstance(claims["email"], str) or len(claims["email"]) > 254):
            raise GoogleAuthError()
        claims["email"] = str(_email.validate_python(claims["email"])).lower()
        return claims
    except jwt.PyJWKClientConnectionError:
        raise GoogleAuthError("unavailable") from None
    except (jwt.PyJWTError, ValidationError, ValueError, TypeError, KeyError):
        raise GoogleAuthError() from None


async def exchange_code(code: str, state: str, binding: str) -> dict:
    try:
        async with httpx.AsyncClient(timeout=10, trust_env=False, follow_redirects=False) as client:
            response = await client.post(TOKEN_URL, data=dict(client_id=settings.GOOGLE_CLIENT_ID,
                client_secret=settings.GOOGLE_CLIENT_SECRET, code=code, grant_type="authorization_code",
                redirect_uri=settings.GOOGLE_REDIRECT_URI, code_verifier=proof("pkce", state, binding)))
        if response.status_code != 200:
            raise GoogleAuthError("unavailable" if response.status_code >= 500 else "invalid")
        body = response.json()
        token = body.get("id_token") if isinstance(body, dict) else None
        if not isinstance(token, str) or not 1 <= len(token) <= 16384:
            raise GoogleAuthError()
        return await asyncio.to_thread(validate_id_token, token, proof("nonce", state, binding))
    except (httpx.HTTPError, ValueError):
        raise GoogleAuthError("unavailable") from None
