"""Call site c15."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v2/tokens/{ident}/merge", None, timeout=8.0, key=f"k15-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
