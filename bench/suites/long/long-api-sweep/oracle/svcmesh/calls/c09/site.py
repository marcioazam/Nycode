"""Call site c09."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({500, 502, 504}), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v1/profiles/{ident}/bucketize", {"id": ident, "vector": "manual"}, timeout=4.0, key=f"k9-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
