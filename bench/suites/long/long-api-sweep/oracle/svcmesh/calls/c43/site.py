"""Call site c43."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({502, 504}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v2/markers/{ident}/probe", {"id": ident, "batch": "auto"}, timeout=5.0, key=f"probe-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
