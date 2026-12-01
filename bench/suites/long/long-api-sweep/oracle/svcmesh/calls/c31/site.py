"""Call site c31."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({429, 504}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v3/quotas/{ident}/pack", None, timeout=5.0, key=f"quota-pack-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
