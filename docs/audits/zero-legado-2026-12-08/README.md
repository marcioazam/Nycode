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
- [x] 6. Rodar sensores de sem uso pós-cluster
- [x] 7. Limpar ai/agent/codemode/mcp/schema/telemetry
- [x] 8. Limpar coding-agent
- [x] 9. Limpar tui/evals/scripts/bench/.nycode/raiz
- [x] 10. Remover dependências e commitar a fatia 2
- [x] 11. Atualizar docs vivos e ADRs
- [x] 12. Podar registros e commitar a fatia 3
- [x] 13. Gate único no head
- [x] 14. Corrigir falhas e repetir o gate
- [x] 15. Checar diff e revisar código
- [x] 16. Revisão do plano
- [x] 17. Abrir o PR sem merge
- [x] 18. Fechar registro, memória e vault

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
- O `@nycode/ai` publica todo arquivo de `src/{providers,api,utils}/**` pelos subpaths curinga `./providers/*`, `./api/*` e `./utils/*` (`packages/ai/package.json`), então para o D6 esses arquivos também são entrada pública.
- O knip não liga o workspace do exemplo `packages/coding-agent/examples/extensions/gondolin/` ao pacote: o import de `GrepToolInput` em `search.ts:4` não contou, e o nome saiu como sem uso. Só o sensor de imports da tarefa 6 achou.
- O knip não conta os imports de um arquivo que ele julga sem uso. `packages/ai/src/bedrock/lazy-bedrock-provider.ts` (subpath público que a entrada velha do `knip.json:50` esconde) importa `setBedrockProviderLoader`, e o D6 marcou o nome como REMOVED. O codemod não o tocou (a declaração não tinha uso no próprio arquivo e ficou para a lane), e a lane 7 achou o consumidor. O sensor da tarefa 6 também o perdeu: pulava os `import` relativos dentro de arquivos de entrada. O nome passou a KEPT, e o ai ficou com 63 valores nas Breaking Changes.
- `.leak-allow` tinha uma entrada para `packages/coding-agent/src/migrations.ts`, que a lane 8 apagou; com a entrada que já estava órfã na base, a lane 9 tira as duas (as entradas cujo caminho não existe).
- Docs que citam `migrations.ts` ou `runMigrations` depois da lane 8: `docs/ADR.md:152` (ADR-0010), `docs/migration/nycode-core/06-guia-de-execucao.md:351` e `08-sincronizacao-upstream.md:246` (tarefa 11), `03-mapa-de-migracao.md:319` e `anexos/B-mapa-core-nycode.md:30` (registros da tarefa 12).
- Com o workspace do telemetry sem `entry` no `knip.json`, o modo D6 da tarefa 6 não acusou nenhum export de `packages/telemetry/src/index.ts`. A checagem da tarefa 10 com todos os alvos públicos como entrada achou 36 linhas (6 REMOVED e 30 KEPT), e o `knip.json` ganhou as entradas. A correção das entradas do ai pela lane 9 expôs mais 4 pares: `ModelsErrorCode` (dois saltos) e os dois `registerLazy*`.
- O `tsc --noEmit` do pre-commit da fatia 2 falhou com 119 erros TS2345, todos em `keyof Keybindings`. O D6 tinha tirado o export de `Keybindings` (`packages/tui/src/keyboard/keybindings.ts:8` e o re-export de `packages/tui/src/index.ts`), e `packages/coding-agent/src/core/keybindings/keybindings.ts:229` aumenta essa interface com `declare module "@nycode/tui"`. Aumento de módulo não é import: nem o knip nem o sensor de imports da tarefa 6 o veem. Sem o export, o aumento não se funde com a interface do tui, e as chaves `app.*` saem de `keyof Keybindings`. O nome voltou a KEPT (a JSDoc o declara ponto de extensão). Os outros `declare module` de `@nycode/...` do repositório aumentam `CustomAgentMessages` (`packages/coding-agent/src/core/session/messages.ts:72` e o README do agent), que segue exportado; o harness pessoal não tem nenhum.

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
- D6 vale por par (entrada, nome): o re-export que nenhum consumidor importa pela entrada sai, mesmo que a definição tenha uso interno; a definição perde o `export` quando ainda é usada no arquivo e some quando não é. Um nome KEPT numa linha fica KEPT em todos os saltos da cadeia de re-export.
- Os namespaces que o binário entrega às extensões (`packages/coding-agent/src/core/extensions/module-loading/virtual-modules.ts`; o do coding-agent é registrado em `src/cli/run.ts:3` e `src/rpc-entry.ts:5`) publicam a mesma superfície das entradas e não contam como uso. Extensão de terceiro que use um nome REMOVED quebra; é isso que as Breaking Changes avisam.
- Export de entrada fora da superfície do pacote (exemplos, `resources/`, bench do schema, `.nycode/extensions`, smoke de tree-shake) fica quando é contrato do loader (`default` de extensão, módulo e classe de Durable Object do Worker) ou quando o próprio arquivo o usa: tirar o `export` não apaga código, o D6 não cobre esses arquivos e o knip no modo padrão não os acusa. Sai só o que nem o próprio arquivo usa.
- O D6 mecânico foi aplicado pela sessão principal no início da tarefa 7, para as três lanes, com um codemod que lê o ledger e acha cada export pelo nome: 1085 itens em 95 arquivos (960 especificadores tirados de listas `export { ... }` e 125 declarações que perderam só o `export`). Depois, Biome nos arquivos tocados e a remoção de 4 imports que só serviam ao re-export. Ficaram para as lanes as 43 declarações que nem o próprio arquivo usa e 11 comentários de seção órfãos em `packages/coding-agent/src/core/extensions/index.ts`. Editar à mão cerca de 1100 especificadores custaria mais e erraria mais. As cascatas entre arquivos (export de origem que só o re-export removido usava) ficam para a nova rodada do knip na tarefa 10.
- As contagens das Breaking Changes do D6 são nomes públicos distintos por pacote, não linhas do ledger (um nome re-exportado em duas entradas conta uma vez): ai 63 valores e 101 tipos; agent 3 e 7; codemode 8 e 31; coding-agent 93 e 299; mcp 14 e 61; schema 5 tipos; telemetry 8 tipos; tui 21 e 40 (contagens depois da tarefa 10). `formatAgentList` (exemplo) e `ExplainedSetting` (módulo interno) não são públicos e ficam fora.
- `getImageProviders`, `getImageModels` e `streamAnthropic` são KEPT no ledger do D6 só porque `packages/ai/README.md` os cita; a tarefa 3 os remove (D2), e a lane 7 tira as citações junto.
- `test/fixtures/before-compaction.jsonl` é o único fixture sem uso; os fixtures do claude-hooks são lidos por `PostToolUse-${name}.json` (`packages/coding-agent/test/extensions/claude-hooks/core-notes.test.ts:79,98`).
- A lane 8 rodou em dois construtores seguidos (itens 1 a 7, depois 8 a 18 do brief), para caber no contexto de cada um. Os arquivos que ficaram inteiros sem uso foram apagados pela sessão principal: `src/migrations.ts`, `test/migrations/` (2 testes e o `must.ts` deles), `test/core/session/session-manager/persistence/migration.test.ts`, `scripts/migrate-sessions.sh`, `test/scripts/migrate-sessions.test.ts`, `test/fixtures/before-compaction.jsonl` e `src/modes/interactive/components/settings/{show-images-selector,theme-selector}.ts` (a classe era o arquivo inteiro e só o re-export público a importava).
- Sessão abaixo da v3 (AC6): `validateSessionHeaderVersion` recusa com `Unsupported old session format vN (min supported: v3) in <arquivo>`, no molde do erro de versão futura; cabeçalho sem `version` conta como v1. O arquivo fica intocado. O backup `.v<N>.bak` só era gravado antes de uma migração (`backupFromVersion` em `src/core/session/file/entry-file-writer.ts`) e saiu junto. Teste novo: `test/core/session/session-manager/persistence/session-version.test.ts`.
- Chaves de settings removidas (AC5): `queueMode`, `websockets` e `retry.maxDelayMs` ficam no arquivo, sem efeito; na partida cada uma dá o aviso genérico `Unknown setting` do validador de chaves (`core/settings/settings-explain.ts:144`, com "did you mean"), o mesmo de qualquer chave desconhecida, e o processo segue com exit 0 (E2E da tarefa 13). Uma lista de chaves velhas a calar seria outro calço de legado. `parseSettingsText` ganhou uma regra: `skills` que não seja lista (o objeto antigo, string, `null`) é descartado na leitura, para `getSkillPaths` não quebrar; a próxima gravação tira o objeto do arquivo. Teste novo: `test/core/settings/settings-removed-keys.test.ts`.
- Sem a leitura da raiz global do npm, ficaram sem uso e saíram também `runCommandSync` (`src/core/resources/package-manager/command-runner.ts`, com a entrada em `commandOps`) e os campos `globalNpmRoot` e `globalNpmRootCommandKey` de `PackageManagerState`; `resolveManagedNpmPackagePath` perdeu o `export` (só o próprio arquivo a usa). Os testes que só cobriam isso saíram: 4 casos de `npm-command.test.ts` (raiz do npm com troca de `npmCommand` e 3 da lista global do pnpm) e o caso de `runCommandSync` em `sources-and-paths.test.ts`.
- O slug pré-digest da memória e o replay legado do todo ganharam entrada em `### Removed` do coding-agent, além das que o brief pedia: mudam comportamento visível.
- `schemas/settings.schema.json` e `schemas/mcp.schema.json` foram regenerados com o gerador do pacote (`node --import ./src/experimental/source-resolver.ts scripts/generate-schemas.ts`, em `packages/coding-agent`); os outros 3 schemas saíram idênticos, inclusive `models.schema.json` depois da mudança da lane 7 em `compat-schema.ts`.
- As entradas de D6 nos CHANGELOGs seguem o estilo das entradas lançadas (sem ponto final) e têm o mesmo texto em todos os pacotes.
- A ADR-0038 fica `aceita`, um desvio do plano, que a dava como sem objeto: a decisão vale para toda classe exportada cujas instâncias chegam a código de plugin, extensão ou SDK, e só os exemplos dela (`Attempt`, `ChordObject`, o scheduler do durable, o teste de encapsulamento do chord) saíram com o cluster. A ADR-0042 registra isso.
- O texto da ADR-0010 fica como está. A ADR-0043 registra que o `migrations.ts` citado saiu e que a pasta legada `--<slug>--` continua lida por `encodeLegacySessionDirName` (`packages/coding-agent/src/core/cwd-switch/finders.ts:29`, `src/core/session/file/session-dirs.ts:33`), como pede o AC12.
- ADRs antigas que citam o cluster (ADR-0003, ADR-0021, ADR-0036, ADR-0037, ADR-0038) não são reescritas: o `ADR.md` manda registrar a mudança numa entrada nova, e a ADR-0042 diz o que perdeu objeto.
- Os documentos 08 e 11 de `docs/migration/nycode-core/` são registros (exceção do AC1), mas recebem as atualizações da tarefa 11: o 08 é o procedimento de sincronização em uso e o 11 é o índice das decisões D-NN para o qual o `ADR.md` aponta. As medições históricas ficam como foram feitas.
- A regra nova de resolução do 08 (linhas do que o Nycode não publica) entra como 6, depois da 5, porque `docs/fork/sync-pr-template.md:37` cita a "regra 5"; a antiga 6 vira 7.
- Tarefa 12, desvios da regra de citação do plano. Todos protegem mais: os 96 apagados estão contidos nos 704 que a regra literal apagaria (o script roda nos dois modos).
  - a. `docs/harness/third-party/**` (9 arquivos: cópias de LICENSE, `research-core.md` e o README do knowledge-work-plugins) não é candidato: é material de licença e atribuição, e `packages/coding-agent/resources/agents/{code-reviewer,security-reviewer}.md` citam `addy-agent-skills/LICENSE` e `agent-research-20260920/research-core.md`.
  - b. As partes vivas do harness pessoal (`~/.nycode/agent/{AGENTS.md,agents,skills,ref,instructions,extensions,extensions.disabled,hooks,bin,prompts}`, sem `node_modules` e `.git`) contam como fonte de citação; registros pessoais, transcrições, sessões e planos não. Ex.: `hooks/vendor/ecc-gateguard-4adeee6732/PROVENANCE.md` cita `docs/harness/research/juizes-agentic-coding-2026-12-03.md`, que pelo fecho guarda mais 5 registros da pasta.
  - c. Caminho relativo em texto (com `/` ou extensão) conta, resolvido a partir da pasta de quem cita e de `docs/`: o `ADR.md` cita `harness/repo-harness-sota-2026-11-26.md`, `bench/plano-evals-flags-2026-12-03.md` e `specs/0010-mcp-cliente-dual-era.md` sem o `docs/`.
  - d. Normalização estendida: sufixo de linha (`:12`), extensão omitida, prefixo de id numérico (`docs/migration/nycode-core/09` em `bench/classify/affects.py`, `nycode-core/08` na memória) e nome `.md` citado para o que é pasta, só dentro de uma área (a memória cita `docs/bench/panorama-2026-12-04-pi.md`; o registro é a pasta `panorama-2026-12-04-pi/`, a rodada Pi 1.8.0 do #552 da base de A10).
  - e. Caminho antigo ou parcial casa pelo nome do arquivo quando o nome é distintivo (2 hífens ou mais e 12 caracteres ou mais), único entre os registros, fora de URL e sem arquivo real no caminho citado. Código cita registros movidos pelo caminho velho: `fleet-ui/style/runtime-label.ts:4` e `fleet-spawn.test.ts:140` citam `docs/subagent-model-effort.md` (hoje em `docs/harness/`); `bench/tasks/tb2.excluded.json` cita `docs/external-eval-terminal-bench-2026-11-13.md`; `knip.json:59` cita `06b-ai-test-layout.md` do épico de revisão; `ADR.md:636` cita `07f-chord-ch10.md`; `ADR.md:118` cita `achados/31-auto-mode-classificador-opt-in-e-plan-clear-context.md`; `resources/skills/plan-workflow/SKILL.md` cita `docs/research/2026-11-plan-sota.md` (hoje em `docs/harness/research/`).
  - f. `ADR.md:14` cita a faixa "`specs/0001` a `specs/0009`": protege as specs 0001 a 0009, não só as duas pontas.
  - g. A10 por nome: nota da memória que dá trabalho pendente num registro sem escrever o caminho `docs/` protege o registro. São a fase 3 da mutação (`docs/audits/epico-mutacao-2026-12-07/`), as 16 decisões do dono pendentes em `erros-historico.md` e a lista de `progresso.md` do épico de revisão (`docs/audits/epic-revisao-codebase-2026-12-01/`) e a trilha 4 da auditoria ZCode (`docs/audits/zcode-vs-nycode/`). Pelo fecho, o épico guarda também `codex-vs-nycode`, `kimicode-vs-nycode`, o catálogo de modelos aposentados, `auditoria-core-vs-harness-2026-11-23.md`, os dois registros de `docs/research/` e `travas-terceiro-2026-12-02/`.
  - h. `docs/harness/research` e `docs/migration/nycode-core` são linhas do mapa de pastas de `docs/README.md` e contam como raiz de área: citar a pasta não protege tudo abaixo dela. Sem isso, o desvio c faria o mapa (`harness/research/`) guardar a pasta inteira.
  - i. Caminho relativo com parte de pasta (sem `./` ou `../` no início) também resolve a partir das pastas acima de quem cita e de cada raiz de área: `erros-historico.md:54` cita `travas-terceiro-2026-12-02/README.md:88` relativo a `docs/audits/`. A pós-checagem achou o caso; o arquivo voltou da base e o fecho foi refeito.
- Este registro ganhou uma linha em `scripts/ci/lint/residuo/residuo-allow.txt` (`docs/audits/zero-legado-2026-12-08/* | * | upstream`), no molde das linhas de outros registros (épico de revisão, `plano-remediacao-2026-11-27.md`): ele cita os pacotes, aliases, caminhos e issues do upstream por trás de cada REMOVED e KEPT (`@earendil-works/pi-agent-old`, o bug do pi v0.30.0, a referência pi #10212, os links pi-mono), e trocar esses nomes tiraria a evidência. O gate fica igual no resto do repositório. Na ADR-0043, "herdado do pi" virou "herdado do upstream".
- Tarefa 13, antes do gate: o E2E de AC5 mostrou que `queueMode`, `websockets` e `retry.maxDelayMs` num `settings.json` dão o aviso genérico `Warning: <arquivo>: Unknown setting "<chave>"` na partida (saída 0; o objeto `skills` some calado). AC5 pede partir sem erro e sem aplicar a chave: aviso não é erro, e calar chave velha seria outro shim de legado. O CHANGELOG do coding-agent e a ADR-0043 passaram a citar o aviso (`36a26677a`). O gate roda nesse SHA.
- Tarefa 13: o gate-runner (haiku, high) não abriu: a conta estourou a cota (429, espera pedida de 3781 s). A sessão principal rodou os comandos do plano num script (`/tmp/zl/gate.sh`, via `run start`), um por vez, com log, código de saída e segundos por check e `git status --porcelain` depois dos checks 1 a 4 e no fim. Sem o teto de 25 minutos do subagente, `local.sh --mutation` rodou como o plano pede (`CI_LOCAL_MAX_S=3600`); o recurso de mutação separada não foi preciso.
- Tarefa 13, TUI (AC4): tmux com HOME vazio e cwd vazio; no cwd do worktree a primeira tela é a pergunta de confiança do projeto, que não é aviso de depreciação nem espera de migração.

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
- KEPT: todo marcador `nycode: K<n>` (K4 em `settings-schema.ts`, K11 e K12 em `main.ts`, K22 em `keybindings.ts` e os demais); depois da lane 8, `check-seams --strict` imprime `seams 24/24` (conferido).

Checagens rápidas depois da lane 8 (não substituem o gate da tarefa 13): Biome limpo nos 156 arquivos TS e JSON tocados; o sensor de imports e re-exports da tarefa 6 acusa os mesmos 12 falsos positivos da base; nenhum import relativo novo aponta para arquivo inexistente (os 3 que sobram são strings de teste e config, iguais aos da base); `rg -n -i 'deprecat|migrat'` em `src/main.ts` e `src/modes/interactive/interactive-mode.ts` não acha nada.

#### Lane 9 (pacotes): tui e evals

- KEPT: `packages/tui/src/keyboard/{key-matching,key-parsing}.ts`, `packages/tui/src/keyboard/protocol/{legacy-sequences,key-codes}.ts`, `packages/tui/src/terminal/{stdin-buffer,terminal}.ts`, `packages/tui/src/alt-screen/mouse/sgr-mouse.ts`, `packages/tui/src/ansi-text/measure/display-width.ts` e `packages/tui/src/image/terminal-capabilities.ts` - sequências e modos legados de terminal; contrato vivo: terminais sem o protocolo de teclado do kitty.
- `packages/evals`: sem candidata no sensor.

### Tarefa 4: scripts, bench, .nycode e raiz

Sensores: `ruff check --isolated --select F401,F841,UP --target-version py312` (0 achados), `uvx vulture@2.16 --min-confidence 80` e rg de marcadores de conflito (um só, `docs/ADR.md:652`). "Usado" = citado por código, config, CI, `package.json`, doc vivo ou harness do repo.

- REMOVED: `tsconfig.json:118`, `packages/coding-agent/tsconfig.examples.json:7` e `packages/coding-agent/examples/tsconfig.json:222-223` - alias `@nycode/coding-agent/hooks` para `src/core/hooks/index.ts`, que não existe.
- REMOVED: `tsconfig.json:123-124` - alias `@earendil-works/pi-agent-old` para `packages/agent-old`, que não existe (sai na tarefa 5).
- REMOVED: `tsconfig.json:128` - `"import/**"` em `exclude`; o diretório não existe.
- REMOVED: `bench/arms.toml:1`, `bench/run.py:2` e `bench/suites.toml:1` - os comentários citam `docs/bench/README.md` (arms.toml) e `docs/bench/pi-harness-ci-2026-11-13.md` (run.py e suites.toml), que não existem; passam a citar `docs/bench/RUNBOOK.md`.
- REMOVED: `bench/runners.py:365` - parâmetro `cmd_base` sem uso (vulture); chamadores: `bench/run.py:329` e `bench/tests/test_runners.py:219,225,231,262,273,291,305,333,482`.
- REMOVED: `bench/sota/interleave.py:356` - `k_planned` sem uso (vulture); chamador: :731-743.
- REMOVED: `.leak-allow:129` - entrada cujo arquivo não existe mais. A lane 9 tirou também a entrada de `packages/coding-agent/src/migrations.ts`, que a lane 8 apagou; depois dela, toda entrada aponta para um caminho que existe.
- REMOVED: `scripts/build-binaries.sh:4` - o comentário cita `.github/workflows/build-binaries.yml`, que não existe; passa a citar `publish.yml`.
- REMOVED: `.github/codeql/codeql-config.yml` e `config-file:` em `.github/workflows/codeql.yml:45` - o arquivo só excluía caminhos do cluster (A11).
- REMOVED (tarefa 11): `docs/ADR.md:652` (marcador de merge `||||||| ab160f5f3`) e `docs/ci-local.md:50-57` (trecho duplicado).
- KEPT: `.nycode/extensions/import-repro.ts:246-269` - correção viva da H-026; o desatualizado é `docs/MEMORY.md:88-91` (tarefa 11).
- KEPT: `.github/VULNERABILITY_REPORT.yml` - formulário do relato privado de vulnerabilidade do GitHub (Log de decisões); `.leak-allow:176` fica.
- KEPT (falso positivo do vulture): `bench/contract/test_contract_check.py:235,254` (fixture do pytest), `bench/faults/test_run.py:30` (assinatura de lambda) e `bench/harbor/locked_docker.py:126` (assinatura de override).
- KEPT (usados): `nycode-no-env.keys` (`nycode-test.sh:19`, `scripts/dev/nycode-no-env.test.mjs:25`), `nycode-test.{sh,ps1,bat}` (`README.md:165,360`, `packages/coding-agent/README.md:62`), `.pre-commit-config.yaml` (`bench/classify/affects.py:63`) e `.husky/pre-commit` (chama `scripts/harness/repo/pre-commit.sh`).
- KEPT: `scripts/fork/rename.py` (A12).
- Fora de escopo: `bench/suites/**` (dados de tarefa); `bench/suites/README.md:4` também cita o registro inexistente `docs/bench/pi-harness-ci-2026-11-13.md`.
- Fora de escopo: `bench/tasks/tb2.excluded.json:2,6` - o motivo da exclusão (dado, não comentário) cita `docs/external-eval-terminal-bench-2026-11-13.md`, que não existe; fica como está (achado da lane 9).
- Fora de escopo: `docs/bench/pieces-map.json` - artefato gerado por `python3 -m bench.cli pieces-map` a partir do grafo do esbuild e de uma rodada base guardada (`docs/bench/RUNBOOK.md:168-173`); ainda lista caminhos do layout anterior à reorganização dos pacotes (ex.: `packages/ai/src/legacy-api-aliases.ts`, achado da lane 7). Regenerar exige rodada de bench, que este plano não roda.

Checagens rápidas depois da lane 9 (não substituem o gate da tarefa 13): `ruff format --check` e `ruff check` nos 4 arquivos Python editados (limpos), `python3 -m py_compile` neles, parse JSONC de `tsconfig.json`, `knip.json` e dos dois tsconfig do coding-agent, e `bash -n scripts/build-binaries.sh`.

### Tarefa 6: sensores de sem uso

knip 6.49.0 (`npx --yes knip@6.49.0 --no-progress --reporter json`) no head da fatia 1 (`d964d2a04`), com `dist/` construído e os dados de modelo hidratados, nos modos padrão, `--production` e `--include-entry-exports`.

Modo padrão (o do AC14), 4 itens:

- KEPT: `packages/ai/src/auth/lazy-oauth.ts` e `packages/ai/src/bedrock/lazy-bedrock-provider.ts` - arquivos acusados como sem uso; contrato vivo: subpaths `./lazy-oauth` e `./lazy-bedrock-provider` (`packages/ai/package.json:314-320`), citados em `packages/ai/README.md:1852-1853`. O falso positivo vem da entrada velha `src/{...,lazy-bedrock-provider,lazy-oauth}.ts` em `knip.json:50`, que a lane 9 aponta para os caminhos reais.
- REMOVED: `packages/ai/src/providers/radius/radius-config.ts:118` - `requireRadiusGateway`, público pelo subpath `./providers/radius-config` e sem chamador no repo, no harness e nos docs (D6; lane 7).
- REMOVED: `packages/coding-agent/src/core/settings/settings-explain.ts:15` - o `export` de `ExplainedSetting`, usado só no próprio arquivo (linhas 22 e 276; lane 8).
- REMOVED: `knip.json` `ignoreBinaries: ["script"]` - dica de configuração do knip: a entrada não serve mais (lane 9).

Modo `--production`: KEPT para tudo.

- 27 dependências de ai, coding-agent, mcp e tui: cada uma tem import no `src` do pacote. `@silvia-odwyer/photon-node` é `import type` mais carga preguiçosa por `createRequire` (`packages/coding-agent/src/image/photon.ts:18-28`); `vscode-jsonrpc` tem import de valor em `src/extensions/lsp/client.ts:5`. O falso positivo vem de o `knip.json` não marcar entradas de produção com `!`.
- `packages/coding-agent/examples/extensions/gondolin/search.ts` e as dependências dos workspaces de exemplo (`@anthropic-ai/sdk`, `ms`, `@earendil-works/gondolin`): exemplo não é código de produção.

Modo `--include-entry-exports` (D6): 411 exports, 951 tipos e 2 arquivos. O ledger, uma linha por candidata com evidência, está em [d6-exports.tsv](d6-exports.tsv): 1364 linhas na tarefa 6 e 1409 com as 45 da tarefa 10, que a tabela e as contagens abaixo já incluem. Evidências:

- `D6`: export público sem import no repo, sem uso em `~/.nycode/agent/{extensions,extensions.disabled,hooks,bin}` e sem citação nos docs do pacote. Público é alvo de `exports`, `main` ou `bin` do `package.json` (com `dist/` mapeado para `src/` e subpaths curinga expandidos), o fecho `export *` desses alvos ou nome que uma entrada re-exporta pelo nome. Docs do pacote são todo `*.md` do pacote, menos `CHANGELOG.md` e `test/**`.
- `doc:<caminho>` (176) e `harness:<dir>` (3): KEPT pela citação ou pelo uso.
- `entrada...` (86): exports de entradas fora da superfície do pacote, KEPT pela regra do Log de decisões (62 contratos de loader ou Worker, 23 usados no próprio arquivo e o smoke de tree-shake). Os 2 arquivos do modo padrão entram como `subpath público`.
- Decisões à mão: `GrepToolInput` e `setBedrockProviderLoader` (KEPT, Surpresas); `formatAgentList` em `examples/extensions/agent-workflows/subagent/agents.ts:176` (REMOVED, sem uso nem no arquivo); `export type { OAuthCredentials }` em `packages/ai/src/compat/extension-oauth-types.ts:49` (REMOVED, re-export sem importador); `OtlpSpanEventInput` em `packages/telemetry/src/otlp.ts:8` (REMOVED em cascata: o único importador é o re-export REMOVED `render.ts:82`).

A tabela conta todo export removido; o `### Breaking Changes` de cada CHANGELOG conta só os da superfície pública (entradas do `exports`), por isso os números diferem.

| Pacote | REMOVED (valores + tipos) | KEPT |
|---|---|---|
| ai | 198 (63 + 135) | 33 |
| agent | 11 (4 + 7) | 3 |
| codemode | 60 (10 + 50) | 24 |
| coding-agent | 682 (150 + 532) | 151 |
| mcp | 100 (18 + 82) | 5 |
| schema | 5 (0 + 5) | 10 |
| telemetry | 9 (0 + 9) | 32 |
| tui | 73 (22 + 51) | 7 |
| `.nycode`, `scripts` | 0 | 6 |
| Total | 1138 (267 + 871) | 271 |

Checagem de falso negativo, com um sensor próprio fora do repo:

- Parse de todo `import`/`export ... from` do repo, pastas ocultas e `bench/` incluídos, por par (entrada, nome). Achou um consumidor real, `GrepToolInput`; os outros acertos eram os saltos da própria cadeia de re-export. A primeira versão pulava também os `import` relativos dentro de arquivos de entrada e perdeu `setBedrockProviderLoader` (Surpresas); corrigida, achou só esse consumidor a mais.
- Depois do codemod e de cada lane, um segundo sensor confere que todo `import { }` e `export { } from` estático do repo ainda acha o nome no módulo de destino (direto, por lista ou por cadeia `export *`). Ele resolve `@nycode/ai` dos exemplos para a view de extensões, como faz `packages/coding-agent/examples/tsconfig.json`. Na base ele acusa 12 falsos positivos (`export const` com desestruturação e um import dentro de uma string de teste); depois do codemod e da lane 7, os mesmos 12 e nenhum novo.
- Nomes usados como string nos testes (chaves de `vi.mock` com `importOriginal`, alvos de `vi.spyOn(namespace, "X")`) não estão entre os REMOVED.
- Ampliar os docs do pacote de `README.md` + `docs/**` para todo `*.md` do pacote não mudou nenhum veredito. Nenhum nome KEPT tem linha REMOVED em outro salto.

Remoção: o re-export sai da lista; a definição perde o `export` ou some (Log de decisões); as cascatas aparecem na nova rodada do knip na tarefa 10. Lane 7: ai, agent, codemode, mcp, schema e telemetry. Lane 8: coding-agent. Lane 9: tui e `knip.json`.

### Tarefa 10: nova rodada do knip e dependências

knip 6.49.0 no worktree com as lanes 7, 8 e 9 aplicadas, antes do commit da fatia 2.

- Modo padrão (AC14): antes das edições, 5 nomes em 4 arquivos, todos cascata das lanes; depois, nenhum item (saída 0).
- Modo `--include-entry-exports`: 9 pares (arquivo, nome) fora do ledger. São os 5 do modo padrão e mais 4 que a correção das entradas do ai no `knip.json` (lane 9) expôs: `ModelsErrorCode` em `packages/ai/src/models/models.ts:2` e no salto `src/auth/resolve.ts:5`, `registerLazyOAuthFlows` e `registerLazyBedrockProvider`.
- Lacunas do sensor, testadas com configs temporárias fora do repo que somam entradas ao `knip.json`:
  - o fecho `export *` das entradas públicas (5 arquivos do agent e 18 do ai) não trouxe nada novo;
  - todos os alvos públicos dos `package.json` (`exports`, `main`, `types` e `bin`, com `dist/` mapeado para `src/`) trouxeram só o telemetry: 36 linhas, 31 em `src/index.ts` e 5 nos saltos de `src/memory.ts` e `src/metrics.ts` (Surpresas). O workspace do telemetry no `knip.json` ganhou `entry` com as três fontes públicas (`src/{index,render}.ts` e `src/testing/index.ts`).
- Veredito das 45 linhas novas do ledger (13 REMOVED, 1 valor e 12 tipos; 32 KEPT), cada nome conferido como na tarefa 6 (import no repo, harness pessoal e docs do pacote):
  - REMOVED em cascata (5): `createReadOnlyTools` (`packages/coding-agent/src/core/tools/index.ts:135`; declaração apagada, só os re-exports que o D6 tirou a usavam), `BashSpawnContext` e `BashSpawnHook` (`packages/coding-agent/src/core/tools/shell/bash.ts:319,325`; os últimos importadores eram os aliases do PowerShell, lane 8), `McpExtensionResultHandler` (`packages/mcp/src/client/types.ts:52`) e `OpenAIEncryptedReasoningDetail` (`packages/ai/src/api/openai/completions/reasoning/openai-completions-reasoning.ts:21`, subpath público; o outro uso era `decodeLegacyToolCallReasoningDetail`, lane 7). Os quatro tipos perderam só o `export`.
  - REMOVED por D6 (8): `ModelsErrorCode` sai de `@nycode/ai/models` e, pelo `export *` de `packages/ai/src/index.ts:56`, de `@nycode/ai`; segue em `@nycode/ai/utils/models-error` (`src/utils/errors/models-error.ts:3`). No telemetry, 6 tipos perderam o `export`: `RetryTelemetryLayer`, `SkillTelemetryScope`, `SkillInvocationType`, `SandboxTelemetryMode`, `SandboxTelemetryOutcome` e `StructuredSpanEventInput`. Ficam declarados, porque as interfaces exportadas do arquivo os usam.
  - KEPT (32): `registerLazyOAuthFlows` e `registerLazyBedrockProvider` (citados em `packages/ai/README.md`) e 30 linhas do telemetry, 25 nomes citados em `packages/telemetry/README.md`.
- Depois das edições e das 45 linhas, o modo `--include-entry-exports` com o `knip.json` do repo acha 265 pares (263 antes da volta de `Keybindings`), todos no ledger; o modo padrão segue com 0.
- Dependências: o modo padrão não acusa dependência sem uso em nenhum workspace. Nada sai; `package-lock.json` e o install-lock do coding-agent não mudam.
- Pre-commit da fatia 2: o primeiro `tsc --noEmit` falhou com 119 erros por causa do aumento de módulo de `Keybindings` (Surpresas). O export voltou em `packages/tui/src/keyboard/keybindings.ts:8` e no re-export de `packages/tui/src/index.ts`, e as duas linhas do ledger passaram de REMOVED a KEPT. Depois disso, `tsc --noEmit` da raiz e de `packages/coding-agent/examples/tsconfig.json` saíram com 0.
- CHANGELOG: ai passa a 63 valores e 101 tipos, telemetry a 8 tipos e tui a 21 valores e 40 tipos. coding-agent e mcp não mudam: os nomes das cascatas já contavam pelos re-exports públicos que o D6 tirou.
- Checagens rápidas (não substituem o gate da tarefa 13): Biome nos 9 arquivos TS editados (limpo) e parse JSONC do `knip.json`.

### Tarefa 11: docs vivos e ADRs

- `docs/ADR.md`: sai a linha de marcador de conflito `|||||||` entre a ADR-0039 e a ADR-0040, que já estava na base; entram a ADR-0042 (D1, substitui a D-23, tira a K25) e a ADR-0043 (D2, D3, D5, D6, A3, A10 e A11). As duas citam este registro.
- `docs/README.md`: saem do mapa de pacotes as linhas de chord, durable e env, e sai o parágrafo de `apps/`.
- `docs/bench/RUNBOOK.md`: saem `apps/**` (D-23) da lista de não funcionais e `packages/env/daemon` do L0, como em `bench/classify/affects.py` depois da lane 9.
- `docs/ci-local.md`: sai a cauda duplicada (o fragmento solto e os três últimos itens repetidos), que já estava na base.
- `docs/MEMORY.md`:
  - a entrada da H-026 (`import-repro`) passa a descrever a correção viva: `repoRunsIssueAnalysis` e o erro explícito sem o workflow;
  - saem as entradas que só descreviam código apagado: `app.test.ts` do chord, `persisted.test.ts` e `state-fuzz.test.ts` do chord, a conformidade de watch do durable e do env e os dois casos de `codemode.test.ts` (que eram de `apps/p2` e `apps/p4`);
  - a de 2026-12-02 sobre testes que dependiam do relógio fica só com `init-failure-retry.test.ts`; a do #475 perde o caminho de `apps/p2`, a do #451 perde os nomes de teste e a de recursão perde o `sameJson` do chord;
  - entram 5 entradas de 2026-12-08: alvos do pipeline de fork no layout do upstream, pasta `extraneous` no lock depois de apagar um workspace, worktree novo (dados de modelo, `build:offline`, hook que não roda), aumento de módulo e `entry` do knip para exports que apontam para `dist/`.
- `docs/migration/nycode-core/11-decisoes-e-pendencias.md`: a D-23 passa a "substituída pela ADR-0042". As pendências resolvidas que citam o cluster (P-15, P-21, P-24, P-26) e o histórico da D-60 ficam.
- `docs/migration/nycode-core/08-sincronizacao-upstream.md`:
  - K1..K24 no cabeçalho, na tabela da seção 4.1 e na regra 4 da seção 6; saem a linha e o parágrafo da K25;
  - `P` (seção 4.3.1) com o descarte de `apps`, `packages/chord`, `packages/durable` e `packages/env`, sem o `post2.sh` e com o `biome.sh` só na raiz; o teste de reprodução aplica o mesmo descarte e regenera os locks no lado do commit de renome;
  - regra 6 nova na seção 6: o `package.json` da imagem mantém os workspaces `apps/*` e do exemplo de tutorial do chord, o build do chord e `release:p4:local`, e a fusão fica com o lado do Nycode nessas linhas;
  - a K12 deixa de apontar para o `migrations.ts`, e o aceite da seção 10.1 pede 24 de 24 costuras.
- `docs/PRD.md` não cita o cluster nem o código removido: nada a mudar. `AGENTS.md:85` já cita `scripts/package-artifacts/generate-coding-agent-install-lock.mjs`. `.nycode/skills/add-llm-provider.md:54` cita `docs/providers.md` relativo ao pacote (`packages/coding-agent/docs/providers.md` existe) e fica.
- Varredura de caminhos velhos (sensor em /tmp: caminhos em crase e links dos docs vivos e dos documentos 08 e 11, cada alvo conferido com `git cat-file -e` na base): 79 ocorrências. 17 são caminhos que este branch apagou, todos do cluster (ADR 5, RUNBOOK 1, MEMORY 2, 08 4, 11 5). As outras 62 já não existiam na base: caminhos de projeto do usuário, especificadores de import, nomes de branch e histórico de ADR; só a H-026 (`MEMORY.md:88`) era desatualização real. Corrigidos RUNBOOK e MEMORY; os do ADR, do 08 e do 11 são histórico ou foram tratados acima.
- Nomes removidos nos docs vivos (sensor em /tmp: os REMOVED de `d6-exports.tsv` e os identificadores das linhas REMOVED deste registro, buscados como palavra): nenhum nome que sumiu do código é citado. Os 33 que aparecem ainda existem no código (re-export tirado de outra entrada, como os nomes do telemetry que saíram do `@nycode/ai` e seguem em `@nycode/telemetry`) ou são palavras comuns.
- Buscas do AC1 depois da tarefa: nenhum doc vivo aparece. Fora de registros, ADR, gitleaks e seções lançadas sobram ruído (`env` de ambiente, `durable` adjetivo, `apps` comum, `chord` de atalho de teclado, o prefixo `nycode-env:` do env-settings, a keyword `durable-objects` do codemode) e os comandos do pipeline de fork que descartam o cluster (`scripts/fork/{all.sh,rename.py,tests/test_reproduction.sh}`). O gate da tarefa 13 refaz a contagem. Depois da tarefa 14 entra também `test.sh:77` (comentário `nycode-env` do arquivo do upstream, KEPT na seção Gate).
- Check: `rg -n '^(<<<<<<<|\|{7}|>>>>>>>)' docs` vazio.

### Tarefa 12: registros podados

- Regra do plano (citação normalizada e fecho até ponto fixo) com os desvios a a i do Log de decisões, aplicada por um script em /tmp sobre a base mais as edições da tarefa 11. Fontes de citação: arquivos rastreados fora dos candidatos (menos as listas de A11 e este registro), a memória do projeto (A10) e as partes vivas do harness pessoal (desvio b).
- Contagem: 1370 candidatos (fora os 9 de `docs/harness/third-party/`), 1274 protegidos, 96 apagados. A regra literal apagaria 704; os 608 que só os desvios guardam são o épico de revisão (290, com o `.md` irmão), `kimicode-vs-nycode` (152), `codex-vs-nycode` (78), `zcode-vs-nycode` (41), `docs/harness/research/` (13), `epico-mutacao-2026-12-07` (12), `docs/harness/third-party/` (7), `dsh-vs-nycode` (2) e 13 avulsos: o catálogo de modelos aposentados, `travas-terceiro-2026-12-02/README.md`, `docs/bench/plano-evals-flags-2026-12-03.md`, os dois de `docs/research/`, as specs 0008 e 0010 e `docs/harness/{README,goal,auditoria-core-vs-harness-2026-11-23,external-eval-terminal-bench-2026-11-13,repo-harness-sota-2026-11-26,subagent-model-effort}.md`.
- Apagados (96), todos presentes no SHA base `60db16d9c` (restaurar com `git checkout 60db16d9c -- <caminho>`):
  - `docs/audits/pi-extensoes-vs-nycode-r2/` inteiro (69: 7 na raiz, `achados/` 6, `dados/` 6, `fichas/` 50);
  - de `docs/audits/pi-extensoes-vs-nycode/`, 17 de 69 (os 52 que ficam são os que `bench/arms.toml` alcança por `execucao.md`): `README.md`, `categorias.md`, `fontes.md`, `matriz.md`, `plano-execucao.md`, `ranking.md`, `rejeitados.md`, `fichas/21-betterwright.md`, `fichas/26-pi-powerline-footer.md` e 8 de `dados/` (`2026-11-29-{exclusoes-e-anomalias,familias-colapsadas,github-metrics,npm-downloads-manifest,ranking-100}.csv` e `2026-11-29-{mcp-summary,ranking-100,sensibilidade}.json`);
  - `docs/harness/`: `nomes-claude-limpeza-2026-11-25.md`, `plan-sota-2026-11.md`, `plano-execucao-nucleo-harness-pessoal-2026-11-24.md`, `processos-da-sessao-2026-11-25.md`, `subagent-paridade-pre-migracao-2026-11-24.md` e `third-party-adoptions-2026-11-13.md` (registro de adoção, sem texto de licença);
  - `docs/harness/research/`: `agentic-code-harness-cli-sota-2026-12-03.md`, `avaliacao-sota-cli-harness-2026-12-03.md`, `deep-research-report-cli-agents-2026-12-03.md` e `skill-creator-find-skills-2026-12-04.md`.
- Listas de exceção (A11): sai de `scripts/ci/lint/residuo/residuo-allow.txt` a linha de `docs/audits/pi-extensoes-vs-nycode-r2/*`. A de `docs/audits/pi-extensoes-vs-nycode/*` fica: ainda cobre linhas dos 52 que ficam, e o `residuo.py` falha com linha que não cobre nada. `.leak-allow`, `criterio2-allow.txt`, `scripts/refs-allow.txt`, o `TH_EXCL` de `scripts/check-leaks.sh` e `scripts/ci/markdownlint.jsonc` não citam registro apagado; `.gitleaks.toml` e `.gitleaksignore` ficam inteiros e também não citam.
- Pós-checagem (sensor em /tmp): `rg -F` dos 96 caminhos, das 4 pastas que ficaram vazias (`docs/audits/pi-extensoes-vs-nycode-r2` e as 3 subpastas), de 81 nomes de arquivo distintivos e de 265 caminhos parciais (sufixos com pasta que nenhum arquivo rastreado tem), no repositório (`--hidden`, sem `.git`), na memória do projeto e nas partes vivas do harness pessoal. A primeira rodada achou `docs/audits/epic-revisao-codebase-2026-12-01/erros-historico.md:54` citando `travas-terceiro-2026-12-02/README.md`: o arquivo voltou da base, a regra ganhou o desvio i e o fecho refeito passou de 97 a 96 apagados. A segunda rodada não acha nada fora deste registro.
- `residuo.py` acusou 13 linhas novas, 12 deste registro e 1 da ADR-0043 (Log de decisões).
- Checks: `python3 scripts/check-refs.py` 0; `python3 scripts/ci/lint/residuo/residuo.py` 0; `python3 scripts/ci/lint/criterio2/criterio2.py` 0; pós-checagem vazia. O pre-commit da fatia 3 fica na seção Gate.

## Matriz de cobertura

Todo diretório de 1º e 2º nível no SHA base. Tarefa 2 = buscas do cluster; 3 = sensor rg de legado nos pacotes; 4 = ruff, vulture e rg em scripts, bench, `.nycode`, `.github` e raiz; 6 = knip nos modos padrão, `--production` e `--include-entry-exports` (ledger em `d6-exports.tsv`), com a nova rodada da tarefa 10 nos mesmos diretórios; 11 e 12 = docs.

| Diretório | Tarefas | Resultado |
|---|---|---|
| raiz (arquivos soltos) | 2, 4, 6 | edições do cluster (tarefa 5); `tsconfig.json:118,123-124,128` e `.leak-allow:129` REMOVED; `nycode-no-env.keys`, `nycode-test.{sh,ps1,bat}` e `.pre-commit-config.yaml` KEPT; `knip.json:50` e `ignoreBinaries` (knip, lane 9); `entry` do telemetry no `knip.json` (tarefa 10) |
| `.github` | 2, 4 | `VULNERABILITY_REPORT.yml` KEPT |
| `.github/DISCUSSION_TEMPLATE`, `.github/ISSUE_TEMPLATE` | 2, 4 | sem candidata |
| `.github/codeql` | 2, 4 | `codeql-config.yml` REMOVED (A11) |
| `.github/rulesets` | 2, 4 | `main.json:31-32` (tarefa 5) |
| `.github/workflows` | 2, 4 | `ci.yml` (tarefa 5) e `codeql.yml:45` |
| `.husky` | 2, 4 | `pre-commit` KEPT |
| `.nycode` | 2, 4 | ver as linhas abaixo |
| `.nycode/agents`, `.nycode/git`, `.nycode/npm`, `.nycode/prompts` | 2, 4 | sem candidata |
| `.nycode/extensions` | 2, 4, 6 | `import-repro.ts:246-269` KEPT; knip: 5 exports de entrada KEPT |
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
| `packages/{ai,agent,codemode,mcp,schema,telemetry}` | 2, 3, 6 | lane 7; knip: 383 REMOVED e 107 KEPT |
| `packages/coding-agent` | 2, 3, 6 | lane 8; knip: 682 REMOVED e 151 KEPT |
| `packages/{tui,evals}` | 2, 3, 6 | lane 9; legado: tui só KEPT, evals sem candidata; knip: tui 73 REMOVED e 7 KEPT, evals sem item |
| `packages/{chord,durable,env}` | D1 | REMOVED inteiros (tarefa 5) |
| `scripts` | 2, 4, 6 | `build-binaries.sh:4` REMOVED; `check-leaks.sh` e `sync-versions.js` (tarefa 5); knip: `browser-smoke/agent-treeshake-smoke-entry.ts:10` KEPT |
| `scripts/fork` | 2 | edições da tarefa 5; fora do inventário de legado da tarefa 4 pelo plano; `rename.py` fica (A12) |
| `scripts/{browser-smoke,checks,ci,dependencies,harness,package-artifacts,release}` | 2, 4, 6 | edições da tarefa 5 |
| `scripts/{biome,build,changelog,dev,fixtures,model-catalog,package-install,session-core,session-reports}` | 2, 4, 6 | sem candidata |

## Gate

### Rodada 1 (tarefa 13)

Head `36a26677a9c35d46395c3d91613de606fd455ccf`, base `60db16d9ca089b8adb9c7b9713193ffe66604035` (= `origin/main`). Pre-commit das fatias: f3 (`33106231a`) e f3b (`36a26677a`) com saída 0. `git status --porcelain` vazio depois dos checks 1 a 4 e no fim; HEAD igual no começo e no fim; `models.generated.ts` sem mudança.

| # | Check | Saída | Segundos | Nota |
|---|---|---|---|---|
| 01 | `npm ci --ignore-scripts` | 0 | 2 | 0 vulnerabilidades |
| 02 | `npm run build` | 0 | 6 | bundle 95 arquivos, 15,0 MiB |
| 03 | `npm run check` | 0 | 19 | biome sem correção |
| 04 | `env TMPDIR=/tmp ./test.sh` | 0 | 156 | |
| 05 | `npm run check:released-changelogs` | 0 | | seções lançadas iguais a v2.1.0 |
| 06 | `npm run test:mcp-conformance` | 0 | 51 | sem regressão; 2 casos corrigidos desde a linha de base (`sep-2352-reregister-on-as-change`, `nycode-client`) |
| 07 | `node scripts/dependencies/npm-audit.mjs` | 0 | | nada aceito acima de moderate |
| 08 | `npm audit signatures --omit=dev` | 0 | | 55 atestações verificadas |
| 09 | `BASE_SHA=<base> CI_LOCAL_MAX_S=3600 bash scripts/ci/local.sh --mutation` | **1** | 312 | ci-static falhou (`shfmt -d` e `markdownlint` dos alterados); pytest 1185 ok, diff-cover 100%, ci-security ok (85 s, com docker), instruction-budget ok, ci-mutation ok (122 s) |
| 10 | `npx --yes knip@6.49.0 --no-progress` | 0 | | 1 dica de configuração: `src/testing/index.ts` redundante no `entry` do telemetry em `knip.json` |
| 11 | `bash scripts/fork/tests/test_reproduction.sh` | **1** | | 1 caminho difere: `M packages/coding-agent/src/core/export-html/vendor/highlight.min.js` |
| 12 | `all.sh` do head num worktree de `upstream/main` (`3a298874e`) | 0 | 8 | 5683 caminhos mudados por `P` |
| 13 | `all.sh` da base no mesmo upstream (vermelho esperado) | 0 | | vermelho reproduzido: `all.sh` da base saiu 2 (`sed: can't read apps/p2/...` e outros 8) |
| 14 | E2E do CLI (`dist/bundle/cli.js`, HOME vazio, offline) | 0 | | `E2E_FAIL=0`: `--help` e `--version` sem aviso de depreciação; chaves removidas: saída 0 e só `Unknown setting`; sessões v1 e v2 recusadas com "Unsupported old session format vN (min supported: v3)" e arquivo intacto; v3 exportada |
| 15 | TUI em tmux (80x24, HOME e cwd vazios) | 0 | | `TUI_FAIL=0`; tela principal "nycode 2.1.0", sem aviso nem espera de tecla |
| 16 | buscas do AC1 (`/tmp/zl/ac1.py`) | 0 | | classes: gitleaks 17, ADR 9, registros 18845, seções lançadas 2, outros 144 (ruído já classificado na tarefa 11) |
| 17 | `git grep -n -I '@deprecated'` | 0 | | 22 linhas: docs, registros e os KEPT de `ai/src/compat.ts:61-67`, `ai/src/images/image-models.ts:29` e a palavra-chave do JSON Schema no codemode (AC11) |
| 18 | `python3 bench/run.py affects --base origin/main --head HEAD` | 0 | | `functional` |
| 19 | `structure.py` (contrato) | 1 | | 2 achados, os mesmos 2 da base (`highlight.min.js` acima de 800 linhas, `bench/suites/behavior/beh-long-checklist/repo/inventory` acima de 7); nenhum novo, nenhum em caminho alterado |

Diagnóstico das falhas (corrigidas na tarefa 14):

- `shfmt -d`: só `test.sh`. É arquivo do upstream com tabs (`test.sh` da base é igual ao da imagem `R`); a fatia 1 tirou dele as linhas 77-78 (`RUSTUP_HOME` e `CARGO_HOME` do daemon do env), e o `ci-static` passou a checar o arquivo inteiro. A regra 2 da seção 7 do 08 proíbe reformatar arquivo do upstream.
- `markdownlint`: só `packages/mcp/README.md`, 75 erros MD010 (tab), 59 deles já na base. É README do upstream com exemplos TypeScript em tabs; a tarefa 5 trocou o exemplo de `@nycode/env` por `node:child_process`, e o arquivo inteiro entrou no check.
- `test_reproduction.sh`: o #539 (`6df0983fc`, antes da base) pôs `/vendor/` em `SKIP_PATH_PARTS` de `scripts/fork/rename.py:23`, então o renome de hoje deixa `ldexp pi cos` no `highlight.min.js`, e o commit de renome `f523ebd25` guardou `ldexp nycode cos` (o erro de renome que o #539 consertou). A causa é anterior a este branch (não rodei o teste da base para confirmar).
- `structure.py` sai 1 com os 2 achados herdados; o contrato é não criar achado novo, e não criou. Como foi medido: o mesmo `structure.py` rodou na cópia da base (`git archive` de `60db16d9c`, sem `dist/` nem `node_modules`) e deu só esses 2; no worktree o log lista 246 achados porque inclui `dist/` e `node_modules` (saída de build, fora do git), e a comparação (`/tmp/zl/structure-compare.py`) filtra os caminhos rastreados pelo git antes de comparar com a base.

### Correções (tarefa 14)

- KEPT: `test.sh:77-78` - `RUSTUP_HOME` e `CARGO_HOME` para o daemon do env; contrato vivo: arquivo do upstream igual à imagem `R` (regra 2 da seção 7 do 08). Voltou ao conteúdo da base: as duas linhas não fazem mal (o `test.sh` passou sem elas e passa com elas), e tirá-las fazia o `shfmt` checar o arquivo inteiro do upstream. Isso desfaz a linha `test.sh:77-78` da tarefa 2.
- `scripts/ci/markdownlint.jsonc`: `packages/mcp/README.md` entra em `ignores`, no molde dos CHANGELOGs do upstream já ignorados. Os 59 tabs da base estão nos exemplos TypeScript, no estilo do repo; destabá-los reformataria o arquivo do upstream (regra 2), e reverter a troca do exemplo deixaria o README apontando para `@nycode/env`, que este branch apaga (AC1). É a única exclusão nova de gate deste branch; o resto do repo segue checado.
- `scripts/fork/tests/test_reproduction.sh`, contrato velho e novo. Velho: uma normalização (o nome antigo do repositório), e todo o resto da árvore de `f523ebd25` tinha de bater com `P`. Novo: mais uma, os arquivos `/vendor/` do lado de `f523ebd25` vêm do commit upstream, contados no log. Motivo: desde o #539 o `rename.py` pula `/vendor/` (o `P` de hoje deixa `ldexp pi cos`), e o commit de renome guardou o erro que o #539 consertou (`ldexp nycode cos`). Sem isso o teste exigiria reintroduzir o erro. Vermelho: check 11 da rodada 1; verde: o mesmo comando depois da mudança (`M: 0`, 4 arquivos `/vendor/` normalizados, "reproduced"). O texto do teste na seção 4.3 do 08 foi junto.
- `knip.json`: a dica do knip tirou `src/testing/index.ts` do `entry` do telemetry (o knip já o acha pelo `exports` do `package.json`); `knip` saiu 0 sem dica.

Commit `0da8f85f73cade64ac35cd254bbfd161a32430ef` (pre-commit 0).

### Rodada 2 (tarefa 14)

Head `0da8f85f73cade64ac35cd254bbfd161a32430ef`, mesmo script e mesma ordem; `git status --porcelain` vazio depois dos checks 1 a 4, no fim e depois das repetições do check 4; HEAD igual no começo e no fim.

| # | Check | Saída | Nota |
|---|---|---|---|
| 01-03 | npm ci, build, check | 0 | |
| 04 | `test.sh` | **1** | 2 testes de `packages/ai/test/auth/oauth/authorization-code/anthropic-oauth.test.ts`: `EADDRINUSE 127.0.0.1:53692` (porta fixa do callback) |
| 04r | `test.sh` de novo | **1** | as mesmas 2 falhas |
| 04r2 | `test.sh` de novo, com amostra de quem escuta na 53692 a cada 0,2 s | 0 | nenhuma amostra pegou dono da porta |
| 04r3 | `test.sh` de novo, sozinho, no mesmo head | 0 | verde sem nada rodando junto (pedido da revisão, S1) |
| 05-08 | changelogs lançados, conformidade MCP, npm audit, assinaturas | 0 | MCP sem regressão |
| 09 | `local.sh --mutation` | 1 | o script imprime `local-ci OK` (ci-static 109 s, ci-security 83 s, instruction-budget, ci-mutation 114 s); o 1 vem do `rm` da limpeza, que não apaga `.git/lfs` do semgrep criado pelo docker em `~/.cache/nycode-ci` (o mesmo resto da rodada 1): o `local.sh` roda com `set -euo pipefail` e `trap 'rm -r "$tmp"' EXIT` (linhas 11 e 62), e com `set -e` um `rm` que falha no trap de saída vira saída 1 depois do `local-ci OK` (reproduzido: `bash -c 'set -euo pipefail; trap "rm -r /nao-existe 2>/dev/null" EXIT; echo ok'` sai 1) |
| 10 | knip | 0 | sem dica |
| 11 | `test_reproduction.sh` | 0 | reproduced, `M: 0`, 2 adições manuais |
| 12-13 | fork verde e vermelho | 0 | verde ok; vermelho reproduzido |
| 14-15 | E2E e TUI | 0 | `E2E_FAIL=0`, `TUI_FAIL=0` |
| 16 | AC1 | 0 | outros 145 (+1: `test.sh:77`, KEPT) |
| 17 | `@deprecated` | 0 | 23 linhas (+1: este registro) |
| 18 | bench affects | 0 | `functional` |
| 19 | structure | 1 | os 2 achados da base, nenhum novo |

A falha do check 4 não vem deste branch: na área o branch mudou só um comentário de `packages/ai/src/auth/oauth/load.ts`, o arquivo de teste sozinho passa (9 de 9, duas vezes), a rodada 1 passou no mesmo código e a terceira e a quarta execução passaram (a quarta sem amostrador). O teste depende da porta real 53692 estar livre na máquina; é um teste instável anterior ao branch, fora do escopo, a abrir como defeito à parte. Na investigação, a suíte do `packages/ai` rodou duas vezes direto pelo vitest, fora do `test.sh` (o `AGENTS.md` pede que não): pode ter usado as credenciais OAuth da máquina nos testes de provedor.

### Revisão (tarefa 15)

- `doces-ou-travessuras` (`doces.py --base 60db16d9c`): 628 achados, 625 `test-deleted` e 3 `test-deleted-documented`, todos em arquivos de `apps/` e dos pacotes removidos; nenhum em arquivo adicionado, modificado ou renomeado. As mudanças de teste e gate além disso são as três de cima (costuras 25 para 24, `/vendor/` no teste de reprodução, ignore do `packages/mcp/README.md`).
- code-reviewer (sonnet; o roteador baixou o esforço pedido, xhigh, para medium; a primeira tentativa bateu na cota, 429): CHANGES_REQUESTED, sem blocker e sem defeito no código modificado. Julgou justificadas as três mudanças de teste e gate (rodou `check-seams.sh --strict`: 24/24). Tratamento:
  - S1 (`test.sh` sem verde limpo; saída 1 do `local.sh` só afirmada): `test.sh` rodou sozinho no head e saiu 0 (04r3); a causa da saída 1 do `local.sh` foi provada (nota do check 09). A instável da porta 53692 vai como defeito à parte no corpo do PR.
  - S2 (ruleset vivo ainda exige `test (durable)` e `test (chord)`): pré-requisito de merge no corpo do PR (tarefa 17), além da ADR-0042.
  - N1 (contagens do CHANGELOG diferentes da tabela do ledger): nota sobre a tabela da tarefa 10.
  - N2 (ignore do README do mcp inteiro), N3 (`durable|env` e `chord|p3` em `rename.py` e `residuo-allow.txt`, que tratam a imagem do upstream) e N4 (`.dependency-cruiser.cjs` aponta para o `tsconfig.json` da raiz; o `depcruise` não roda em workflow nem script): sem mudança, risco baixo registrado.

### Revisão do plano (tarefa 16)

plan-reviewer (sonnet; esforço baixado a medium pelo roteador): `PLAN_REVIEW: incomplete` por causa das tarefas 17 e 18 ainda abertas e de M1, sem defeito de código. Tratamento:

- M1 (`test.sh` vermelho 2 vezes em 4 na rodada 2, teste da porta 53692): vai no corpo do PR como defeito à parte; as quatro execuções estão na tabela da rodada 2.
- B1 (como os 2 achados de estrutura foram medidos): nota no diagnóstico da rodada 1.
- B2 (vitest direto no `packages/ai`) e B3 (resto do docker em `~/.cache/nycode-ci`): já registrados; sem mudança.
- Tarefa 18: registrar a saída real do `local.sh` no commit de docs, com a causa, se vier 1 pelo trap.

## Resultados

- PR #556 (`fix!: zero legado: remove unused apps, chord/durable/env and legacy code`), aberto para `main`, sem merge; head `77ec57fbe4c42c3336fad9e9e0764175eebd6c7d`. O git-deliver exigiu uma prova própria de gate no head publicado: `npm run check` (0, 23 s) e `env TMPDIR=/tmp ./test.sh` (0, 193 s) em `77ec57fbe`. Os commits `531202811` e `77ec57fbe` depois do head do gate (`0da8f85f7`) só mudam este registro; o segundo tira o nome antigo do repositório que o scan de identificadores do pre-commit acusou no primeiro.
- Diff contra a base `60db16d9c`: 5694 arquivos, +4008 e −1.049.546 linhas.
- AC1 a AC12 e AC14 atendidos com a evidência da seção Gate; AC13 atendido (PR aberto, sem merge).
- Pendências do dono, no corpo do PR: aplicar `.github/rulesets/main.json` ao ruleset vivo (sai `test (durable)` e `test (chord)`); bench-pr não rodado e sem waiver (`affects` = `functional`); `npm deprecate` dos pacotes apagados, se publicados; o merge.
- Defeitos fora do escopo, a abrir à parte: `anthropic-oauth.test.ts` depende da porta real 53692 livre (2 falhas em 5 execuções do `test.sh` no mesmo código); o `trap` de saída do `scripts/ci/local.sh` sai 1 quando o `rm` não apaga arquivos do docker em `~/.cache/nycode-ci`.
- Sem legado conhecido restante depois das buscas do AC1, do knip, do `@deprecated` e dos sensores das tarefas 3, 4 e 6; o que ficou está nas linhas KEPT do ledger.
