"""Call site c40."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({500}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/sessions/{ident}/probe", {"id": ident, "marker": "manual"}, timeout=8.0, key=f"k40-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
