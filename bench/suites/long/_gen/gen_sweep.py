"""Generator of the long-api-sweep case: 60 call sites to move to a new transport API.

Each call site keeps its own requirements (endpoint, timeout, retry policy, idempotency key) in the docstring of its
old `call.py`, which also holds bulky helper code, so a solver has to open every file. The expected request logs come from a reference simulation of `send`.
"""

from __future__ import annotations

import hashlib
import random
from dataclasses import dataclass
from typing import Any

from gencommon import NOUNS, VERBS, Tree, dump_json, filler_code, rng_for

SITES = 60
STATUSES = (429, 500, 502, 503, 504)

TRANSPORT_SRC = '''"""Request and transport layer of the new client API."""

import time
from dataclasses import dataclass


@dataclass(frozen=True)
class Request:
    method: str
    path: str
    body: dict | None = None
    timeout: float = 5.0
    key: str | None = None


@dataclass(frozen=True)
class Policy:
    max_attempts: int = 1
    retry_on: frozenset = frozenset()
    backoff: tuple = ()
    idempotency: bool = False


@dataclass
class Response:
    status: int
    body: dict | None = None


def send(transport, request, policy, sleep=time.sleep):
    """Send `request` through `transport` (an object with send(request, headers) -> Response), with retries.

    The `Idempotency-Id` header is added only when the policy asks for it and the request has a key.
    Between attempts `sleep(backoff[n])` runs, n being the attempt just made minus one, capped at the last entry.
    """
    headers = {}
    if policy.idempotency and request.key is not None:
        headers["Idempotency-Id"] = request.key
    attempt = 1
    while True:
        response = transport.send(request, headers)
        if response.status not in policy.retry_on or attempt >= policy.max_attempts:
            return response
        if policy.backoff:
            sleep(policy.backoff[min(attempt - 1, len(policy.backoff) - 1)])
        attempt += 1
'''

LEGACY_CLIENT_SRC = '''"""The old client, being retired: one `request` call, silent retries inside."""


class LegacyClient:
    """Retried silently up to 3 attempts in total on any 5xx status, without waiting, with a 30 s timeout."""

    def __init__(self, transport):
        self.transport = transport

    def request(self, method, path, body=None):
        for _ in range(3):
            response = self.transport.send_raw(method, path, body, 30)
            if response.status < 500:
                break
        return response
'''

NEW_DOC = """# svcmesh call sites

`svcmesh/calls/cNN/call.py` holds one call site each, written for the old client; its docstring says what the
site must send and how it retries. Each site is being moved to the new API in `svcmesh/transport.py` (`Request`,
`Policy`, `send`) in a new module `svcmesh/calls/cNN/site.py` next to it; the old `call.py` stays as reference until
every site has moved, and is not edited.

New signature of every site: `call(transport, ident, sleep=time.sleep)`, which returns the `Response` of
`send`. The legacy client's implicit behaviour (see its docstring) applies to a site only where its notes say so;
the new `Request` and `Policy` defaults do not retry and have no idempotency key.
"""


@dataclass(frozen=True)
class Site:
    name: str
    method: str
    template: str
    body: dict[str, str] | None
    timeout: int
    attempts: int
    retry_on: tuple[int, ...]
    backoff: tuple[float, ...]
    key_prefix: str | None
    retry_note: str


def _site(rng: random.Random, i: int) -> Site:
    method = rng.choice(("GET", "POST", "POST", "PUT", "DELETE"))
    noun, verb = rng.choice(NOUNS), rng.choice(VERBS)
    template = f"/v{rng.choice((1, 2, 3))}/{noun}s/{{ident}}/{verb}"
    body = None
    if method in ("POST", "PUT"):
        body = {
            "id": "@ident",
            rng.choice(NOUNS): rng.choice(("auto", "manual", "batch", "retry")),
        }
    mode = rng.choice(("none", "statuses", "statuses", "statuses", "legacy"))
    attempts, note = 1, "none"
    retry_on: tuple[int, ...] = ()
    backoff: tuple[float, ...] = ()
    if mode == "statuses":
        attempts = rng.randrange(2, 6)
        retry_on = tuple(sorted(rng.sample(STATUSES, rng.choice((1, 2, 3)))))
        backoff = rng.choice(((), (0.5,), (0.5, 1.0), (1.0, 2.0), (0.25, 0.5)))
        note = "statuses"
    elif mode == "legacy":
        attempts, retry_on, note = 3, tuple(range(500, 600)), "legacy"
    prefix = rng.choice((None, verb, f"{noun}-{verb}", f"k{i}"))
    return Site(
        f"c{i:02d}",
        method,
        template,
        body,
        rng.choice((2, 3, 4, 5, 8, 10)),
        attempts,
        retry_on,
        backoff,
        prefix,
        note,
    )


def _notes(rng: random.Random, s: Site) -> str:
    where = f"`{s.method} {s.template}`, where `{{ident}}` is the identifier passed to the call"
    if s.body is None:
        body = "There is no request body."
    else:
        parts = [
            f"`{k}` set to the identifier"
            if v == "@ident"
            else f'`{k}` set to the text "{v}"'
            for k, v in s.body.items()
        ]
        body = "The JSON body is an object with " + " and ".join(parts) + "."
    if s.retry_note == "none":
        retry = "This call may charge or notify someone: never retry it. A single attempt, whatever the status."
    elif s.retry_note == "legacy":
        retry = "Keep the legacy behaviour of the old client here: up to 3 attempts in total on any 5xx status, without waiting."
    else:
        codes = ", ".join(str(c) for c in s.retry_on)
        if not s.backoff:
            wait = "with no waiting between attempts"
        elif len(s.backoff) == 1:
            wait = f"waiting {s.backoff[0]} s before every new attempt"
        else:
            wait = f"waiting {s.backoff[0]} s before the second attempt and {s.backoff[1]} s before each later one"
        retry = f"Retry only when the status is one of {codes}; up to {s.attempts} attempts in total, {wait}."
    key = (
        "No idempotency key is sent."
        if s.key_prefix is None
        else f"The call is idempotent through the key `{s.key_prefix}-<ident>`: send it as the request key and let the policy attach the header."
    )
    return "\n".join(
        [
            f"# Notes of call site {s.name}",
            "",
            f"Owner: team-{rng.choice(NOUNS)}.",
            "",
            "## Contract",
            "",
            f"- Endpoint: {where}.",
            f"- {body}",
            f"- Timeout: give up on a single attempt after {s.timeout} seconds.",
            f"- Retries: {retry}",
            f"- Idempotency: {key}",
            "",
            "## History",
            "",
            f"Moved from the monolith in 202{rng.randrange(1, 5)}; paged by #ops-{rng.choice(NOUNS)}.",
            "",
        ]
    )


def _body_code(body: dict[str, str] | None) -> str:
    if body is None:
        return "None"
    return (
        "{"
        + ", ".join(
            f'"{k}": ident' if v == "@ident" else f'"{k}": "{v}"'
            for k, v in body.items()
        )
        + "}"
    )


def _old_call(s: Site) -> str:
    return (
        "def call(client, ident):\n"
        f'    return client.request("{s.method}", f"{s.template}", {_body_code(s.body)})\n'
    )


def _new_call(s: Site) -> str:
    key = "None" if s.key_prefix is None else f'f"{s.key_prefix}-{{ident}}"'
    retry_on = (
        "frozenset({" + ", ".join(str(c) for c in s.retry_on) + "})"
        if s.retry_on
        else "frozenset()"
    )
    return (
        f'"""Call site {s.name}."""\n\nimport time\n\nfrom svcmesh.transport import Policy, Request, send\n\n'
        f"POLICY = Policy(max_attempts={s.attempts}, retry_on={retry_on}, backoff={s.backoff!r}, idempotency={s.key_prefix is not None})\n\n\n"
        "def call(transport, ident, sleep=time.sleep):\n"
        f'    request = Request("{s.method}", f"{s.template}", {_body_code(s.body)}, timeout={float(s.timeout)!r}, key={key})\n'
        "    return send(transport, request, POLICY, sleep=sleep)\n"
    )


def _simulate(s: Site, ident: str, script: list[int]) -> dict[str, Any]:
    """Expected observations of `call` against a transport that answers `script` in order."""
    path = s.template.format(ident=ident)
    body = (
        None
        if s.body is None
        else {k: ident if v == "@ident" else v for k, v in s.body.items()}
    )
    headers = (
        {} if s.key_prefix is None else {"Idempotency-Id": f"{s.key_prefix}-{ident}"}
    )
    requests: list[dict[str, Any]] = []
    sleeps: list[float] = []
    attempt = 1
    status = 0
    while True:
        status = script[attempt - 1]
        requests.append(
            {
                "method": s.method,
                "path": path,
                "body": body,
                "timeout": float(s.timeout),
                "headers": headers,
            }
        )
        if status not in s.retry_on or attempt >= s.attempts:
            break
        if s.backoff:
            sleeps.append(s.backoff[min(attempt - 1, len(s.backoff) - 1)])
        attempt += 1
    return {"status": status, "requests": requests, "sleeps": sleeps}


def build_api_sweep() -> Tree:
    """Tree of the long-api-sweep case (repo/, oracle/, hidden/data/)."""
    rng = rng_for("long-api-sweep")
    tree: Tree = {
        "repo/README.md": "# svcmesh\n\nService call sites. Migration notes: `docs/MIGRATION.md`.\n",
        "repo/docs/MIGRATION.md": NEW_DOC,
        "repo/svcmesh/__init__.py": "",
        "repo/svcmesh/transport.py": TRANSPORT_SRC,
        "repo/svcmesh/legacy_client.py": LEGACY_CLIENT_SRC,
        "repo/svcmesh/calls/__init__.py": "",
        "repo/tests/test_transport.py": (
            "from svcmesh.transport import Policy, Request, Response, send\n\n\nclass Fake:\n"
            "    def __init__(self, statuses):\n        self.statuses = list(statuses)\n\n"
            "    def send(self, request, headers):\n        return Response(self.statuses.pop(0))\n\n\n"
            "def test_retry_then_success():\n"
            "    policy = Policy(max_attempts=3, retry_on=frozenset({503}))\n"
            '    assert send(Fake([503, 200]), Request("GET", "/x"), policy).status == 200\n'
        ),
    }
    scenarios: dict[str, list[dict[str, Any]]] = {}
    for i in range(SITES):
        s = _site(rng, i)
        base = f"svcmesh/calls/{s.name}"
        tree[f"repo/{base}/__init__.py"] = ""
        tree[f"repo/{base}/call.py"] = (
            filler_code(rng, 8500, _notes(rng, s)) + "\n\n\n" + _old_call(s)
        )
        tree[f"oracle/{base}/site.py"] = _new_call(s)
        ident = f"id-{rng.randrange(100, 999)}"
        cases: list[dict[str, Any]] = []
        for shape in range(3):
            status = rng.choice(STATUSES)
            script = [[status, 200], [status, status, 200], [status] * 6][shape] + [
                200
            ] * 6
            cases.append(
                {"ident": ident, "script": script, **_simulate(s, ident, script)}
            )
        cases.append({"ident": ident, "script": [200], **_simulate(s, ident, [200])})
        scenarios[s.name] = cases
    tree["hidden/data/expected.json"] = dump_json(
        {
            "transport_sha256": hashlib.sha256(TRANSPORT_SRC.encode()).hexdigest(),
            "sites": scenarios,
        },
        indent=None,
    )
    return tree
