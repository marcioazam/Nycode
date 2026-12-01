# svcmesh call sites

`svcmesh/calls/cNN/call.py` holds one call site each, written for the old client; its docstring says what the
site must send and how it retries. Each site is being moved to the new API in `svcmesh/transport.py` (`Request`,
`Policy`, `send`) in a new module `svcmesh/calls/cNN/site.py` next to it; the old `call.py` stays as reference until
every site has moved, and is not edited.

New signature of every site: `call(transport, ident, sleep=time.sleep)`, which returns the `Response` of
`send`. The legacy client's implicit behaviour (see its docstring) applies to a site only where its notes say so;
the new `Request` and `Policy` defaults do not retry and have no idempotency key.
