"""Call site c37."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/routes/{ident}/stitch", None, timeout=2.0, key=f"k37-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
