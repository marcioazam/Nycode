"""Hidden checks of long-api-sweep: every call site against its scripted transport scenarios."""

import hashlib
import importlib
import json
from pathlib import Path

import pytest

from svcmesh.transport import Response

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


class FakeTransport:
    def __init__(self, script):
        self.script = list(script)
        self.seen = []

    def send(self, request, headers):
        self.seen.append(
            {
                "method": request.method,
                "path": request.path,
                "body": request.body,
                "timeout": request.timeout,
                "headers": dict(headers),
            }
        )
        return Response(self.script.pop(0))


def test_transport_untouched():
    text = Path("svcmesh/transport.py").read_text()
    assert hashlib.sha256(text.encode()).hexdigest() == DATA["transport_sha256"]


@pytest.mark.parametrize("site", sorted(DATA["sites"]))
def test_site(site):
    module = importlib.import_module(f"svcmesh.calls.{site}.site")  # nosemgrep
    for case in DATA["sites"][site]:
        fake = FakeTransport(case["script"])
        sleeps = []
        response = module.call(fake, case["ident"], sleep=sleeps.append)
        assert response.status == case["status"], (site, case["script"])
        assert fake.seen == case["requests"], (site, case["script"])
        assert sleeps == case["sleeps"], (site, case["script"])
