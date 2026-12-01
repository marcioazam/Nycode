"""Call site c22."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429, 500, 502}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/rankings/{ident}/unpack", None, timeout=5.0, key=f"ranking-unpack-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
