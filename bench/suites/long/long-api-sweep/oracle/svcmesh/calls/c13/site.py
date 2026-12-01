"""Call site c13."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/segments/{ident}/shift", {"id": ident, "quota": "batch"}, timeout=2.0, key=f"shift-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
