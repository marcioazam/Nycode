# STATUS: auditoria Kimi Code x nycode

O que está feito e o que falta, com evidência. Atualizado em 2026-11-30.

- Repositório: `marcioazam/nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit`,
  PR #461 (só documentação). A branch inclui o merge de `origin/main` (#459, `a58854f91`).
- Alvo: `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f173c5a838a1c1f8fa263b637a22486fa39`.
- Referência histórica: `~/source/kimi-cli-ref`, tag `1.52.0`, SHA `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82`. O clone
  da Fase 0 tinha sumido do disco e foi refeito em 2026-11-29 (mesmo SHA).

## Fases

| Fase | Estado | Evidência |
|---|---|---|
| 0: fonte, vetting, índice, censo | **Finalizada** | [README.md](README.md), Fase 0 e Censo |
| 1: inventário 100% e leitura do núcleo | **Finalizada** | [inventario.md](inventario.md), [arquitetura.md](arquitetura.md), `check.py` com `erros=0` |
| 2: matriz e comparações | Não iniciada (pronta para iniciar) | todos os insumos da Fase 1 entregues |
| 3: achados e plano | Não iniciada | depende da Fase 2 |
| 4: entrega final | Não iniciada | depende da Fase 3 |

## Fase 1: concluída

| Item | Estado | Evidência |
|---|---|---|
| Cobertura de todos os arquivos rastreados | **Finalizado** | 5.679 incluídos (um por linha em 87 tabelas de grupo) + 826 excluídos (glob e motivo) = 6.505 = `git ls-files \| wc -l` |
| Leitura integral do núcleo | **Finalizado: 2.839 de 2.839 (100%)** | lidos inteiros, código e testes, com papel lido, dono conferido na worktree e `## Notas da lane`: `acp-server` (47), `oauth` (54), `node-sdk` (86), `kap-server` (266, `-01`..`-06`), `core` (258, `-01`..`-03`), `apps/kimi-code` (682, `-01`..`-13`) e `agent-core-v2` (1.446, `-01`..`-28`) |
| Outros pacotes (Passo 3, 647 arquivos em 17 grupos) | **Finalizado** | 128 arquivos `lido` em 5 grupos de alto valor (`pi-tui-01`, `pi-tui-02`, `diversos`, `tree-sitter-bash`, `session-import`) e 519 `parcial: <motivo>` em 12 grupos (decisão grupo a grupo abaixo) |
| Superfícies de app (`apps/desktop`, `apps/vis`, `apps/vscode`, `packages/app-*`) | **Finalizado** | 2.193 arquivos `fora de escopo: superfície de app` (decisão 1) |
| Donos no nycode | **Finalizado e conferido** | 4.023 arquivos com dono e 1.656 `sem equivalente`; todo caminho citado existe na worktree (`check.py` `erros=0`) |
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
| `migration-legacy` | 65 | **parcial** | migração específica do `kimi-cli` Python (`~/.kimi` → `~/.kimi-code`), sem aplicabilidade ao nycode |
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
| `check.py <grupo>...` | conferência: cobertura, campos, vocabulário de status, núcleo `lido`, caminhos do nycode existem |
| `index.py` | regenera `inventario.md` a partir das tabelas |
| `BRIEF.md` | brief de uma lane de leitura (um ou mais grupos por lane) |
| `acp_roles.py` | exemplo de grupo escrito a partir da leitura (o `acp-server`) |

## O que a Fase 2 precisa

1. Fase 1 concluída (`check.py` com `erros=0`, 2.967 arquivos `lido`, todos os 56 grupos lidos com `## Notas da lane`).
2. A lista "O que é só do Kimi Code" em [arquitetura.md](arquitetura.md) e as notas das lanes como insumo das 24 áreas da `matriz.md` e de `comparacoes/<area>.md`.
3. Cruzamento com `docs/audits/opencode-vs-nycode/`, `ohmypi-vs-nycode/` e `codex-vs-nycode/` na `origin/main`.
4. Pesquisa web (Perplexity mais um provedor independente) sobre docs oficiais, changelog e os modelos Kimi.

## Decisões registradas

1. **Escopo de leitura**: só o núcleo do agente exige leitura integral (2.839 arquivos, 100% lidos). `apps/desktop`, `apps/vis`, `apps/vscode` e os `packages/app-*` entram com papel e mapeamento, sem leitura linha a linha.
2. **kimi-cli não é alvo de porte**: Apache-2.0 e arquivado, serve só para explicar o que a reescrita abandonou.
3. **`packages/pi-tui` é fork do pi**: 46 dos 48 arquivos de `src/` têm o mesmo nome no `packages/tui` do nycode (11 idênticos), 6 de 18 em `src/components/` são idênticos e `native/*` (8 arquivos) só difere no branding; divergências bilaterais registradas em `inventario/pi-tui-01.md` e `pi-tui-02.md`.
4. **Nada foi executado do alvo**: nenhum `pnpm install`, teste, build ou script.
5. **Nenhum código do nycode foi tocado**: o diff desta auditoria fica em `docs/audits/kimicode-vs-nycode/`.
6. **Código** = `.ts/.tsx/.vue/.mjs/.js/.cjs/.mts/.c/.h/.mm/.swift/.sh/.nsh`. Dentro do código só saem os 2 manifestos com cabeçalho "do not edit by hand". Fixtures em `.ts`/`.mjs` são código de teste e ficam.
7. **Passo 3 (`outro`)**: lidos na íntegra os 5 grupos de alto valor para a Fase 2 (128 arquivos); os 12 restantes (519 arquivos) permanecem `parcial: <motivo>` justificados grupo a grupo.

## Verificação executada (2026-11-30)

- `git ls-files | wc -l` no clone = 6.505; o manifesto inclui 5.679 e exclui 826.
- `python3 /tmp/kinv/check.py` em todos os 87 grupos: `erros=0 linhas=5679 stats={'lido': 2967, 'parcial': 519, 'fora de escopo': 2193}`.
- `python3 /tmp/kinv/index.py`: regenerou `inventario.md` com 4.023 arquivos com dono e 1.656 `sem equivalente`.
- Todo caminho do nycode citado nas tabelas existe na worktree (conferido pelo `check.py`).
- `presente-de-grego` no clone do kimi-cli: 2 achados `HIGH` `remote-exec` em `scripts/install.sh:6` e `:11` (instalador do uv para usuário final, não executado).
- `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` em todos os arquivos desta auditoria (0 erros).
