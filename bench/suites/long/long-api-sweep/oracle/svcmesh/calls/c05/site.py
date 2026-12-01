"""Call site c05."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({429}), backoff=(), idempotency=False)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/windows/{ident}/pack", None, timeout=2.0, key=None)
    return send(transport, request, POLICY, sleep=sleep)
