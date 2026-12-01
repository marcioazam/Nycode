"""Call site c16."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({504}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("POST", f"/v3/gauges/{ident}/bucketize", {"id": ident, "channel": "retry"}, timeout=10.0, key=f"gauge-bucketize-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
