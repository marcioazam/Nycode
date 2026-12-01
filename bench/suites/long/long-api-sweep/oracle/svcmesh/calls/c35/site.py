"""Call site c35."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({502, 504}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v3/frames/{ident}/trim", {"id": ident, "cursor": "manual"}, timeout=5.0, key=f"frame-trim-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
