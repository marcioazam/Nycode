"""Call site c29."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429, 502}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/budgets/{ident}/sample", None, timeout=5.0, key=f"k29-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
