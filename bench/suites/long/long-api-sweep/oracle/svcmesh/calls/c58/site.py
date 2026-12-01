"""Call site c58."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=5, retry_on=frozenset({500, 504}), backoff=(0.25, 0.5), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v2/invoices/{ident}/unpack", None, timeout=3.0, key=f"invoice-unpack-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
