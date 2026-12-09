"""Client IP for rate limits behind trusted proxies (T-190).

Forwarding headers are read only when TRUST_PROXY is enabled and the direct peer
belongs to TRUSTED_PROXY_CIDRS (Caddy on the host reaches the container through the
private Docker gateway). Vercel's client header is not signed: a caller that reaches
the API directly can spoof it to dodge per-IP limits; job admission, execution slots
and size limits still bound server load.
"""
import ipaddress
from functools import lru_cache

from app.core.config import settings

VERCEL_HEADER = "x-vercel-forwarded-for"
FORWARDED_HEADER = "x-forwarded-for"


@lru_cache(maxsize=8)
def _networks(raw: str):
    networks = []
    for part in raw.split(","):
        part = part.strip()
        if part:
            networks.append(ipaddress.ip_network(part, strict=False))
    return tuple(networks)


def _ip(value: str | None):
    if not value:
        return None
    try:
        return str(ipaddress.ip_address(value.strip()))
    except ValueError:
        return None


def _trusted(peer: str | None) -> bool:
    address = _ip(peer)
    if not address:
        return False
    parsed = ipaddress.ip_address(address)
    return any(parsed in network for network in _networks(settings.TRUSTED_PROXY_CIDRS))


def client_ip(request) -> str:
    peer = request.client.host if request.client else "127.0.0.1"
    if not (settings.TRUST_PROXY and _trusted(peer)):
        return peer
    vercel = request.headers.get(VERCEL_HEADER, "")
    candidate = _ip(vercel.split(",")[0]) if vercel else None
    if candidate:
        return candidate
    forwarded = request.headers.get(FORWARDED_HEADER, "")
    if forwarded:
        candidate = _ip(forwarded.split(",")[-1])
        if candidate:
            return candidate
    return peer
