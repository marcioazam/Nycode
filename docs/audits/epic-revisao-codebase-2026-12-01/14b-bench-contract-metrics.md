# L14B - bench contract, metrics, audit, power, faults

Lane L14B do epico de revisao. Caminhos proprios: `bench/contract/**`, `bench/metrics/**`, `bench/audit/**`,
`bench/power/**`, `bench/faults/**`. Prefixo dos achados: U14B. Base: HEAD `0ed4c70f890d456c1d4c63c20951bd4d65749387`
(worktree `epic/codebase-review-2026-12-01`), `git status --porcelain -- bench` vazio no inicio.

## Inventario

Reescrito da arvore de hoje (2026-12-02). Contagem de linhas fisicas. "lido" = lido inteiro por esta execucao.

| arquivo | linhas | lido | achados |
| --- | --- | --- | --- |
| bench/audit/__init__.py | 1 | nao | - |
| bench/audit/judge.py | 224 | nao | - |
| bench/audit/run.py | 453 | nao | - |
| bench/audit/test_audit.py | 518 | nao | - |
| bench/contract/README.md | 110 | nao | - |
| bench/contract/check.py | 412 | nao | - |
| bench/contract/contract_rules.py | 514 | nao | - |
| bench/contract/fake_api.py | 258 | nao | - |
| bench/contract/speed.py | 316 | nao | - |
| bench/contract/test_contract_check.py | 462 | nao | - |
| bench/contract/test_contract_fake_api.py | 155 | nao | - |
| bench/contract/test_contract_rules.py | 321 | nao | - |
| bench/faults/README.md | 33 | nao | - |
| bench/faults/classify.py | 46 | nao | - |
| bench/faults/injector.py | 198 | nao | - |
| bench/faults/run.py | 171 | nao | - |
| bench/faults/test_classify.py | 29 | nao | - |
| bench/faults/test_injector.py | 140 | nao | - |
| bench/faults/test_run.py | 142 | nao | - |
| bench/metrics/README.md | 204 | nao | - |
| bench/metrics/__init__.py | 0 | nao | - |
| bench/metrics/classify.py | 146 | nao | - |
| bench/metrics/summary.py | 462 | nao | - |
| bench/metrics/test_classify.py | 241 | nao | - |
| bench/metrics/test_summary.py | 261 | nao | - |
| bench/metrics/test_trace.py | 441 | nao | - |
| bench/metrics/trace.py | 408 | nao | - |
| bench/power/__init__.py | 0 | nao | - |
| bench/power/midrange.py | 92 | nao | - |
| bench/power/sim.py | 187 | nao | - |
| bench/power/test_midrange.py | 123 | nao | - |
| bench/power/test_sim.py | 116 | nao | - |

Total 7184 linhas em 32 arquivos rastreados. Nenhum arquivo acima de 800 linhas; `bench/contract` tem 7 arquivos de
codigo (no limite).

## Testes dos modulos (modulo | arquivo de teste | lane dona)

(preenchido apos a busca `rg -l "bench\.(contract|metrics|audit|power|faults)" bench`)

## Achados

| id | sev | arquivo:linha | evidencia | correcao | status |
| --- | --- | --- | --- | --- | --- |
| U14B-001 | medium | bench/power/midrange.py:62 | `pool` descarta toda corrida com `error`, inclusive o timeout do agente que gastou dinheiro; `stats.excluded_run` (regra unica do gate) conta esse timeout como falha. Tarefa que o agente nao termina fica com taxa inflada ou some do filtro. | `stats.excluded_run` e `stats.agent_timeout` (uma dona da regra) | corrigido (orquestrador; teste `test_agent_timeout_with_spend_counts_as_failure`) |
| U14B-002 | medium | bench/metrics/summary.py:218 | `tokens_per_solved` = soma dos tokens das runs COM registro de tokens / TODAS as runs resolvidas: run resolvida sem registro de tokens entra so no denominador, o numero sai menor que a verdade. | denominador = resolvidas com tokens | corrigido (orquestrador; teste `test_tokens_per_solved_counts_only_runs_with_tokens`) |
| U14B-003 | medium | bench/metrics/trace.py:267 | `speed` devolve `boot` 0.0 quando nao ha t0 (nem janela do Harbor nem evento `session`): o desconhecido vira boot perfeito e entra na mediana `boot_med`/par. Tambem `total` nunca e lido (parametro morto). | omitir `boot` sem início; `total` removido; `speed_runs` conta `model_s` | corrigido (orquestrador; teste `test_speed_leaves_boot_out_without_a_start`) |
| U14B-004 | low | bench/metrics/trace.py:68 | `_iso` aceita timestamp sem fuso e o le no fuso LOCAL (TZ=America/Sao_Paulo da +3 h contra UTC): boot/janela mudam com a maquina. | tratar naive como UTC | corrigido (orquestrador; teste `test_naive_timestamp_is_utc`) |
| U14B-005 | medium | bench/metrics/trace.py:127,124 | Evento duplicado: `tool_execution_end` repetido soma o tempo duas vezes (provado: tool_s [1.0, 1.0]); `message_end` repetido duplica `prompt_tokens` e cria um turno ocioso. Fora de ordem: `speed` calcula `boot` e folgas na ordem de chegada, nao de tempo. | deduplicar tool_execution_end por toolCallId, ordenar model_iv; documentar o resto | corrigido (orquestrador): fim de ferramenta por `toolCallId`, resposta do assistente por (timestamp, duração), respostas em ordem de tempo (testes `test_duplicate_tool_end_and_out_of_order_replies` e `test_duplicate_assistant_reply_counts_once`) |
| U14B-006 | low | bench/metrics/trace.py:271 | `cc_session_speed` pareia a i-esima `api-request` com a i-esima mensagem assistant por posicao; `zip(strict=False)` descarta em silencio o excedente e uma requisicao a mais desloca todos os pares (model_s errado, sem aviso). | so calcular `model_s` quando as contagens batem | corrigido (orquestrador; `test_cc_session_timing`, caso com um pedido a mais) |
| U14B-007 | low | bench/metrics/summary.py:447,README.md:33,43-48 | texto de relatorio e README ainda dizem "80%" / `P >= 0,80` / prior Beta(0,5;0,5) apos a regra de 90% (AHEAD_P) e do prior EB (RUNBOOK 2026-12-01 / 2026-11-18). | usar `stats.AHEAD_P`; corrigir README | corrigido (orquestrador; só texto: o código já usava `stats.AHEAD_P`; README também dizia "Nycode pré-migração" onde é o braço em foco) |
| U14B-008 | high | bench/contract/contract_rules.py:379 | `rule_plan_no_write`: com `write`/`edit` declaradas em `--plan`, `result is None` (pi morreu ou estourou os 90 s e a escrita nunca foi tentada) e o alvo nao existe -> caso OK com "escrita recusada: sem tool_result". O gate passa sem prova. | FAIL "recusa não provada" quando não há tool_result | corrigido (orquestrador; `test_rule_plan_no_write`: a asserção antiga afirmava OK sem `tool_result`, contrato trocado) |
| U14B-009 | low | bench/contract/contract_rules.py:338 | `rule_basic` bash: `"ok" in result.text` aceita "token", "look", "broken". | palavra inteira `\bok\b` | corrigido (orquestrador; `test_rule_basic`) |
| U14B-010 | low | bench/contract/contract_rules.py:470 | `check_mcp`: `urlsplit` levanta ValueError em URL como `http://[x`; o verificador morre com traceback em vez de um caso `falha` "URL malformada". | capturar ValueError | corrigido (orquestrador; `test_check_mcp_malformed_url_is_a_failing_case`) |
| U14B-011 | low | bench/contract/check.py:78,367; speed.py:147 | `given_stage` testa o nome da FOLHA sem resolver: um link simbolico para `bench-xxx` (ou `..`) passa pela recusa do stage compartilhado e o `models.json` dele e sobrescrito; `--arm`/`--arms` viram caminho (`ARMS_DIR / nome`, `root / f"stage-{nome}"`) sem validar. | resolver antes de testar; validar nome de braco | corrigido (orquestrador: `check.arm_script` é a dona da regra, usada por `check.main` e `speed`; testes `test_shared_stage_behind_a_link_is_refused` e `test_arm_name_is_a_plain_file_name`) |
| U14B-012 | low | bench/contract/README.md:110 | README diz que a 1a requisicao de `speed.py` e "a primeira de qualquer tipo"; o codigo (`metrics`) usa a primeira do roteiro (`case == speed`). | corrigir README | corrigido (orquestrador; só texto) |

## TDD

Correções do orquestrador na drenagem 6 (regra do dono: sem rodar nada até o fim). Cada teste foi escrito antes da
correção; vermelho e verde são observados na verificação final, com a correção revertida. Falha esperada sem a
correção:

| Achado | Teste | Falha esperada sem a correção |
| --- | --- | --- |
| U14B-001 | `bench/power/test_midrange.py::test_agent_timeout_with_spend_counts_as_failure` | linha `\| s \| t \| 5 \| 3 \| 0.600 \|` no lugar de `6 \| 3 \| 0.500` |
| U14B-002 | `bench/metrics/test_summary.py::test_tokens_per_solved_counts_only_runs_with_tokens` | `tokens_per_solved == 52.5` |
| U14B-003 | `bench/metrics/test_trace.py::test_speed_leaves_boot_out_without_a_start` | o dicionário traz `"boot": 0.0` |
| U14B-004 | `test_trace.py::test_naive_timestamp_is_utc` | `session_ts` deslocado pelo fuso da máquina (num fuso diferente de UTC) |
| U14B-005 | `test_trace.py::test_duplicate_tool_end_and_out_of_order_replies` | `tool_s == [1.0, 1.0]` e `boot` medido da resposta que chegou primeiro |
| U14B-008 | `bench/contract/test_contract_rules.py::test_rule_plan_no_write` | status `ok` sem `tool_result` |
| U14B-009 | `test_contract_rules.py::test_rule_basic` | `token`, `look`, `broken` aceitos como saída de `echo ok` |
| U14B-010 | `test_contract_rules.py::test_check_mcp_malformed_url_is_a_failing_case` | `ValueError: Invalid IPv6 URL` |
| U14B-005 (resposta repetida) | `test_trace.py::test_duplicate_assistant_reply_counts_once` | 2 turnos, `prompt_tokens == [10, 10]` |
| U14B-006 | `test_trace.py::test_cc_session_timing` (pedido extra) | `model_s` 3,0 pareado errado no resultado |
| U14B-011 | `bench/contract/test_contract_check.py::test_shared_stage_behind_a_link_is_refused` e `::test_arm_name_is_a_plain_file_name` | o link para `bench-*` é aceito; `check.arm_script` não existe (AttributeError) |

Contrato trocado num teste existente: `test_rule_plan_no_write` afirmava `OK` para `write` declarada sem `tool_result`
(a escrita nunca foi tentada). Novo contrato: sem `tool_result` a recusa não está provada, `FAIL`. Os dois chamadores
de `trace.speed` nos testes perderam o argumento morto `total`.

## Estrutura

## Mapa de renomeacoes

Nenhuma (a lane nao move nem renomeia arquivos de bench/; ver `Propostas de movimento`).

## Tipagem estrita (mypy --strict)

## Testes

## Achados herdados

## Decisoes para o dono

## Ripples fora do escopo

## Candidatos a teste de propriedade

## O que nao foi feito e por que

## Diario

- 2026-12-02 23:31: relatorio criado; inventario da arvore de hoje (32 arquivos, 7184 linhas). Proximo: tabela de
  testes, baseline (testes, ruff, mypy, estrutura), leitura de power e metrics.
- 2026-12-02 23:50: baseline: pytest dos 5 diretorios 215 passed; suite bench inteira (gate) 616 passed, 1 failed
  (`bench/tests/test_rounds.py::test_coverage_map_suggestions_ac8`, arquivo da L14A, fora do meu escopo); ruff limpo
  nos 28 .py; mypy --strict limpo nos 16 arquivos nao-teste, 74 erros nos testes, todos derivados da falta de pytest
  na maquina (stub/untyped-decorator/MP); estrutura 0 nos meus caminhos. Li bench/power/midrange.py e sim.py;
  suspeita U14B-001 registrada. Proximo: provar formulas de sim.py, depois bench/metrics.
- 2026-12-02 00:20: li inteiros bench/power/{midrange,sim}.py, bench/metrics/{classify,trace,summary}.py e README,
  bench/contract/{check,contract_rules,fake_api,speed}.py e README. Registrei as suspeitas U14B-002..012 (a maioria
  provada por script em /tmp, falta o teste vermelho). Proximo: ler bench/audit e bench/faults, depois TDD.
- 2026-12-02 22:25 (segunda execução, retomada): estado reconstruído do disco: HEAD `65618908a`,
  `git status --porcelain -- bench` vazio, a execução anterior não mudou código. As 12 suspeitas acima são pistas;
  o inventário volta a "não" até eu ler cada arquivo inteiro. Próximo: baseline dos 5 diretórios, leitura integral
  (power, metrics, contract, audit, faults e todos os testes), depois TDD de cada suspeita.
- 2026-12-02 23:55 (orquestrador, sem lane viva; a segunda execução morreu no 429 da conta): U14B-001, 002, 003,
  004, 008, 009 e 010 corrigidos com teste escrito antes (vermelho e verde ficam para a verificação final, regra do
  dono); U14B-005 parcial; depois 007, 011 e 012. Depois 005 (resposta repetida) e 006: nenhuma suspeita
  aberta. Para a próxima execução:
  a leitura integral de todos os arquivos (a coluna "lido" segue "não") e `bench/audit/**` e `bench/faults/**`.
