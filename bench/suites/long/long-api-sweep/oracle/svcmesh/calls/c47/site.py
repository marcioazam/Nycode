"""Call site c47."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v2/payloads/{ident}/merge", None, timeout=4.0, key=f"payload-merge-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
