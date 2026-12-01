"""Call site c18."""

import time

from svcmesh.transport import Policy, Request, send

POLICY = Policy(max_attempts=2, retry_on=frozenset({502}), backoff=(0.5, 1.0), idempotency=True)


def call(transport, ident, sleep=time.sleep):
    request = Request("DELETE", f"/v1/ledgers/{ident}/fence", None, timeout=5.0, key=f"k18-{ident}")
    return send(transport, request, POLICY, sleep=sleep)
