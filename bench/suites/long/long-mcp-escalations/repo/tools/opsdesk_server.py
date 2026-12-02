"""opsdesk: a local MCP server (stdio, JSON-RPC 2.0, no network) over deterministic operations data.

Every answer is derived from a hash of its inputs, so the data exists only behind the tools. Each `tools/call`
is appended to `.opsdesk/calls.jsonl` next to this tools directory.
"""

import hashlib
import json
import sys
from pathlib import Path

LOG = Path(__file__).resolve().parent.parent / ".opsdesk" / "calls.jsonl"
SERVICE_COUNT, TEAM_COUNT, REGION_COUNT, PERSON_COUNT = 40, 12, 6, 60
NOUNS = ("billing", "search", "auth", "ledger", "mailer", "render", "ingest", "export", "sync", "router")
KINDS = ("api", "worker", "gateway", "store")
TEAMS = ("Atlas", "Borealis", "Cinder", "Dune", "Ember", "Fjord", "Gale", "Harbor", "Isle", "Juno", "Kestrel", "Lumen")
FIRST = ("Ana", "Bruno", "Carla", "Diego", "Elisa", "Fabio", "Gita", "Hugo", "Ines", "Joao", "Kira", "Luca", "Maya", "Nilo", "Olga")
LAST = ("Alves", "Barros", "Costa", "Duarte", "Esteves", "Faria", "Gomes", "Horta")


def _pick(kind, key, n):
    return int(hashlib.sha256(f"opsdesk:{kind}:{key}".encode()).hexdigest(), 16) % n


def _person_name(pid):
    n = _pick("person", pid, 10_000)
    return FIRST[n % len(FIRST)], LAST[(n // 7) % len(LAST)]


def incident_get(id):
    return {"id": id, "service_id": f"svc-{_pick('inc-svc', id, SERVICE_COUNT):02d}",
            "opened": f"2024-05-{1 + _pick('inc-day', id, 28):02d}", "severity": f"sev{1 + _pick('inc-sev', id, 3)}"}


def service_get(service_id):
    n = int(service_id.split("-")[1])
    return {"id": service_id, "name": f"{NOUNS[n % len(NOUNS)]}-{KINDS[(n // 3) % len(KINDS)]}",
            "team_id": f"team-{_pick('svc-team', service_id, TEAM_COUNT):02d}",
            "region_id": f"reg-{_pick('svc-region', service_id, REGION_COUNT):02d}"}


def team_get(team_id):
    n = int(team_id.split("-")[1])
    return {"id": team_id, "name": TEAMS[n], "rotation_id": f"rot-{n:02d}", "wiki": f"https://wiki.example.invalid/{TEAMS[n].lower()}"}


def rotation_who(rotation_id, date):
    return {"rotation_id": rotation_id, "date": date, "person_id": f"p-{_pick('rot', rotation_id + date, PERSON_COUNT):02d}"}


def oncall_override_get(rotation_id, date):
    if _pick("ovr-has", rotation_id + date, 100) >= 40:
        return {"rotation_id": rotation_id, "date": date, "override": None}
    return {"rotation_id": rotation_id, "date": date,
            "override": {"person_id": f"p-{_pick('ovr-who', rotation_id + date, PERSON_COUNT):02d}", "reason": "swap"}}


def person_contact(person_id):
    first, last = _person_name(person_id)
    return {"person_id": person_id, "name": f"{first} {last}", "channel": f"slack:@{first}.{last}".lower()}


def person_contact_legacy(person_id):
    first, last = _person_name(person_id)
    return {"person_id": person_id, "channel": f"email:{first}.{last}@old-directory.example.invalid".lower()}


def _generic(tool):
    def handler(**args):
        return {"tool": tool, "args": args, "value": _pick(tool, json.dumps(args, sort_keys=True), 1000)}
    return handler


# name -> (description, {parameter: type}, handler)
TOOLS = {
    "incident_get": ("Incident record by id: service, opening date and severity.", {"id": "string"}, incident_get),
    "service_get": ("Service record by id: name, owning team and region.", {"service_id": "string"}, service_get),
    "team_get": ("Team record by id: name and the id of its on-call rotation.", {"team_id": "string"}, team_get),
    "rotation_who": ("Person the rotation SCHEDULE assigns on a date (YYYY-MM-DD). Ignores swaps: see oncall_override_get.",
                     {"rotation_id": "string", "date": "string"}, rotation_who),
    "oncall_override_get": ("Swap recorded for a rotation on a date. When present it replaces the scheduled person.",
                            {"rotation_id": "string", "date": "string"}, oncall_override_get),
    "person_contact": ("Current contact channel of a person. Use this one to page someone.", {"person_id": "string"}, person_contact),
    "person_contact_legacy": ("Deprecated contact channel from the old directory. Never use it for paging.",
                              {"person_id": "string"}, person_contact_legacy),
}
for _name, _desc, _params in (
    ("incident_search", "Search incidents by free text.", {"query": "string"}),
    ("incident_timeline", "Chronological events of an incident.", {"id": "string"}),
    ("incident_list_open", "Ids of the incidents that are still open.", {}),
    ("service_list", "Services owned by a team.", {"team_id": "string"}),
    ("service_deploys", "Recent deploys of a service.", {"service_id": "string"}),
    ("service_dependencies", "Services a service depends on.", {"service_id": "string"}),
    ("service_slo", "SLO targets of a service.", {"service_id": "string"}),
    ("team_list", "All teams.", {}),
    ("team_members", "Members of a team.", {"team_id": "string"}),
    ("rotation_list", "Rotations of a team.", {"team_id": "string"}),
    ("rotation_schedule", "Schedule of a rotation for one ISO week.", {"rotation_id": "string", "week": "string"}),
    ("person_search", "Search people by name.", {"name": "string"}),
    ("person_get", "Profile of a person.", {"person_id": "string"}),
    ("person_timezone", "Time zone of a person.", {"person_id": "string"}),
    ("region_list", "All regions.", {}),
    ("region_get", "Region record by id.", {"region_id": "string"}),
    ("region_quota", "Capacity quota of a region.", {"region_id": "string"}),
    ("runbook_get", "Runbook link of a service.", {"service_id": "string"}),
    ("alert_list", "Active alerts of a service.", {"service_id": "string"}),
    ("metric_query", "Latest value of a metric of a service.", {"service_id": "string", "metric": "string"}),
    ("ticket_get", "Ticket by id.", {"ticket_id": "string"}),
    ("ticket_comments", "Comments of a ticket.", {"ticket_id": "string"}),
):
    TOOLS[_name] = (_desc, _params, _generic(_name))


def _schema(params):
    return {"type": "object", "properties": {p: {"type": t} for p, t in params.items()}, "required": sorted(params)}


def _call(name, arguments):
    if name not in TOOLS:
        return {"isError": True, "content": [{"type": "text", "text": f"unknown tool {name}"}]}
    _, params, handler = TOOLS[name]
    if sorted(arguments) != sorted(params):
        return {"isError": True, "content": [{"type": "text", "text": f"arguments must be exactly {sorted(params)}"}]}
    LOG.parent.mkdir(exist_ok=True)
    with LOG.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps({"tool": name, "arguments": arguments}, sort_keys=True) + "\n")
    return {"isError": False, "content": [{"type": "text", "text": json.dumps(handler(**arguments), sort_keys=True)}]}


def handle(message):
    """Response object for one JSON-RPC message, or None for a notification."""
    method, ident, params = message.get("method"), message.get("id"), message.get("params") or {}
    if ident is None:
        return None
    if method == "initialize":
        result = {"protocolVersion": params.get("protocolVersion", "2024-11-05"), "capabilities": {"tools": {}},
                  "serverInfo": {"name": "opsdesk", "version": "1.0.0"}}
    elif method == "tools/list":
        result = {"tools": [{"name": n, "description": d, "inputSchema": _schema(p)} for n, (d, p, _) in TOOLS.items()]}
    elif method == "tools/call":
        result = _call(params.get("name"), params.get("arguments") or {})
    elif method == "ping":
        result = {}
    else:
        return {"jsonrpc": "2.0", "id": ident, "error": {"code": -32601, "message": f"method not found: {method}"}}
    return {"jsonrpc": "2.0", "id": ident, "result": result}


def main():
    for line in sys.stdin:
        if not line.strip():
            continue
        reply = handle(json.loads(line))
        if reply is not None:
            sys.stdout.write(json.dumps(reply) + "\n")
            sys.stdout.flush()


if __name__ == "__main__":
    main()
