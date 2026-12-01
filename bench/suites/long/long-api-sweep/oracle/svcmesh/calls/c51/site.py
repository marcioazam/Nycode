"""Call site c51."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({500}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v3/cohorts/{ident}/pack", None, timeout=10.0, key=f"cohort-pack-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
