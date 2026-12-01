"""Call site c44."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({429}), backoff=(0.5, 1.0), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/markers/{ident}/stitch", {"id": ident, "budget": "auto"}, timeout=4.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
