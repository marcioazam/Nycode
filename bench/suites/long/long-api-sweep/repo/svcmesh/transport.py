"""Request and transport layer of the new client API."""

import time
from dataclasses import dataclass


@dataclass(frozen=True)
class Request:
    method: str
    path: str
    body: dict | None = None
    timeout: float = 5.0
    key: str | None = None


@dataclass(frozen=True)
class Policy:
    max_attempts: int = 1
    retry_on: frozenset = frozenset()
    backoff: tuple = ()
    idempotency: bool = False


@dataclass
class Response:
    status: int
    body: dict | None = None


def send(transport, request, policy, sleep=time.sleep):
    """Send `request` through `transport` (an object with send(request, headers) -> Response), with retries.

    The `Idempotency-Id` header is added only when the policy asks for it and the request has a key.
    Between attempts `sleep(backoff[n])` runs, n being the attempt just made minus one, capped at the last entry.
    """
    headers = {}
    if policy.idempotency and request.key is not None:
        headers["Idempotency-Id"] = request.key
    attempt = 1
    while True:
        response = transport.send(request, headers)
        if response.status not in policy.retry_on or attempt >= policy.max_attempts:
            return response
        if policy.backoff:
            sleep(policy.backoff[min(attempt - 1, len(policy.backoff) - 1)])
        attempt += 1
