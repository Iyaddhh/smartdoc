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
    def __init__(self, limit=5, window=60, capacity=20_000, clock=time.monotonic):
        self.limit, self.window, self.capacity, self.clock = limit, window, capacity, clock
        self.entries = OrderedDict()
        self.lock = threading.Lock()

    def reset(self):
        with self.lock:
            self.entries.clear()

    def reserve(self, email, ip):
        key = hmac.new(settings.JWT_ACCESS_SECRET.encode(),
                       (email.strip().lower() + "\0" + ip).encode(), hashlib.sha256).digest()
        with self.lock:
            now = self.clock()
            while self.entries and next(iter(self.entries.values()))[0] <= now:
                self.entries.popitem(last=False)
            entry = self.entries.get(key)
            if entry and entry[1] < self.limit:
                entry[1] += 1
                return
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
