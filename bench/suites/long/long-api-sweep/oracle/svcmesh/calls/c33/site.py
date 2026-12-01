"""Call site c33."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({429}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v3/tickets/{ident}/tally", {"id": ident, "cohort": "retry"}, timeout=3.0, key=f"tally-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
