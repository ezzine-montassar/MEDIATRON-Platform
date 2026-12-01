"""Minimal in-process sliding-window rate limiter for the public, unauthenticated
POST endpoints (contact form, newsletter subscribe).

Deliberately not Redis/slowapi: a single FastAPI process serving a lab site
doesn't need distributed limits, and this keeps the dependency list short
(same spirit as the in-process APScheduler). State is per-process and resets
on restart — acceptable for basic abuse dampening.
"""
import time
from collections import defaultdict

from fastapi import HTTPException, Request, status


class SlidingWindowLimiter:
    def __init__(self, max_calls: int, window_seconds: float) -> None:
        self.max_calls = max_calls
        self.window = window_seconds
        self._hits: dict[str, list[float]] = defaultdict(list)

    def hit(self, key: str) -> bool:
        """Records a call for `key`; returns False if it's over the limit."""
        now = time.monotonic()
        recent = [t for t in self._hits[key] if now - t < self.window]
        if len(recent) >= self.max_calls:
            self._hits[key] = recent
            return False
        recent.append(now)
        self._hits[key] = recent
        return True


def client_key(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def enforce(limiter: SlidingWindowLimiter, request: Request) -> None:
    if not limiter.hit(client_key(request)):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "Too many requests — please wait a minute and try again.",
        )
