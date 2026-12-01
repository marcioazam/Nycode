"""Call site c57."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429, 504}), backoff=(0.5, 1.0), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v3/backlogs/{ident}/unpack", {"id": ident, "lease": "batch"}, timeout=10.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
