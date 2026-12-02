"""Recording and replay proxy between an arm and the Anthropic Messages API (no headers are ever stored).

record  forwards each request upstream, streams the answer back and stores the answer body under the hash of the
        normalized request body;
replay  answers from the store without a model; a request with no stored answer is a miss and gets a 400, so the
        agent stops instead of retrying.

A request belongs to the task whose run directory (`bench-<case>-<8 chars>`, runners.run_case) it mentions: the
system prompt carries the working directory. Normalization replaces that directory, dates, times and UUIDs, so the
same conversation hashes the same across runs and days. Several stored answers for one request (the reps of a
task diverge) are variants; replay run j of a task gets variant j, so every recorded trajectory is followed.

The store holds the owner's layer and prompts: it lives under $BENCH_STATE, directories 0700 and files 0600,
never in the repository.
"""

import base64
import hashlib
import http.client
import json
import os
import re
import threading
import urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Self

# A run directory is `/…/bench-<case>-<8 chars>` (tempfile.mkdtemp). Found by scanning, not by a regex:
# the path regex backtracks polynomially on a body full of `/-`, and the body is the model's own output.
VOLATILE = (
    (re.compile(r"\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b"), "<uuid>"),
    (re.compile(r"\b\d{4}-\d{2}-\d{2}\b"), "<date>"),
    (re.compile(r"\b\d{2}:\d{2}(?::\d{2})?\b"), "<time>"),
)  # fmt: skip
DROPPED = ("metadata",)  # per-session ids the client sends with every request
HOP = {"host", "content-length", "connection", "accept-encoding", "transfer-encoding"}
UPSTREAM = "https://api.anthropic.com"
UNROUTED = ""


def _suffix_char(c: str) -> bool:
    return c == "_" or c.isdigit() or ("a" <= c <= "z")


def _case_char(c: str) -> bool:
    return c.isalnum() or c in "._-"


def _case_span(text: str, base: int) -> tuple[int, str] | None:
    """End index and case id when `text[base:]` is `<case>-<8 suffix chars>`.

    The suffix is the last such hyphen: case ids themselves contain hyphens (`multi-validkit`).
    """
    found: tuple[int, str] | None = None
    k = base
    while k < len(text) and _case_char(text[k]):
        if text[k] == "-":
            suf = text[k + 1 : k + 9]
            nxt = text[k + 9] if k + 9 < len(text) else ""
            if (
                len(suf) == 8
                and text[base:k]
                and all(_suffix_char(c) for c in suf)
                and not _suffix_char(nxt)
            ):
                found = (k + 9, text[base:k])
        k += 1
    return found


def run_dirs(text: str) -> list[tuple[int, int, str]]:
    """Spans `(start, end, case id)` of every run directory. One pass, no backtracking."""
    out: list[tuple[int, int, str]] = []
    pos = 0
    needle = "/bench-"
    while True:
        i = text.find(needle, pos)
        if i < 0:
            return out
        pos = i + 1
        found = _case_span(text, i + len(needle))
        if found is None:
            continue
        end, case = found
        left = i
        while left > 0 and (text[left - 1].isalnum() or text[left - 1] in "._-/"):
            left -= 1
        while left < i and text[left] != "/":
            left += 1
        out.append((left, end, case))


def normalize(raw: bytes) -> tuple[str, str, str, bool]:
    """(case id or UNROUTED, run directory or "", hash of the normalized body, first turn of a conversation)."""
    try:
        body = json.loads(raw)
    except ValueError:
        return UNROUTED, "", hashlib.sha256(raw).hexdigest(), False
    first = False
    if isinstance(body, dict):
        body = {k: v for k, v in body.items() if k not in DROPPED}
        msgs = body.get("messages")
        first = isinstance(msgs, list) and not any(
            isinstance(m, dict) and m.get("role") == "assistant" for m in msgs
        )
    text = json.dumps(body, sort_keys=True, separators=(",", ":"))
    spans = run_dirs(text)
    case, run = (
        (spans[0][2], text[spans[0][0] : spans[0][1]]) if spans else (UNROUTED, "")
    )
    for start, end, _ in reversed(spans):
        text = text[:start] + "<wd>" + text[end:]
    for pat, rep in VOLATILE:
        text = pat.sub(rep, text)
    return case, run, hashlib.sha256(text.encode()).hexdigest(), first


def _write(p: Path, data: str) -> None:
    p.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    t = p.with_name(f"{p.name}.{os.getpid()}.{threading.get_ident()}.tmp")
    fd = os.open(t, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(data)
    os.replace(t, p)


class Store:
    """responses/<hash>.json: answer variants; cases.json: per case the first-turn hashes and the recorded runs;
    diffs.json: per case the hashes of the workspace diffs its recorded runs left; aa.json: A/A result per case."""

    def __init__(self, root: Path) -> None:
        self.root = root
        self._lock = threading.Lock()

    def _json(self, name: str) -> dict[str, Any]:
        f = self.root / name
        return dict(json.loads(f.read_text())) if f.exists() else {}

    def variants(self, h: str) -> list[dict[str, Any]]:
        f = self.root / "responses" / f"{h}.json"
        return list(json.loads(f.read_text())) if f.exists() else []

    def add(self, h: str, status: int, ctype: str, body: bytes) -> None:
        with self._lock:
            vs = self.variants(h)
            b = base64.b64encode(body).decode()
            if all(v["body"] != b for v in vs):
                vs.append({"status": status, "ctype": ctype, "body": b})
                _write(self.root / "responses" / f"{h}.json", json.dumps(vs))

    def note_case(self, case: str, run: str, h: str, first: bool) -> None:
        with self._lock:
            cs = self._json("cases.json")
            c = cs.setdefault(case, {"firsts": [], "runs": []})
            changed = False
            if first and h not in c["firsts"]:
                c["firsts"].append(h)
                changed = True
            if run not in c["runs"]:
                c["runs"].append(run)
                changed = True
            if changed:
                _write(self.root / "cases.json", json.dumps(cs, indent=1))

    def cases(self) -> dict[str, Any]:
        return self._json("cases.json")

    def trajectories(self, case: str) -> int:
        """Replay runs that follow every recorded first answer of a case (0: nothing recorded)."""
        c = self.cases().get(case)
        if not c:
            return 0
        return max((len(self.variants(h)) for h in c["firsts"]), default=0)

    def add_diffs(self, case_diffs: dict[str, list[str]]) -> None:
        with self._lock:
            d = self._json("diffs.json")
            for case, hs in case_diffs.items():
                d[case] = sorted(set(d.get(case, [])) | set(hs))
            _write(self.root / "diffs.json", json.dumps(d, indent=1))

    def diffs(self) -> dict[str, list[str]]:
        return self._json("diffs.json")

    def set_aa(self, ok: dict[str, bool]) -> None:
        _write(self.root / "aa.json", json.dumps(ok, indent=1, sort_keys=True))

    def aa(self) -> dict[str, bool]:
        return self._json("aa.json")


class Proxy:
    """Local proxy on an ephemeral port; use as a context manager. mode: record or replay."""

    def __init__(self, store: Store, mode: str, upstream: str = UPSTREAM) -> None:
        self.store, self.mode, self.upstream = (
            store,
            mode,
            urllib.parse.urlsplit(upstream),
        )
        self._lock = threading.Lock()
        self.hits: dict[str, int] = {}
        self.misses: dict[str, int] = {}
        self.unrouted = 0
        self._runs: dict[str, list[str]] = {}
        self._server: ThreadingHTTPServer | None = None
        self._thread: threading.Thread | None = None

    @property
    def url(self) -> str:
        if self._server is None:
            raise RuntimeError("proxy not started")
        return f"http://127.0.0.1:{self._server.server_address[1]}"

    def _count(self, d: dict[str, int], case: str) -> None:
        with self._lock:
            d[case] = d.get(case, 0) + 1

    def variant(self, case: str, run: str) -> int:
        """Index of a run among the runs of its case, in order of first request."""
        with self._lock:
            rs = self._runs.setdefault(case, [])
            if run not in rs:
                rs.append(run)
            return rs.index(run)

    def answer(self, raw: bytes) -> tuple[int, str, bytes]:
        """Replay: the stored answer for a request, or a 400 that names the miss."""
        case, run, h, _ = normalize(raw)
        if case == UNROUTED:
            with self._lock:
                self.unrouted += 1
        vs = self.store.variants(h)
        if not vs:
            self._count(self.misses, case)
            err = {
                "type": "error",
                "error": {
                    "type": "invalid_request_error",
                    "message": "bench replay miss",
                },
            }
            return 400, "application/json", json.dumps(err).encode()
        self._count(self.hits, case)
        v = vs[self.variant(case, run) % len(vs)]
        return int(v["status"]), str(v["ctype"]), base64.b64decode(v["body"])

    def forward(self, path: str, headers: dict[str, str], raw: bytes, out: Any) -> int:
        """Record: send upstream, stream the answer to `out`, store it when the status is 200."""
        u = self.upstream
        conn_cls = (
            http.client.HTTPSConnection
            if u.scheme == "https"
            else http.client.HTTPConnection
        )
        conn = conn_cls(u.netloc, timeout=600)
        try:
            conn.request("POST", u.path.rstrip("/") + path, body=raw, headers=headers)
            resp = conn.getresponse()
            out.send_response(resp.status)
            ctype = resp.getheader("content-type", "application/json")
            out.send_header("content-type", ctype)
            out.end_headers()
            chunks: list[bytes] = []
            while chunk := resp.read1(65536):
                chunks.append(chunk)
                out.wfile.write(chunk)
                out.wfile.flush()
            if resp.status == 200:
                case, run, h, first = normalize(raw)
                if case == UNROUTED:
                    with self._lock:
                        self.unrouted += 1
                else:
                    self.store.add(h, resp.status, ctype, b"".join(chunks))
                    self.store.note_case(case, run, h, first)
            return int(resp.status)
        finally:
            conn.close()

    def start(self) -> str:
        proxy = self

        class Handler(BaseHTTPRequestHandler):
            protocol_version = "HTTP/1.0"  # the connection closes after each answer: streaming needs no chunking

            def do_POST(self) -> None:
                raw = self.rfile.read(int(self.headers.get("content-length", 0)))
                if proxy.mode == "record":
                    hdrs = {
                        k: v for k, v in self.headers.items() if k.lower() not in HOP
                    }
                    proxy.forward(self.path, hdrs, raw, self)
                    return
                status, ctype, body = proxy.answer(raw)
                self.send_response(status)
                self.send_header("content-type", ctype)
                self.send_header("content-length", str(len(body)))
                self.end_headers()
                self.wfile.write(body)

            def log_message(self, format: str, *args: object) -> None:
                """Silent: requests carry prompts."""

        self._server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self._server.daemon_threads = True
        self._thread = threading.Thread(target=self._server.serve_forever, daemon=True)
        self._thread.start()
        return self.url

    def stop(self) -> None:
        if self._server is not None:
            self._server.shutdown()
            self._server.server_close()
            self._server = None
        if self._thread is not None:
            self._thread.join(timeout=5)
            self._thread = None

    def __enter__(self) -> Self:
        self.start()
        return self

    def __exit__(self, *exc: object) -> None:
        self.stop()
