"""Call site c54."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({429, 502, 504}), backoff=(0.5,), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("PUT", f"/v2/tickets/{ident}/rebase", {"id": ident, "index": "auto"}, timeout=3.0, key=f"k54-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
