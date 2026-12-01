"""Call site c28."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({500, 504}), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v2/invoices/{ident}/shift", {"id": ident, "anchor": "retry"}, timeout=4.0, key=f"k28-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
