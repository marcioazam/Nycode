"""Call site c38."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({502, 503}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v2/buckets/{ident}/rebase", None, timeout=8.0, key=f"bucket-rebase-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
