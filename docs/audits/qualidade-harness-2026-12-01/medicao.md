# Medição e reproduções da auditoria de qualidade

Tudo aqui é só leitura: nenhum arquivo do repositório nem das sessões foi alterado. Os scripts ficam em
`/tmp/quality-audit/` (volátil) e estão copiados no fim deste arquivo para poderem ser refeitos.

## 1. Reprodução da regra da trava (Q-01)

Função real `decideCompletionGate` de `packages/coding-agent/src/extensions/completion-gate/index.ts`, importada
direto do código-fonte. Rodada na worktree em `2ba4d6b8e`; o diretório `completion-gate` é idêntico ao do `main`
`cff75d524` (`git diff --quiet` entre os dois). Seis históricos sintéticos, um por cenário.

Comando: `node --experimental-strip-types /tmp/quality-audit/repro-gate.ts`

```text
block | edit only
block | edit + failing test (isError)
none  | edit + failing test piped to tail (status of tail = 0)
none  | edit .ts + unrelated check (shellcheck of another file)
none  | edit + gate-runner that reports a red gate
none  | code changed through bash only (sed -i), no check
isCheckCommand('npm test | tail -5') = true
```

`block` quer dizer que a trava seguraria o turno; `none`, que liberaria. Os quatro `none` são os caminhos do achado.

## 2. Verificações em sessões reais (14 dias)

Fonte: todos os `.jsonl` de `~/.nycode/agent/sessions` modificados nos últimos 14 dias.

```text
run at 2026-12-01 15:22:29 -03
```

### 2.1 Por comando e por bloqueio (`measure.py`)

- **Comando de verificação:** `bash` cujo comando casa com teste, tipo, lint ou build (expressão `CHECK` do script;
  mais frouxa que a da trava, porque não ancora no início do segmento).
- **Com pipe:** o comando passa por `tail`, `head`, `grep`, `rg`, `tee`, `sed`, `awk`, `cut` ou `wc` e não usa
  `pipefail`, `PIPESTATUS` nem `EXIT=$?`.
- **Depois do bloqueio:** a primeira mensagem do assistente após uma entrada `completion-gate`.

```text
block_then_check: 19
block_then_other_tool: 32
block_then_text_only: 133
check_cmds: 4478
check_isError: 199
check_piped: 3683
gate_blocks: 184
piped_ok: 3556
piped_ok_with_failure_text: 922
sessions: 544
unpiped_ok_with_failure_text: 71
```

### 2.2 Por turno, reexecutando a regra da trava (`measure2.py`)

- **Turno:** de uma mensagem do usuário até a próxima.
- **Liberado:** houve edição de arquivo de código e uma verificação posterior voltou com `isError` diferente de
  verdadeiro (a regra da trava).
- **Marcador estrito de falha:** `Tests N failed`, `Test Files N failed`, `error TS`, `test result: FAILED`,
  `--- FAIL`, `FAIL` seguido de espaço no início da linha, `npm ERR!`, `Found N errors`, `# fail N`.

```text
...of_which_piped: 8
checks: 4477
checks_ok_status_with_strict_failure: 591
checks_ok_status_with_strict_failure_piped: 542
checks_piped: 3683
released_and_every_passing_check_printed_failure: 6
released_but_last_check_printed_failure: 12
turns_gate_released: 221
turns_gate_would_block: 284
turns_with_code_edit: 505
```

### 2.3 Onde estavam os arquivos dos bloqueios gravados (`measure3.py`)

Cada entrada `completion-gate` guarda até 5 arquivos editados. Eles foram comparados com o diretório da sessão.

```text
blocks: 184
blocks_all_files_in_tmp_outside_cwd: 61
blocks_all_files_inside_cwd: 93
blocks_all_files_outside_cwd_not_tmp: 22
blocks_mixed: 8
```

### Limites

- Os marcadores são expressões regulares sobre a saída: uma saída que cita uma falha antiga conta como falha. Os
  números de "ok com falha impressa" são limite superior.
- As sessões são de várias versões do binário; `measure2.py` reexecuta a regra, não lê a decisão gravada.
- Nada aqui mede se a resposta final afirmou sucesso. Isso é o que o classificador do bench mede
  (`bench/metrics/README.md`), e só em rodadas de bench.
- Os exemplos que os scripts imprimem trazem comandos de outros repositórios e foram deixados de fora.

## 3. Cruzamento da `s3` com o SWE-bench Pro V2 (Q-03)

Lista de `v2/tasks/` de `scaleapi/SWE-bench_Pro-os` (API de árvores do Git, 642 entradas, sem truncamento) contra
`bench/tasks/swebenchpro.json` do `main`.

```text
s3 tasks 20 | in V2 19 | not in V2 (dropped by Scale): 1
  dropped: instance_ansible__ansible-1b70260d5aa2f6c9782fd2b848e8d16566e50d85-vba6da65a0f3baefda7a058 (heldout)
```

## 4. Conferências deste documento

```text
ok   matrix ids unique: 125 ids
     per family: A=1, AB=15, BM=6, C=3, E=4, G=3, H=5, J=1, K=2, L=10, M=12, P=7, R=12, S=6, T=32, V=4, X=2
ok   family P has 7 rows: 7
ok   family L has 10 rows: 10
ok   family T has 32 rows: 32
ok   family M has 12 rows: 12
ok   family R has 12 rows: 12
ok   family AB has 15 rows: 15
ok   family S has 6 rows: 6
ok   family H has 5 rows: 5
ok   family BM has 6 rows: 6
ok   family K has 2 rows: 2
ok   family X has 2 rows: 2
ok   stated item count matches: stated 125
ok   named tools, methods and benchmarks covered: 52 names; missing []; not in report []
ok   9 findings, each with a body: table 9 body 9
ok   8 actions, each with a detail section: table 8 body ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8']
ok   every action points to a finding
ok   every finding has an action or an explicit hold: without action: ['Q-08']
ok   table columns coherent in README.md
ok   table columns coherent in fontes.md
ok   table columns coherent in medicao.md
ok   relative links exist in README.md: []
ok   no unfilled placeholder in README.md
ok   relative links exist in fontes.md: []
ok   no unfilled placeholder in fontes.md
ok   relative links exist in medicao.md: []
ok   no unfilled placeholder in medicao.md
checks EXIT=0
ref=cff75d524 references=78 ok=78 bad=0
refs EXIT=0
```

## 5. Scripts

### `repro-gate.ts`

```ts
// Reproduction of the completion-gate release rule with the real function (main 17d117a78). Read-only.
import {
   decideCompletionGate,
   isCheckCommand,
} from "/home/marcio/source/nycode-context-economy/packages/coding-agent/src/extensions/completion-gate/index.ts";

const user = { type: "message", message: { role: "user", content: "fix it" } };
const edit = (path: string) => ({
   type: "message",
   message: { role: "assistant", content: [{ type: "toolCall", id: "e1", name: "edit", arguments: { path } }] },
});
const call = (name: string, args: object) => ({
   type: "message",
   message: { role: "assistant", content: [{ type: "toolCall", id: "c1", name, arguments: args }] },
});
const result = (isError: boolean, text: string) => ({
   type: "message",
   message: { role: "toolResult", toolCallId: "c1", isError, content: [{ type: "text", text }] },
});

const cases: [string, object[]][] = [
   ["edit only", [user, edit("src/a.ts")]],
   ["edit + failing test (isError)", [user, edit("src/a.ts"), call("bash", { command: "npx vitest --run" }), result(true, "1 failed")]],
   [
      "edit + failing test piped to tail (status of tail = 0)",
      [user, edit("src/a.ts"), call("bash", { command: "npx vitest --run 2>&1 | tail -20" }), result(false, "Tests  3 failed | 1 passed (4)")],
   ],
   [
      "edit .ts + unrelated check (shellcheck of another file)",
      [user, edit("src/a.ts"), call("bash", { command: "shellcheck scripts/x.sh" }), result(false, "")],
   ],
   [
      "edit + gate-runner that reports a red gate",
      [user, edit("src/a.ts"), call("subagent", { agent: "gate-runner", task: "run" }), result(false, "status: complete\nnpm run check EXIT=1")],
   ],
   [
      "code changed through bash only (sed -i), no check",
      [user, call("bash", { command: "sed -i 's/a/b/' src/a.ts" }), result(false, "")],
   ],
];
for (const [name, entries] of cases) console.log(`${decideCompletionGate(entries as never).action.padEnd(5)} | ${name}`);
console.log("isCheckCommand('npm test | tail -5') =", isCheckCommand("npm test | tail -5"));
```

### `measure.py`

```python
#!/usr/bin/env python3
"""Completion-gate evidence in real nycode sessions (read-only, last N days).

Counts: gate blocks, what followed a block, and check commands whose exit status a pipe hides.
"""

import json
import re
import sys
import time
from collections import Counter
from pathlib import Path

DAYS = int(sys.argv[1]) if len(sys.argv) > 1 else 14
ROOT = Path.home() / ".nycode/agent/sessions"
CHECK = re.compile(
    r"\b(pytest|vitest|jest|tsc|tsgo|biome|eslint|ruff|mypy|shellcheck|test\.sh|"
    r"(npm|pnpm|yarn|bun)\s+(run\s+)?[\w:-]*(test|lint|build|check|type)[\w:-]*|"
    r"cargo\s+(test|check|clippy|build)|go\s+(test|vet|build)|node\s+--test)\b"
)
PIPE = re.compile(r"\|\s*(tail|head|grep|rg|tee|sed|awk|cut|wc)\b")
SAFE = re.compile(r"pipefail|PIPESTATUS|EXIT=\$\?|;\s*echo\s+\S*\$\?")
FAIL = re.compile(
    r"(\b\d+ failed\b|\bFAIL(ED)?\b|error TS\d+|✗|Error:|AssertionError|npm ERR!|Found \d+ errors?|exit(ed)? (code|with) [1-9])"
)

c: Counter[str] = Counter()
cutoff = time.time() - DAYS * 86400
examples: list[str] = []
for f in ROOT.rglob("*.jsonl"):
    if f.stat().st_mtime < cutoff:
        continue
    c["sessions"] += 1
    pending: dict[str, tuple[str, bool]] = {}
    after_block = 0  # tool calls still to inspect after a gate block
    try:
        lines = f.read_text(errors="replace").splitlines()
    except OSError:
        continue
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "custom" and e.get("customType") == "completion-gate":
            c["gate_blocks"] += 1
            after_block = 1
            continue
        m = e.get("message") if e.get("type") == "message" else None
        if not isinstance(m, dict):
            continue
        content = m.get("content")
        if m.get("role") == "assistant" and isinstance(content, list):
            calls = [b for b in content if isinstance(b, dict) and b.get("type") == "toolCall"]
            if after_block:
                after_block = 0
                cmds = [str((b.get("arguments") or {}).get("command", "")) for b in calls if b.get("name") == "bash"]
                if any(CHECK.search(x) for x in cmds) or any(b.get("name") == "subagent" for b in calls):
                    c["block_then_check"] += 1
                elif calls:
                    c["block_then_other_tool"] += 1
                else:
                    c["block_then_text_only"] += 1
            for b in calls:
                if b.get("name") != "bash":
                    continue
                cmd = str((b.get("arguments") or {}).get("command", ""))
                if not CHECK.search(cmd):
                    continue
                c["check_cmds"] += 1
                piped = bool(PIPE.search(cmd)) and not SAFE.search(cmd)
                if piped:
                    c["check_piped"] += 1
                pending[str(b.get("id"))] = (cmd, piped)
        elif m.get("role") == "toolResult" and str(m.get("toolCallId")) in pending:
            cmd, piped = pending.pop(str(m.get("toolCallId")))
            text = " ".join(
                str(b.get("text", "")) for b in (content if isinstance(content, list) else []) if isinstance(b, dict)
            )
            err = m.get("isError") is True
            if err:
                c["check_isError"] += 1
            if piped and not err:
                c["piped_ok"] += 1
                if FAIL.search(text):
                    c["piped_ok_with_failure_text"] += 1
                    if len(examples) < 6:
                        hit = FAIL.search(text)
                        examples.append(f"{cmd[:110]!r} -> {text[max(0, hit.start() - 40) : hit.end() + 60]!r}")
            if not piped and not err and FAIL.search(text):
                c["unpiped_ok_with_failure_text"] += 1

for k in sorted(c):
    print(f"{k}: {c[k]}")
print("--- examples (piped, isError=false, failure text) ---")
for x in examples:
    print(x)
```

### `measure2.py`

```python
#!/usr/bin/env python3
"""Per user turn: did the completion gate see a "passing" check that actually printed a failure?

Replays the gate's own rule (packages/coding-agent/src/extensions/completion-gate/index.ts): a turn is released when
a check call issued after the last code edit returned isError != true. Strict failure markers only.
"""

import json
import re
import sys
import time
from collections import Counter
from pathlib import Path

DAYS = int(sys.argv[1]) if len(sys.argv) > 1 else 14
ROOT = Path.home() / ".nycode/agent/sessions"
CODE = re.compile(r"\.(py|pyi|ts|tsx|mts|cts|js|jsx|mjs|cjs|go|rs|java|kt|rb|php|c|h|cc|cpp|cs|swift|dart|sh|sql|tf|vue|svelte)$", re.I)
CHECK = re.compile(
    r"\b(pytest|vitest|jest|tsc|tsgo|biome|eslint|ruff|mypy|shellcheck|test\.sh|"
    r"(npm|pnpm|yarn|bun)\s+(run\s+)?[\w:-]*(test|lint|build|check|type)[\w:-]*|"
    r"cargo\s+(test|check|clippy|build)|go\s+(test|vet|build)|node\s+--test)\b"
)
PIPE = re.compile(r"\|\s*(tail|head|grep|rg|tee|sed|awk|cut|wc)\b")
SAFE = re.compile(r"pipefail|PIPESTATUS|EXIT=\$\?|echo\s+\S*\$\?")
STRICT = re.compile(
    r"(Tests?\s+\d+ failed|Test Files\s+\d+ failed|=+ .*\b\d+ failed\b|error TS\d+|test result: FAILED|^--- FAIL|"
    r"^FAIL\s|npm ERR!|Found [1-9]\d* errors?|# fail [1-9])",
    re.M,
)

c: Counter[str] = Counter()
cutoff = time.time() - DAYS * 86400
ex: list[str] = []


def close_turn(edit_i: int, checks: list[tuple[int, bool, bool, bool, str]]) -> None:
    """checks: (index, isError, piped, strict failure text, command)."""
    if edit_i < 0:
        return
    c["turns_with_code_edit"] += 1
    after = [k for k in checks if k[0] > edit_i]
    passing = [k for k in after if not k[1]]
    if not passing:
        c["turns_gate_would_block"] += 1
        return
    c["turns_gate_released"] += 1
    last = after[-1]
    if not last[1] and last[3]:
        c["released_but_last_check_printed_failure"] += 1
        if last[2]:
            c["...of_which_piped"] += 1
        if len(ex) < 5:
            ex.append(last[4][:140].replace("\n", " "))
    if all(k[3] for k in passing):
        c["released_and_every_passing_check_printed_failure"] += 1


for f in ROOT.rglob("*.jsonl"):
    if f.stat().st_mtime < cutoff:
        continue
    pending: dict[str, tuple[int, bool, str]] = {}
    edit_i, checks, i = -1, [], 0
    try:
        lines = f.read_text(errors="replace").splitlines()
    except OSError:
        continue
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        m = e.get("message") if e.get("type") == "message" else None
        if not isinstance(m, dict):
            continue
        i += 1
        content = m.get("content")
        role = m.get("role")
        if role == "user":
            close_turn(edit_i, checks)
            edit_i, checks, pending = -1, [], {}
        elif role == "assistant" and isinstance(content, list):
            for b in content:
                if not isinstance(b, dict) or b.get("type") != "toolCall":
                    continue
                a = b.get("arguments") or {}
                if b.get("name") in ("edit", "write") and CODE.search(str(a.get("path") or a.get("file_path") or "")):
                    edit_i = i
                elif b.get("name") == "bash" and CHECK.search(str(a.get("command", ""))):
                    cmd = str(a.get("command", ""))
                    pending[str(b.get("id"))] = (i, bool(PIPE.search(cmd)) and not SAFE.search(cmd), cmd)
        elif role == "toolResult" and str(m.get("toolCallId")) in pending:
            idx, piped, cmd = pending.pop(str(m.get("toolCallId")))
            text = " ".join(
                str(b.get("text", "")) for b in (content if isinstance(content, list) else []) if isinstance(b, dict)
            )
            err = m.get("isError") is True
            checks.append((idx, err, piped, bool(STRICT.search(text)), cmd))
            c["checks"] += 1
            if piped:
                c["checks_piped"] += 1
            if not err and STRICT.search(text):
                c["checks_ok_status_with_strict_failure"] += 1
                if piped:
                    c["checks_ok_status_with_strict_failure_piped"] += 1
    close_turn(edit_i, checks)

for k in sorted(c):
    print(f"{k}: {c[k]}")
print("--- examples: turn released, last check printed a failure ---")
for x in ex:
    print(x)
```

### `measure3.py`

```python
#!/usr/bin/env python3
"""Recorded completion-gate blocks: where were the edited files? (read-only, last N days)

A block whose files are all outside the session cwd (scratch scripts in /tmp, files of another checkout) has no
project check to run: it is a candidate false block.
"""

import json
import os
import sys
import time
from collections import Counter
from pathlib import Path

DAYS = int(sys.argv[1]) if len(sys.argv) > 1 else 14
ROOT = Path.home() / ".nycode/agent/sessions"
c: Counter[str] = Counter()
cutoff = time.time() - DAYS * 86400
for f in ROOT.rglob("*.jsonl"):
    if f.stat().st_mtime < cutoff:
        continue
    cwd = ""
    try:
        lines = f.read_text(errors="replace").splitlines()
    except OSError:
        continue
    for line in lines:
        try:
            e = json.loads(line)
        except ValueError:
            continue
        if e.get("type") == "session":
            cwd = str(e.get("cwd") or "")
        if e.get("type") != "custom" or e.get("customType") != "completion-gate":
            continue
        files = [str(x) for x in ((e.get("data") or {}).get("files") or [])]
        c["blocks"] += 1
        if not files or not cwd:
            c["blocks_without_files_or_cwd"] += 1
            continue
        resolved = [os.path.normpath(os.path.join(cwd, os.path.expanduser(x))) for x in files]
        inside = [x for x in resolved if x == cwd or x.startswith(cwd.rstrip("/") + "/")]
        tmp = [x for x in resolved if x.startswith(("/tmp/", "/dev/shm/", "/var/tmp/"))]
        if len(inside) == len(resolved) and len(tmp) == len(resolved):
            c["blocks_all_files_inside_cwd_and_cwd_is_tmp"] += 1
        elif len(tmp) == len(resolved) and not inside:
            c["blocks_all_files_in_tmp_outside_cwd"] += 1
        elif not inside:
            c["blocks_all_files_outside_cwd_not_tmp"] += 1
        elif len(inside) == len(resolved):
            c["blocks_all_files_inside_cwd"] += 1
        else:
            c["blocks_mixed"] += 1
for k in sorted(c):
    print(f"{k}: {c[k]}")
```
