"""Call site c12."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v1/backlogs/{ident}/tally", {"id": ident, "cursor": "batch"}, timeout=8.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
