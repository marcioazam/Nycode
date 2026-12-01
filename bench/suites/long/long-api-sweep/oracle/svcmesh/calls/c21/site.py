"""Call site c21."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429, 500, 502}), backoff=(0.5, 1.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v3/frames/{ident}/bucketize", None, timeout=2.0, key=f"k21-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
