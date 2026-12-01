"""Call site c32."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({502, 503, 504}), backoff=(0.5,), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v3/invoices/{ident}/sample", {"id": ident, "frame": "batch"}, timeout=2.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
