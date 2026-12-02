# Plano de implementação (2026-12-01)

Sai do backlog do [README](README.md), depois da [pesquisa web](fontes-web.md) e da [medição nas sessões reais](medicao.md). O grafo de unidades está em [unidades.json](unidades.json), conferido com `unit_graph.py check` (sem erros).

## Decisão por item do backlog

| # | Item | Pesquisa web | Medição local | Decisão |
|:-|:-|:-|:-|:-|
| 1 | Ligar `loopGuard` | Sustenta em parte; sem medida de economia | Laço real custa 0,06% | **Não ligar.** Vira a unidade A, que ataca o que pesa de fato: `run wait` repetido (0,72%) |
| 2 | Esforço adaptativo | Sustenta subir após falha verificada | O replay nos traces guardados mostra que o gatilho não dispara em quem falha: 1 de 118 execuções reprovadas (N = 1), 0 com N ≥ 2; dispara em 19,6% das difíceis que já passam | **Não fazer.** A unidade C foi escrita e ficou fora do PR; ver `medicao.md`, "Escalada de esforço" |
| 3 | Ligar `editMissHint` | Sem medida do efeito | 1,04% de erro, US$ 0,20 evitável | **Não ligar** (abaixo do critério de 2%) |
| 4 | Métricas de recuperação no bench | Nenhum método domina; grep do agente é a base | — | **Não fazer agora.** Nenhuma decisão pendente depende delas, e os bytes por ferramenta já estão na auditoria de economia |
| 5 | Aviso de troca de modelo | Sustenta; o Claude Code faz | 2,1% do custo | **Implementar** (unidade B) |
| 6 | Subagentes de leitura | Só compensa com modelo pequeno e saída grande | 3,9% do custo de subagentes | **Não fazer** (abaixo do critério de 30%) |
| 7 | Regras após compactação | Sustenta | — | **Já existe.** Regras da raiz ficam no prompt de sistema; as de caminho rearmam em `session_compact` (`extensions/claude-rules/index.ts`). Falta só o teste que trava isso (unidade D) |
| 8 | Prefixo no `/resume` | Sustenta | — | **Já existe e já tem teste**: `test/system-prompt-updates.test.ts` ("declares the prompt and tools once and reuses them across resume", "keeps tool declarations stable across a session JSON round-trip"). Nada a fazer |
| 9 | Proteção de testes | Sustenta o fenômeno | 0 adulterações em 372 execuções | **Não fazer** |
| 10 | Cascata de modelos | Por passo: economia negativa | — | **Não fazer** |

A edição por âncora de hash existe como extensão opcional (`extensions/hashline-edit`, `NYCODE_EDIT_MODE=hashline`), e o README já registra isso. A decisão de não ligar continua.

## Unidades

| Id | O que faz | Arquivos | Agente | Depois de | Risco |
|:-|:-|:-|:-|:-:|:-:|
| S | Declara a chave nova, desligada | `core/settings-defaults.ts`, `core/settings-nycode.ts`, `core/settings-nycode-schema.ts`, `schemas/settings.schema.json`, `docs/settings.md`, `docs/environment-variables.md`, `test/harness/core/settings-keys.test.ts` | swarm-worker | — | baixo |
| B | Aviso de troca de modelo com cache quente | `core/cache-stats.ts`, `modes/interactive/mode-actions/selectors.ts`, `test/cache-stats.test.ts` | swarm-worker | — | baixo |
| D | Teste do rearme das regras de caminho | `test/harness/claude-rules/rearm-after-compaction.test.ts` | test-author | — | baixo |
| A | `run wait` que expira passa a aguardar o run | `extensions/run/tool.ts`, `extensions/bash-main-guard/index.ts`, `test/harness/run/wait-handoff.test.ts` | swarm-worker | S | médio |

Os caminhos de código são relativos a `packages/coding-agent/src/` e os de teste a `packages/coding-agent/`. A tabela traz os arquivos do plano; os que a execução acrescentou estão em "Estado", e `unidades.json` traz o conjunto final.

- **Onda 1** (paralela): S, B, D.
- **Onda 2** (a partir do commit de S): A.
- **Integração**: `lane-integrator` junta S, B, D e A em `docs/engenharia-harness-sota`.
- **Sessão principal, no fim**: `docs/ADR.md`, `packages/coding-agent/CHANGELOG.md` e este diretório.

Cada lane tem a própria worktree e a própria branch (`hs/<id>`).

## Contratos fixados

### S: chaves

| Chave | Variável | Tipo | Padrão |
|:-|:-|:-|:-|
| `experimental.runWaitHandoff` | `NYCODE_EXP_RUN_WAIT_HANDOFF` | booleano | `false` |

### A: `run wait`

- Vale só na sessão principal interativa (a mesma condição que `bash-main-guard` usa para encurtar a espera) e só com a chave ligada.
- Quando a espera expira e o run continua rodando: o run passa a ser aguardado (`setAwaited`) e a resposta diz que o término abre um turno e que não é para repetir `run wait`.
- Fora disso, a saída e o estado do run não mudam.
- Só arma runs de shell. Num registro de agente a marca de aguardado não é o que abre o turno, então a resposta fica como hoje.
- Limites herdados de `await: true`: um run parado pelo teto de log não abre turno, e depois de 8 despertares seguidos sem entrada do usuário o aviso chega sem abrir turno.
- O bench não mede isto: ele roda sem interface, onde a espera não é encurtada. A prova vem das sessões reais, repetindo a medição de `medicao.md` depois de ligar a chave.

### B: aviso de troca de modelo

- Função pura em `core/cache-stats.ts`: devolve os tokens de prompt que o próximo pedido relê sem cache, ou nada.
- O estado vem do `scan()` que o arquivo já usa para medir falhas de cache: compactação, resumo de ramo e edição de contexto zeram o estado; mensagem com uso zero é ignorada; o aquecedor de cache conta como pedido.
- Devolve nada quando: o último pedido é do mesmo modelo, o cache já expirou (5 min), o provedor nunca informou cache ou o valor está abaixo do piso de ruído.
- O texto entra na linha de status que a troca já mostra, nos três caminhos: `/model`, o seletor e Ctrl+P. Exemplo: `Model: claude-x · ~182k tokens uncached on the next request`. Não há confirmação nem tela nova.
- Sem chave de configuração: é só informação e não muda o que o agente faz.
- Limite: com retenção de 1 h no provedor o cache pode estar quente depois dos 5 min, e aí o aviso não aparece.

## Validação

1. `gate-runner` na head integrada: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (depois do commit).
2. `doces-ou-travessuras` no diff, depois `pr-review` e `code-reviewer`. `tui-design-reviewer` para a unidade B.
3. Bench: A e B só existem na sessão interativa, que o bench não exercita; D é só teste. Nenhuma rodada de A/B a pagar. Um PR com A e B passa pelo `bench-pr` mesmo assim, porque o diff toca arquivos funcionais; um PR só com registros e teste não gasta rodada, mas precisa do status `bench-pr` em `success` como qualquer outro. A prova de A e B é repetir a medição de `medicao.md` nas sessões reais depois de ligar a chave.

## Unidade retirada depois do plano

A unidade C (subir o esforço para `high` depois de N checagens falhas, chave `harness.effortSandwich.escalateAfter`) estava na onda 2. Ela foi implementada e testada, e saiu antes da integração: o replay nos traces guardados mostrou que o gatilho quase nunca dispara nas execuções que falham. A chave foi removida da unidade S. O código fica no commit local `c74dd13c2` (branch `hs/c`), fora do PR.

## Revisão antes do gate

Esta seção e a seguinte ("Gate único", com a cobertura) tratam da head integrada da branch `docs/engenharia-harness-sota`, que tem S, A, B e D. Não é a head do PR de registros, que só leva D.

Duas revisões somente leitura sobre o diff integrado (`code-reviewer` e `tui-design-reviewer`, que renderizou a TUI em tmux a 80 e 48 colunas sem chamar provedor). Todos os achados foram aceitos e corrigidos em `811e1bb95` e `5c5972780`.

| Achado | Onde | Correção |
|:-|:-|:-|
| `run` importava a extensão irmã `bash-main-guard`; a regra de fronteiras reprovava | `extensions/run/tool.ts` | `isMainInteractive` foi para `extensions/_shared/ui/main-session.ts` |
| Depois de uma compactação o aviso mostrava tokens que o próximo pedido nem envia | `core/cache-stats.ts` | a função usa o `scan()` do arquivo |
| Última resposta com uso zero (429, abort) suprimia o aviso | `core/cache-stats.ts` | idem |
| O aviso quebrava em duas linhas a 80 colunas | `mode-actions/selectors.ts` | sufixo de 74 para 44 colunas |
| Ctrl+P trocava de modelo sem aviso | `mode-actions/lifecycle.ts` | mesmo sufixo em `Switched to ...` |
| O teste da unidade A não exercitava o ouvinte que abre o turno | `test/harness/run/wait-handoff.test.ts` | dois casos com a extensão real: `triggerTurn: true` com a chave, nenhum turno sem ela |
| Num registro de agente a promessa de "novo turno" não tinha mecanismo por trás | `extensions/run/tool.ts` | arma só `kind === "shell"` |

Um valor esperado de teste mudou, pela mudança de contrato acima: `modelSwitchCacheLoss` com uma única entrada do aquecedor de cache devolvia nada e passou a devolver os tokens dela (100.000), porque o aquecedor conta como pedido. A asserção da branch vazia ficou igual.

Limite que ficou: `Default model: <provedor>/<id>` e `Switched to <nome> (thinking: ...)` com nomes longos ainda passam de 80 colunas e quebram em duas linhas.

## Gate único

Rodado pelo `gate-runner` em `e8c1e8a54`, com a `main` de `0b9b9de33` incorporada à branch, e os checks em série.

| Check | Resultado |
|:-|:-|
| build | passou |
| `npm run check` | passou, sem arquivo alterado |
| `./test.sh` | passou, nenhuma falha |
| `scripts/ci/local.sh` | falhou no passo `residuo` do `ci-static`; `ci-security` e `instruction-budget` passaram |

O `residuo` acusou 16 linhas dos registros de pesquisa. Correção em `a73895eca`:

- Duas exceções em `residuo-allow.txt`, com regex estreita, como nas outras auditorias: o nome do agente externo nas citações (classe `terceiros`) e os nomes literais do braço guardado do bench e do arquivo de trace (classe `produto-externo`).
- Quatro trechos de prosa própria foram reescritos em vez de liberados: um nome de produto em minúscula, o nome aposentado do harness num caminho e duas frases que afirmavam a origem do nycode.

`scripts/ci/local.sh` rerodado em `a73895eca`: os três gates passaram (138 s). `npm run check` e `./test.sh` não foram rerodados, porque entre as duas heads só mudaram dois registros de pesquisa e a lista de exceções, que nenhum dos dois lê.

Cobertura do diff TypeScript: o gate estático só mede Python. Medida à parte, com os testes focados e `diff-cover` contra a `main`, deu 89% (17 de 19 linhas). Ficaram sem teste as duas chamadas `showStatus` de `/model` e do seletor em `mode-actions/selectors.ts`; o helper que monta o sufixo e o caminho do Ctrl+P estão cobertos.

## Entrega

O critério de entrega pedia ganho medido com acerto igual ou maior, e mandava reverter ou manter desligado o que não tivesse ganho.

| Unidade | Ganho medido depois da mudança | Situação |
|:-|:-|:-|
| A | não; só o desperdício que ela ataca foi medido (US$ 32,41 em 30 dias, 0,72%) | desligada por padrão |
| B | não; o aviso só informa | ligada, sem chave; altera texto da TUI, o que depende de pedido explícito do dono |
| D | não se aplica, é só teste | sem efeito em execução |

Um PR com tudo gastaria uma rodada de `bench-pr` que, com A desligada, só pode dar empate de custo. Havia três caminhos:

1. Abrir o PR com tudo, aceitando que o ganho de A só se mede depois, nas sessões reais com a chave ligada.
2. Abrir um PR só com os registros desta pasta e o teste da unidade D, que não é funcional e não gasta rodada; A e B ficam na branch.
3. Medir A antes de qualquer PR.

**Decisão do dono (2026-12-02): caminho 2.**

- Vão para a `main`: esta pasta, o teste da unidade D, o ADR-0018 e as duas exceções de `scripts/ci/lint/residuo/residuo-allow.txt`. Nada disso muda o comportamento do agente.
- Ficam fora da `main`, na branch `docs/engenharia-harness-sota`: as unidades S, A e B, com seus testes, a documentação da chave e as linhas do CHANGELOG. Em 2026-12-02 essa branch e os commits citados em "Estado" só existem na máquina do dono; não foram publicados no remoto.
- A entra com ganho medido, pelo protocolo abaixo.
- B entra só a pedido explícito do dono, porque altera texto da TUI.
- O PR de registros tem gate próprio na head dele: o `git-deliver` só faz o push depois de `npm run check`, `./test.sh` e `scripts/ci/local.sh` passarem.

### Como medir a unidade A

A contagem de "Laços" de `medicao.md` não serve de prova como está. Ela só soma as mensagens que repetem a mesma chamada: com a chave ligada o modelo para de repetir e o número cai por construção, enquanto o turno aberto pelo aviso, que também relê o contexto, fica de fora.

- **Unidade de comparação:** cada `run wait` que expira numa sessão interativa, usando o nycode daquela branch. Com `NYCODE_EXP_RUN_WAIT_HANDOFF=1` a resposta da ferramenta traz "você será avisado quando terminar"; é esse texto que separa os dois grupos no log da sessão.
- **Custo de espera:** a soma do custo das mensagens do assistente que só existem por causa da espera, da expiração até o resultado do run chegar ao modelo. Sem a chave, são as mensagens que só chamam `run wait` de novo para o mesmo run, inclusive a que recebe o resultado. Com a chave, são essas (se houver) mais a primeira mensagem do turno aberto pelo aviso de término.
- **Comparação:** custo de espera médio por expiração, sem a chave contra com a chave, entre sessões do mesmo modelo.
- **Amostra e limiar:** pelo menos 30 expirações de cada lado. A entra se a probabilidade de o custo ser menor com a chave for de 0,80 ou mais (bootstrap), a mesma regra de decisão do bench.
- **Acerto:** sessão real não tem gabarito. O controle é de dano: nenhum run armado pode terminar sem que o turno seguinte receba o aviso.

## Estado

| Unidade | Estado | Onde está | Commit |
|:-|:-|:-|:-|
| S | feita | branch `docs/engenharia-harness-sota`, fora da `main` | `ce618b35b`, `306e73e0e` (remove `escalateAfter`) |
| B | feita | branch `docs/engenharia-harness-sota`, fora da `main` | `c1ec1a818`, `5c5972780` (revisão) |
| D | feita | PR de registros, para a `main` | `59e1d4a64` |
| A | feita | branch `docs/engenharia-harness-sota`, fora da `main` | `05a54b295`, `60d80953c` (cartão do `run`), `811e1bb95` (revisão) |
| C | retirada pela medição | branch `hs/c`, fora da `main` | `c74dd13c2` |

Os commits são das branches de trabalho; o PR de registros entra na `main` como um commit só.

Integração: `b80be0c75`, sobre a `main` em `59a5d9dca`, sem conflitos.

Arquivos acrescentados depois do plano:

- Unidade A: `extensions/ui-visual/tools/outras.ts` (o cartão do `run` lê a primeira linha da resposta, e o aviso novo fazia o cartão cair para texto cru), `extensions/_shared/ui/main-session.ts` e os testes dos dois.
- Unidade B: `modes/interactive/mode-actions/lifecycle.ts` (o caminho do Ctrl+P) e `test/interactive-mode-model-switch-notice.test.ts`.
