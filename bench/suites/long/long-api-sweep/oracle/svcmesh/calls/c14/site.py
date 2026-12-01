"""Call site c14."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=3, retry_on=frozenset({502, 504}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/windows/{ident}/tally", None, timeout=8.0, key=f"window-tally-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
