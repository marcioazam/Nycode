# Verificações executadas

Cada verificação diz o que prova, como rodar e o resultado observado. Os scripts são ad hoc: rodam a partir da raiz do
worktree com Node 24 (strip-types), sem rede externa e sem provider.

## V1. MCP com URL configurada com query string (OC #66036)

Prova: no cenário do teste do PR #66036 do OpenCode (URL configurada `.../mcp?oauth=initialize`, servidor publica o
recurso `.../mcp` sem query), o nycode manda no pedido de autorização o `resource` publicado, sem a query. O OC enviava a
URL configurada até esse PR.

Rodar: salvar o bloco abaixo como `mcp-query-check.ts` na raiz do worktree, `node mcp-query-check.ts`, apagar o arquivo.

```ts
// Reproduces OpenCode PR #66036's scenario against nycode's MCP OAuth code: configured URL with a query string,
// server publishes a queryless resource. Expected: the RFC 8707 `resource` is the published one, without the query.
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { discoverOAuthServerInfo, selectResource } from "./packages/mcp/src/oauth/discovery.ts";
import { startAuthorization } from "./packages/mcp/src/oauth/flow.ts";

const seen: string[] = [];
const server = createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host}`);
  seen.push(url.pathname + url.search);
  const origin = `http://${req.headers.host}`;
  const json = (body: unknown) => {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (url.pathname.startsWith("/.well-known/oauth-protected-resource"))
    return json({ resource: `${origin}/mcp`, authorization_servers: [origin] });
  if (url.pathname === "/.well-known/oauth-authorization-server")
    return json({
      issuer: origin,
      authorization_endpoint: `${origin}/authorize`,
      token_endpoint: `${origin}/token`,
      response_types_supported: ["code"],
      code_challenge_methods_supported: ["S256"],
    });
  res.writeHead(404);
  res.end();
});
await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
const configured = `${origin}/mcp?oauth=initialize`;
try {
  const info = await discoverOAuthServerInfo(configured);
  const resource = selectResource(configured, info.resourceMetadata);
  const { authorizationUrl } = await startAuthorization(info.authorizationServerUrl, {
    metadata: info.authorizationServerMetadata,
    clientInformation: { client_id: "client" },
    redirectUrl: "http://127.0.0.1:1/callback",
    resource,
  });
  const sent = authorizationUrl.searchParams.get("resource");
  console.log(JSON.stringify({ configured, published: info.resourceMetadata?.resource, resource, sent, requests: seen }));
  if (sent !== `${origin}/mcp`) throw new Error(`FAIL: resource=${sent}`);
  console.log("PASS: nycode sends the published resource without the configured query");
} finally {
  server.close();
}
```

Resultado (2026-11-30, HEAD `6ffac13e7`):

```text
{"configured":"http://127.0.0.1:43747/mcp?oauth=initialize","published":"http://127.0.0.1:43747/mcp","resource":"http://127.0.0.1:43747/mcp","sent":"http://127.0.0.1:43747/mcp","requests":["/.well-known/oauth-protected-resource/mcp","/.well-known/oauth-authorization-server"]}
PASS: nycode sends the published resource without the configured query
```

## V2. Custo fixo por requisição, por execução (OpenCode e nycode)

Prova: a primeira requisição que cada harness manda ao provedor num `run "Say ok"` (Claude Sonnet 4.6, diretório vazio,
HOME limpo), capturada por um endpoint Anthropic falso que grava o corpo e responde `ok` em SSE. Fecha a lacuna "nenhum
número vem de execução do OpenCode".

Isolamento do OpenCode: cópia por `git archive` do clone `fc31a485` em `/tmp/oc-work/src`, dependências com
`bun install --ignore-scripts` (rede só nessa etapa, 1586 pacotes, 3 postinstalls bloqueados) e execução em contêiner
`ubuntu:24.04` com `--network none`, usuário sem privilégio e o binário local do Bun montado só leitura. Nada do OC roda
fora do contêiner.

Endpoint falso (`/tmp/oc-work/mock.ts`; também usado para o nycode na porta 8788):

```ts
// Mock Anthropic Messages endpoint: saves every request body under /work/out and answers with a minimal SSE stream.
// Usage: bun /work/mock.ts <port> <outdir> <label>
import { mkdirSync, writeFileSync } from "node:fs";

const port = Number(process.argv[2] ?? 8787);
const outDir = process.argv[3] ?? "/work/out";
const label = process.argv[4] ?? "run";
mkdirSync(outDir, { recursive: true });
let n = 0;

const sse = (events: [string, unknown][]) =>
  events.map(([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`).join("");

Bun.serve({
  port,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const body = req.method === "POST" ? await req.text() : "";
    n++;
    const file = `${outDir}/${label}-${String(n).padStart(2, "0")}.json`;
    writeFileSync(
      file,
      JSON.stringify({ method: req.method, path: url.pathname, headers: Object.fromEntries(req.headers), body: body ? JSON.parse(body) : null }, null, 1),
    );
    if (url.pathname.endsWith("/count_tokens")) return Response.json({ input_tokens: 1 });
    if (!url.pathname.endsWith("/messages")) return new Response("not found", { status: 404 });
    const parsed = body ? JSON.parse(body) : {};
    const model = parsed.model ?? "mock";
    const stream = sse([
      ["message_start", { type: "message_start", message: { id: `msg_${n}`, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } } }],
      ["content_block_start", { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }],
      ["content_block_delta", { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "ok" } }],
      ["content_block_stop", { type: "content_block_stop", index: 0 }],
      ["message_delta", { type: "message_delta", delta: { stop_reason: "end_turn", stop_sequence: null }, usage: { output_tokens: 1 } }],
      ["message_stop", { type: "message_stop" }],
    ]);
    if (parsed.stream === false)
      return Response.json({ id: `msg_${n}`, type: "message", role: "assistant", model, content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } });
    return new Response(stream, { headers: { "content-type": "text/event-stream" } });
  },
});
console.log(`mock listening on ${port}`);
```

`/tmp/oc-work/proj/bunfig.toml`: o preload de JSX do CLI e o canal de release. Rodado do código-fonte o OC usa o canal
`local`, que liga todos os flags experimentais (`packages/core/src/flag/resolve.ts:21-22`); o `[define]` reproduz o
build de release.

```toml
preload = ["/work/src/packages/cli/node_modules/@opentui/solid/scripts/preload.js"]

[define]
OPENCODE_CHANNEL = "\"latest\""
OPENCODE_VERSION = "\"2.4.2\""
```

`/tmp/oc-work/run-oc.sh` (dentro do contêiner):

```bash
#!/usr/bin/env bash
# Runs inside the container (no network): mock Anthropic endpoint + one `opencode run` against it.
set -u
mkdir -p /work/out/oc /work/proj /work/home
cd /work/proj && git init -q 2>/dev/null || true
bun /work/mock.ts 8787 /work/out/oc oc > /work/out/oc-mock.log 2>&1 &
MOCK=$!
sleep 1
export OPENCODE_CONFIG_CONTENT='{"providers":{"anthropic":{"settings":{"baseURL":"http://127.0.0.1:8787/v1"}}}}'
export ANTHROPIC_API_KEY=sk-ant-mock
export OPENCODE_MODELS_PATH=/work/src/packages/core/src/models-dev/snapshot.txt OPENCODE_DISABLE_MODELS_FETCH=1 OPENCODE_DISABLE_AUTOUPDATE=1 OPENCODE_DISABLE_CLAUDE_CODE=1
export PWD=/work/proj
cd /work/proj && timeout 180 bun run /work/src/packages/cli/src/index.ts run --standalone --model "${OC_MODEL:-anthropic/claude-sonnet-4-6}" "Say ok" > /work/out/oc-run.log 2>&1
echo "exit=$?" >> /work/out/oc-run.log
kill $MOCK
ls /work/out/oc
```

```bash
BUN=$(readlink -f ~/.local/share/mise/installs/bun/latest/bin/bun)
docker run --rm -u $(id -u):$(id -g) -e HOME=/work/home -v $BUN:/usr/local/bin/bun:ro -v /tmp/oc-work:/work \
  -w /work/src ubuntu:24.04 bun install --ignore-scripts
docker run --rm --network none -u $(id -u):$(id -g) -e HOME=/work/home2 -v $BUN:/usr/local/bin/bun:ro \
  -v /tmp/oc-work:/work ubuntu:24.04 bash /work/run-oc.sh
```

nycode (`025eaf3be`, `npm ci --ignore-scripts && npm run build` no worktree), sem variáveis do usuário:

```bash
mkdir -p /tmp/ny-mock/{agent,home,proj,out}
printf '{"providers":{"anthropic":{"baseUrl":"http://127.0.0.1:8788"}}}\n' > /tmp/ny-mock/agent/models.json
bun /tmp/oc-work/mock.ts 8788 /tmp/ny-mock/out ny &
cd /tmp/ny-mock/proj && git init -q
env -i PATH="$PATH" HOME=/tmp/ny-mock/home NYCODE_CODING_AGENT_DIR=/tmp/ny-mock/agent ANTHROPIC_API_KEY=sk-ant-mock \
  TERM=dumb node <worktree>/packages/coding-agent/dist/cli.js -p --model anthropic/claude-sonnet-4-6 "Say ok"
```

Contagem (`/tmp/oc-tok.py`, `tiktoken` `o200k_base`; cada tool medida como o JSON `{name, description, input_schema}`
enviado):

```python
#!/usr/bin/env python3
"""Count o200k_base tokens of a captured Anthropic request: system blocks, tools (JSON as sent) and totals."""
import json, sys
import tiktoken
enc = tiktoken.get_encoding("o200k_base")
tok = lambda s: len(enc.encode(s))
for f in sys.argv[1:]:
    b = json.load(open(f))["body"]
    sysb = b.get("system") or []
    if isinstance(sysb, str):
        sysb = [{"text": sysb}]
    st = [tok(x["text"]) for x in sysb]
    tools = b.get("tools") or []
    tt = {t["name"]: tok(json.dumps({k: t[k] for k in ("name", "description", "input_schema") if k in t}, ensure_ascii=False)) for t in tools}
    print(f"{f}: model={b.get('model')} system_blocks={st} system_total={sum(st)} tools={tt} tools_total={sum(tt.values())} fixed_total={sum(st)+sum(tt.values())}")
```

Resultado (2026-11-30):

```text
OC latest  oc-01: model=claude-sonnet-4-6 system_blocks=[413, 34, 2648, 47] system_total=3142 tools={'edit': 346, 'glob': 161, 'grep': 271, 'question': 357, 'read': 215, 'shell': 325, 'skill': 104, 'subagent': 580, 'webfetch': 196, 'websearch': 95, 'write': 127, 'execute': 284} tools_total=3061 fixed_total=6203
OC latest  oc-02: model=claude-haiku-5-5 system_blocks=[404] system_total=404 tools={} tools_total=0 fixed_total=404
OC local   oc-01: model=claude-sonnet-4-6 system_blocks=[256, 34, 2391, 47] system_total=2728 tools={'question': 357, 'skill': 104, 'subagent': 580, 'execute': 473} tools_total=1514 fixed_total=4242
nycode     ny-01: model=claude-sonnet-4-6 system_blocks=[1357, 15] system_total=1372 tools={'read': 208, 'bash': 202, 'edit': 283, 'write': 109, 'monitor': 323, 'task_stop': 87, 'run': 371, 'web_fetch': 160} tools_total=1743 fixed_total=3115
nycode system[0] por seção: tools 114, rules 211, project_context (contrato headless) 219, ponytail 649, headless 137, resto 28
```

`oc-02` é o pedido de título da sessão (modelo pequeno), que o OC faz uma vez por sessão; o nycode `-p` faz uma
requisição só.

## V3. Referências `arquivo:linha` (OpenCode e nycode)

Prova: toda referência `caminho:linhas` e toda referência curta `` `:linhas` `` (que herda o último arquivo citado no
mesmo parágrafo, item ou linha de tabela) dos documentos desta pasta, fora `inventario/`, resolve para exatamente um
arquivo do clone `fc31a485` ou do nycode `025eaf3be` e todas as linhas existem. A única referência externa
(`typescript-sdk@5ee54ee3`) é ignorada. Com `--remap <sha-antigo>` o script remapeia referências do nycode citadas no
SHA antigo, só quando o bloco citado tem conteúdo idêntico no novo; o resto vai para revisão manual. Foi assim que as
refs saíram de `00fed2ae` para `025eaf3be` (2026-11-30): 71 completas e 5 curtas remapeadas automaticamente; 21
com código alterado relidas e corrigidas à mão; 4 que apontavam para linhas inexistentes no clone corrigidas; e as
ambíguas (nome curto que casa com vários arquivos) reescritas com caminho completo.

Rodar: `python3 /tmp/oc-refs2.py` (sai 1 se alguma referência falha).

```python
#!/usr/bin/env python3
"""Check every `path:lines` and bare `:lines` reference in the audit docs against the OpenCode clone and nycode.

Usage: oc-refs2.py [--remap OLD]
  without --remap: every ref must resolve to exactly one file and its ranges must exist (exit 1 otherwise).
  with --remap OLD: nycode refs outside "## Estado no main" sections are treated as OLD-numbered; prints the
  proposed NEW numbering (content-equal blocks only) and rewrites them; anything not provably equal is listed.
"""
import difflib, json, re, subprocess, sys
from pathlib import Path

DOCS = Path("/home/marcio/source/nycode-audit-opencode/docs/audits/opencode-vs-nycode")
NY = Path("/home/marcio/source/nycode-audit-opencode")
OC = Path.home() / "source/opencode-ref"
SKIP_DIRS = {"inventario"}
EXTERNAL = re.compile(r"typescript-sdk@[0-9a-f]+[`\s]*$")
SPEC = r"\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*"
FULL = re.compile(r"(?<![\w./@-])(?P<pre>OC core/|OC |CA/)?(?P<path>[\w.@\-\[\]]+(?:/[\w.@\-\[\]{},]+)*\.(?:ts|tsx|js|mjs|md|mdx|json|jsonc|py|sh|txt|rs|toml|yml|yaml|sql)):(?P<spec>" + SPEC + r")(?![\d])")
FILE = re.compile(r"`(?P<pre>OC core/|OC |CA/)?(?P<path>[\w.@\-]+(?:/[\w.@\-]+)+\.(?:ts|tsx|js|mjs|md|mdx|txt|rs|py|sh))`")
BARE = re.compile(r"(?<![\w)])`:(?P<spec>" + SPEC + r")`")


def ls(cmd):
    return subprocess.run(cmd, capture_output=True, text=True, check=True).stdout.splitlines()


FILES = {"ny": set(ls(["git", "-C", str(NY), "ls-files"])), "oc": set(ls(["git", "-C", str(OC), "ls-files"]))}
_cache: dict = {}


def body(side, path, rev="HEAD"):
    key = (side, path, rev)
    if key not in _cache:
        if side == "oc":
            _cache[key] = (OC / path).read_text(errors="replace").splitlines()
        else:
            r = subprocess.run(["git", "-C", str(NY), "show", f"{rev}:{path}"], capture_output=True, text=True)
            _cache[key] = r.stdout.splitlines() if r.returncode == 0 else None
    return _cache[key]


def ranges(spec):
    out = []
    for part in spec.split(","):
        a, _, b = part.partition("-")
        out.append((int(a), int(b or a)))
    return out


def resolve(pre, path, prev):
    if pre == "OC core/":
        c = [("oc", f"packages/core/src/{path}")]
    elif pre == "OC ":
        c = [("oc", path), ("oc", f"packages/{path}"), ("oc", f"packages/core/src/{path}")]
    elif pre == "CA/":
        c = [("ny", f"packages/coding-agent/src/{path}")]
    else:
        c = [("ny", path), ("ny", f"packages/{path}"), ("ny", f"packages/coding-agent/src/{path}"),
             ("oc", path), ("oc", f"packages/{path}"), ("oc", f"packages/core/src/{path}")]
    hits = [(s, p) for s, p in c if p in FILES[s]]
    if hits:
        return hits
    # partial path: unique suffix, preferring the previous ref's directory and side
    suf = [(s, f) for s in FILES for f in FILES[s] if f.endswith("/" + path)]
    if prev:
        for cond in (lambda h: h[0] == prev[0] and h[1].rsplit("/", 1)[0] == prev[1].rsplit("/", 1)[0],
                     lambda h: h[0] == prev[0] and h[1].startswith(prev[1].rsplit("/", 1)[0] + "/"),
                     lambda h: h[0] == prev[0]):
            near = [h for h in suf if cond(h)]
            if len(near) == 1:
                return near
    return suf if len(suf) == 1 else suf[:2] if len(suf) > 1 else []


def scan():
    refs = []
    for doc in sorted(DOCS.rglob("*.md")):
        if any(p in SKIP_DIRS for p in doc.relative_to(DOCS).parts):
            continue
        lines = doc.read_text().split("\n")
        section = ""
        prev = None
        for i, line in enumerate(lines, 1):
            if line.startswith("## "):
                section = line
            if line.startswith(("|", "#")):
                prev = None  # table rows are independent; a heading starts a new section
            events = sorted([(m.start(), "full", m) for m in FULL.finditer(line)] + [(m.start(), "bare", m) for m in BARE.finditer(line)]
                            + [(m.start(), "file", m) for m in FILE.finditer(line)], key=lambda e: e[0])
            for _, kind, m in events:
                if kind == "file":  # a cited file without lines sets the context for later bare refs
                    hits = resolve(m.group("pre"), m.group("path"), prev)
                    if len(hits) == 1:
                        prev = hits[0]
                    continue
                rec = {"doc": str(doc.relative_to(DOCS)), "line": i, "ref": m.group(0), "estado": section.startswith("## Estado no main")}
                if kind == "full":
                    if EXTERNAL.search(line[:m.start()]):
                        continue
                    hits = resolve(m.group("pre"), m.group("path"), prev)
                    if len(hits) != 1:
                        rec.update(status="unresolved" if not hits else "ambiguous", hits=hits)
                        refs.append(rec)
                        continue
                    prev = hits[0]
                elif prev is None:
                    rec["status"] = "bare-without-context"
                    refs.append(rec)
                    continue
                rec.update(side=prev[0], path=prev[1], spec=m.group("spec"), kind=kind)
                b = body(prev[0], prev[1])
                bad = [r for r in ranges(m.group("spec")) if r[0] < 1 or r[0] > r[1] or r[1] > len(b)]
                rec["status"] = "out-of-range" if bad else "ok"
                refs.append(rec)
    return refs


def remap(refs, old):
    plan, manual = [], []
    for r in refs:
        if r.get("kind") != "bare" or r.get("side") != "ny" or r["estado"] or r["status"] not in ("ok", "out-of-range"):
            continue
        o, n = body("ny", r["path"], old), body("ny", r["path"])
        if o is None:
            continue
        sm = difflib.SequenceMatcher(None, o, n, autojunk=False)
        mp = {}
        for tag, i1, i2, j1, j2 in sm.get_opcodes():
            if tag == "equal":
                for k in range(i2 - i1):
                    mp[i1 + k + 1] = j1 + k + 1
        parts, ok, changed = [], True, False
        for a, b in ranges(r["spec"]):
            if o[a - 1:b] == n[a - 1:b] and b <= len(o):
                parts.append(f"{a}-{b}" if a != b else f"{a}")
                continue
            na, nb = mp.get(a), mp.get(b)
            if na and nb and nb - na == b - a and o[a - 1:b] == n[na - 1:nb]:
                parts.append(f"{na}-{nb}" if na != nb else f"{na}")
                changed = True
            else:
                ok = False
        if not ok:
            manual.append(r)
        elif changed:
            plan.append((r, ",".join(parts)))
    return plan, manual


def main():
    refs = scan()
    if len(sys.argv) > 2 and sys.argv[1] == "--remap":
        plan, manual = remap(refs, sys.argv[2])
        by_doc = {}
        for r, spec in plan:
            by_doc.setdefault(r["doc"], []).append((r, spec))
        for doc, items in by_doc.items():
            p = DOCS / doc
            lines = p.read_text().split("\n")
            for r, spec in items:
                old_ref = r["ref"]
                new_ref = old_ref[: old_ref.rfind(r["spec"])] + spec + old_ref[old_ref.rfind(r["spec"]) + len(r["spec"]):]
                line = lines[r["line"] - 1]
                idx = line.find(old_ref)
                assert idx >= 0, (doc, r["line"], old_ref)
                lines[r["line"] - 1] = line[:idx] + new_ref + line[idx + len(old_ref):]
            p.write_text("\n".join(lines))
        print(f"remapped {len(plan)}; manual {len(manual)}")
        for r in manual:
            print("MANUAL", r["doc"], r["line"], r["ref"], r["path"])
        return
    from collections import Counter
    print(Counter((r.get("side"), r["status"]) for r in refs))
    bad = [r for r in refs if r["status"] != "ok"]
    for r in bad:
        print("BAD", r["status"], r["doc"], r["line"], r["ref"], r.get("hits", ""))
    json.dump(refs, open("/tmp/oc-refs2.json", "w"), indent=1)
    sys.exit(1 if bad else 0)


main()
```

Resultado (2026-11-30):

```text
Counter({('oc', 'ok'): 410, ('ny', 'ok'): 204})
exit=0
```
