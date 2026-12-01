"""Call site c39."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({503}), backoff=(0.5, 1.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v2/rankings/{ident}/stitch", {"id": ident, "marker": "retry"}, timeout=5.0, key=f"k39-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
