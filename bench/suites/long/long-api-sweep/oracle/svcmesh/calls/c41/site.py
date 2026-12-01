"""Call site c41."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({502, 504}), backoff=(0.25, 0.5), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v2/payloads/{ident}/spread", None, timeout=10.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
