# STATUS: auditoria Kimi Code x nycode

O que está feito e o que falta, com evidência. Atualizado em 2026-11-29.

- Repositório: `marcioazam/nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit`,
  PR #461 (só documentação). A branch inclui o merge de `origin/main` (#459, `a58854f91`).
- Alvo: `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f173c5a838a1c1f8fa263b637a22486fa39`.
- Referência histórica: `~/source/kimi-cli-ref`, tag `1.52.0`, SHA `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82`. O clone
  da Fase 0 tinha sumido do disco e foi refeito em 2026-11-29 (mesmo SHA).

## Fases

| Fase | Estado | Evidência |
|---|---|---|
| 0: fonte, vetting, índice, censo | **Finalizada** | [README.md](README.md), Fase 0 e Censo |
| 1: inventário 100% | **Parcial** | [inventario.md](inventario.md), [arquitetura.md](arquitetura.md); detalhes abaixo |
| 2: matriz e comparações | Não iniciada | depende do fim da Fase 1 |
| 3: achados e plano | Não iniciada | depende da Fase 2 |
| 4: entrega final | Não iniciada | depende da Fase 3 |

## Fase 1: o que está pronto

| Item | Estado | Evidência |
|---|---|---|
| Cobertura de todos os arquivos rastreados | **Finalizado** | 5.679 incluídos (um por linha em 87 tabelas de grupo) + 826 excluídos (glob e motivo) = 6.505 = `git ls-files \| wc -l` |
| Papel de cada arquivo | **Finalizado, mecânico** | papel derivado dos `export`, dos títulos de `describe`/`it` e do nome dos componentes Vue; nos 47 arquivos do `acp-server`, papel escrito a partir da leitura |
| Dono no nycode | **Finalizado, por regra de diretório** | 4.738 arquivos com dono e 941 `sem equivalente`; cada caminho citado existe na worktree (o script de conferência checa) |
| Superfícies de app (`apps/desktop`, `apps/vis`, `apps/vscode`, `packages/app-*`) | **Finalizado** | 2.193 arquivos `fora de escopo: superfície de app` (decisão 1) |
| Leitura integral do núcleo | **Parcial: 711 de 2.839** | lidos inteiros: `packages/acp-server` (47), `packages/oauth` (54), `packages/node-sdk` (86), `packages/kap-server` (266, grupos `-01` a `-06`) e `packages/core` (258, grupos `-01` a `-03`), código e testes, com notas por grupo; os outros 2.128 arquivos do núcleo estão `parcial` |
| Outros pacotes (`pi-tui`, `minidb`, `klient`, `testkit`, `migration-legacy`, `session-import`, `tree-sitter-bash`, `product`, scripts, testes) | **Parcial** | 647 arquivos com papel mecânico e status `parcial` |
| `arquitetura.md` | **Finalizado** | camadas lado a lado com `arquivo:linha`, correção de 5 linhas do mapa rascunho e delta kimi-cli → kimi-code com evidência nos dois clones |
| Correção do censo | **Finalizado** | os arquivos `.ts/.tsx/.vue/.mjs/.js` são 5.636, não 5.638; mais 45 de outras extensões de código, menos 2 manifestos gerados |

## Fase 1: o que falta

1. **Ler por inteiro os 2.128 arquivos do núcleo que faltam**: `agent-core-v2` (1.448 arquivos) e `apps/kimi-code`
   (682). Em cada grupo
   lido, trocar o papel mecânico pelo papel escrito na leitura, refinar o dono quando a regra de diretório errar, marcar
   `lido` e acrescentar as "Notas da lane".
2. Decidir para cada grupo de "outros pacotes" se fica `parcial` com motivo (ex.: `minidb` sem equivalente e fora do
   caminho do agente) ou se é lido.
3. Os donos por regra de diretório são aproximados: um arquivo de mídia aponta para
   `packages/coding-agent/src/utils/image-process.ts` mesmo quando trata só de detectar o tipo de arquivo. A leitura do
   grupo corrige isso.

**Bloqueio observado em 2026-11-29:** as lanes de leitura (subagentes `swarm-worker`) falharam três vezes com a mensagem
do Devin `Your Windsurf version is out of date`, que com a identidade da CLI do Devin indica cota diária ou semanal
esgotada. A política de roteamento permite só `devin2/glm-5.3`, e as contas `devin` e `devin3` estavam ocupadas por
outras sessões. Sem workers, a sessão principal passou a ler o núcleo ela mesma, a pedido do dono em 2026-11-29. Cada
arquivo entra inteiro, sem linhas em branco e com os imports condensados numa linha (`dump.py`). O papel e o dono de cada
arquivo são gravados por `apply.py`. O custo é alto: cerca de 150 mil tokens de leitura por grupo de 14 mil linhas.

## Como continuar a Fase 1

As ferramentas estão em `~/.local/share/kimi-audit/` (fora do repo). Copie para `/tmp/kinv/` antes de usar, porque os
caminhos são fixos:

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

Uma lane recebe o `BRIEF.md` e seus grupos. Ela reescreve as linhas dos grupos com papel lido, dono conferido e `lido`,
e devolve `check.py <grupos>` com `erros=0`. Depois rode `index.py` e `check.py` sem argumentos. A Fase 1 termina quando
`check.py` imprimir `erros=0` (hoje imprime `erros=2128`, todos "núcleo não lido").

## O que a Fase 2 precisa

1. Fase 1 com o núcleo `lido` e as "Notas da lane" de cada grupo (insumo das 24 áreas).
2. A lista "O que é só do Kimi Code" em [arquitetura.md](arquitetura.md) e a nota de ACP em
   [inventario/acp-server.md](inventario/acp-server.md) viram as primeiras linhas da matriz.
3. Cruzamento com `docs/audits/opencode-vs-nycode/`, `ohmypi-vs-nycode/` e `codex-vs-nycode/` na `origin/main`.
4. Pesquisa web (Perplexity mais um provedor independente) sobre docs oficiais, changelog e os modelos Kimi.

## Decisões registradas

1. **Escopo de leitura**: só o núcleo do agente exige leitura integral. `apps/desktop`, `apps/vis`, `apps/vscode` e os
   `packages/app-*` entram com papel e mapeamento, sem leitura linha a linha.
2. **kimi-cli não é alvo de porte**: Apache-2.0 e arquivado, serve só para explicar o que a reescrita abandonou.
3. **`packages/pi-tui` é fork do pi**: 46 dos 48 arquivos de `src/` têm o mesmo nome no `packages/tui` do nycode, e 11
   são idênticos.
4. **Nada foi executado do alvo**: nenhum `pnpm install`, teste, build ou script.
5. **Nenhum código do nycode foi tocado**: o diff desta auditoria fica em `docs/audits/kimicode-vs-nycode/`.
6. **Código** = `.ts/.tsx/.vue/.mjs/.js/.cjs/.mts/.c/.h/.mm/.swift/.sh/.nsh`. Dentro do código só saem os 2 manifestos
   com cabeçalho "do not edit by hand". Fixtures em `.ts`/`.mjs` são código de teste e ficam.
7. **Status `parcial` mecânico**: preencher todas as linhas antes de ler deixa o inventário inteiro navegável já agora.
   O status diz a verdade: nada fora do `acp-server` aparece como `lido`.

## Verificação executada (2026-11-29)

- `git ls-files | wc -l` no clone = 6.505; o manifesto inclui 5.679 e exclui 826.
- `check.py` em todos os grupos: `erros=2128 linhas=5679 stats={'lido': 711, 'parcial': 2775, 'fora de escopo': 2193}`.
  Todos os erros são "núcleo não lido".
- `check.py acp-server`: `erros=0 linhas=47 stats={'lido': 47, ...}`.
- Todo caminho do nycode citado nas tabelas existe na worktree (conferido pelo `check.py`).
- `presente-de-grego` no clone novo do kimi-cli: 2 achados `HIGH` `remote-exec` em `scripts/install.sh:6` e `:11`
  (instalador do uv para usuário final, não executado).
- `markdownlint-cli2` com `scripts/ci/markdownlint.jsonc` nos arquivos desta auditoria (resultado no commit).
