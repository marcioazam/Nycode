# Progresso do épico (estado em disco)

Fonte de verdade para retomar depois de compactação ou nova sessão. Contrato das lanes: `contrato-de-lane.md`.

## Linha de base (2026-12-01, `a563d0a25`)

| Medida | Comando | Valor |
|--------|---------|------:|
| Estrutura | `structure.py --project-root . --json` | 327 (205 arquivos > 800 linhas, 122 diretórios > 7 arquivos) |
| `tsc --noEmit` (flags atuais) | `node_modules/.bin/tsc --noEmit` | 0 erros |
| `tsc` com as 4 flags extras | `tsc --noEmit --noUncheckedIndexedAccess --exactOptionalPropertyTypes --noImplicitOverride --noFallthroughCasesInSwitch` | 6200 erros |
| só `noUncheckedIndexedAccess` | | 4109 |
| só `exactOptionalPropertyTypes` | | 2044 |
| só `noImplicitOverride` | | 16 |
| só `noFallthroughCasesInSwitch` | | 0 |
| dependency-cruiser 18.9.0 (ciclos) | config provisória, só 659 módulos percorridos | 271 (não confiável; lane T1 corrige a config) |
| knip | | pendente (lane T1) |
| `any` explícito (`: any`, `as any`, `<any>`, `any[]`) | `rg` em `packages apps scripts`, sem comentários | 1513 (coding-agent 1405, ai 60, agent 44) |
| `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck` | `rg` | 173 |
| `TODO`, `FIXME`, `XXX`, `HACK` | `rg`, sem `.md` | 31 |

O Biome está com `noExplicitAny` desligado (`biome.json`); ligar a regra entra no fechamento, depois de zerar os usos.

Código próprio: cerca de 1,14 milhão de linhas em cerca de 5.500 arquivos (sem `bench/suites` e `models.generated.ts`).

Erros das 4 flags por unidade: agent 99, ai 944, chord 193, codemode 12, coding-agent 4232 (core 1015, extensions 889,
modes 321, cli 67, utils 50, testes 1682, resto 208), durable 104, env 3, evals 34, mcp 86, schema 83, telemetry 7,
tui 402, scripts 1.

## Decisões

- knip 6.50.0 (publicado em 2026-12-01) é recusado pelo `min-release-age=2` do `.npmrc`. O controle de cadeia de
  suprimentos não é contornado: usa-se 6.49.0 (2026-11-27) até a 6.50.0 passar da quarentena.
- `tsc` é um projeto único na raiz, então as 4 flags não ligam "pacote a pacote" no tsconfig: cada lane zera os erros
  dos seus caminhos (medidos pela linha de comando) e o `tsconfig.base.json` liga as flags num commit final.
- Lanes não editam arquivos fora dos seus caminhos: registram "ripples" no relatório e a sessão principal aplica
  antes do commit de checkpoint.
- Pacotes grandes passam por duas fases: layout (`contrato-de-layout.md`, uma lane move e renomeia sem mudar
  lógica) e depois revisão em lanes paralelas por subdiretório (`contrato-de-lane.md`). Motivo: num diretório plano
  com dezenas de arquivos, lanes paralelas que movem arquivos quebram os imports umas das outras.
- Os achados médios e baixos herdados (unidade 16) vão no brief de cada lane, por caminho, em vez de numa lane
  separada: quem revalida é quem leu o arquivo inteiro.
- Commits de checkpoint locais por onda. Nesta worktree o hook `pre-commit` NÃO está instalado (`.husky/_` só tem
  os 4 hooks do git-lfs, porque `npm ci --ignore-scripts` pula o `prepare` do husky): o orquestrador roda o corpo
  do hook à mão sobre o índice antes de cada commit (`bash scripts/harness/repo/pre-commit.sh`). Achado para a
  unidade do harness do repositório: clone ou worktree hidratado como o `AGENTS.md` manda commita sem o gate.
- `.leak-allow` é por caminho exato. Arquivo movido ou editado que já tinha ocorrência benigna (handle público do
  GitHub, caminho de máquina do autor do upstream, home falso de teste) precisa de entrada nova: classificar cada
  ocorrência (já estava na base ou é nova) e só então permitir, com regex estreita. Nunca afrouxar o scanner.
- Mapas de movimento que uma lane morta deixou escritos são aplicados pelo orquestrador com a ferramenta
  compartilhada (`apply-move-map.py`, `--dry-run` antes), num momento sem lanes.
- Teto de lanes: 5 vivas (pedido do dono em 2026-12-02, depois de mandar parar e salvar; substitui o teto de 10).
  Modelos permitidos pela política de roteamento: `anthropic/claude-opus-5-5` (revisão de segurança, refatoração
  difícil, layout) e `anthropic/claude-sonnet-5-5` (revisão comum, trabalho mecânico); `swarm-worker`, `maxTurns: 200`.
- Ponto de drenagem (nenhuma lane viva) é o único momento para: `npm run check` (o Biome regrava arquivos),
  `npm run build`, `rewrite-path-mentions.py`, commit de checkpoint, merge de `origin/main`. Com lanes vivas o
  orquestrador só roda o `tsc` do atalho e a ferramenta de movimento.
- Listas indexadas pelo NOME de um diretório (não pelo caminho) não são vistas por nenhuma ferramenta de reescrita:
  `EXTENSION_REQUIRES` e `LOW_LEVEL_AREAS` (`scripts/ci/lint/boundaries/layer_boundaries.py` e o espelho em
  `.dependency-cruiser.cjs`), `UI_EXTENSIONS` (`bench/classify/affects.py`), `scripts/harness/ui-gates/*`. O contrato
  de lane passou a exigir a ripple escrita ANTES do lote de movimento (a L02A morreu depois de renomear 13 extensões
  e sem relatar nenhuma: o linter de camadas ficou com 39 violações até a drenagem 4).
- Medida de estrutura: `structure.py` anda no disco e conta `dist/` de uma worktree construída. O número do épico é
  o de `structure-summary.py` (tira o que o git ignora); a prova final roda o `structure.py` num export limpo.
- `LOW_LEVEL_AREAS` é lista positiva (os 12 diretórios que eram `src/utils`), para a ripple do layout não mudar a
  cobertura da regra. Formular a regra fechada (tudo abaixo de `core`, `extensions` e `modes`) é achado para a lane
  de `scripts/ci`.
- Os alias de fonte do Vitest para `@nycode/ai/{api,utils}/*` derivam do `exports` de `packages/ai/package.json`
  (um dono); os `paths` dos 4 tsconfig continuam espelhados à mão, uma entrada por diretório de grupo.

## Frentes novas do dono (2026-12-02)

| Frente | Pedido | Primeiro passo | Relatório |
|--------|--------|----------------|-----------|
| W1 | Nomes claros para arquivos, funções e pastas (`apps/p2`, `p3`, `p2-mac` são codinomes) | auditoria de nomes, depois renomeações do grupo A | `01-nomes.md` |
| W2 | Tuning e correção dos comandos de SO em Windows, Linux e macOS | pesquisa (`contrato-de-pesquisa.md`), depois unidades | `docs/research/2026-12-02-tuning-comandos-so.md` |
| W3 | Observabilidade SOTA (eventos, métricas, debug, trace) | pesquisa, depois unidades | `docs/research/2026-12-02-observabilidade-sota.md` |
| W4 | Onde perdemos para Claude Code e pi vanilla | pesquisa nos runs guardados e na web, depois unidades | `docs/research/2026-12-02-gaps-claude-code-pi-vanilla.md` |

O texto do goal com essas frentes está em `GOAL.txt` (o hook da sessão ainda avalia o texto antigo; reenviar com `/goal`).

## Incidente da onda 1 (2026-12-01 à noite)

As 4 lanes morreram no limite de uso da conta, sem relatório, e deixaram edições não commitadas. Estado medido em
2026-12-02 06:50: `agent` com estrutura 0, mas `tsc` com 27 erros no pacote e 5 em `coding-agent`, e 17 de 19
arquivos de teste falhando; `telemetry`, `codemode` e `env` com `tsc` limpo, 0 erros nas flags estritas e testes
passando (`env` com 3 achados de estrutura no daemon Rust). Correção de processo: regra de checkpoint no contrato
(relatório criado nas primeiras 8 chamadas, diário a cada passo) e saídas de ferramentas em
`~/.local/state/nycode-epic/` em vez de `/tmp`. As lanes foram relançadas para retomar do disco.

## Incidente da onda 2 (2026-12-02 12:30): a máquina reiniciou por falta de memória

Cerca de 20 lanes rodavam; 11 fizeram `tsc --noEmit` do repositório inteiro ao mesmo tempo. Medido depois: um `tsc`
(TypeScript 7, binário nativo) chega a 4,3 a 5,5 GB. A máquina tem 30 GB, com cerca de 9 GB livres em repouso. O log do
kernel do boot anterior tem 283 linhas de OOM; todas as lanes morreram. Nada se perdeu em disco (857 caminhos
alterados, nenhum vazio ou truncado).

Guardas instaladas (fora do git, em `~/.local/state/nycode-epic/bin/`; os atalhos ficam no `node_modules` da worktree e
somem com `npm ci --ignore-scripts`, que é obrigatório antes do gate final):

| Peça | O que faz |
|------|-----------|
| `tsc-shared.py` (via `node_modules/typescript/lib/tsc.js`) | um `tsc` por vez na máquina, só começa com 5 GB livres, `GOMEMLIMIT=3GiB GOMAXPROCS=8` (9,9 s e 4,4 GB em vez de 6,7 s e 5,5 GB), reaproveita o resultado de uma execução que começou depois do pedido |
| `vitest-shim.js` (via `node_modules/vitest/dist/cli.js`) | 2 execuções por vez, só começa com 1,5 GB livres, `VITEST_MAX_WORKERS=3` |
| `slot.py <nome> <vagas> <MB livres> <comando>` | o mesmo portão para qualquer outro comando pesado (testes do `tui`) |
| `memory-watchdog.py` | se RAM livre + swap livre cair abaixo de 3 GB, encerra o maior `tsc` ou teste da worktree (nunca um agente) |
| `apply-move-map.py` | única forma de mover arquivo: trava global, `git mv`, reescreve imports e literais de caminho no repositório inteiro |
| `rewrite-path-mentions.py` | reescreve menções de caminho em docs, listas e configs depois de uma onda; roda só sem lanes |

Erro meu registrado: a primeira versão do `rewrite-path-mentions.py` lia a saída `-z` do git cortando em `\0R`; depois
do merge, `README.md` virou um par falso e `N/M` foi trocado por um caminho em texto visível ao modelo (7 arquivos).
Vi no diff antes do commit, reverti, corrigi o parser e pus o caso no autoteste (`--self-test`).

## Commits do ramo

| Commit | Conteúdo | Verificação |
|--------|----------|-------------|
| `d3fdec6b1`, `0e5dfadf3`, `6fe7959d5` | plano, goal, pesquisa, contratos (só docs) | sem gate (docs) |
| `bf03e74c3` | checkpoint 2: layouts de `tui` e `chord` (node, domínio, testes), revisões em andamento de agent, telemetry, codemode, env, schema, mcp, evals | varredura de vazamentos limpa, `npm run check` 0, check do `apps/p2` 0 |
| `a2224150a` | merge de `origin/main` (`b03c7d206`, 11 commits), sem conflito | `npm run check` 0, check do `apps/p2` 0 |
| `ab68d66dd` | checkpoint 3: 453 movimentos dos mapas deixados pelas lanes mortas (chord host/store/node, durable src, exemplos e `test/suite` do coding-agent) | `pre-commit.sh` 0 (vazamentos, `npm run check`, `apps/p2`) |
| checkpoint 4 (`git log --grep 'checkpoint 4'`) | layouts de `coding-agent` (`src/core`, `src/{cli,modes}`, `src/utils` dissolvido em 12 áreas, 13 extensões renomeadas), de `ai` (`src/api/<grupo>`, `src/utils/<grupo>`, `auth/oauth/<fluxo>`, `catalog/providers/<grupo>`) e dos testes do `durable`; revisões completas de `agent`, `schema`, `mcp`, `telemetry`, `codemode`, `evals`; trabalho em curso de `tui` (editor, teclado, tela alternativa) e `env`; ripples da drenagem 4 | ver "Drenagem 4" |

Estrutura (sem saída de build): 327 (base) -> 275 -> 257 em `ab68d66dd` -> 236 na drenagem 4 (193 arquivos acima de
800 linhas, 43 diretórios acima de 7). Acima de 7 arquivos: `apps/p2` 29, `apps/p3` 6, `ai` 3 (`src` 22, `src/providers`
96, `test` 225), `scripts` 2 (`scripts` 81, `scripts/fork` 8), `coding-agent` 1 (`test` 356), `p2-mac` 1, `bench/suites` 1.
Acima de 800 linhas: `coding-agent` 47, `chord` 41, `durable` 33, `apps/p2` 27, `ai` 17, `tui` 14, `apps/p3` 13,
`scripts` 1.

## Drenagem 4 (2026-12-02 à noite)

O dono mandou parar as lanes e salvar. Nenhuma lane viva; o que ficou em disco foi integrado e verificado:

| Verificação | Resultado |
|-------------|-----------|
| `npm run check` | 0 (Biome regravou 155 arquivos: ordem de imports depois dos movimentos) |
| `npm --prefix apps/p2 run check` | 0 |
| `npm run build` | 0 (`Built packages/coding-agent/dist/bundle (86 files, 12.9 MiB)`); `dist/bundle/cli.js --version` -> `2.0.3`; os 10 chunks preguiçosos (OAuth, Bedrock) importam com o export esperado |
| `python3 scripts/ci/lint/boundaries/layer_boundaries.py` | `1884 files checked, 0 violation(s)` (estava em 39) |
| `node scripts/check-entry-graphs.mjs` | `Entry point graphs are within budget.` |
| especificadores de `vi.mock` | 0 apontando para nada |
| `packages/tui` (node:test, pacote inteiro) | 1258 testes, 1256 passam, 2 pulados, 0 falham |
| `packages/env` daemon | `cargo check --locked` 0 (o split em `files/`, `programs/`, `watch/`, `sys/windows/` compila) |
| Vitest dirigido | coding-agent 6 arquivos / 43 testes; ai `stream-idle-wiring` 6; `apps/p2` `worker-base` e `worker-oauth` 5 |
| pytest dos 2 testes Python editados | 68 passam |

O que as lanes quebraram sem relatar e a drenagem consertou:

- Bundle do binário: os fluxos OAuth e o Bedrock são chunks preguiçosos nomeados por caminho; o layout do `ai` mudou
  os caminhos e `scripts/build-coding-agent-bundle.mjs` passou a gerar chunks que o carregador não acha. Corrigido
  (`lazyEntryPoints` por `<fluxo>/<provedor>`, `entryNames: "[dir]/[name]"`).
- Cobertura de tipos perdida: `packages/coding-agent/examples/tsconfig.json` incluía um teste pelo caminho antigo; o
  `include` não casava mais nada e o `tsc` passava calado. Caminho novo posto.
- Linter de camadas: 39 violações (chaves de `EXTENSION_REQUIRES` com os nomes antigos; regra de `src/utils` sem
  diretório). Chaves renomeadas, `LOW_LEVEL_AREAS` criada, espelho no `.dependency-cruiser.cjs`.
- Classificador do bench (`UI_EXTENSIONS`), gate de UI (`nycode-ui-final-gate.sh`), `knip.json`, `build:binary`,
  `build-binaries.sh`, `scripts/fork/rename.py`, 5 testes que nomeavam caminho de fonte movido, skill
  `add-llm-provider`, `packages/ai/README.md`, `docs/MEMORY.md`, skill `terminal-design`.

Ferramentas novas do orquestrador (`~/.local/state/nycode-epic/bin/`): `check-path-fragments.py [prefixo]` (fragmentos
de caminho que nomeavam algo na base e não nomeiam mais; 675 restantes, cerca de 650 em `.md`/`.html`, que vão para
uma lane de docs no fim), `check-config-globs.mjs` (padrões de config que não casam nada), `structure-summary.py`.

Arquivos de teste editados pelo orquestrador e por quê (nenhuma asserção removida ou afrouxada):
`stream-idle-wiring.test.ts`, `worker-base.test.ts`, `worker-oauth.test.ts`, `rpc-bidirectional.test.ts`,
`catalog.test.ts` (cada um nomeava um caminho de fonte que mudou); `test_layer_boundaries.py` (o diretório-chave da
regra, `utils`, deixou de existir: mesma asserção sobre a área nova); `test_affects.py` (chaves renomeadas e um caso
acrescentado).

Estado em disco das lanes que morreram sem handback (retomar pelo disco, não pelo Diário, que parou antes):

| Lane | Relatório | Em disco |
|------|-----------|----------|
| T1 editor | `09a` | `editor.ts` 2638 -> 702 linhas, dividido em `editing/`, `completion/`, `text/`, `editor-document.ts`; `editor.test.ts` dividido em 10 arquivos (o ` D` do índice é esperado); 4 achados corrigidos por TDD (U09A-001, 002, 003, 008) |
| T2 markdown, entrada | `09b` | só inventário |
| T3 runtime, layout | `09c` | mapa `T3-1` aplicado (testes renomeados); só inventário no relatório |
| T4 tela alternativa | `09d` | testes novos `exit-paths` e `host-callbacks`; `tui-alt-screen.ts` ainda com 1873 linhas |
| T5 teclado, terminal | `09e` | `keys.ts` 1539 -> 33 linhas, dividido em `key-ids`, `key-matching`, `key-parsing`, `protocol/` |
| L03 env | `10c` | 8 achados corrigidos (U10C-001 a 008, TDD); split do daemon Rust feito e compilando; falta `cargo fmt`, testes hostis e o relatório. O `cargo test --locked` da última execução travou num impasse de buffer de pipe do binário de teste |
| L02A nomes das extensões | `02a` | 13 de 15 diretórios renomeados; faltam os lotes 04 (`diagnostico` -> `diagnostics`), 08 (`hooks` -> `claude-hooks`), 16 (nomes de arquivo em português) e 17 (`ui/btw` -> `ui/side-question`), com os mapas prontos em `layout-maps/L02A-*.tsv`; o orquestrador aplica |

## Achados que já existiam na base (não causados pelo épico)

- `bash scripts/ci/seams/check-seams.sh` dá `seams 18/25`: K17, K19, K20, K22 e K23 apontam para
  `interactive-mode.ts`, mas os marcadores moram em `mode-actions/*.ts`, `mode/*.ts`, `ui-controls/index.ts`,
  `retomada/index.ts` e `send-now/index.ts` desde antes da base. Corrigir as linhas 24, 26, 27, 29 e 30 de
  `scripts/fork/seams.txt` depois que a lane L03A fechar (ela move esses arquivos).
- `.leak-allow` tinha 2 entradas de arquivos apagados (removidas em `bf03e74c3`).
- Testes de `agent`, `codemode`, `mcp` e `telemetry` importam `fast-check`, declarado só em
  `packages/coding-agent/package.json` (resolve por hoisting). Declarar em cada pacote num commit próprio, com
  lockfile (`NYCODE_ALLOW_LOCKFILE_CHANGE=1`), install-lock e linha no ADR.
- Trava vazia deixada pela queda no diretório git compartilhado:
  `refs/remotes/upstream/fix/11264-fullscreen-warnings.lock` (não removida; pode barrar `git fetch upstream`).
- Padrões de config que não casam nada (`check-config-globs.mjs`): `apps/p3/package.json` script `test` com
  `test/kit/*.test.ts`; `packages/env/package.json` `files` com `bin`; `packages/coding-agent/package.json` `files`
  com `containerization.md` (o arquivo é `docs/containerization.md`).
- `bench/classify/affects.py` `UI_EXTENSIONS` lista `sound-notify` e `avisos`, que não são diretórios de extensão.
- `scripts/check-entry-graphs.mjs` cita `storage/commit-batch.ts` num comentário; o arquivo não existe.
- `scripts/ci/run-static.sh` não verifica nada quando nada foi commitado (compara `BASE..HEAD`); o `mypy` local não
  tem `pytest`, então acusa erro falso em teste decorado (igual no `HEAD`).
- `packages/coding-agent/src/image/resize/image-resize.ts:102` tem `catch {}` vazio (herdado, na baseline do
  `check-empty-catch`).
- `packages/env/daemon/rust-toolchain.toml` fixa 1.96.0, que não está instalada (a efetiva é 1.100.0); o CI roda só
  `npm run build:daemon`, sem `cargo fmt` nem `clippy`.

## Ondas

| Onda | Lane | Caminhos | Relatório | Status |
|------|------|----------|-----------|--------|
| 1-2 | T1 | `knip.json`, `.dependency-cruiser.cjs` | `00-ferramentas.md` | entregue |
| 2 | W1 | auditoria de nomes | `01-nomes.md` | entregue (grupo A a aplicar, grupo B espera o dono) |
| 2 | W2, W3, W4 | pesquisa | `docs/research/2026-12-02-*.md` | entregue (unidades a implementar) |
| 2 | L07 | `packages/tui` layout | `09-tui-layout.md` | entregue (100 movimentos); fase 2 pendente (6 lanes) |
| 2 | L07B, L07C, L07D | `packages/chord` node, domínio, testes | `07b`, `07c`, `07d` | movimentos aplicados; relatórios incompletos |
| 2-3 | L07A | `packages/chord` host, store | `07a-chord-host-store-layout.md` | mapas aplicados pelo orquestrador; fase 2 pendente |
| 2-3 | L04B, L05B | exemplos e `test/suite` do coding-agent | `04b`, `05b` | mapas aplicados pelo orquestrador |
| 3 | L01 | `packages/agent` | `10a-agent.md` | **completa** (15 achados corrigidos: 2 altos, 6 médios, 7 baixos; estrutura 0; estrito 57 -> 0; 22 arquivos, 168 testes); pendente só a ripple do `fast-check` |
| 3 | L02 | `packages/telemetry`, `packages/codemode` | `10b-telemetry-codemode.md` | **completa** |
| 3 | L03 | `packages/env` | `10c-env.md` | morreu sem handback; a relançar (ver "Drenagem 4") |
| 3 | L04 | `packages/schema` | `10d-schema.md` | **completa** |
| 3 | L05 | `packages/mcp` | `10e-mcp.md` | **completa** |
| 3 | L06 | `packages/evals` | `10f-evals.md` | **completa** |
| 3 | L01A | `packages/coding-agent/src/core` layout | `01a-coding-agent-core-layout.md` | entregue (fase 2: 11 grupos) |
| 3 | L03A | `packages/coding-agent/src/{cli,utils,modes}` layout | `03a-coding-agent-cli-utils-modes-layout.md` | entregue (fase 2: F2-1 a F2-7) |
| 3 | L06A | `packages/ai/{src,catalog}` layout | `06a-ai-src-layout.md` | entregue em parte: `src` (22) e `src/providers` (96) dependem de decisão do dono |
| 3 | L08 | `packages/durable` layout (testes; fonte já movida) | `08a`, `08b-durable-test-layout.md` | entregue (fase 2: P1a a P8) |
| 3 | L02A | `packages/coding-agent/src/extensions` nomes | `02a-coding-agent-extensions-names.md` | 13 de 15 diretórios; resto com o orquestrador |
| 3-4 | T1 a T5 | `packages/tui` fase 2 | `09a` a `09e` | morreram sem handback; a relançar (T6 ainda não começou) |

Fila (teto de 5 vivas; produto primeiro): `tui` T1, T3, T4, T5 e `env` L03; depois `tui` T2 e T6; fase 2 do
`coding-agent` (L03A F2-1 a F2-7, L01A 11 grupos, extensões), do `ai`, do `durable` (P1a a P8) e do `chord` (CH01 a
CH21); layout dos testes do `coding-agent` (raiz com 356 arquivos) e do `ai` (225); revisões de scripts (`13a`, `13b`,
`13c`) e bench (`14`); unidades W2, W3 e W4; apps; harness do repositório; mapa da raiz de `scripts/`; lane de docs
(fragmentos de caminho velhos).
