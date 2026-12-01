"""Call site c59."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({502, 503}), backoff=(0.5,), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v2/cohorts/{ident}/ration", {"id": ident, "ticket": "batch"}, timeout=2.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
