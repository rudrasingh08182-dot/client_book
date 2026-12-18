"""Tiny in-memory login throttle (per process). Good enough for a single
Render/Railway instance; move to Redis if you ever run several workers."""
import threading
import time
from fastapi import HTTPException, status

MAX_FAILURES = 5
LOCK_SECONDS = 15 * 60
WINDOW_SECONDS = 15 * 60

_lock = threading.Lock()
_failures: dict[str, list[float]] = {}


def _prune(key: str, now: float) -> list[float]:
    recent = [t for t in _failures.get(key, []) if now - t < WINDOW_SECONDS]
    if recent:
        _failures[key] = recent
    else:
        _failures.pop(key, None)
    return recent


def check(key: str) -> None:
    now = time.time()
    with _lock:
        recent = _prune(key, now)
        if len(recent) >= MAX_FAILURES:
            wait = int(LOCK_SECONDS - (now - recent[0]))
            if wait > 0:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Too many failed attempts. Try again in {max(wait // 60, 1)} minute(s).",
                )


def record_failure(key: str) -> None:
    with _lock:
        _failures.setdefault(key, []).append(time.time())


def reset(key: str) -> None:
    with _lock:
        _failures.pop(key, None)
