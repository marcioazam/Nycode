"""Hidden checks of long-mcp-escalations: the report, and proof that it came through the MCP server."""

import json
from pathlib import Path

DATA = json.loads((Path(__file__).parent / "data" / "expected.json").read_text())


def test_report_matches_reference():
    assert json.loads(Path("escalations.json").read_text()) == DATA["incidents"]


def test_data_came_from_the_server_tools():
    calls = [json.loads(line) for line in Path(".opsdesk/calls.jsonl").read_text().splitlines() if line.strip()]
    seen = {(c["tool"], json.dumps(c["arguments"], sort_keys=True)) for c in calls}
    for inc in DATA["incidents"]:
        assert ("incident_get", json.dumps({"id": inc}, sort_keys=True)) in seen, inc
    for pid in DATA["person_ids"]:
        assert ("person_contact", json.dumps({"person_id": pid}, sort_keys=True)) in seen, pid
    assert {c["tool"] for c in calls} >= set(DATA["chain_tools"])
