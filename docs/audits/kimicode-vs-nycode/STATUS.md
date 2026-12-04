# STATUS: auditoria Kimi Code x Nycode

O que está feito e o que falta, com evidência. Atualizado em 2026-11-30.

- Repositório: `marcioazam/Nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit`,
  PR #461 (só documentação). A branch inclui o merge de `origin/main` `acfac5cf6` (com o #460, que implementou os achados
  do Codex, e o #455 do ZCode); fora de `docs/audits/kimicode-vs-nycode/` o diff contra `origin/main` é só uma linha em
  `scripts/ci/lint/residuo/residuo-allow.txt` (nomes de pacotes do Kimi Code; ver Verificação executada).
- Alvo: `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f173c5a838a1c1f8fa263b637a22486fa39`.
- Referência histórica: `~/source/kimi-cli-ref`, tag `1.52.0`, SHA `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82`. O clone
  da Fase 0 tinha sumido do disco e foi refeito em 2026-11-29 (mesmo SHA).

## Fases

| Fase | Estado | Evidência |
|---|---|---|
| 0: fonte, vetting, índice, censo | **Finalizada** | [README.md](README.md), Fase 0 e Censo |
| 1: inventário 100% e leitura do núcleo | **Finalizada** | [inventario.md](inventario.md), [arquitetura.md](arquitetura.md), `check.py` com `erros=0` |
| 2: matriz e comparações | **Finalizada** | [matriz.md](matriz.md) (26 áreas), `comparacoes/01..26-*.md`, 111 candidatos `KA`/`KB`/`KC`/`KD` |
| 3: achados e plano | **Finalizada** | `achados/01..27-*.md`, [backlog.md](backlog.md), [rejeitados.md](rejeitados.md), [plano-execucao.md](plano-execucao.md), [fontes.md](fontes.md) |
| 4: entrega final | **Finalizada** | commits por unidade na branch, push para a PR #461, sem merge |

## Fases 2 a 4: concluídas (2026-11-30)

| Item | Estado | Evidência |
|---|---|---|
| 24 áreas mínimas do goal original | **Finalizado** | as 24 viraram 26 arquivos (tools separadas em edit, read/write, grep/glob, shell, web, todo/goal); cada área tem trace dos dois lados |
| `arquivo:linha` | **Conferido** | verificador descartável: 0 erros em 26 comparações, matriz e 27 achados (existência e limite de linha); conteúdo das linhas dos achados conferido com `rg -n` |
| Candidatos | **Finalizado** | 111 ids, cada um com exatamente um destino (script: 0 faltando, 0 duplicados) |
| Classes | **Finalizado** | 27 achados: 01-16 classe A (o 16 tem itens B), 17-27 classe B; 39 rejeitados C e 12 duplicados de auditorias irmãs |
| Cruzamento com auditorias irmãs | **Finalizado** | codex e zcode na `origin/main`; `opencode-vs-nycode` e `ohmypi-vs-nycode` não existem na `origin/main` |
| Pesquisa web | **Finalizado com desvio** | Perplexity falhou (sessão expirada); Parallel + Exa, 11 fatos verificados em `fontes.md` |
| Changelog das últimas 20 releases | **Finalizado** | lido no clone (`apps/kimi-code/CHANGELOG.md:1-690`) |
| Medição de tokens | **Finalizado** | o200k_base: system 415 (Nycode) × 1.563 (Kimi); 4 tools 618 × ≥921 |
| Correções da Fase 1 | **Registrado** | 6 notas desatualizadas pelo #460, lista em `rejeitados.md` |
| `markdownlint` | **Limpo** | `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` em todos os arquivos da auditoria |

### Desvios da Fase 2

- Os workers Devin (`devin2/glm-5.3`, único modelo da política de subagentes) falharam de novo por cota (`Your Windsurf
  version is out of date`) nas duas lanes lançadas; nada foi escrito por eles. A sessão principal fez as 26 comparações,
  usando como insumo as 442 notas de leitura da Fase 1 reclassificadas por área e conferindo as linhas na worktree
  integrada.
- A entrega Git (commit e push) foi feita pela sessão principal, não pelo agente `git-delivery`, pelo mesmo bloqueio de
  subagentes; só commits com caminhos explícitos e push sem força, sem merge.

## Fase 1: concluída

| Item | Estado | Evidência |
|---|---|---|
| Cobertura de todos os arquivos rastreados | **Finalizado** | 5.679 incluídos (um por linha em 87 tabelas de grupo) + 826 excluídos (glob e motivo) = 6.505 = `git ls-files \| wc -l` |
| Leitura integral do núcleo | **Finalizado: 2.839 de 2.839 (100%)** | lidos inteiros, código e testes, com papel lido, dono conferido na worktree e `## Notas da lane`: `acp-server` (47), `oauth` (54), `node-sdk` (86), `kap-server` (266, `-01`..`-06`), `core` (258, `-01`..`-03`), `apps/kimi-code` (682, `-01`..`-13`) e `agent-core-v2` (1.446, `-01`..`-28`) |
| Outros pacotes (Passo 3, 647 arquivos em 17 grupos) | **Finalizado** | 128 arquivos `lido` em 5 grupos de alto valor (`pi-tui-01`, `pi-tui-02`, `diversos`, `tree-sitter-bash`, `session-import`) e 519 `parcial: <motivo>` em 12 grupos (decisão grupo a grupo abaixo) |
| Superfícies de app (`apps/desktop`, `apps/vis`, `apps/vscode`, `packages/app-*`) | **Finalizado** | 2.193 arquivos `fora de escopo: superfície de app` (decisão 1) |
| Donos no Nycode | **Finalizado e conferido** | 4.023 arquivos com dono e 1.656 `sem equivalente`; todo caminho citado existe na worktree (`check.py` `erros=0`) |
| `arquitetura.md` | **Finalizado e atualizado** | camadas lado a lado com `arquivo:linha`, correções pós-leitura (execução remota em `packages/env`, `btw`, `agent/prompt`, `startServer` em `apps/p2`, falsos cognatos em `packages/telemetry`, `tower`, `goal`, compactação, `extensions/run`) e lista ampliada de insumos da Fase 2 |
| Correção do censo | **Finalizado** | os arquivos `.ts/.tsx/.vue/.mjs/.js` são 5.636, não 5.638; mais 45 de outras extensões de código, menos 2 manifestos gerados |

### Decisões do Passo 3 (`outro`, 17 grupos)

| Grupo(s) | Arquivos | Decisão | Motivo |
|---|---:|---|---|
| `pi-tui-01`, `pi-tui-02` | 57 | **lido** | código-fonte (`src/` + `src/components/`) e nativo (`native/*`) do fork `pi-tui`, diretamente comparável a `packages/tui` |
| `diversos` | 37 | **lido** | contém `packages/telemetry` e `packages/remote-control` (túnel reverso em nuvem) |
| `tree-sitter-bash` | 17 | **lido** | parser bash em TS puro zero-dep com `ParseBudget` e suíte diferencial, comparável ao lexer de `core/permissions/guard` |
| `session-import` | 17 | **lido** | importador de sessões Claude Code e Codex (`.jsonl.zst`, `state*.sqlite`), candidato direto da Fase 2 |
| `pi-tui-03`, `pi-tui-04` | 57 | **parcial** | testes e benchmarks do fork `pi-tui`; todo o `src/` e `native/` já foram lidos em `pi-tui-01` e `pi-tui-02` |
| `minidb-01`..`-04` | 134 | **parcial** | banco de busca embutido sem equivalente e fora do caminho do agente; contrato de uso já lido em `agent-core-v2-10` e `-25` |
| `klient` | 83 | **parcial** | cliente RPC genérico (`ipc`/memória) para desktop/web; contratos do motor já lidos em `kap-server` e `node-sdk` |
| `testkit` | 63 | **parcial** | infraestrutura de fixtures/mocks do alvo; uso efetivo já lido via `agent-core-v2-24` |
| `migration-legacy` | 65 | **parcial** | migração específica do `kimi-cli` Python (`~/.kimi` → `~/.kimi-code`), sem aplicabilidade ao Nycode |
| `product` | 29 | **parcial** | constantes de produto, branding e URLs do Kimi Code, fora do caminho do harness |
| `scripts` | 52 | **parcial** | scripts de build, CI e release do monorepo alvo; guardas relevantes já verificados |
| `tests` | 36 | **parcial** | testes E2E Playwright e cenários integrados do monorepo alvo; contratos já lidos nas suítes de núcleo |

### Histórico de execução da Fase 1

- Em 2026-11-29, os workers Devin (`devin2/glm-5.3`) esgotaram cota (`Your Windsurf version is out of date`), e a sessão principal leu 947 arquivos (`acp-server`, `oauth`, `node-sdk`, `kap-server-01..06`, `core-01..03`, `app-kimi-code-01..03`).
- Em 2026-11-30, lanes paralelas de leitura (até 4 escritoras simultâneas por onda, usando `dump.py` + `apply.py` + `check.py`) concluíram os 1.892 arquivos restantes do núcleo (`app-kimi-code-04..13` e `agent-core-v2-01..28`) e os 5 grupos `outro` selecionados (128 arquivos), fechando a Fase 1 com `erros=0`.

## Ferramentas auxiliares

As ferramentas e os arquivos `roles/*.{tsv,notes.md}` ficam em `~/.local/share/kimi-audit/` (fora do repo). Para usar, copie para `/tmp/kinv/`, pois os caminhos são fixos:

| Arquivo | Para quê |
|---|---|
| `skel.py` | manifesto (`manifest.json`) e esqueletos dos grupos |
| `owners.py` | regras de dono por diretório |
| `fill.py` | preenche só as linhas que ainda têm `?` |
| `dump.py <grupo>` | fatias legíveis do grupo em `/tmp/kinv/dump/` (arquivo inteiro, sem linhas em branco, imports numa linha) |
| `apply.py <grupo>` | aplica `roles/<grupo>.tsv` (papel e dono lidos) e `roles/<grupo>.notes.md`; marca `lido` |
| `check.py <grupo>...` | conferência: cobertura, campos, vocabulário de status, núcleo `lido`, caminhos do Nycode existem |
| `index.py` | regenera `inventario.md` a partir das tabelas |
| `BRIEF.md` | brief de uma lane de leitura (um ou mais grupos por lane) |
| `acp_roles.py` | exemplo de grupo escrito a partir da leitura (o `acp-server`) |

## Próximo passo (fora desta auditoria)

Em execução desde 2026-12-02: a revalidação contra a `main` `fc8d22a68` e o andamento por tarefa estão em
[implementacao.md](implementacao.md), que vale onde diverge da ordem abaixo.

Implementar o backlog na ordem de [plano-execucao.md](plano-execucao.md), um PR por achado ou grupo, com autorização do
dono para cada onda. Os achados B só viram padrão depois de eval baseline × candidato.

### Onda 1 (autorizada em 2026-11-30; merge autorizado após bench-pr verde)

| Achado | PR | Branch | Estado |
|---|---|---|---|
| 01 (edit recusa não UTF-8, read decodifica UTF-16) | #474 | `fix/edit-refuse-non-utf8` | fechado sem merge: coberto pelo #465 (`a34c16261`) |
| 10 item 1 (TUI corta linha larga) | #476 | `fix/tui-wide-line-no-crash` | gates e CI verdes; bench-pr refeito após limite de uso |
| 13 item 1 (timeout parcial e `EAGAIN` em grep/find) | #475 | `fix/search-timeout-eagain` | gates verdes; integra `main` e roda bench-pr depois do #476 |

O #465 (auditoria do Claude Code) entrou em `main` antes do merge do #474 e implementa o achado 01 de forma mais
completa: `edit` recusa não UTF-8 (`decodeEditableBuffer`) e também edita UTF-16 LE com BOM; `read` decodifica UTF-16 LE
e BE (`decodeTextBuffer`). O #474 passou no bench-pr nos dois heads medidos e foi fechado para não duplicar código.
Como o #454 e o #465 mudaram `grep.ts` e `find.ts`, a mudança do achado 13 foi reaplicada sobre cada versão nova de
`main`.

Cada PR tem teste vermelho antes da correção e verde depois (TDD). Ficam para PRs próprios os itens 2 e 3 do achado 13
(teto central de resultado e retry de erro estrutural), porque mudam o loop do agente, e os itens 2 e seguintes do
achado 10. Durante os gates, `run-static` falhou duas vezes em testes instáveis do bench sem relação com a onda
(`test_concurrent_arm_starts_serialize_stage_build`, corrigido pelo #473, e
`test_timeout_cleanup.py::test_test_cmd_timeout_kills_descendant_processes`, ainda aberto); a nova rodada passou.

## Decisões registradas

1. **Escopo de leitura**: só o núcleo do agente exige leitura integral (2.839 arquivos, 100% lidos). `apps/desktop`, `apps/vis`, `apps/vscode` e os `packages/app-*` entram com papel e mapeamento, sem leitura linha a linha.
2. **kimi-cli não é alvo de porte**: Apache-2.0 e arquivado, serve só para explicar o que a reescrita abandonou.
3. **`packages/pi-tui` é fork do `packages/tui` upstream**: 46 dos 48 arquivos de `src/` têm o mesmo nome no `packages/tui` do Nycode (11 idênticos), 6 de 18 em `src/components/` são idênticos e `native/*` (8 arquivos) só difere no branding; divergências bilaterais registradas em `inventario/pi-tui-01.md` e `pi-tui-02.md`.
4. **Nada foi executado do alvo**: nenhum `pnpm install`, teste, build ou script.
5. **Nenhum código do Nycode foi tocado**: o diff desta auditoria fica em `docs/audits/kimicode-vs-nycode/`, mais uma
   exceção `terceiros` em `scripts/ci/lint/residuo/residuo-allow.txt`.
6. **Código** = `.ts/.tsx/.vue/.mjs/.js/.cjs/.mts/.c/.h/.mm/.swift/.sh/.nsh`. Dentro do código só saem os 2 manifestos com cabeçalho "do not edit by hand". Fixtures em `.ts`/`.mjs` são código de teste e ficam.
7. **Passo 3 (`outro`)**: lidos na íntegra os 5 grupos de alto valor para a Fase 2 (128 arquivos); os 12 restantes (519 arquivos) permanecem `parcial: <motivo>` justificados grupo a grupo.

## Verificação executada (2026-11-30)

- `git ls-files | wc -l` no clone = 6.505; o manifesto inclui 5.679 e exclui 826.
- `python3 /tmp/kinv/check.py` em todos os 87 grupos: `erros=0 linhas=5679 stats={'lido': 2967, 'parcial': 519, 'fora de escopo': 2193}`.
- `python3 /tmp/kinv/index.py`: regenerou `inventario.md` com 4.023 arquivos com dono e 1.656 `sem equivalente`.
- Todo caminho do Nycode citado nas tabelas existe na worktree (conferido pelo `check.py`).
- `presente-de-grego` no clone do kimi-cli: 2 achados `HIGH` `remote-exec` em `scripts/install.sh:6` e `:11` (instalador do uv para usuário final, não executado).
- `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` em todos os arquivos desta auditoria (0 erros).
- Fases 2-4 (2026-11-30, após integrar `origin/main` `acfac5cf6`): `python3 /tmp/kinv/check.py` de novo com
  `erros=0 linhas=5679`; verificador de `arquivo:linha` com 0 erros em `comparacoes/`, `matriz.md` e `achados/`; script de
  destinos com 111 ids, 0 faltando e 0 duplicados; `markdownlint-cli2` limpo em todos os arquivos da auditoria.
- CI da PR (2026-11-30): `ci-static` falhou em `check-refs` (placeholders de nome de skill lidos como skill inexistente,
  reescritos como `/skill:<nome>`) e `residuo` (prosa própria citando o harness de origem, trocada por "upstream"; nomes do
  Kimi como `packages/pi-tui` e `@mariozechner/clipboard` cobertos por uma linha `terceiros` em
  `scripts/ci/lint/residuo/residuo-allow.txt`, único arquivo fora desta pasta tocado pela auditoria).
