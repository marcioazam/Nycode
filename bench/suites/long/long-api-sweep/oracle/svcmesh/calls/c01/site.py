"""Call site c01."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({500}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v1/segments/{ident}/fence", None, timeout=8.0, key=f"fence-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
