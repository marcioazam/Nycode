"""Call site c19."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({500, 503, 504}), backoff=(0.5, 1.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v2/cohorts/{ident}/sample", {"id": ident, "channel": "manual"}, timeout=5.0, key=f"cohort-sample-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
