"""Call site c03."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/channels/{ident}/tally", {"id": ident, "batch": "batch"}, timeout=2.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
