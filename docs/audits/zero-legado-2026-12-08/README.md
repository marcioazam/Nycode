# Zero legado no repositório inteiro (2026-12-08)

Registro da execução do plano `zero-legado` que o dono aprovou em 2026-12-08: apagar o que não é usado e o legado do monorepo sem quebrar build, testes, gates nem o sync do upstream.

- Branch: `fix/zero-legado-2026-12-08`, num worktree próprio (`nycode-zero-legado`, ao lado do checkout principal), sem upstream configurado (um push sem refspec não vai para o main).
- SHA base: `60db16d9ca089b8adb9c7b9713193ffe66604035` (origin/main, "docs: add [Unreleased] section for next cycle (#555)"). O plano previa `d94417fbd` (Release v2.1.0); o main andou um commit, que só abre as seções `[Unreleased]` dos CHANGELOGs (A1).
- upstream/main no início: `3a298874ead360c085477277b7d694bff0ecc1e4`.
- Plano: T3, 18 tarefas, em `~/.nycode/agent/plans/2026-12-08-01a2577c.md` (fora do repositório).
- Commits: fatia 1 (cluster), fatia 2 (legado e sem uso), fatia 3 (docs), mais um commit `docs:` deste registro no fim. O registro entra em todo commit de fatia.

## Progresso

- [x] 1. Criar worktree, branch e registro
- [x] 2. Mapear referências ao cluster
- [x] 3. Inventariar legado nos pacotes que ficam
- [x] 4. Inventariar scripts, bench, .nycode e raiz
- [x] 5. Apagar apps, chord, durable e env
- [ ] 6. Rodar sensores de sem uso pós-cluster
- [ ] 7. Limpar ai/agent/codemode/mcp/schema/telemetry
- [ ] 8. Limpar coding-agent
- [ ] 9. Limpar tui/evals/scripts/bench/.nycode/raiz
- [ ] 10. Remover dependências e commitar a fatia 2
- [ ] 11. Atualizar docs vivos e ADRs
- [ ] 12. Podar registros e commitar a fatia 3
- [ ] 13. Gate único no head
- [ ] 14. Corrigir falhas e repetir o gate
- [ ] 15. Checar diff e revisar código
- [ ] 16. Revisão do plano
- [ ] 17. Abrir o PR sem merge
- [ ] 18. Fechar registro, memória e vault

## Decisões do dono

- D1: apagar `apps/{p2,p2-mac,p3,p3-mac,p3-windows,p4}` e `packages/{chord,durable,env}`; o binário não usa nenhum (`docs/audits/epic-revisao-codebase-2026-12-01/01-nomes.md:120-126`). O sync passa a descartar esses caminhos, CI e ruleset perdem `test (durable)` e `test (chord)` e a seam K25 sai. Vira a ADR-0042, que substitui a D-23.
- D2: o código herdado do upstream entra, inclusive API exportada `@deprecated` (Breaking Changes). Fica de fora a superfície em migração no upstream: `@nycode/ai/compat` (117 importadores). ADR-0043.
- D3: uma migração só sai se nenhuma versão lançada do Nycode (2.0.0 a 2.1.0) gravou ou documentou o formato como atual. Evidência: árvores `7d07ffec8` (v2.0.3) e `d94417fbd` (v2.1.0) e as seções lançadas do CHANGELOG. ADR-0043.
- D4: subagentes em Claude haiku e sonnet, conforme `.nycode/subagent-routing.json`.
- D5: saem os registros sem citação em `docs/{audits,bench,harness,migration,specs,fork,research,perf}` e `docs/catalogo-modelos-aposentados-2026-12-01.md`; a regra de citação está na tarefa 12. ADR-0043.
- D6: sai o export público sem uso no repo, sem uso no harness pessoal (`~/.nycode/agent/{extensions,extensions.disabled,hooks,bin}`) e sem citação nos docs do pacote, com entrada em Breaking Changes. ADR-0043.
- D7: "não quebrar o projeto e deletar o que não é utilizado": classes D, E e F da faxina; o gate completo prova que nada quebrou.
- D8: o checkout principal (detached em `5845b49b6`, cerca de 218 arquivos sujos) fica intocado; só entra no relatório.

## Suposições

- A1 (~85%): a base é origin/main depois do fetch. O main andou para `60db16d9c` antes da tarefa 2, que ainda não tinha rodado; nada a refazer.
- A2 (~85%): as lanes 7, 8 e 9 rodam em sequência no mesmo worktree, um escritor por vez, sem commit próprio. Cada lane remove o que é definido nos seus caminhos e migra os chamadores em qualquer arquivo.
- A3 (~70%): na superfície de `@nycode/ai/compat` (`packages/ai/src/compat.ts` e `compat/**`), membro `@deprecated` com chamador no repo ou no harness fica; sem chamador, sai. Fora dela vale D2.
- A4 (~80%): sem as migrações de sessão v1 e v2, sessão sem versão ou com versão menor que 3 falha com erro explícito (as sessões do dono estão na v3, que a v2.0.3 já gravava).
- A5 (~80%): knip, ruff e vulture são sensores de descoberta nas tarefas 3, 4 e 6; não contam como verificação.
- A6 (~85%): sem codegraph (o índice é do checkout sujo e indexar worktree é proibido); uso rg e lsp_*.
- A7 (~80%): pacote apagado sai sem entrada de CHANGELOG; o que sai dos pacotes que ficam vai em Breaking Changes do `[Unreleased]`.
- A8 (~75%): `docs/claude-code-compat.md` e `docs/ci-local.md` são docs vivos.
- A9 (~85%): o PR fica aberto; sem bench-pr e sem waiver; o ruleset vivo é do dono.
- A10 (~80%): citação na memória do projeto no harness pessoal (`~/.nycode/agent/memory/<projeto>/*.md`) também protege registro (trabalho pendente: lote 2 do plano-remediacao, fase 3 da mutação, rodada Pi 1.8.0 do #552).
- A11 (~75%): entrada em lista de exceção (`scripts/ci/lint/**/*-allow.txt`, `scripts/refs-allow.txt`, `.leak-allow`, `TH_EXCL` em `scripts/check-leaks.sh`, `scripts/ci/markdownlint.jsonc`, `.github/codeql/codeql-config.yml`) não protege registro e sai com ele. `.gitleaks.toml` e `.gitleaksignore` ficam inteiros: o scan de histórico ainda lê os commits antigos.
- A12 (~80%): `scripts/fork/rename.py` fica como está; `scripts/fork/post.sh` perde só os alvos do cluster.

## Surpresas

- O `git fetch origin upstream` do plano pede a ref `upstream` ao remoto origin e falha; o certo é `git fetch --multiple origin upstream`.
- `npm ci --ignore-scripts` no worktree avisa EBADENGINE para `@nycode/p3` e `@earendil-works/p4` (pedem Node >= 26.3.1; a máquina tem 24.22.3). Os avisos saem com o cluster.
- Os pacotes de saída dos 4 code-mapper chegaram truncados (o agente corta em 4000 caracteres, apesar do brief pedir 10.000) e as transcrições não guardam a resposta final. A sessão principal refez cada classificação com rg, `git show <tag>:<caminho>` e leitura do código.
- A busca 4a do plano reinclui 6 arquivos do cluster: no rg, o `-g` posterior vence, e `-g '*.{json,...}'` vem depois dos `-g '!packages/...'`. Os 6 ficam na classe "dentro do cluster" da tarefa 2.
- Na rechecagem dos KEPT, 7 itens viraram REMOVED: `adoptLegacyCurrentRelease`, `LEGACY_CODING_BASE_MARKER`, o replay legado do todo, o alias `codemode-deferred`, a leitura de pacotes npm na raiz global, a importação "pre-ModelsStore" do Radius e `oauth.modifyModels`. O primeiro passe tratou "o upstream tem" e "documentado como alias" como contrato vivo, o que D2 e D3 não aceitam.
- O tag `v2.0.0` guarda o layout anterior à reorganização dos pacotes (ex.: `packages/coding-agent/src/core/session-manager.ts`); a evidência de D3 lê os caminhos antigos nos tags.
- O pipeline de fork já estava quebrado na base. A reestruturação de 2026-12-08 (`6df0983fc`) reescreveu `scripts/fork/all.sh:32` e 7 alvos de `scripts/fork/post.sh` (linhas 4, 7, 8 e 10) para o layout deste repositório, mas esses comandos rodam na árvore do upstream, que mantém o layout dele (ex.: `scripts/generate-coding-agent-install-lock.mjs`, `scripts/release-notes.mjs`). Com `set -e`, o all.sh aborta no primeiro `sed -i` sem alvo. Evidência: `git cat-file -e` em upstream/main e em `073b0bae8`; os 13 alvos não-cluster da versão da sincronização `ab160f5f3` existem nas duas árvores, e 7 dos de HEAD não.
- `.github/rulesets/main.json` exige `test (durable)` e `test (chord)`, e nenhum job aplica esse arquivo ao GitHub.
- O primeiro `npm install --package-lock-only --ignore-scripts` depois do `git rm` tirou o link `node_modules/@todo/app`, mas deixou a pasta `packages/chord/test/examples/61-tutorial` no lock, marcada `extraneous`. A segunda passada a removeu e a terceira não mudou nada. Saldo do lock: 108 `name@version` a menos, nenhum novo (`lock-check`); as 204 linhas adicionadas são pacotes que já estavam aninhados e subiram para `node_modules/` (ex.: `@earendil-works/gondolin`, dev do coding-agent). O install-lock do coding-agent não mudou.

## Log de decisões

- Base `60db16d9c` em vez de `d94417fbd` (A1): o commit novo só abre `[Unreleased]`, onde entram as Breaking Changes desta mudança.
- `git branch --unset-upstream` no branch: o worktree nasceu rastreando origin/main.
- D3 também usa os tags `v2.0.0` (`568fef755`), `v2.0.1` (`1dc80f44b`) e `v2.0.2` (`2ae444a19`), além das duas árvores do plano: a regra cobre 2.0.0 a 2.1.0 e só esses tags mostram o que a 2.0.0 gravava e documentava.
- `.github/VULNERABILITY_REPORT.yml` fica: é o formulário do relato privado de vulnerabilidade ("To customize the form, add a `VULNERABILITY_REPORT.yml` or `VULNERABILITY_REPORT.yaml` file to the repository's `.github` directory", <https://docs.github.com/en/code-security/how-tos/report-and-fix-vulnerabilities/configure-vulnerability-reporting/configure-for-a-repository>). `.leak-allow:176` fica com ele.
- `getImageModel` fica pelo texto literal de A3: o único chamador é um teste (`packages/ai/test/images/images.test.ts:58`), e A3 não distingue teste de código.
- `.nycode/extensions/import-repro.ts:246-269` fica: é a correção viva da H-026. O desatualizado é `docs/MEMORY.md:88-91`, que a tarefa 11 corrige.
- `packages/coding-agent/test/fixtures/large-session.jsonl` (v1) é convertido para v3 uma vez, antes de a migração sair, em vez de apagado: o teste de compactação precisa de uma sessão grande real.
- Os 16 aliases de `legacy-api-aliases.ts` também chegam a extensões por `packages/coding-agent/src/core/extensions/nycode-ai-extension-view.ts` (`export * from "@nycode/ai/compat"`): a entrada de Breaking Changes vai nos CHANGELOGs de `ai` e de `coding-agent`.
- Os 7 itens da rechecagem (Surpresas) passam de KEPT a REMOVED, cada um com a evidência no ledger da tarefa 3.
- Os 8 caminhos do pipeline de fork (Surpresas) voltam aos da sincronização `ab160f5f3` na fatia 1: o AC7 exige o all.sh com saída 0 numa árvore de upstream/main, e os arquivos já são editados na tarefa 5. O vermelho é observado na tarefa 13, rodando o post.sh da base numa árvore renomeada do upstream.
- `.github/rulesets/main.json` perde os dois checks do cluster. O ruleset vivo segue exigindo-os até o dono aplicar o arquivo (`gh api`), o que fica como condição de merge no corpo do PR.
- `test/fixtures/before-compaction.jsonl` é o único fixture sem uso; os fixtures do claude-hooks são lidos por `PostToolUse-${name}.json` (`packages/coding-agent/test/extensions/claude-hooks/core-notes.test.ts:79,98`).

## Ledger

Formato: `REMOVED: <arquivo>:<linha> - <o quê>; substituto` ou `KEPT: <arquivo>:<linha> - <o quê>; contrato vivo: <evidência>`.

### Tarefa 2: referências ao cluster

As quatro buscas do plano rodaram fora do cluster com `--hidden -g '!.git'` e acharam 504 arquivos: 368 em `docs/` e 136 fora. A classificação é por arquivo e cobre 100% da saída.

| Classe | Arquivos | Destino |
|---|---|---|
| Editar ou apagar | 55 | tarefa 5 (lista abaixo) |
| Exceção | 4 | `.gitleaks.toml` e `.gitleaksignore` (A11); `package-lock.json` (regenerado na tarefa 5); `packages/coding-agent/CHANGELOG.md:68,632` (seções lançadas 2.1.0 e 2.0.3) |
| Dentro do cluster | 6 | `packages/chord/package.json`, `packages/durable/{package.json,tsconfig.build.json,vitest.config.ts}` e `packages/env/{package.json,tsconfig.build.json}`, reincluídos pela busca 4a (Surpresas); saem com o cluster |
| Doc vivo | 4 | `docs/ADR.md`, `docs/MEMORY.md`, `docs/README.md` e `docs/bench/RUNBOOK.md` (tarefa 11) |
| Registro | 364 | 342 em `docs/audits/**` e 22 fora (lista abaixo), para a tarefa 12 |
| Ruído | 71 | grupos abaixo |

Lista de edição da tarefa 5 (linhas no SHA base):

- Raiz:
  - `.dependency-cruiser.cjs`: 7, 33, 53, 55, 56, 193 e 201 (sai `apps`, os 3 pacotes saem de `PACKAGE_REQUIRES`, `tsConfig` passa a `tsconfig.json`); comentários 128, 199 e 204-205.
  - `.gitattributes:30` (LFS do wasm do ghostty); `.gitignore:41-42` (`packages/env`); `biome.json:44` (`!!apps`).
  - `knip.json`: 21, 63-96, 146-167 e 202-309.
  - `package.json`: 7, 8, 15, 16, 47 e 48 (workspaces `apps/*` e `packages/chord/test/examples/61-tutorial`; scripts `build`, `build:offline`, `release:p3:local` e `release:p4:local`).
  - `tsconfig.json`: 8-38, 107-115 e 127, mais 123-124 (alias `@earendil-works/pi-agent-old` para `packages/agent-old`, que não existe).
  - `vitest.base.ts`: 27-46, 52 e 91-110; `test.sh:77-78` (`RUSTUP_HOME` e `CARGO_HOME`).
  - `.leak-allow`: 31, 33, 34, 77-78, 83, 85, 88, 93-99, 107, 110, 134, 145-157, 179, 184-215, 250-251 e 284.
  - `AGENTS.md`: 43, 45, 70, 71, 73, 103, 146, 150, 152, 154 e 158.
  - `README.md`: 341, 381, 423 (exemplo `--package`) e 434-435; 344-345 é bloco gerado (`readme_blocks.py --write`); 208 é ruído.
- `.github`: `dependabot.yml:14` (comentário); `rulesets/main.json:31-32`; `workflows/ci.yml`: 85, 86, 104, 116, 118 e 131; `codeql/codeql-config.yml` sai.
- `.nycode`: `rules/chord-v2.md` e `skills/p2-ui.md` saem; `skills/add-llm-provider.md:25`.
- `bench`: `classify/affects.py`: 7, 73, 93 e 133-134; `tests/classify/test_affects.py`: 35 (sai a tupla de `apps/p2-mac`), 115 e 128.
- Pacotes (comentário reescrito sem citar o pacote):
  - `packages/ai/src/utils/identity.ts:23` e `packages/ai/src/utils/validation.ts:36`.
  - `packages/coding-agent/src/process/shell.ts`: 16, 30, 57 e 156; `packages/coding-agent/test/process/shell-path-exists.test.ts:73`.
  - `packages/mcp/src/transports/pipe.ts`: 7 e 34; `packages/mcp/test/transports/pipe.test.ts`: 220 e 229.
  - `packages/tui/src/layout/stack.ts:25`.
  - `packages/coding-agent/examples/tsconfig.json`: 10-92 e 237-241.
  - `packages/mcp/README.md`: 69 e 72 (o exemplo com `@nycode/env` passa a `node:child_process`); `packages/telemetry/README.md`: 289, 509, 514 e 517.
- `scripts`:
  - `browser-smoke/browser-smoke-entry.ts`: 1 e 29-30; `browser-smoke/check-browser-smoke.mjs`: 7 e 55-85; `browser-smoke/durable-browser-smoke-entry.ts` sai.
  - `check-leaks.sh`: 14 e 19-20.
  - `checks/check-empty-catch.baseline.json:22`; `checks/regressions/test_emoji_spans.py` sai.
  - `ci/lint/boundaries/layer_boundaries.py`: 42, 44 e 45.
  - `ci/lint/residuo/residuo-allow.txt`: 17, 41, 43-45, 52, 53, 55-57, 59, 60, 62, 63, 66, 74, 81, 90 e 91-104 (40 e 42 são ruído).
  - `ci/lint/structure_changed.py`: 26 e 31; `ci/lint/test_skill_lint.py`: 206 e 211; `ci/markdownlint.jsonc`: 19-22.
  - `ci/run-static.sh`: 101-109 e 167 (`in_array` fica, usado em :98).
  - `dependencies/check-entry-graphs.mjs`: 22, 24 e 94-140; `dependencies/check-pinned-deps.test.mjs`: 23, 32 e 45 (o fixture `@nycode/chord` passa a `@nycode/mcp`).
  - `harness/repo/pre-commit.sh`: 38-39, 45 e 57-63.
  - `package-artifacts/generate-coding-agent-install-lock.mjs`: 15, 146 e 313.
  - `release/sync-versions.test.mjs`: 58 e 85 (sai o caso de app); 118, 123 e 139 (caminhos neutros no fixture); `sync-versions.js`: comentário 6-8 e o ramo `appRoot` em 32-33.
- `scripts/fork`:
  - `all.sh`: depois da linha 21, `git rm -q -r --ignore-unmatch apps packages/chord packages/durable packages/env`; sai a chamada do post2 em 26-27.
  - `biome.sh`: 2 e 17 (fica só `.`); `post.sh`: 4, 5, 6, 9 e 22 (só os alvos do cluster); `post2.sh` sai; `seams.txt:32` (K25) sai e o cabeçalho passa a K1..K24.
  - `rename.py` fica (A12).

Edições por consequência, sem acerto nas buscas: `scripts/ci/seams/check-seams.sh` e `scripts/ci/seams/test_check_seams.sh` (25 para 24 seams); `scripts/ci/lint/boundaries/test_layer_boundaries.py` (conferir; não cita o cluster); `.github/workflows/codeql.yml:45` (`config-file:`); `scripts/fork/tests/test_reproduction.sh` (o mesmo `git rm` e a regeneração dos locks no lado do rename).

Registros fora de `docs/audits/**` (22): `docs/bench/b1-blueprint-2026-11-24.md`; `docs/fork/2026-11-20-fork-do-pi.md` e `docs/fork/syncs/2026-12-03-b31a891949ca.md`; `docs/harness/{auditoria-core-vs-harness-2026-11-23,decisoes-nucleo-harness-pessoal-2026-11-24,scripts-audit-2026-12-02}.md` e `docs/harness/research/2026-11-13-graph-loop-harness-sota.ledger.json`; `docs/migration/nycode-core/{00-mega-plano,01-inventario-origem,02-arquitetura-alvo,04-regras-do-repositorio,05-marca-e-readme,06-guia-de-execucao,07-ci-qualidade-seguranca,08-sincronizacao-upstream,11-decisoes-e-pendencias,12-checklist-mestre}.md` (08 e 11 também são atualizados na tarefa 11); `docs/migration/nycode-core/anexos/{B-mapa-core-nycode,C-logo-historico,F-onda9-triagem}.md`; `docs/research/2026-12-02-{observabilidade-sota,tuning-comandos-so}.md`.

Ruído (71 arquivos; nenhum cita o cluster). `ca` = `packages/coding-agent`.

- `"env"` como chave, comando ou valor (43):
  - `bench/{cli/__init__.py,contract/test_contract_check.py,contract/test_contract_rules.py,harbor/sota_exec.py,run.py,tests/sota/test_harbor_exec.py,tests/sota/test_official_and_docker.py,tests/test_cli.py}`.
  - `packages/ai/src/api/google/google-stream.ts`; `packages/ai/test/{auth/auth-helpers.test.ts,models/models-runtime/auth-and-streaming.test.ts,models/models-runtime/models-runtime-test-support.ts,providers/registry/builtin-providers/env-auth-create-and-faux.test.ts}`.
  - `ca/docs/{optional-packages,providers}.md`; `ca/examples/extensions/agent-workflows/plan-mode/utils.ts`; `ca/schemas/{mcp,settings}.schema.json`.
  - `ca/src/core/{auth/resolve-config-value,goal/verify,mcp/catalog-cache,permissions/guard/decide,permissions/guard/lex/wrappers,settings/settings-explain,tools/shell/bash}.ts`.
  - `ca/src/extensions/antigravity-acp/acp/process/{antigravity,credential-storage,process}.ts`; `ca/src/extensions/{mcp/cli/cli,model-lock/index}.ts`.
  - `ca/test/{accounts/fakes.ts,core/auth/resolve-config-value.test.ts,core/permissions/guard/mutation/b/decide.test.ts,core/permissions/guard/mutation/c/rules-edit.test.ts,core/permissions/guard/mutation/c/rules-read.test.ts,core/permissions/guard/mutation/d/wrappers.test.ts,core/resources/builtin-resources/embedded-resources/embedded-references.test.ts,core/settings/settings-explain.test.ts,examples/extensions/gondolin/gondolin.test.ts,extensions/code-blocks/syntax.test.ts,extensions/model-lock/index.test.ts,modes/interactive/send-now/native-cli-e2e.test.ts,process/windows-shell-config.test.ts}`.
- `nycode-env` como nome próprio da extensão env-settings (3): `ca/src/extensions/env-settings/index.ts:228` (afirmado por `ca/test/extensions/env-settings/env-settings.test.ts:53`) e `ca/src/extensions/claude-hooks/bridge/env-file.ts:146`.
- "apps", "durable" ou "chord" como palavra comum (22): `packages/agent/src/{proxy/stream-proxy,types}.ts`; `packages/ai/src/{api/openai/openai-responses,auth/types,cli,compat,types/request-options}.ts`; `packages/codemode/{package.json,test/deterministic.test.ts}`; `ca/examples/extensions/rendering/entry-renderer.ts`; `ca/src/core/permissions/guard/rules/read.ts` (apps.json do Copilot); `ca/src/extensions/{command-palette/keybindings,memory/index,plan-mode/section,subagent/core/child}.ts` ("key chord", "durable"); `ca/test/{core/permissions/guard/hardening/bash-secrets.test.ts,extensions/tool-search/tool-search.test.ts,modes/interactive/send-now/index.test.ts,suite/agent-session/agent-session-boundaries/durable-length-recovery.test.ts}`; `packages/mcp/src/oauth/provider.ts`; `packages/tui/src/alt-screen/tui-alt-screen.ts`; `scripts/ci/lint/readme/extensions.json`.
- Dados gerados ou capturados (3): `ca/src/core/export-html/vendor/highlight.min.js`, `ca/src/extensions/code-blocks/languages.ts` e `ca/test/extensions/claude-hooks/fixtures/PostToolUse-Agent.json`.

### Tarefa 3: legado nos pacotes que ficam

Sensor `rg -n -i 'deprecat|legacy|compat|shim|fallback|old_|_v1|TODO.*remov|backward|obsolete'` em `packages/**` fora do cluster: 5166 linhas, a maioria "compat" de configuração OpenAI-compatível e "fallback" de runtime (grupos de não legado em cada lane). Evidência de D3: `git show <tag>:<caminho>` nos tags v2.0.0 a v2.1.0 (Log de decisões). Coluna upstream: `git grep` em upstream/main `3a298874e`.

#### Lane 7: ai, agent, codemode, mcp, schema, telemetry

- REMOVED: `packages/ai/src/compat/legacy-api-aliases.ts:28-108` - os 16 aliases `stream<Api>` e `streamSimple<Api>` `@deprecated`, com o `export *` de `packages/ai/src/compat.ts:24`; A3: nenhum chamador no repo nem no harness (os testes importam `stream as streamX` dos módulos de API); substituto: `stream` e `streamSimple` de `@nycode/ai/api/<api>` ou `<api>Api()`; `packages/ai/README.md:1993` atualizado; Breaking Changes em ai e coding-agent (Log de decisões); upstream: sim.
- REMOVED: `packages/ai/src/images/image-models.ts:37-48` - `getImageProviders` e `getImageModels` `@deprecated` (expostos por `compat.ts:25`), sem chamador (A3); substituto: `Models.getProviders()`, `getBuiltinImageModels` ou `Models.getModelsOfType("image")`; `packages/ai/README.md:857` atualizado; upstream: sim.
- REMOVED: `packages/ai/src/utils/transcript.ts:195-215` - `hasToolRedefinitions` `@deprecated` (D2; exportado por `packages/ai/src/index.ts:275`); chamador: só `packages/ai/test/utils/transcript/system-message-replay.test.ts:13,129,144`, que perde o caso; substituto: nada; upstream: sim.
- REMOVED: `packages/ai/src/api/openai/completions/reasoning/openai-completions-reasoning.ts:190-206` - `decodeLegacyToolCallReasoningDetail`; D3: na v2.0.0 só os providers Google gravavam `thoughtSignature` e a própria v2.0.0 já chamava esse formato de legado (`packages/ai/src/api/openai-completions.ts:238,1310` no tag); chamadores: `convert-messages.ts:31,432-435` e `reasoning-details.ts:8`; teste: `packages/ai/test/api/openai/openai-completions/reasoning/openai-completions-reasoning.test.ts:4,56,61-62`; upstream: sim.
- REMOVED: `packages/ai/src/providers/radius/radius.ts:11,65-80` - importação dos catálogos guardados na credencial OAuth pela implementação "pre-ModelsStore"; D3: o import já existia na v2.0.0 e nenhum código da 2.0.0 à 2.1.0 grava `gatewayConfig` (o único escritor é um fixture de teste); saem junto `radius-config.ts:47-49` (`RadiusOAuthCredential`), `:123-125` (`getRadiusCredentialConfig`), `:170-176` (`getRadiusModels`, público por `./providers/radius-config`; D6: sem uso nos docs e no harness; Breaking Changes) e `packages/ai/src/models/models-store.ts:35-39` (`gatewayConfig.baseUrl` na identidade do cache); teste: `packages/coding-agent/test/core/providers/radius/radius.test.ts:58-72` sai e o fixture de `:19` perde `gatewayConfig` se nenhum outro caso depender dele; o dono não tem credencial Radius; upstream: sim.
- KEPT: `packages/ai/src/compat.ts:62-69` - `getModel`, `getModels` e `getProviders` `@deprecated`; contrato vivo: A3, com 125, 12 e 2 arquivos importadores.
- KEPT: `packages/ai/src/images/image-models.ts:29-35` - `getImageModel` `@deprecated`; contrato vivo: A3, chamador `packages/ai/test/images/images.test.ts:58` (Log de decisões).
- KEPT: `packages/ai/src/compat/extension-oauth-types.ts:3-20` - tipos "Legacy extension OAuth"; contrato vivo: `packages/coding-agent/src/modes/interactive/components/login/login-dialog.ts` e os exports de `packages/ai/src/index.ts` e `oauth.ts` (API `registerProvider` com `oauth`).
- KEPT: `packages/ai/src/providers/models/compat-schema.ts:258` - `thinkingFormat: "ant-ling"`; contrato vivo: D3, a v2.0.0 documentava o valor como atual (`packages/coding-agent/docs/models-configuration.md:125` no tag).
- KEPT: `packages/ai/src/api/anthropic/anthropic-request-params.ts:39`, `packages/ai/src/api/bedrock/bedrock-request-messages.ts:45` e `packages/ai/src/api/nycode/nycode-messages.ts:387` - `NYCODE_CACHE_RETENTION`; contrato vivo: env var documentada (`packages/coding-agent/docs/environment-variables.md:92`).
- KEPT: `packages/ai/src/api/openai/responses/convert-messages.ts:48` - `textSignature` em texto puro; contrato vivo: escritores atuais `packages/ai/src/api/nycode/nycode-messages.ts:250` e `packages/ai/src/api/google/google-stream.ts:96`.
- KEPT: `packages/ai/src/types/messages.ts:16,159,161,180,223` - campos opcionais ausentes em mensagens antigas; contrato vivo: D3, sessões gravadas pela 2.0.0 sem esses campos.
- KEPT: `packages/ai/src/utils/model-operations.ts:20` - modelo de chat sem `type`; contrato vivo: models.json e registros de extensão sem `type` (inferido).
- KEPT (não legado): `packages/ai/src/api/anthropic/anthropic-convert.ts:522-537` (`legacyInputSchema` é o caminho vivo do modo não estrito), `packages/ai/src/api/anthropic/anthropic-context-management.ts:19` (`COMPACT_BETA_V1` é nome de header beta), `packages/ai/src/api/bedrock/bedrock-errors.ts:12`, `packages/ai/src/api/google/google-shared.ts:471` (`useParameters`) e `packages/ai/src/api/openai/completions/build-params.ts:68` (`max_tokens`): compatibilidade com APIs de terceiros.
- KEPT: `packages/mcp/src/server-config.ts:72`, `packages/mcp/src/config-schema.ts:133`, `packages/mcp/src/client.ts:229` e `packages/mcp/src/client/stateless-helpers.ts:16,29` - revisões antigas do protocolo MCP e SSE; contrato vivo: protocolo externo.
- KEPT (recurso): `packages/codemode/src/declarations.ts:315`, `packages/schema/src/builders/builders.ts:32` e `packages/schema/src/compile/compiler.ts:523` - palavra-chave `deprecated` do JSON Schema.
- KEPT: `packages/agent/src/types.ts:542` - `prepareArguments`; contrato vivo: API pública do agent.
- KEPT (não legado): as demais linhas do sensor em `packages/{ai,agent,codemode,mcp,schema,telemetry}/**`: "compat" de configuração OpenAI-compatível, fallbacks de runtime, `.cmd` shims do Windows (`packages/mcp/src/transports/stdio.ts:23`), relógio que nunca anda para trás (`packages/codemode/src/runtime/quickjs/vm.ts:27,128,218`) e comentário de origem (`packages/mcp/src/oauth/discovery.ts:4`).

#### Lane 8: coding-agent

Caminhos relativos a `packages/coding-agent/`.

- REMOVED: `src/migrations.ts` `migrateAuthToAuthJson` - D3: a v2.0.0 não grava nem documenta `oauth.json` nem `apiKeys` em settings; upstream: sim.
- REMOVED: `src/migrations.ts` `migrateSessionsFromAgentRoot` - D3: corrige um bug do pi v0.30.0; a v2.0.0 grava em `sessions/<encoded>`; upstream: sim.
- REMOVED: `src/migrations.ts` `migrateCommandsToPrompts` - defeito: renomeia o diretório vivo `<agentDir>/commands`, que `src/extensions/claude-commands/expand.ts:53` lê; upstream: sim.
- REMOVED: `src/migrations.ts` `migrateKeybindingsConfigFile` - D3: os docs de keybindings da 2.0.0 à 2.0.2 só usam ids com namespace; upstream: sim.
- REMOVED: `src/migrations.ts` `migrateToolsToBin` - D3: na v2.0.0 `getBinDir` já é o diretório de binários gerenciados (fd, rg) e `getToolsDir` existia sem uso; upstream: sim.
- REMOVED: `src/migrations.ts` `checkDeprecatedExtensionDirs` e `migrateExtensionSystem` - D3: nenhum doc da v2.0.0 cita `tools/` como diretório de extensão; upstream: sim.
- REMOVED: `src/migrations.ts` `showDeprecationWarnings` e `runMigrations` - saem com o resto, e o arquivo sai inteiro; ligação: `src/main.ts:78,195-196,585-587,673`, `src/modes/interactive/interactive-mode-options.ts:11` e `src/modes/interactive/interactive-mode.ts:589,605-606`; testes: `test/migrations/keybindings-migration.test.ts` e `test/migrations/config-value-migration.test.ts` saem; `test/extensions/claude-compat/keybindings-fresh-install.test.ts:14,42,154,206` e `test/suite/regressions/auth/5661-uppercase-header-values.test.ts:6,74` perdem só a chamada (o caso da #5661 fica); `test/core/session/session-manager/legacy-session-dir.test.ts` perde o import de :8 e o caso de :49-52, e o resto fica (ADR-0010); upstream: sim.
- REMOVED: `src/core/keybindings/keybindings.ts:263-323,325-328,348-368` - `KEYBINDING_NAME_MIGRATIONS` e a migração dos nomes sem namespace (D3, como acima); `migrateKeybindingsConfig` fica reduzido (usado em :442) e o marcador K22 fica; upstream: sim.
- REMOVED: `src/core/settings/store/settings-migration.ts:19-73` e `src/core/settings/settings-schema.ts:166-171,344-352,613-622`, com os `Omit` de :638 e :654 - migrações de `queueMode`, `websockets`, `retry.maxDelayMs` e `skills` como objeto; D3: a v2.0.0 já marcava as quatro como deprecated ou Legacy (`settings-schema.ts:76-79,231-234,497-500,503-504` no tag); ficam :9-16 e o bloco de `showCacheMissNotices` (:33-44); `schemas/settings.schema.json` é regenerado; teste: `test/scripts/generate-schemas.test.ts:125-128,353-358`; AC5: a chave antiga é tolerada sem efeito; upstream: sim.
- REMOVED: `src/core/session/entries/entry-parsing.ts:10-50,77-92` - `migrateV1ToV2`, `migrateV2ToV3` e `migrateSessionEntries`; D3: a v2.0.0 já gravava `CURRENT_SESSION_VERSION = 3` (`src/core/session-manager.ts:41` no tag); `validateSessionHeaderVersion` (:58-71) passa a recusar versão menor que 3 e versão ausente, no molde do erro de versão futura (:65-69) (AC6); chamadores: `src/core/session/file/session-open.ts:7-9,46-48`, `src/core/session/session-manager.ts:13-15,175,221-226`, `src/core/session/session-api.ts:5` e `src/index.ts:344` (export público, Breaking Changes); `docs/session-format.md:25-29`; `test/core/session/session-manager/persistence/migration.test.ts` sai; `test/fixtures/large-session.jsonl` (v1, lido por `test/core/compaction/compaction.test.ts:35-38` via `migrateSessionEntries`) é convertido para v3 antes; upstream: sim.
- REMOVED: `scripts/migrate-sessions.sh` e `test/scripts/migrate-sessions.test.ts` - D3, pelo mesmo motivo; upstream: sim.
- REMOVED: `src/core/extensions/types/provider-config.ts:77` e `src/core/providers/provider-composer.ts:52` - `usesCallbackServer` `@deprecated` (D2); substituto: nada (os fluxos de auth já o ignoram); Breaking Changes; upstream: sim.
- REMOVED: `src/core/extensions/types/provider-config.ts:85-86` e `src/core/providers/provider-composer.ts:57,319-335,378,391` - `oauth.modifyModels`, que a v2.0.0 já chamava de "Legacy synchronous credential-dependent model projection" (`src/core/extensions/types.ts:2033` no tag); D2 e D6: sem uso no repo e no harness, sem citação nos docs do pacote (só em seções lançadas do CHANGELOG); substituto: `refreshModels` assíncrono do provider (inferido); teste: `test/core/models/model-runtime/extension-provider-lifecycle.test.ts:339-375` sai; Breaking Changes; upstream: sim.
- REMOVED: `src/core/tools/search/grep.ts:101-103` - `GrepOperations.readFile` `@deprecated` (D2); teste: `test/core/tools/search/grep-operations.test.ts:16-28` sai (o caso da #9276 fica); upstream: sim (inferido).
- REMOVED: `src/extensions/memory/index.ts:79-85,183` - `legacySlug` (chamador :488); D3: os 16 stores de memória do dono já usam slug com digest; upstream: não.
- REMOVED: `src/extensions/mcp/oauth/oauth.ts:58-152` - `legacyKey` das credenciais OAuth MCP, que a v2.0.0 já descrevia como "written by older versions"; custo: um novo login no pior caso; upstream: sim.
- REMOVED: `test/fixtures/before-compaction.jsonl` (2,37 MB) - fixture que nenhum código cita; upstream: sim.
- REMOVED: `src/config.ts:720` - `getToolsDir`, export sem uso no repo e no harness (D6; a tarefa 6 confere); upstream: sim.
- REMOVED: `src/extensions/antigravity-acp/acp/setup/setup.ts:269,512-548` - `adoptLegacyCurrentRelease`; D3: a extensão saiu pela primeira vez na v2.1.0, que já grava o registro completo (`setup.ts:338` no tag), e o `install-integrity.json` instalado do dono já está nesse formato; teste: o caso de `test/antigravity-acp/acp/setup/setup.test.ts:10,120`; upstream: não.
- REMOVED: `src/extensions/output-styles/index.ts:89-91,104` - `LEGACY_CODING_BASE_MARKER`; a linha que ele procura não está no system prompt de nenhuma versão lançada (`git grep` nos tags v2.0.0, v2.0.3 e v2.1.0 só acha o próprio marcador); a extensão é builtin e `package.json` não tem `peerDependencies`; upstream: não.
- REMOVED: `src/extensions/todo/index.ts:16,69-72,81-91,121-137,268-276,357` - replay do formato `done` anterior à máquina de estados e dos resultados diretos anteriores ao primeiro snapshot; D3: a v2.0.0 já chamava os dois de legado (`todo/index.ts:15,51` no tag) e grava o snapshot `nycode:todo` em toda mutação (hoje em :343, 454 e 468); `toStatus` (`src/extensions/todo/status.ts:21`) segue levando status desconhecido a `pending`; testes: `test/extensions/todo/todo-collapse.test.ts:272-306,349` e `test/extensions/todo/todo-status.test.ts:154-170` perdem só os casos de `done` e de resultado direto; upstream: não.
- REMOVED: `src/core/mcp/mcp-servers.ts:67,76,106-121,177` e `src/core/mcp-config-schema.ts:47,61-63` - alias de exposição `codemode-deferred`; D3: a v2.0.0 já o documentava só como alias de `codemode`, e o schema o marca `deprecated`; nenhuma config do dono o usa; sem ele, o valor falha na validação do servidor com erro explícito; `docs/mcp.md:229` sai e `schemas/mcp.schema.json` é regenerado; testes: `test/scripts/generate-schemas.test.ts:200` e `test/extensions/mcp/mcp-extension/config-and-tools.test.ts:137-138`; upstream: sim (pi #10212).
- REMOVED: `src/core/resources/package-manager/npm-operations.ts:165-209,216-217,484-486` - leitura de pacotes npm instalados na raiz global (`getLegacyGlobalNpmInstallPath`, `getPnpmGlobalPackagePath`, `getGlobalNpmRoot` e `runNpmCommandSync`, se ficar sem uso); D3: a v2.0.0 já instalava em `<agentDir>/npm/node_modules` e tratava a raiz global como legado (`src/core/package-manager.ts:2381-2397` no tag); o dono não tem pacotes; `getNpmInstallPath` passa a devolver o caminho gerenciado; teste: `test/core/resources/package-manager/package-manager/offline-and-timeouts.test.ts:129-162` sai; upstream: sim.
- KEPT: `src/core/settings/store/settings-migration.ts:33-44` - `showCacheMissNotices`; contrato vivo: AC12, valia na v2.0.0 (settings-defaults e `docs/settings.md` no tag).
- KEPT: `src/core/session/file/session-dirs.ts` e `src/core/cwd-switch/finders.ts` - diretório de sessão legado; contrato vivo: ADR-0010 e AC12.
- KEPT: `src/core/session/entries/entry-queries.ts:38` e `src/core/session/session-manager.ts:415` - `session_info` sem `source`; contrato vivo: D3, a v2.0.0 gravava a entrada sem o campo (`src/core/session-manager.ts:143` no tag).
- KEPT: `src/extensions/question/types.ts:133` - resposta sem `selectedIndices`; contrato vivo: D3, a v2.0.0 não tinha o campo.
- KEPT (tolerância a modelo): `src/extensions/run/tool.ts:175` (`shell_id`, o mesmo parâmetro do TaskStop do Claude Code), `src/extensions/claude-skills/skill-tool.ts:320` (`command` do Skill) e a entrada legada do edit (`old_string` em `src/core/tools/file-mutation/edit.ts`, `src/extensions/claude-hooks/claude-tools.ts`, `src/extensions/completion-gate/test-skips.ts` e `src/core/permissions/rules/scope-rules.ts`).
- KEPT (API pública): `src/core/extensions/types/tool-definition.ts:163` (`prepareArguments`) e `src/core/extensions/types/runtime/state.ts:16` (`registerProvider(name, config)`, documentado em `docs/custom-provider.md` e `docs/extensions.md`); `src/core/models/runtime/provider-catalog.ts:150,160` são comentários sobre o contrato atual.
- KEPT (formato do Claude Code): `src/extensions/claude-compat/permissions/controller.ts:89-90` e `src/extensions/claude-compat/lifecycle/restart.ts:58-65` (`bypassPermissions`), `src/extensions/_shared/settings/settings-chain.ts:66,87`, `src/core/permissions/rules/evaluate.ts:152`, `src/core/permissions/rules/claude-tool-names.ts:39` e `src/extensions/_shared/commands/command-file.ts:120` (`Task(...)`).
- KEPT (protocolo externo): `src/extensions/antigravity-acp/acp/protocol/session-state.ts` (12 linhas), `src/extensions/antigravity-acp/stream/usage.ts:52`, `src/extensions/antigravity-acp/runtime/runtime.ts:511` e `src/extensions/antigravity-acp/acp/protocol/connection.ts:448` (versões do ACP do agy); `src/extensions/mcp/runtime/stateless.ts:20` (servidor MCP antigo); `src/modes/acp/acp-protocol.ts:53` (SSE do MCP); `src/extensions/diagnostics/observability/otlp-export.ts:173-177` (endpoint base do OTLP).
- KEPT: `src/core/permissions/gate.ts:76`, `src/core/permissions/guard/decide.ts:35` e `src/core/permissions/guard/modes/decide.ts:21` - o modo "legacy" do guard é o padrão atual.
- KEPT (robustez): `src/core/session/file/session-open.ts:85` (carga completa quando o scan limitado estoura), `src/core/session/file/entry-file.ts:158` (`cwd` validado na leitura do arquivo), `src/extensions/auto-resume/index.ts:435` (ramo sem o card de avisos de `src/modes/interactive/notices/boxes.ts:169`) e `src/process/shell.ts:17,42` (WSL legado do Windows).
- KEPT: `src/self-update/changelog.ts:13,70` - links pi-mono nos CHANGELOGs lançados (inferido).
- KEPT (não legado): `src/extensions/code-blocks/languages.ts` (dados gerados), `src/core/http/ip-address-ranges.ts` (faixas IPv6 depreciadas pela IANA), `src/core/session/entries/entry-types.ts:77` (campo opcional), `.cmd` shims em `src/extensions/lsp/{process,client}.ts` e `src/extensions/dap/client.ts:96`, `src/extensions/claude-skills/index.ts:344`, `src/self-update/managed-install.ts:85` e `src/process/shell.ts:163`; e "backward" ou "shimmer" em `src/modes/**`, `src/core/agent-session/**`, `src/core/compaction/**` e `src/extensions/transcript-rendering/**` (teclas `cycleBackward`, animação, iteração reversa).
- KEPT: todo marcador `nycode: K<n>` (K4 em `settings-schema.ts`, K11 e K12 em `main.ts`, K22 em `keybindings.ts` e os demais); depois da lane 8, `check-seams --strict` imprime `seams 24/24`.

#### Lane 9 (pacotes): tui e evals

- KEPT: `packages/tui/src/keyboard/{key-matching,key-parsing}.ts`, `packages/tui/src/keyboard/protocol/{legacy-sequences,key-codes}.ts`, `packages/tui/src/terminal/{stdin-buffer,terminal}.ts`, `packages/tui/src/alt-screen/mouse/sgr-mouse.ts`, `packages/tui/src/ansi-text/measure/display-width.ts` e `packages/tui/src/image/terminal-capabilities.ts` - sequências e modos legados de terminal; contrato vivo: terminais sem o protocolo de teclado do kitty.
- `packages/evals`: sem candidata no sensor.

### Tarefa 4: scripts, bench, .nycode e raiz

Sensores: `ruff check --isolated --select F401,F841,UP --target-version py312` (0 achados), `uvx vulture@2.16 --min-confidence 80` e rg de marcadores de conflito (um só, `docs/ADR.md:652`). "Usado" = citado por código, config, CI, `package.json`, doc vivo ou harness do repo.

- REMOVED: `tsconfig.json:118`, `packages/coding-agent/tsconfig.examples.json:7` e `packages/coding-agent/examples/tsconfig.json:222-223` - alias `@nycode/coding-agent/hooks` para `src/core/hooks/index.ts`, que não existe.
- REMOVED: `tsconfig.json:123-124` - alias `@earendil-works/pi-agent-old` para `packages/agent-old`, que não existe (sai na tarefa 5).
- REMOVED: `tsconfig.json:128` - `"import/**"` em `exclude`; o diretório não existe.
- REMOVED: `bench/arms.toml:1`, `bench/run.py:2` e `bench/suites.toml:1` - os comentários citam `docs/bench/README.md`, que não existe; passam a citar `docs/bench/RUNBOOK.md`.
- REMOVED: `bench/runners.py:365` - parâmetro `cmd_base` sem uso (vulture); chamadores: `bench/run.py:329` e `bench/tests/test_runners.py:219,225,231,262,273,291,305,333,482`.
- REMOVED: `bench/sota/interleave.py:356` - `k_planned` sem uso (vulture); chamador: :731-743.
- REMOVED: `.leak-allow:129` - entrada cujo arquivo não existe mais.
- REMOVED: `scripts/build-binaries.sh:4` - o comentário cita `.github/workflows/build-binaries.yml`, que não existe; passa a citar `publish.yml`.
- REMOVED: `.github/codeql/codeql-config.yml` e `config-file:` em `.github/workflows/codeql.yml:45` - o arquivo só excluía caminhos do cluster (A11).
- REMOVED (tarefa 11): `docs/ADR.md:652` (marcador de merge `||||||| ab160f5f3`) e `docs/ci-local.md:50-57` (trecho duplicado).
- KEPT: `.nycode/extensions/import-repro.ts:246-269` - correção viva da H-026; o desatualizado é `docs/MEMORY.md:88-91` (tarefa 11).
- KEPT: `.github/VULNERABILITY_REPORT.yml` - formulário do relato privado de vulnerabilidade do GitHub (Log de decisões); `.leak-allow:176` fica.
- KEPT (falso positivo do vulture): `bench/contract/test_contract_check.py:235,254` (fixture do pytest), `bench/faults/test_run.py:30` (assinatura de lambda) e `bench/harbor/locked_docker.py:126` (assinatura de override).
- KEPT (usados): `nycode-no-env.keys` (`nycode-test.sh:19`, `scripts/dev/nycode-no-env.test.mjs:25`), `nycode-test.{sh,ps1,bat}` (`README.md:165,360`, `packages/coding-agent/README.md:62`), `.pre-commit-config.yaml` (`bench/classify/affects.py:63`) e `.husky/pre-commit` (chama `scripts/harness/repo/pre-commit.sh`).
- KEPT: `scripts/fork/rename.py` (A12).
- Fora de escopo: `bench/suites/**` (dados de tarefa).

### Tarefa 6: sensores de sem uso

(a preencher)

### Tarefa 12: registros podados

(a preencher)

## Matriz de cobertura

Todo diretório de 1º e 2º nível no SHA base. Tarefa 2 = buscas do cluster; 3 = sensor rg de legado nos pacotes; 4 = ruff, vulture e rg em scripts, bench, `.nycode`, `.github` e raiz; 6 = knip (a preencher na tarefa 6); 11 e 12 = docs.

| Diretório | Tarefas | Resultado |
|---|---|---|
| raiz (arquivos soltos) | 2, 4, 6 | edições do cluster (tarefa 5); `tsconfig.json:118,123-124,128` e `.leak-allow:129` REMOVED; `nycode-no-env.keys`, `nycode-test.{sh,ps1,bat}` e `.pre-commit-config.yaml` KEPT |
| `.github` | 2, 4 | `VULNERABILITY_REPORT.yml` KEPT |
| `.github/DISCUSSION_TEMPLATE`, `.github/ISSUE_TEMPLATE` | 2, 4 | sem candidata |
| `.github/codeql` | 2, 4 | `codeql-config.yml` REMOVED (A11) |
| `.github/rulesets` | 2, 4 | `main.json:31-32` (tarefa 5) |
| `.github/workflows` | 2, 4 | `ci.yml` (tarefa 5) e `codeql.yml:45` |
| `.husky` | 2, 4 | `pre-commit` KEPT |
| `.nycode` | 2, 4 | ver as linhas abaixo |
| `.nycode/agents`, `.nycode/git`, `.nycode/npm`, `.nycode/prompts` | 2, 4 | sem candidata |
| `.nycode/extensions` | 2, 4, 6 | `import-repro.ts:246-269` KEPT |
| `.nycode/rules` | 2, 4 | `chord-v2.md` REMOVED (tarefa 5) |
| `.nycode/skills` | 2, 4 | `p2-ui.md` REMOVED e `add-llm-provider.md:25` (tarefa 5) |
| `apps` e `apps/{p2,p2-mac,p3,p3-mac,p3-windows,p4}` | D1 | REMOVED inteiros (tarefa 5) |
| `bench` | 2, 4 | `arms.toml:1`, `run.py:2`, `suites.toml:1` e `runners.py:365` REMOVED |
| `bench/classify` | 2, 4 | `affects.py` (tarefa 5) |
| `bench/sota` | 2, 4 | `interleave.py:356` REMOVED |
| `bench/tests` | 2, 4 | `classify/test_affects.py` (tarefa 5) e `test_runners.py` (chamadores de `cmd_base`) |
| `bench/contract`, `bench/faults`, `bench/harbor` | 2, 4 | KEPT (falsos positivos do vulture) |
| `bench/{arms,audit,cli,events,ledger,metrics,power,publish,routing,select,stage,tasks,tools}` | 2, 4 | sem candidata |
| `bench/suites` | 2 | fora de escopo (dados de tarefa) |
| `docs` | 2, 11, 12 | docs vivos (tarefa 11) e registros (tarefa 12) |
| `docs/assets` | 2 | sem candidata; fora de D5 |
| `docs/audits` | 2, 12 | 342 registros citam o cluster; poda na tarefa 12 |
| `docs/{bench,fork,harness,migration,perf,research,specs}` | 2, 11, 12 | `docs/bench/RUNBOOK.md` é doc vivo; 22 registros citam o cluster; 08 e 11 da migração atualizados na tarefa 11 |
| `packages` | 2, 3, 6 | ver as linhas abaixo |
| `packages/{ai,agent,codemode,mcp,schema,telemetry}` | 2, 3, 6 | lane 7 |
| `packages/coding-agent` | 2, 3, 6 | lane 8 |
| `packages/{tui,evals}` | 2, 3, 6 | lane 9; tui só KEPT, evals sem candidata |
| `packages/{chord,durable,env}` | D1 | REMOVED inteiros (tarefa 5) |
| `scripts` | 2, 4, 6 | `build-binaries.sh:4` REMOVED; `check-leaks.sh` e `sync-versions.js` (tarefa 5) |
| `scripts/fork` | 2 | edições da tarefa 5; fora do inventário de legado da tarefa 4 pelo plano; `rename.py` fica (A12) |
| `scripts/{browser-smoke,checks,ci,dependencies,harness,package-artifacts,release}` | 2, 4, 6 | edições da tarefa 5 |
| `scripts/{biome,build,changelog,dev,fixtures,model-catalog,package-install,session-core,session-reports}` | 2, 4, 6 | sem candidata |

## Gate

(tarefa 13: comando, código de saída e SHA)

## Resultados

(tarefa 18)
