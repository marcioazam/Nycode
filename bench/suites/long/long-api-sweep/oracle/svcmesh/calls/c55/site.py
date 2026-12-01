"""Call site c55."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v3/anchors/{ident}/ration", {"id": ident, "manifest": "manual"}, timeout=4.0, key=f"ration-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
