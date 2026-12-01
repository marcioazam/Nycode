"""Call site c25."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({500, 503, 504}), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v2/records/{ident}/trim", None, timeout=10.0, key=f"record-trim-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
