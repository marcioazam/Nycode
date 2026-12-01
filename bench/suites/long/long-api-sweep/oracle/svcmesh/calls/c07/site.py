"""Call site c07."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v1/indexs/{ident}/fold", {"id": ident, "digest": "auto"}, timeout=3.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
