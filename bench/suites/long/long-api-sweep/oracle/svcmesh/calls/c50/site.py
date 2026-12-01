"""Call site c50."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({500, 503}), backoff=(0.25, 0.5), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/profiles/{ident}/stitch", {"id": ident, "index": "manual"}, timeout=3.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
