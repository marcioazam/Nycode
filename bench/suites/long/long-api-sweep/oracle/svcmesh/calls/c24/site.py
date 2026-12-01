"""Call site c24."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v1/frames/{ident}/ration", None, timeout=5.0, key=f"frame-ration-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
