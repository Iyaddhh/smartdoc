"""Bounded single-runtime login admission, independent of account existence/portal."""
import hashlib
import hmac
import math
import threading
import time
from collections import OrderedDict

from fastapi import HTTPException
from app.core.config import settings


class LoginThrottle:
    def __init__(self, limit=5, window=60, capacity=20_000, clock=time.monotonic, evict_oldest=False):
        self.limit, self.window, self.capacity, self.clock = limit, window, capacity, clock
        self.evict_oldest = evict_oldest
        self.entries = OrderedDict()
        self.lock = threading.Lock()

    def reset(self):
        with self.lock:
            self.entries.clear()

    def _key(self, email, ip):
        return hmac.new(settings.JWT_ACCESS_SECRET.encode(),
                        (email.strip().lower() + "\0" + ip).encode(), hashlib.sha256).digest()

    def clear(self, email, ip=""):
        with self.lock:
            self.entries.pop(self._key(email, ip), None)

    def reserve(self, email, ip=""):
        key = self._key(email, ip)
        with self.lock:
            now = self.clock()
            while self.entries and next(iter(self.entries.values()))[0] <= now:
                self.entries.popitem(last=False)
            entry = self.entries.get(key)
            if entry and entry[1] < self.limit:
                entry[1] += 1
                return
            if not entry and self.evict_oldest and len(self.entries) >= self.capacity:
                self.entries.popitem(last=False)
            if entry:
                retry = entry[0] - now
            elif len(self.entries) >= self.capacity:
                retry = next(iter(self.entries.values()))[0] - now
            else:
                self.entries[key] = [now + self.window, 1]
                return
        raise HTTPException(429, "Terlalu banyak percobaan login. Coba kembali beberapa saat lagi.",
                            headers={"Retry-After": str(max(1, math.ceil(retry)))})


login_throttle = LoginThrottle()
# T-195: independent of the (spoofable) client IP. A correct password or a reset clears it.
account_throttle = LoginThrottle(limit=10, window=900, evict_oldest=True)
# T-196: auth emails per address and purpose (the second key part).
mail_throttle = LoginThrottle(limit=3, window=900, evict_oldest=True)
