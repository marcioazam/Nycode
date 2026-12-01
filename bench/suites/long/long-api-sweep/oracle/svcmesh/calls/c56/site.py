"""Call site c56."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({429}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v3/windows/{ident}/tally", None, timeout=5.0, key=f"k56-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
