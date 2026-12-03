# Unidade 16: médios e baixos herdados de `docs/audits/plano-remediacao-2026-11-27.md`

Aberta pelo orquestrador em 2026-12-03 (lanes paradas pela cota). Prefixo dos achados: U16. A unidade revalida cada
item médio e baixo do plano na cabeça atual do ramo: os caminhos do plano são de antes do épico (o layout mudou), então
cada item "FIXED" precisa ser achado no lugar novo e conferido, e cada item aberto precisa de decisão.

## Itens abertos (10 nas tabelas de médios e baixos)

| id do plano | sev | situação no plano | revalidação (2026-12-03) | dono |
| --- | --- | --- | --- | --- |
| S04R2-2 | média | adiado: a correção quebra `fingerprint/schema-switch.test.ts` | confirmado no código atual: `packages/chord/src/contracts/schema/constructors.ts:143` monta `map()` como `patternProperties: { "^.*$": value }`; em regex ECMAScript `.` não casa terminador de linha, então uma chave com `\n`, `\r`, U+2028 ou U+2029 não casa nenhum padrão e seu valor passa sem validação (propriedades adicionais são aceitas). Fronteira de confiança: argumentos e estado checados por schema que chegam pelo fio. Toda correção (`"^[\\s\\S]*$"`, padrão vazio, `additionalProperties`) muda o JSON do schema e, com ele, a impressão digital de todo contrato que usa `map()`: mudança de compatibilidade de fio | dono (decisão de contrato de fio); o teste vermelho da correção fica pronto com a decisão |
| S07R3-8, S07R1-9, S07R2-1, S07R3-11 | média, baixas | bloqueados no Linux (`swiftc`) | sem mudança: `apps/p2-mac` depende da decisão do dono de remover ou manter o app | dono |
| S01F-004 | baixa | adiado: contrato público de extensões | sem mudança: `editor()` do modo RPC sem timeout nem abort; muda a API de extensões | dono |
| S04F-DIFFBASE, S04F-GIVENQUERY-BATCH | baixas | carry-over de `packages/chord/docs/slices.md` | o processo de slices do chord é dono; conferir que continuam registrados lá (lane chord CH09/CH11) | lanes chord |
| S05F-002, S05F-003 | baixas | `apps/p2`, decisão do dono e redesenho moderado | dependem da decisão sobre `apps/p2` | dono |

## Revalidação dos itens marcados FIXED (pendente)

As tabelas de médios e baixos têm cerca de 338 linhas marcadas `FIXED <commit>`, e os lotes A a H têm mais 63. Para
cada um: achar o arquivo no caminho atual (mapas de movimento em `layout-maps/`, `git log --follow`), ler o trecho,
confirmar que a correção continua lá e que o teste citado existe e cobre o caso; registrar `revalidado` ou um achado
U16 novo. É trabalho de lane (leitura, sem rodar nada pela regra do dono): brief em
`~/.local/state/nycode-epic/briefs/unit16.md`.

## Primeira passada mecânica (orquestrador, 2026-12-03)

Os 21 commits citados como `FIXED <sha>` não são ancestrais da cabeça: são os commits de antes do squash. Os PRs #457
e #458 foram fechados sem merge, e o conteúdo entrou em `main` pelo squash `a58854f91` (#459, "fix: harden security,
stability and correctness across the codebase", 682 arquivos), que está no ramo do épico. Por isso a revalidação não
segue os SHAs: confere o conteúdo. `remediation-precheck.py` (diretório de estado) lista, por commit, os arquivos de
teste que ele adicionou e onde estão hoje (seguindo as renomeações do épico); `remediation-presence.py` mede, por commit,
a fração das linhas distintivas adicionadas fora de teste que existem em algum arquivo da cabeça.

### Resultado da presença (`remediation-presence.py`, 21 commits, até 60 linhas distintivas por commit, 2026-12-03)

Linhas distintivas adicionadas fora de teste que existem na cabeça, por commit:

```text
971531dd0 checked=60 present=60 share=100%
4836b205a checked=60 present=60 share=100%
49b11cf02 checked=60 present=60 share=100%
542be5641 checked=60 present=59 share=98%
    absent: ].map((pattern) => new RegExp(`^\\s*(?:${pattern.source})`, pattern.flags));
936ed01cf checked=60 present=60 share=100%
9a0f2de87 checked=60 present=60 share=100%
12ec167c2 checked=60 present=59 share=98%
    absent: def test_neutral_keeps_security_tasks_at_k3_in_look2_and_neutralises_security_rule() -> (
1a5feb4f5 checked=60 present=58 share=97%
    absent: for (const [name, config] of Object.entries(resolved.servers)) servers[name] = config;
    absent: "/doctor (extensions/diagnostico/index.ts) e /checkup (commands/skills/doctor.ts); checks locais em resources/
9b3008773 checked=60 present=60 share=100%
9b93bc2d6 checked=60 present=58 share=97%
    absent: proc = subprocess.run([interp, str(script)], capture_output=True, text=True, check=False)
    absent: assert proc.returncode == 0, f"Harbor contract check failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}"
a1f0edad2 checked=60 present=60 share=100%
bd84331d0 checked=60 present=58 share=97%
    absent: cmd = [*harbor_bin(), "run", "-d", dataset, *agent_args, "-n", str(concurrent), "-k", str(k)]  # fmt: skip
    absent: def _pi_msg_cost(msg: dict[str, Any]) -> float:
d87580e76 checked=60 present=57 share=95%
    absent: const GUARDED_TOOLS = new Set(["Bash", "PowerShell", "run", "Edit", "Write", "Read", "Grep"]);
    absent: const tool = toolName === "powershell" ? "PowerShell" : (call.name ?? (toolName === "run" ? "run" : undefined)
    absent: const ENV_GLOB_RE = /^\.env(?=[*?[])/;
f3e3432f9 checked=60 present=60 share=100%
f5cdf8387 checked=60 present=54 share=90%
    absent: export function parseArgs(args: string[], extensionFlags?: ReadonlyMap<string, Pick<ExtensionFlag, "type">>): 
    absent: const knownFlag = extensionFlags?.get(flagName);
    absent: const isBooleanFlag = knownFlag
f38e37d18 checked=23 present=23 share=100%
6ac2b7b09 checked=60 present=60 share=100%
e53e66b49 checked=22 present=21 share=95%
    absent: const response = await fetch(new URL(path, this.#url), { headers: this.#headers, redirect: "manual" });
2c32a6fa0 checked=60 present=55 share=92%
    absent: c_runs, look = extend(tasks, LOOK2_REPS), 2
    absent: c_runs = extend(tasks, EXTEND_REPS)
    absent: ["bash", "-c", case["test_cmd"]], cwd=wd, capture_output=True, text=True, timeout=600, check=False)  # fmt: sk
4d2f565d9 checked=20 present=19 share=95%
    absent: const pastedContent = this.pasteBuffer
d54842e06 checked=26 present=17 share=65%
    absent: export function decodeJwtPayload(token: string): Record<string, unknown> | null {
    absent: if (parts.length !== 3) return null;
    absent: if (unpadded.length === 0 || padLength > 2 || unpadded.length % 4 === 1) return null;
```

Conferência das ausências de código de produção (orquestrador):

- `f5cdf8387` (S01R0-001, flags booleanas de extensão): refeito; `cli/args/args.ts:554-575` consulta
  `extensionFlags?.get(flagName)` (tipo `RegisteredExtensionFlagMap`). Presente.
- `d87580e76` (S01-00x, regras do guard): `GUARDED_TOOLS` e o mapeamento de `powershell` estão em
  `core/permissions/gate.ts:35-55,204` em várias linhas (só formatação). `ENV_GLOB_RE`: a lane confere a regra de
  `.env` com curinga.
- `d54842e06` (S03B0-002, decodificador base64url de JWT; S06R1-6, erro de renomear sessão): o decodificador foi
  substituído por `ai/src/utils/oauth/jwt.ts` (base64url com recuo para `atob`): a lane confere que a validação de
  preenchimento malformado do original continua; S06R1-6 presente em `session-selector.ts:962`.
- `4d2f565d9` (S06R0-8, pastejacking): presente, refeito em `tui/src/terminal/stdin-buffer.ts` (`findPasteEndIndex`).
- `e53e66b49` (S04G3R2-001/005): presente em `chord/src/node/tui/launcher.ts:527-531` (`redirect: "manual"`, só
  formatação).
- `542be5641`, `1a5feb4f5`: uma regex de prefixo e um laço de servidores MCP; a lane confere.
- `bench` (`12ec167c2`, `9b93bc2d6`, `bd84331d0`, `2c32a6fa0`): código do bench que as lanes L14A/L14B mudaram nesta
  noite; a lane confere item a item contra o código atual.

Conclusão desta passada: nenhuma correção de código de produção comprovadamente perdida; as ausências acima são a
lista inicial da lane da unidade 16, que ainda confere item a item (código e teste) os ~400 itens.
