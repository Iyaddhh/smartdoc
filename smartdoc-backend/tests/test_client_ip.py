"""T-190: client IP behind trusted proxies (Caddy/Vercel) for rate limits and login throttle."""
import pytest
from httpx import ASGITransport, AsyncClient
from starlette.requests import Request

from app.core.client_ip import client_ip
from app.core.config import settings
from app.core.limiter import rate_limit_identity
from app.main import app


def request(peer="172.18.0.1", headers=None):
    scope = {"type": "http", "method": "GET", "path": "/", "query_string": b"",
             "client": (peer, 40000) if peer else None,
             "headers": [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]}
    return Request(scope)


@pytest.fixture
def trust(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY", True)
    monkeypatch.setattr(settings, "TRUSTED_PROXY_CIDRS", "127.0.0.1/32,::1/128,172.16.0.0/12")


def test_headers_ignored_when_trust_proxy_disabled(monkeypatch):
    monkeypatch.setattr(settings, "TRUST_PROXY", False)
    r = request(headers={"X-Vercel-Forwarded-For": "203.0.113.7", "X-Forwarded-For": "198.51.100.1"})
    assert client_ip(r) == "172.18.0.1"


def test_headers_ignored_from_untrusted_peer(trust):
    r = request(peer="203.0.113.50", headers={"X-Vercel-Forwarded-For": "198.51.100.9", "X-Forwarded-For": "198.51.100.8"})
    assert client_ip(r) == "203.0.113.50"


def test_trusted_peer_prefers_vercel_client(trust):
    r = request(headers={"X-Vercel-Forwarded-For": "203.0.113.7, 10.0.0.1", "X-Forwarded-For": "52.77.248.43"})
    assert client_ip(r) == "203.0.113.7"


def test_trusted_peer_uses_last_forwarded_for_from_caddy(trust):
    r = request(headers={"X-Forwarded-For": "198.51.100.66, 103.130.165.117"})
    assert client_ip(r) == "103.130.165.117"


@pytest.mark.parametrize("headers", [
    {"X-Vercel-Forwarded-For": "not-an-ip", "X-Forwarded-For": "junk"},
    {"X-Vercel-Forwarded-For": "", "X-Forwarded-For": ""},
    {},
])
def test_invalid_headers_fall_back_to_peer(trust, headers):
    assert client_ip(request(headers=headers)) == "172.18.0.1"


def test_invalid_vercel_value_falls_back_to_forwarded_for(trust):
    r = request(headers={"X-Vercel-Forwarded-For": "999.1.1.1", "X-Forwarded-For": "198.51.100.4"})
    assert client_ip(r) == "198.51.100.4"


def test_ipv6_client_and_missing_peer(trust):
    assert client_ip(request(headers={"X-Vercel-Forwarded-For": "2001:db8::1"})) == "2001:db8::1"
    assert client_ip(request(peer=None)) == "127.0.0.1"


def test_anonymous_rate_identity_uses_client_ip(trust):
    assert rate_limit_identity(request(headers={"X-Vercel-Forwarded-For": "203.0.113.7"})) == "ip:203.0.113.7"


@pytest.mark.asyncio
async def test_guest_preview_limit_is_per_client(trust, monkeypatch):
    """Two visitors through the same proxy no longer share one Guest bucket."""
    async with AsyncClient(transport=ASGITransport(app=app, client=("172.18.0.1", 40000)), base_url="http://test") as c:
        def send(ip):
            return c.post("/api/guest/preview", headers={"X-Vercel-Forwarded-For": ip},
                          files={"file": ("x.exe", b"synthetic", "application/octet-stream")})
        limit = int(settings.PREVIEW_RATE_LIMIT.split("/")[0])
        for _ in range(limit):
            assert (await send("203.0.113.10")).status_code != 429
        assert (await send("203.0.113.10")).status_code == 429
        assert (await send("203.0.113.20")).status_code != 429


@pytest.mark.asyncio
async def test_spoofed_header_from_untrusted_peer_shares_peer_bucket(trust):
    async with AsyncClient(transport=ASGITransport(app=app, client=("198.51.100.200", 40000)), base_url="http://test") as c:
        limit = int(settings.PREVIEW_RATE_LIMIT.split("/")[0])
        statuses = []
        for i in range(limit + 1):
            r = await c.post("/api/guest/preview", headers={"X-Vercel-Forwarded-For": f"203.0.113.{i + 1}"},
                             files={"file": ("x.exe", b"synthetic", "application/octet-stream")})
            statuses.append(r.status_code)
        assert statuses[-1] == 429
