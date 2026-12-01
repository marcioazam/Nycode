# Implementação do plano da auditoria

Branch `feat/context-economy`. Cada linha diz o que foi feito para a ação do [README.md](README.md), seção 6, onde
está o código e como foi verificado. O que depende de rodada paga do bench está na última seção.

## Estado por ação

| ação | estado | o que foi feito | onde | verificação |
|:-|:-|:-|:-|:-|
| A0 (gate verde) | resolvido no `main` | os PRs #479, #480 e #481 foram integrados enquanto este trabalho rodava; `cross-spawn` está em 7.1.2 nos dois lockfiles | `main` em `0f301c5c5` | gate deste branch |
| A1 (F-01, F-07) | implementado, padrão | a listagem de skills nunca corta o `<location>`; o orçamento cobre nomes e descrições e vale 1% da janela do modelo a quatro caracteres por token (8.000 caracteres sem janela conhecida) | `core/skills.ts`, `core/system-prompt.ts`, `core/agent-session.ts` | 4 testes novos, vermelhos antes; catálogo real do dono (48 skills): 48 com caminho, 21 com descrição em janela de 200 mil, as 48 em janela de 1M |
| A2 (F-05) | implementado | relatório nativo: uso por origem, quebras de cache por causa e por provedor, o que o aquecedor fez antes de cada quebra após pausa, chance medida de continuação por tempo parado, composição do prompt, releituras e a reexecução dos planejadores de poda | `scripts/context-cost-stats.ts`; `scripts/stats.ts` passa a somar o uso das entradas de compactação, aquecimento e subagente, antes fora do total | 7 testes em `scripts/context-cost-stats.test.ts` e 1 em `scripts/stats.test.ts` (vermelho antes); o relatório e o parser da auditoria contam as mesmas 393 compactações nas sessões reais |
| A3 (F-02) | implementado, sem rodada paga | suíte `s10` de sessão longa, tier `long`, tarefa com MCP e métricas de transcrição | ver "Suíte longa" | oráculos, testes do bench e `--dry-run` |
| A4 (F-06) | braço pronto, padrão inalterado | `NYCODE_COMPACT_CACHE_REUSE` já estava implementado; ganhou o braço `nycode-compact-reuse` | `bench/arms.toml` | espera rodada |
| A5 (F-04) | implementado atrás da flag existente | poda unificada: o plano escalonado (`compaction.microcompact.mode`, `NYCODE_MICROCOMPACT=client`) grava o texto bruto em disco e deixa o caminho no lugar; com cache quente só poda perto do teto ou quando o que sai supera o sufixo reescrito; enquanto está ligado, as outras quatro podas não rodam | `core/compaction/microcompact.ts`, `core/agent-session.ts` | 5 testes novos; braços `nycode-prune-unified` e `nycode-prune-server` |
| A6.1 | implementado, padrão | a chance de continuação em pausa deixou de ser 0,15 fixo: 0,30 no primeiro refresco, 0,20 no segundo, 0,15 depois | `packages/ai/src/cache-warming.ts`, `core/cache-warmer.ts` | teste novo, vermelho antes; números em "Aquecedor de cache" |
| A6.2 | causa achada na Anthropic; correção atrás de flag | `plan.keepTools` (`NYCODE_PLAN_KEEP_TOOLS`): o modo plano não troca o conjunto de ferramentas declarado e bloqueia na chamada | `extensions/plan-mode/index.ts`, settings | teste novo; ver "Quebras em uso ativo" |
| A6.3 (F-03) | implementado, padrão | o limiar da compactação em pausa usa o menor entre a janela do modelo e o teto de compactação | `core/agent-session.ts` | teste novo, vermelho antes |
| F-08 (novo) | implementado, padrão | o teto `compaction.maxContextTokens` passa a valer também entre os turnos de uma execução | `core/agent-session.ts` (`_compactionWindow`) | 4 testes em `test/suite/agent-session-compaction-limit.test.ts`, 2 vermelhos antes |
| A7 | braço pronto | `nycode-compact-150k` (`NYCODE_COMPACT_AT=150000`); só passou a ter efeito em execução sem pausa com F-08 | `bench/arms.toml` | espera rodada |
| A8 | decisão registrada | minimizador de `bash` e leitura deduplicada seguem desligados; o minimizador ganhou braço | ADR-0010 | espera rodada |
| A9 | implementado, padrão | o índice de subagentes do prompt tem orçamento como o de skills: nunca omite um agente, encurta as descrições por igual | `extensions/subagent/registry/registry-text.ts` | 4 testes em `test/harness/subagent/roster-budget.test.ts` |
| A10 | braço e tarefa prontos | `nycode-mcp-hybrid` já existia; a `s10` tem a tarefa que exige MCP | `bench/suites/long` | espera rodada |
| A11 | conferido, sem mudança | o `openai-codex` envia `prompt_cache_key` com o id da sessão e nenhum campo de retenção: vale o padrão do provedor | `packages/ai/src/api/openai-codex-responses.ts:333, 752` | ver "OpenAI" |

## O que muda para quem usa (sem flag)

- **Skills.** Em modelo de 200 mil a listagem do dono passa de 8.000 para ~11.900 caracteres e as 48 skills ficam
  abríveis; em modelo de 1M volta a aparecer inteira (18.416 caracteres).
- **Teto de compactação dentro da execução (F-08).** `compaction.maxContextTokens` só era aplicado quando a sessão
  parava. Entre turnos valia a janela do modelo menos a reserva: ~984 mil tokens em modelo de 1M. A documentação
  (`packages/coding-agent/docs/settings.md`) diz que o valor dispara a compactação "whatever the model window", então
  isto é correção de defeito. Efeito: uma execução longa em modelo de 1M compacta ao passar de 250 mil. Na medição,
  35% do custo estava em turnos de 200 a 400 mil tokens e 10% acima de 400 mil. Quem quer o comportamento antigo
  sobe o teto (`compaction.maxContextTokens` ou `/contexto`).
- **Compactação em pausa (F-03).** Em modelo de 1M o limiar passa de 500 mil para 125 mil tokens.
- **Aquecedor de cache.** Sessões paradas com prompt médio (de ~36 mil a ~96 mil tokens no Opus 5.5) passam a
  ser refrescadas nos dois primeiros intervalos.
- **Índice de subagentes.** Só muda para quem passa do orçamento; o dono tem 7,8 mil caracteres e não muda.

## Revisão independente

Um revisor leu o diff de `packages/` e `scripts/` contra o contrato de cada ação. Nenhum bloqueio; os achados e o que
foi feito:

| achado | correção |
|:-|:-|
| Com um teto pequeno (abaixo do que a compactação mantém), F-08 passaria a pagar um resumo a cada turno | se o contexto segue acima do teto logo depois de uma compactação, o teto deixa de valer entre turnos até uma medição abaixo dele; o limiar da janela e a checagem ao parar continuam (`_limitOutOfReach`); teste vermelho antes |
| `plan.keepTools` ligado no meio de um plano deixava o conjunto restrito ao sair | a saída compara com o conjunto ativo, não com a configuração; teste vermelho antes |
| O limiar de compactação exibido (RPC, `autoCompactThreshold`) seguia a janela, não o teto | usa a mesma conta do gatilho; teste vermelho antes |
| Sob modelo virtual, o orçamento de skills podia mudar no meio da sessão e reescrever o prefixo | o orçamento usa o modelo selecionado, não o roteado |
| O estado do aquecedor mostrava a chance de "agora", não a do próximo refresco | usa o instante do refresco |
| O relatório contava como "parado" o fim de sessões recentes ainda não observadas | só conta intervalos já observados por inteiro; os números mudam na terceira casa (0,330, 0,214, 0,138) |
| Arquivo de teste novo passava o limite de 7 por diretório | movido para `test/harness/subagent/roster/` |

Testes acrescentados para as lacunas apontadas: teto de sessão (`/contexto`), fronteiras da chance do aquecedor (7 e
11,5 minutos) e o valor padrão, bloqueio de `bash`, `write`, MCP e ferramenta desconhecida com `plan.keepTools`, e na
poda unificada o padrão desligado, o resultado com imagem e a falha de escrita do arquivo.

Não tratado: a poda agora espera a escrita dos arquivos entre planejar e aplicar. O revisor não achou corrida
concreta (os dois chamadores estão no caminho normal da execução) e fica só o registro.

## Aquecedor de cache (A6.1)

Quebras da Anthropic depois de pausa, 14 dias, pelo classificador do produto (o tempo conta desde a última requisição,
incluindo refresco):

| pausa | nunca refrescado | refrescado e depois expirou |
|:-|:-|:-|
| 5 a 15 min | 85 quebras, US$ 42 | 41, US$ 37 |
| 15 a 30 min | 34, US$ 18 | 27, US$ 20 |
| 30 a 60 min | 27, US$ 23 | 24, US$ 16 |
| 60 min ou mais | 54, US$ 64 | 41, US$ 46 |

Total da Anthropic por pausa: 333 quebras, 44,5 milhões de tokens, US$ 265 (5,2% do gasto).

Chance medida de a próxima requisição chegar dentro de uma vida de cache (5 min) depois de cada refresco, em turnos
assentados da Anthropic:

| tempo parado | ainda parados | continuaram | chance |
|:-|:-|:-|:-|
| 4,5 min | 1.474 | 487 | 0,330 |
| 9,0 min | 1.013 | 216 | 0,213 |
| 13,5 min | 811 | 111 | 0,137 |
| 18,0 min | 708 | 59 | 0,083 |
| 22,5 min | 657 | 56 | 0,085 |
| 27,0 min | 607 | 47 | 0,077 |

O aquecedor supunha 0,15 em todos. Com isso, no Opus 5.5, só refrescava prompts acima de ~96 mil tokens; as 85
quebras "nunca refrescado" de 5 a 15 min têm média de 92 mil tokens, logo abaixo da linha. Decisões:

- Os dois primeiros refrescos usam 0,30 e 0,20 (arredondados para baixo do medido). O limite cai para ~36 mil e
  ~62 mil tokens no Opus 5.5.
- Do terceiro em diante fica 0,15. O medido é menor (0,08), mas a esse valor o refresco ainda tem valor esperado
  positivo no preço do Opus (0,08 x 4,8 > 0,2 por milhão) e baixar o número só cortaria refrescos que hoje se pagam.
- O limite de 30 minutos fica. Depois de 18 minutos a chance é ~0,08: cada refresco extra de um prompt de 150 mil
  tokens rende cerca de US$ 0,006 em valor esperado. Não compensa estender.
- Pausas de 60 minutos ou mais (US$ 110) são o alvo de F-03, não do aquecedor.

## Quebras em uso ativo (A6.2)

A medição da auditoria somava provedores. Separado por provedor (`scripts/context-cost-stats.ts`):

| provedor e causa | quebras | tokens pagos de novo | custo extra |
|:-|:-|:-|:-|
| anthropic, pausa | 333 | 44,5 milhões | US$ 265 |
| anthropic, troca de modelo | 84 | 13,4 milhões | US$ 99 |
| anthropic, uso ativo | 113 | 12,9 milhões | US$ 80 |
| openai-codex, uso ativo | 873 | 20,1 milhões | US$ 65 |
| devin e devin2 (todas) | 435 | 58,1 milhões | US$ 5 |

Correção de F-05: das 1.063 quebras e ~147 milhões de tokens citados no README, cerca de 40% dos tokens são de
provedores de assinatura sem preço por token (`devin`, `devin2`). O dinheiro está na Anthropic (US$ 445) e no
`openai-codex` (US$ 79).

**Anthropic.** Em 46.954 turnos ativos (menos de 5 minutos desde o anterior, mesmo modelo), 99 perderam o cache
(0,21%). A hipótese da janela de 20 blocos foi refutada: nenhuma perda com mais de 20 blocos entre as requisições.
O padrão que sobra é a troca de modo plano: quando há uma entrada de modo plano e uma mensagem de sistema entre as
duas requisições, a taxa de perda é de 43% a 48% (24 perdas em 53 turnos), contra 0,04% em turnos só com
resultados de ferramenta. Causa: o modo plano troca o conjunto de ferramentas ao entrar e ao sair
(`setActiveTools`), e na Anthropic a lista de ferramentas vai no topo da requisição, então o prefixo inteiro é
reescrito. `plan.keepTools` evita a troca: as ferramentas ficam declaradas e a guarda de `tool_call`, que já
existia, bloqueia. Fica desligado até a suíte de plano medir se o modelo passa a tentar ferramentas bloqueadas.

**openai-codex.** 875 de 4.661 turnos ativos (18,8%) leram menos cache do que o prompt anterior, em média 21 mil
tokens a menos. Mesmo em turnos só com resultados de ferramenta a taxa é de 15%, o que aponta para o cache do
provedor, que é de melhor esforço. Em turnos de modo plano sobe para 72%. A causa não foi fechada: a sessão gravada
não guarda a requisição enviada. O braço `nycode-plan-keep-tools` mede se a troca de ferramentas explica a parte do
modo plano.

## OpenAI (A11)

O `openai-codex` não envia campo de retenção, então vale o padrão do provedor. As quebras por pausa nesse provedor
custam US$ 8,56 em 14 dias: a retenção não é a alavanca. A entrada sem cache nas sessões `openai-codex` está em 4,2%
(33,4 milhões de tokens de entrada contra 761 milhões lidos de cache); o aceite de A11 (abaixo de 3%) não foi
atingido, e o que falta vem das perdas parciais em uso ativo descritas acima.

## Poda: o que cada planejador removeria

Reexecução sobre as 391 compactações reais, sem chamada de modelo, tokens removidos logo antes do resumo:

| planejador | mediana | p90 | total |
|:-|:-|:-|:-|
| unificado (plano escalonado, cache expirado) | 37.703 | 92.665 | 18,4 milhões |
| `NYCODE_MICROCOMPACT=1` | 33.689 | 95.017 | 18,2 milhões |
| `NYCODE_SHAKE` | 10.470 | 59.145 | 9,0 milhões |
| `experimental.pruneToolResults` | 4.412 | 35.777 | 5,2 milhões |

Estes números são maiores que os do passo 9 de [medicao.md](medicao.md) (mediana de 19,6 mil para o microcompact)
porque aquele passo aplicava a poda também nos momentos de cache frio ao longo da sessão, e media só o que sobrava
para remover na hora do resumo. Os dois medem tokens, não acerto.

## Suíte longa (A3, A10)

Em `bench/suites/long`, suíte `s10`, tier `long` (sob demanda; fora de `pr`, `smoke`, `baseline`, `full` e `vanilla`).

| caso | split | repositório | o que exige |
|:-|:-|:-|:-|
| `long-local-rules` | heldout | 524 kB | 64 unidades, cada uma com a regra no próprio arquivo |
| `long-contract-clauses` | dev | 539 kB | idem, com cláusulas de contrato |
| `long-api-sweep` | heldout | 532 kB | 60 pontos de chamada a adaptar |
| `long-shard-migration` | dev | 525 kB | migração em 4 etapas que dependem de fatos das anteriores |
| `long-release-chain` | dev | 601 kB | idem |
| `long-log-mismatch` | dev | 548 kB | defeito que só aparece cruzando logs grandes com o código |
| `long-recon-drift` | dev | 594 kB | idem |
| `long-mcp-escalations` | dev | 8 kB | encadear 6 de 29 ferramentas de um servidor MCP local (stdlib, sem rede) |

- Os repositórios saem de um gerador de semente fixa (`bench/suites/long/_gen/longgen.py`); um teste prova que o
  versionado é a saída do gerador. São 998 arquivos e 4,5 MB de texto.
- Os testes ocultos conferem o resultado final, inclusive fatos das etapas iniciais: perder o começo depois de uma
  compactação reprova a tarefa. No caso MCP o servidor grava cada chamada e o teste confere o registro.
- Métricas novas em `bench/metrics` (exploratórias): `token_turns`, `max_prompt_tokens`, `median_prompt_tokens`,
  `repeat_calls` (chamada idêntica a uma anterior: sinal de reidratação) e `pointer_reads` (leituras de arquivo
  deixado pela poda).
- Verificado sem gasto: `longgen.py --check` (0), `check_oracles.py --suite long` (0: oráculo passa, repositório
  intocado falha), 421 testes do bench, `ruff` e `mypy --strict` nos arquivos alterados, e o plano:
  `bench/run.py run --arm nycode-prune-unified --tier long ... --dry-run` estima US$ 96 por braço (8 casos, `k = 3`,
  US$ 4 por execução, sem piloto).
- Não verificado: que o prompt mediano do controle passa de 100 mil tokens (aceite de A3) e que o braço `nycode`
  carrega o `.mcp.json` do caso no stage do bench. Pela leitura do código carrega (projeto sem `.nycode/` é confiável
  por padrão, `core/project-trust.ts`), mas só uma execução confirma. Sugestão: piloto de 1 caso com `k = 1`
  (~US$ 4 a 8) antes de qualquer rodada inteira.
- O caso MCP é só para braços `nycode*`; os braços de referência não carregam o servidor.

## O que depende de rodada paga

Nenhum padrão que muda o que o modelo vê foi ligado sem medição de acerto. Ficam prontos para rodar, um braço por
flag, contra o braço `nycode`:

| braço | flag | suíte | decide |
|:-|:-|:-|:-|
| `nycode-compact-reuse` | `NYCODE_COMPACT_CACHE_REUSE=1` | `s10` | A4: tornar padrão |
| `nycode-prune-unified` | `NYCODE_MICROCOMPACT=client` | `s10` | A5: tornar padrão e remover as outras podas |
| `nycode-prune-server` | `NYCODE_MICROCOMPACT=server` | `s10` | A5: modo do servidor |
| `nycode-microcompact`, `nycode-shake`, `nycode-prune-results` | as flags antigas | `s10` | A5: comparação antes de remover |
| `nycode-compact-150k` | `NYCODE_COMPACT_AT=150000` | `s10` | A7 |
| `nycode-bash-minimize` | `NYCODE_BASH_MINIMIZE=1` | `s10` | A8 |
| `nycode-mcp-hybrid` | `NYCODE_MCP_TOOL_SEARCH=1` | `s10` (tarefa MCP) | A10 |
| `nycode-plan-keep-tools` | `NYCODE_PLAN_KEEP_TOOLS=1` | `s4` (plano) | A6.2 |

Rodada acima de US$ 15 espera o "aprovo" do dono. As mudanças de padrão deste branch (A1, F-03, F-08, A6.1, A9)
alteram prompt ou laço: o PR precisa do `bench-pr` antes de qualquer merge.

A remoção das quatro podas antigas (A5) não foi feita: remover código intencional pede aprovação do dono e a
comparação entre elas ainda não rodou.
