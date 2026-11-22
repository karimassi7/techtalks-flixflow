import time
from threading import Lock


class LoginRateLimiter:
    def __init__(self, max_attempts: int = 5, window_seconds: int = 900) -> None:
        self.max_attempts = max_attempts
        self.window_seconds = window_seconds
        self._failures: dict[str, list[float]] = {}
        self._lock = Lock()

    def is_limited(self, email: str) -> bool:
        with self._lock:
            return len(self._recent(email)) >= self.max_attempts

    def record_failure(self, email: str) -> None:
        with self._lock:
            attempts = self._recent(email)
            attempts.append(time.monotonic())
            self._failures[email] = attempts

    def reset(self, email: str) -> None:
        with self._lock:
            self._failures.pop(email, None)

    def clear(self) -> None:
        with self._lock:
            self._failures.clear()

    def _recent(self, email: str) -> list[float]:
        now = time.monotonic()
        recent = [
            stamp
            for stamp in self._failures.get(email, [])
            if now - stamp < self.window_seconds
        ]
        if recent:
            self._failures[email] = recent
        else:
            self._failures.pop(email, None)
        return recent


login_rate_limiter = LoginRateLimiter()
