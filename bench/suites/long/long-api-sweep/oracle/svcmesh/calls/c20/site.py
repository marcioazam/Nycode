"""Call site c20."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=4, retry_on=frozenset({503}), backoff=(0.5, 1.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v2/manifests/{ident}/collect", None, timeout=2.0, key=f"manifest-collect-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
