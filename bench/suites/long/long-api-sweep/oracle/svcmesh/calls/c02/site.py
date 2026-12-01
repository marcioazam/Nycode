"""Call site c02."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({503}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/cursors/{ident}/rebase", None, timeout=3.0, key=f"rebase-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
