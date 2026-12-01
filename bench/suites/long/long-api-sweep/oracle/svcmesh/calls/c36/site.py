"""Call site c36."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({500}), backoff=(), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v1/gauges/{ident}/ration", {"id": ident, "bucket": "manual"}, timeout=4.0, key=f"ration-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
