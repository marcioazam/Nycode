"""Call site c00."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({500, 502}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v2/vectors/{ident}/shift", {"id": ident, "digest": "retry"}, timeout=4.0, key=f"shift-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
