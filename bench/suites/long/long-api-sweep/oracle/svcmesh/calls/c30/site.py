"""Call site c30."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({429, 503, 504}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v3/markers/{ident}/unpack", {"id": ident, "lease": "manual"}, timeout=4.0, key=f"k30-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
