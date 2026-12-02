# Plano de implementação (2026-12-01)

Sai do backlog do [README](README.md), depois da [pesquisa web](fontes-web.md) e da [medição nas sessões reais](medicao.md). O grafo de unidades está em [unidades.json](unidades.json), conferido com `unit_graph.py check` (sem erros).

## Decisão por item do backlog

| # | Item | Pesquisa web | Medição local | Decisão |
|:-|:-|:-|:-|:-|
| 1 | Ligar `loopGuard` | Sustenta em parte; sem medida de economia | Laço real custa 0,06% | **Não ligar.** Vira a unidade A, que ataca o que pesa de fato: `run wait` repetido (0,72%) |
| 2 | Esforço adaptativo | Sustenta subir após falha verificada | O sanduíche já foi medido em `docs/specs/0009`: ganha em tarefa difícil, reprova no custo em tarefa fácil | **Implementar a escalada após falha, desligada** (unidade C). Ela só gasta quando há falha, que é o que reprovou o sanduíche |
| 3 | Ligar `editMissHint` | Sem medida do efeito | 1,04% de erro, US$ 0,20 evitável | **Não ligar** (abaixo do critério de 2%) |
| 4 | Métricas de recuperação no bench | Nenhum método domina; grep do agente é a base | — | **Não fazer agora.** Nenhuma decisão pendente depende delas, e os bytes por ferramenta já estão na auditoria de economia |
| 5 | Aviso de troca de modelo | Sustenta; o Claude Code faz | 2,1% do custo | **Implementar** (unidade B) |
| 6 | Subagentes de leitura | Só compensa com modelo pequeno e saída grande | 3,9% do custo de subagentes | **Não fazer** (abaixo do critério de 30%) |
| 7 | Regras após compactação | Sustenta | — | **Já existe.** Regras da raiz ficam no prompt de sistema; as de caminho rearmam em `session_compact` (`extensions/claude-rules/index.ts`). Falta só o teste que trava isso (unidade D) |
| 8 | Prefixo no `/resume` | Sustenta | — | **Já existe e já tem teste**: `test/system-prompt-updates.test.ts` ("declares the prompt and tools once and reuses them across resume", "keeps tool declarations stable across a session JSON round-trip"). Nada a fazer |
| 9 | Proteção de testes | Sustenta o fenômeno | 0 adulterações em 372 execuções | **Não fazer** |
| 10 | Cascata de modelos | Por passo: economia negativa | — | **Não fazer** |

Correção ao README: a edição por âncora de hash não "falta". Ela existe como extensão opcional (`extensions/hashline-edit`, `NYCODE_EDIT_MODE=hashline`). A decisão de não ligar continua.

## Unidades

| Id | O que faz | Arquivos | Agente | Depois de | Risco |
|:-|:-|:-|:-|:-:|:-:|
| S | Declara as duas chaves novas, desligadas | `core/settings-defaults.ts`, `core/settings-nycode.ts`, `core/settings-nycode-schema.ts`, `schemas/settings.schema.json`, `docs/settings.md`, `docs/environment-variables.md`, `test/harness/core/settings-keys.test.ts` | swarm-worker | — | baixo |
| B | Aviso de troca de modelo com cache quente | `core/cache-stats.ts`, `modes/interactive/mode-actions/selectors.ts`, `test/cache-stats.test.ts` | swarm-worker | — | baixo |
| D | Teste do rearme das regras de caminho | `test/harness/claude-rules/rearm-after-compaction.test.ts` | test-author | — | baixo |
| A | `run wait` que expira passa a aguardar o run | `extensions/run/tool.ts`, `extensions/bash-main-guard/index.ts`, `test/harness/run/wait-handoff.test.ts` | swarm-worker | S | médio |
| C | Escalada de esforço após falha de checagem | `extensions/effort-sandwich/index.ts`, `test/harness/extensions/effort-sandwich/index.test.ts`, `docs/specs/0009-effort-sandwich.md` | swarm-worker | S | médio |

Os caminhos de código são relativos a `packages/coding-agent/src/` e os de teste a `packages/coding-agent/`.

- **Onda 1** (paralela): S, B, D.
- **Onda 2** (paralela, a partir do commit de S): A, C.
- **Integração**: `lane-integrator` junta B, D, A e C em `docs/engenharia-harness-sota`. S entra junto com A e C, que partem dela.
- **Sessão principal, no fim**: `docs/ADR.md`, `packages/coding-agent/CHANGELOG.md` e este diretório.

Cada lane tem a própria worktree e a própria branch (`hs/<id>`).

## Contratos fixados

### S: chaves

| Chave | Variável | Tipo | Padrão |
|:-|:-|:-|:-|
| `experimental.runWaitHandoff` | `NYCODE_EXP_RUN_WAIT_HANDOFF` | booleano | `false` |
| `harness.effortSandwich.escalateAfter` | `NYCODE_EFFORT_ESCALATE_AFTER` | inteiro ≥ 0 | `0` (desligado) |

### A: `run wait`

- Vale só na sessão principal interativa (a mesma condição que `bash-main-guard` usa para encurtar a espera) e só com a chave ligada.
- Quando a espera expira e o run continua rodando: o run passa a ser aguardado (`setAwaited`) e a resposta diz que o término abre um turno e que não é para repetir `run wait`.
- Fora disso, a saída e o estado do run não mudam.
- O bench não mede isto: ele roda sem interface, onde a espera não é encurtada. A prova vem das sessões reais, repetindo a medição de `medicao.md` depois de ligar a chave.

### C: escalada de esforço

- Vale só na sessão sem interface de topo, como o sanduíche.
- Checagem é um `bash` cujo comando `isCheckCommand` reconhece (o mesmo critério do `completion-gate`). Falha é o resultado com `isError`.
- Depois de N falhas seguidas, os turnos seguintes rodam em `high`. Uma checagem que passa zera a contagem e devolve o nível da sessão.
- Sessão que já está em `high` ou acima nunca muda.
- `escalateAfter` funciona com ou sem `effortSandwich.enabled`.
- Limite herdado: `comando | tail` devolve o status do `tail`, então a falha some (achado Q-01 da auditoria de qualidade).

### B: aviso de troca de modelo

- Função pura em `core/cache-stats.ts`: devolve os tokens de prompt que o próximo pedido relê sem cache, ou nada.
- Devolve nada quando: a última resposta é do mesmo modelo, o cache já expirou, o provedor não informou cache ou o valor está abaixo do piso de ruído.
- O texto entra na linha de status que a troca já mostra (`Model: ...`). Não há confirmação nem tela nova.
- Sem chave de configuração: é só informação e não muda o que o agente faz.

## Validação

1. `gate-runner` na head integrada: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (depois do commit).
2. `doces-ou-travessuras` no diff, depois `pr-review` e `code-reviewer`. `tui-design-reviewer` para a unidade B.
3. Bench:
   - A e B não têm o que medir no bench (só existem na sessão interativa).
   - C precisa de A/B em tarefas que o modelo erra. A suíte difícil `s8` satura em acerto com Sonnet 5.5; o precedente é a amostra de 13 tarefas do Terminal-Bench 2.0 usada em `docs/specs/0009`.

## Estado

| Unidade | Estado | Commit |
|:-|:-|:-|
| S | pendente | |
| B | pendente | |
| D | pendente | |
| A | pendente | |
| C | pendente | |
