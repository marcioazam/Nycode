"""Call site c04."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v1/cohorts/{ident}/shift", {"id": ident, "ranking": "batch"}, timeout=3.0, key=f"cohort-shift-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
