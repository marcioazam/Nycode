"""Call site c27."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({429, 502, 503}), backoff=(0.5,), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v3/rankings/{ident}/shift", None, timeout=10.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
