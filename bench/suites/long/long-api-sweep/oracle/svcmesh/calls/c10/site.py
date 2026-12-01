"""Call site c10."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({500}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/windows/{ident}/collect", None, timeout=3.0, key=f"window-collect-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
