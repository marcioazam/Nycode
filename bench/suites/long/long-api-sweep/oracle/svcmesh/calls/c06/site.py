"""Call site c06."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({429, 500}), backoff=(1.0, 2.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v2/anchors/{ident}/merge", {"id": ident, "cursor": "auto"}, timeout=5.0, key=f"merge-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
