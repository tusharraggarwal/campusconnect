"""Small in-memory sliding-window limiter.

State is per process and resets on restart. That is enough for a single
instance; move it to a shared store (e.g. Redis) before running several.
"""
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException


class RateLimiter:
    def __init__(self):
        self._hits: dict[str, deque] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, limit: int, window: int, detail: str) -> None:
        """Record one attempt, or raise 429 if the limit is already reached."""
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] <= now - window:
                hits.popleft()
            if len(hits) >= limit:
                retry = int(hits[0] + window - now) + 1
                raise HTTPException(status_code=429, detail=detail, headers={"Retry-After": str(retry)})
            hits.append(now)

    def allow(self, key: str, limit: int, window: int) -> bool:
        """Like hit(), for things to skip quietly instead of refusing the request."""
        try:
            self.hit(key, limit, window, "")
        except HTTPException:
            return False
        return True

    def reset(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def clear(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
