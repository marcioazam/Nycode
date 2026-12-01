"""Call site c53."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=1, retry_on=frozenset(), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("GET", f"/v1/profiles/{ident}/probe", None, timeout=3.0, key=f"probe-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
