"""Call site c23."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v3/backlogs/{ident}/probe", {"id": ident, "ledger": "manual"}, timeout=3.0, key=f"k23-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
