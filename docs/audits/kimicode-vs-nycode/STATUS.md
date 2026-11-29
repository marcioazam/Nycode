# STATUS — auditoria Kimi Code x nycode

Registro honesto do que está feito e do que falta. Atualizado em 2026-11-29.

- Repositório: `marcioazam/nycode`, worktree `~/source/nycode-audit-kimicode`, branch `docs/kimicode-vs-nycode-audit`.
- Base: `origin/main` `34ac275fc`. A branch está **igual** a `origin/main` (0 à frente, 0 atrás) e **não existe no
  remoto**: nada desta auditoria foi commitado ainda.
- Alvo: `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f173c5a838a1c1f8fa263b637a22486fa39`.
- Referência histórica: `~/source/kimi-cli-ref`, tag `1.52.0`, SHA `9ab1286b8fe4e6bcd116949a27ce5e0ac3389c82`.

## Finalizado

| Item | Estado | Evidência |
|---|---|---|
| Fase 0.1 clone raso do Kimi Code na tag estável | **Finalizado** | `~/source/kimi-code-ref`, `git describe` = `@moonshot-ai/kimi-code@2.8.1`, 1 commit (raso) |
| Fase 0.2 vetting do clone (`presente-de-grego`) | **Finalizado** | 3 achados `HIGH` de `npm-lifecycle-script`, todos lidos e aceitos (README.md, Fase 0); nenhum `curl\|sh`, nenhum comando remoto, nenhum caractere de largura zero |
| Fase 0.3 índice `codegraph` no clone | **Finalizado** | `.codegraph/codegraph.db` (543 MB, gitignored), `codegraph explore` utilizável |
| Fase 0.4 clone histórico do kimi-cli | **Finalizado** | `~/source/kimi-cli-ref`, tag `1.52.0`, Apache-2.0, arquivado a montante |
| Censo do alvo (contagem que fecha com `git ls-files`) | **Finalizado** | 6.505 rastreados, 5.638 de código, 1.761 de teste, 24 pacotes, 4 apps (README.md, Censo) |
| Mapa de camadas alvo → nycode | **Finalizado (rascunho)** | tabela no README.md; a Fase 1 confirma cada linha com `arquivo:linha` |
| README.md da auditoria | **Finalizado** | índice, SHAs, método, censo, licença |
| PROMPT-GOAL.md (continuação no Claude Code) | **Finalizado** | prompt de 4.000 caracteres |

## Pendente

Nenhuma das fases de análise foi iniciada. Nada de `inventario.md`, `matriz.md`, `comparacoes/`, `achados/`,
`plano-execucao.md`, `backlog.md`, `rejeitados.md` ou `fontes.md` existe.

| Fase | O que falta | Bloqueio |
|---|---|---|
| 1 — inventário 100% | mapear os 5.638 arquivos de código para dono no nycode, com status de leitura; núcleo do agente 100% "lido" | nada; é o próximo passo |
| 2 — matriz | 24 áreas mínimas com `arquivo:linha` dos dois lados | depende da Fase 1 |
| 3 — classificação A/B/C | por achado, com a regra da dúvida → B | depende da Fase 2 |
| 4 — documentação de execução | `achados/NN-*.md` com spec (arquivos, testes, eval, aceite, rollback), `plano-execucao.md`, `backlog.md`, `rejeitados.md`, `fontes.md` | depende da Fase 2 |
| Pesquisa web | docs oficiais do Kimi Code, changelog das últimas 20 releases da CLI, especificidades dos modelos Kimi (K2 e sucessores: tool calling, contexto, cache, thinking), benchmarks publicados | nada |
| Cruzamento com auditorias irmãs | `docs/audits/opencode-vs-nycode/`, `ohmypi-vs-nycode/`, `codex-vs-nycode/` na `origin/main` para não duplicar achados | depende da Fase 2 |
| Entrega | commit dos docs, push da branch, PR não funcional contra `main` | depende da Fase 4 |

## Decisões registradas

1. **Escopo de leitura**: só o núcleo do agente exige leitura integral. `apps/desktop` (731 arquivos), `apps/vis`,
   `apps/vscode` e os `packages/app-*` entram com papel e mapeamento, sem leitura linha a linha — o custo não paga o
   benefício para um harness de CLI.
2. **kimi-cli não é alvo de porte**: Apache-2.0 arquivado, serve só para explicar o que a reescrita abandonou.
3. **`packages/pi-tui` é fork do pi**: o ancestral comum existe só nessa camada; não há fase de "diff contra o
   ancestral" como nas auditorias de fork, só o mapa de camadas.
4. **Nada foi executado do alvo**: nenhum `pnpm install`, teste, build ou script. O índice `codegraph` é leitura.
5. **Nenhum código do nycode foi tocado**: `git status` só mostra `.husky/_/` (gerado, não commitar).

## Verificação executada

- `git status` na worktree: limpo exceto `.husky/_/` (gerado pelo hook do repo).
- `git rev-list --left-right --count origin/main...HEAD` = `0 0`.
- `git ls-remote --heads origin | grep -c kimi` = 0 (branch ainda não publicada).
- Contagens do alvo conferidas contra `git ls-files` do clone.
- `presente-de-grego` (scan read-only) no clone: 3 achados, todos triados.

## Pendências honestas

1. A auditoria está em 1 de 5 fases. O README descreve o plano, não resultados de comparação: **nenhum achado A/B/C
   existe ainda**.
2. O mapa de camadas do README é rascunho de leitura de diretórios, não de funções; a Fase 1 o confirma ou corrige.
3. Nenhuma pesquisa web foi feita: não há `fontes.md` e nenhum fato externo foi verificado.
4. Nenhuma medição de tokens foi feita.
5. A branch não tem commit nem PR; o prompt de continuação está em [PROMPT-GOAL.md](PROMPT-GOAL.md).
