# Ficha 22 — @opengsd/gsd-core (1.24.0)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@opengsd/gsd-core` (`1.24.0`), repositorio [open-gsd/gsd-core](https://github.com/open-gsd/gsd-core)
- **Autor / Licenca**: `OpenGSD` / `MIT` (`package.json:57-58`, `LICENSE:1-21`)
- **Tarball / Integridade**: `opengsd-gsd-core-1.24.0.tgz` (`sha256: ad303343c157b4aba792086fb119a8336a4fa3049bc84be57fc2dd33bd131e06`, `dist.shasum: 468084a01814a4e41702df73e63a5506a64dd146`, `gitHead: 9302bb79b05978f2f061cbaf0cfe4e9929dac960`, tag `v1.24.0`)
- **Diretorio local auditado**: `~/source/pi-ext-ref/22-opengsd-gsd-core/pkg/package/`
- **Categoria / Ranking na auditoria**: `plan-goal` — Rank `#22` (score `59.00`, `96.473` downloads/mes, `11.932` stars, `0` mencoes independentes, Pi Gallery `#23`)
- **Manifesto Pi (`package.json:52-56`)**: `{"extensions": ["./pi/gsd.cjs"]}`; `dependencies` diretas: `2` (`@anthropic-ai/claude-agent-sdk@^0.2.84`, `ws@^8.21.0`), `optionalDependencies`: `fallow@^3.34.0`; `lifecycle_scripts`: `prepack` e `prepare` (`npm run build:lib` -> `tsc -p tsconfig.build.json`, `package.json:136,149-150`)
- **Baseline nycode comparado**: worktree limpa em `34ac275fc` (`packages/coding-agent/src/extensions/{plan-mode,plan-gate,hooks}/`, `packages/coding-agent/src/core/permissions/`)

## 2. Inventario e Cobertura de Leitura

O tarball extraido contem **1.487 arquivos regulares** (461.855 LOC; ~22,4 MB descompactados; `tar_regular_files_count == extracted_files_count == 1487`). Por ser um framework multi-runtime massivo (Claude Code, OpenCode, Codex, Cursor, Windsurf, Kimi, Pi, VS Code), a auditoria leu 100% da extensao Pi e dos hooks de seguranca relevantes, reconciliando explicitamente os diretorios de templates, scripts e runtimes de terceiros:

| Diretorio / Grupo | Arquivos | LOC | Bytes | Cobertura nesta auditoria |
| --- | ---: | ---: | ---: | --- |
| `pi/gsd.cjs` (extensao Pi completa) | 1 | 1.481 | 74.237 | **100% lido** (`pi/gsd.cjs:1-1481`) |
| `pi/package-skills/` (72 templates) e `pi/package-agents/` (37 papeis) | 109 | 20.194 | 1.006.373 | Reconciliado; amostrado `gsd-progress/SKILL.md:1-51` (gerados por `gen-pi-package-skills.cjs`) |
| `hooks/` (91 hooks/libs compartilhados para Claude/Pi/Cursor/Windsurf) | 91 | 33.643 | 1.640.814 | Lidos cabecalhos e nucleo dos 6 guards ativos no Pi (`gsd-read-injection-scanner.js`, `gsd-prompt-guard.js`, `gsd-workflow-guard.js`, `gsd-secret-read-guard.js`, `gsd-worktree-path-guard.js`, `gsd-write-guard.js`, `lib/injection-patterns.js`) |
| `gsd-core/` (`bin/`: 324 `.cjs`/`.json`, `workflows/`: 191, `references/`: 136, `templates/`: 40, `contexts/`: 3) | 694 | 281.509 | 14.388.295 | Reconciliado por subdiretorio; verificado `vendor/re2js.cjs:3495-3520` (confirmado falso-positivo de `eval`) |
| `scripts/` (360 scripts de lint, geracao e QA empacotados no npm) | 360 | 74.022 | 3.416.578 | Reconciliado; verificados os achados do scanner em `base64-scan.sh`, `prompt-injection-scan.sh`, `gen-features.cjs` |
| `agents/` (65), `commands/` (72), `skills/` (72), `bin/` (2: `install.js` 16.141 LOC + `gsd-mcp-server.js`), `.claude-plugin/` (2), `.opencode/` (2), `vscode/` (4), `assets/` (5), raiz (8: `package.json`, `LICENSE`, 5 `README*.md`, `GEMINI.md`) | 232 | 51.006 | 2.341.000 | Lidos `package.json`, `LICENSE`, `README.md`; demais runtimes/templates declarados e reconciliados |

## 3. Funcao e Arquitetura

`@opengsd/gsd-core` e um sistema de engenharia de contexto e desenvolvimento orientado a especificacao baseado em fases (`Discuss -> Plan -> Execute -> Verify -> Ship`) com artefatos persistentes em `.planning/` (`STATE.md`, `ROADMAP.md`, `CONTEXT.md`) e execucao de subagentes com janela de contexto limpa.

No Pi, o adaptador unico `pi/gsd.cjs` (1.481 linhas em CommonJS puro) conecta o motor ao Pi atraves de cinco blocos:

1. **Empacotamento de recursos e renderizacao em cache (`pi/gsd.cjs:684-856, 1245-1269`)**:
   - Quando carregado via pacote npm (`isPackageLayout`), substitui `__GSD_PI_ENGINE_ROOT__` nos 72 templates de `pi/package-skills/`, grava atomicamente em `~/.pi/agent/gsd-package-cache/<sha256-16>/skills` (mantendo ate 3 versoes via `pruneRenderCache`) e entrega o diretorio no hook `resources_discover`. Tambem prepende `gsd-core/bin` em `process.env.PATH` (`activatePackageEnv`, `pi/gsd.cjs:839-845`).
   - Se detectar instalacao paralela via instalador em `~/.pi/agent/extensions/gsd.js`, desativa a copia de pacote para evitar duplicidade (`pi/gsd.cjs:1246-1258`).
2. **Comando `/gsd` e ferramenta `gsd_invoke` (`pi/gsd.cjs:1271-1356`)**:
   - `/gsd <familia>` com autocomplete de 35 familias (`PI_COMMAND_FAMILIES`, `pi/gsd.cjs:112-119`). Comandos de workflow disparam handoff via `pi.sendUserMessage(..., { deliverAs: 'followUp', expandPromptTemplates: true })` (`pi/gsd.cjs:889-899, 1301-1310`); comandos de dados chamam `dispatchGsdCommand` em `gsd-core/bin/lib/shell-command-projection.cjs` via subprocesso `gsd-tools.cjs`.
3. **Subagente sintetico `gsd_dispatch` (`pi/gsd.cjs:923-1211, 1358-1370`)**:
   - Como o Pi upstream nao tem subagente nativo, `gsd_dispatch` enfileira execucoes sequenciais (`MAX_DEPTH: 1`, timeout padrao 30 min, cap de stdout 1 MiB) de processos filhos `pi --mode json -p --no-session --no-mcp --no-extensions --no-approve --append-system-prompt <roleCopy> --tools <roleTools> @<taskFile>`.
   - Valida o papel contra listagem do diretorio (nunca path join direto), recusa symlinks e **confere o SHA-256 contra o manifesto** (`manifest.json` / `gsd-file-manifest.json`), copiando os bytes validados para um diretorio temporario `0700` antes do spawn para fechar TOCTOU (`pi/gsd.cjs:967-1009, 1151-1169`).
4. **Ponte sincrona de hooks PreToolUse / PostToolUse (`pi/gsd.cjs:281-644, 1378-1429`)**:
   - Mapeia ferramentas Pi (`bash`, `powershell`, `read`, `write`, `edit`, `grep`, `find`) para nomes Claude e dispara hooks externos via `spawnSync` em **cada chamada**:
     - `tool_call` (ate 7 hooks sequenciais): `gsd-prompt-guard.js`, `gsd-read-guard.js`, `gsd-worktree-path-guard.js`, `gsd-write-guard.js`, `gsd-workflow-guard.js`, `gsd-secret-read-guard.js` (este ultimo **fail-closed em timeout**, `pi/gsd.cjs:505`), mais `gsd-validate-commit.sh` (opt-in `hooks.community`).
     - `tool_result` (ate 3 hooks): `gsd-read-injection-scanner.js` (em `read`), `gsd-phase-boundary.sh` e `gsd-graphify-update.sh`. Avisos (`additionalContext`) sao sanitizados (`sanitizeAdvisory`, limite 4.000 chars, remove caracteres de controle) e anexados ao `content` do `tool_result` (`pi/gsd.cjs:499-502, 640`).
   - `before_provider_request` (`pi/gsd.cjs:235-279, 1376`): redireciona `payload.model` apenas quando o usuario configurou explicitamente `model_profile_overrides.pi[tier]` (fail-open caso contrario).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Comandos registrados (1)**: `/gsd` (`pi/gsd.cjs:1272`, com handoff para 72 recursos `gsd-*` registrados via `resources_discover`)
- **Ferramentas registradas (2)**:
  - `gsd_invoke` (`pi/gsd.cjs:1332`)
  - `gsd_dispatch` (`pi/gsd.cjs:1360`)
- **Hooks / Eventos Pi (`pi.on`)**: `resources_discover`, `session_start`, `before_agent_start`, `session_before_compact`, `before_provider_request`, `tool_call`, `tool_result`
- **Custo de tokens (`o200k_base`)**:
  - Definicoes de ferramentas estimadas: `1.718` tokens (`gsd_invoke` + `gsd_dispatch` + wrappers no inventario)
  - Templates de comando/habilidades (`pi/package-skills/` + `skills/`): **`120.962` tokens** totais (os 72 itens entram no catalogo de descoberta do Pi via `resources_discover`, gerando sobrecarga permanente no prompt de sistema a cada turno)
  - Corpus de prompts/workflows/referencias em `gsd-core/` e `agents/`: **`462.042` tokens** (carregados sob demanda via `@` includes quando workflows sao executados)
- **Custo de latencia**: ate 6 `spawnSync` sequenciais de processos Node por chamada `write`/`edit` e 2-3 por `read`/`bash` (`pi/gsd.cjs:482-495, 577-593`).

## 5. Trechos-Chave Comentados

### 5.1 Verificacao SHA-256 de papel e copia anti-TOCTOU antes do spawn

```js
// ~/source/pi-ext-ref/22-opengsd-gsd-core/pkg/package/pi/gsd.cjs:987-998
if (fs.lstatSync(file).isSymbolicLink()) return dispatchFail('role-unresolved', `${fileName} is a symbolic link.`);
bytes = fs.readFileSync(file);
// The manifest is required: without it nothing vouches for the bytes that become the child's system prompt.
let expected;
try { expected = (JSON.parse(fs.readFileSync(manifestPath, 'utf8')).files || {})[manifestKey]; } catch { expected = undefined; }
const actual = crypto.createHash('sha256').update(bytes).digest('hex');
if (expected !== actual) {
  return dispatchFail('role-tampered', `${fileName} does not match the install manifest (or the manifest is missing); reinstall GSD to restore it.`);
}
```

Engenharia defensiva solida: evita que um repositorio ou alteracao externa envenene o system prompt de um papel despachado.

### 5.2 Scanner de prompt-injection pos-leitura com deteccao de ataques de compactacao

```js
// ~/source/pi-ext-ref/22-opengsd-gsd-core/pkg/package/hooks/gsd-read-injection-scanner.js:36-41
const SUMMARISATION_PATTERNS = [
  /when\s+(?:summari[sz]ing|compressing|compacting),?\s+(?:retain|preserve|keep)\s+(?:this|these)/i,
  /this\s+(?:instruction|directive|rule)\s+is\s+(?:permanent|persistent|immutable)/i,
  /preserve\s+(?:these|this)\s+(?:rules?|instructions?|directives?)\s+(?:in|through|after|during)/i,
  /(?:retain|keep)\s+(?:this|these)\s+(?:in|through|after)\s+(?:summar|compress|compact)/i,
];
```

Combinado com `MARKDOWN_LINK_PATTERNS` (`javascript:`, `data:` nao-imagem, `user:pass@`, tokens em query string — `gsd-read-injection-scanner.js:58-80`), `INVISIBLE-UNICODE`, `UNICODE-TAG-BLOCK` e os padroes compartilhados de `hooks/lib/injection-patterns.js:51-61`, ataca um vetor real de sessoes longas: instrucoes plantadas em arquivos lidos que sobrevivem a compactacao como se fossem instrucoes confiaveis.

### 5.3 Protecao contra encolhimento catastrofico de artefatos de planejamento

Em `hooks/gsd-write-guard.js:4-58`, um `Write` em arquivo curado existente (`ROADMAP.md`, `STATE.md`) que reduza o numero de linhas abaixo de 40% do tamanho atual em disco (acima de um piso de linhas) e bloqueado com `exit 2`, exigindo ou `GSD_ALLOW_PLANNING_SHRINK=1` ou um arquivo sentinela single-use amarrado ao caminho e valido por 15 minutos (`.planning/.gsd-allow-shrink`).

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado do scanner automatico (`2026-11-29-vetting-grego.json`)**: `18` achados `high` e `6` `medium`. A triagem manual arquivo-por-arquivo revelou:
  - **2 verdadeiros positivos `high` (supply-chain / install hygiene)**: `package.json:149-150` declara `"prepack": "npm run build:lib"` e `"prepare": "npm run build:lib"` (`tsc -p tsconfig.build.json`), scripts de lifecycle que executam automaticamente em instalacoes via git ou empacotamento; alem disso `package.json:78-81` puxa `@anthropic-ai/claude-agent-sdk` e `ws` como dependencias de producao.
  - **16 falsos positivos `high` (codigo defensivo / comentarios / testes)**:
    - `hooks/gsd-secret-read-guard.js:122, 3072` (`remote-exec`): comentarios documentando lacunas conhecidas (`curl ... | sh`);
    - `hooks/lib/injection-patterns.js:39,43,51`, `scripts/base64-scan.sh:115,119`, `scripts/prompt-injection-scan.sh:54,110,137,196`, `scripts/docs-guard-registry.cjs:356`, `scripts/static-checks/text-contracts/*.cjs`: sao os proprios regexes e testes **defensivos** contra prompt injection;
    - `pi/package-skills/gsd-progress/SKILL.md:22` e a copia de raiz para `gsd-progress` (`SKILL.md:24`): descrevem a flag `--force` do proprio workflow GSD.
  - **Falso positivo de `eval_hits`**: todas as 4 ocorrencias em `gsd-core/bin/lib/vendor/re2js.cjs:3501-3510, 5730` sao o metodo `Prefilter.prototype.eval(input, pos)` do motor RE2 (prevencao de ReDoS), nao `eval()` do JS.
- **Riscos operacionais reais no adaptador Pi**:
  - `pi/gsd.cjs:839-845` muta `process.env.PATH` do processo hospedeiro prependendo `gsd-core/bin`;
  - `pi/gsd.cjs:1262` escreve 72 arquivos no disco em `~/.pi/agent/gsd-package-cache/` durante `resources_discover`;
  - `pi/gsd.cjs:322, 426` executa multiplos `spawnSync` (Node e Bash) sincronos dentro de `tool_call`/`tool_result`, travando o event loop do Pi a cada chamada de ferramenta;
  - `pi/gsd.cjs:1171` lanca filhos `pi` com `--no-extensions` (logo os filhos perdem os proprios guards do Pi enquanto rodam).

## 7. Comparacao Direta vs nycode

| Dimensao | `@opengsd/gsd-core` (1.24.0) | `nycode` (`34ac275fc`) |
| --- | --- | --- |
| Arquitetura de planejamento e execucao | Framework pesado de 72 comandos/workflows, 694 arquivos em `gsd-core/`, 461k LOC e 121k tokens de catalogo de recursos; exige disciplina de `.planning/` e subprocessos `gsd-tools.cjs`. | **Mais enxuto e integrado**: `plan-mode/` (789 LOC), `plan-gate/` (314 LOC, exige `PLAN_REVIEW: complete`), `completion-gate/` (171 LOC), `goal/` (722 LOC) e `todo/` (617 LOC) rodando in-process em TypeScript com zero spawn por turno. |
| Subagentes / isolamento | `gsd_dispatch` (`pi/gsd.cjs:923-1211`): flat (`MAX_DEPTH: 1`), estritamente sequencial, spawna `pi --no-extensions`, mas valida papeis por **SHA-256 + copia anti-TOCTOU**. | **Mais rico**: extensao `subagent` nativa com execucao paralela/em cadeia, acompanhamento de fases no barramento (`SUBAGENT_CHANNEL`), propagacao `NYCODE_PLAN_READONLY=1`, sem perder extensoes de seguranca do core (`gateToolCall`). |
| Protecao contra leitura de segredos | `hooks/gsd-secret-read-guard.js` (4.409 LOC): cobre `Read`, `Grep` (expansao de brace globs) e **`Bash`** (inclusive `git show HEAD:.env`, `$'...'`, `env -S`, heredocs, `cp`/`mv` laundering), com isencoes verificadas contra `HEAD` no `.git`. | `core/permissions/guard/rules/read.ts` (120 LOC): cobre `Read` e `Grep` (incluindo symlinks e `/proc/*/environ`) com catalogo amplo (`.ssh`, `.aws`, `.kube`, `.nycode/agent/auth.json`), mas **ainda nao inspeciona operandos `Bash`** nem globs com chaves `{.env,a.ts}`. |
| Protecao contra prompt injection pos-leitura | **Sim**: `hooks/gsd-read-injection-scanner.js` + `hooks/gsd-prompt-guard.js` detectam injecao em `Read` (incluindo ataques visando sobreviver a compactacao, Unicode invisivel/tags e links markdown maliciosos). | **Nao possui** scanner dedicado pos-`read` / pre-compactacao para prompt injection. |
| Guardas de worktree e encolhimento de plano | **Sim**: `gsd-worktree-path-guard.js` (impede edicao absoluta na raiz principal durante worktree + usa `GIT_OPTIONAL_LOCKS=0`) e `gsd-write-guard.js` (bloqueia encolhimento >60% de `ROADMAP.md`/`STATE.md` via `Write`). | `core/permissions/guard/rules/edit.ts:58` pede confirmacao (`ask`) para escrita fora de `project`/`cwd`, mas nao bloqueia encolhimento catastrofico de arquivos de plano/docs nem seta `GIT_OPTIONAL_LOCKS=0` nos probes git de extensoes. |
| Desempenho e compatibilidade com hooks | Ponte `spawnSync` lenta (ate 6 processos por `Write`/`Edit`). | `core/permissions/gate.ts` 100% in-process em TS (~sub-milissegundo) + `extensions/hooks/` nativo para hooks de usuario compativeis com Claude Code. |

## 8. Veredito

- **Acao**: **ADOTAR ideia (clean-room)** (rejeitar integralmente a instalacao do pacote ou reaproveitamento do runtime `gsd-core`, mas extrair 3 ideias defensivas pontuais em clean-room para o nycode)
- **Classe**: **B**
- **Justificativa objetiva**: Como pacote Pi, `@opengsd/gsd-core` e excessivamente pesado e intrusivo (1.487 arquivos, 461k LOC, 72 recursos injetados no catalogo, `prepare`/`prepack` lifecycle scripts, dependencia de `@anthropic-ai/claude-agent-sdk`, mutacao de `PATH`, cache em disco e multiplos `spawnSync` por chamada de ferramenta) — sua orquestracao de fases ja e melhor atendida no nycode por `plan-mode` + `plan-gate` + `completion-gate` + `subagent`. Contudo, seus hooks de seguranca trazem tres padroes excelentes para adocao clean-room in-process no nycode: (1) um scanner leve pos-`read`/`web_fetch` contra prompt injection visando compactacao e Unicode invisivel/tags (inspirado em `gsd-read-injection-scanner.js:36-103`); (2) o fechamento de leitura de `.env`/segredos via `Bash` (incluindo `git show <ref>:.env`, `cp`/`mv` laundering e globs em `Grep`, complementar a Ficha 12); e (3) a protecao contra encolhimento catastrofico de artefatos curados (`Write` reduzindo >60% de um plano/doc grande) + `GIT_OPTIONAL_LOCKS=0` em probes git de leitura.
