# Medição local (saída bruta dos scripts temporários, 2026-12-01)

Fonte: `~/.nycode/agent/sessions/*/*.jsonl` modificados nos últimos 14 dias. Somente leitura. Custo a preço de tabela (campo `usage.cost` gravado pelo Nycode); tokens de resultado de ferramenta estimados como caracteres/4. Uma quebra de cache é um turno cujo `cacheRead` ficou abaixo de 50% do prompt do turno anterior, sem compactação entre eles e com prompt anterior acima de 20 mil tokens. Token-turno: cada token contado uma vez por requisição que o carregou, até a compactação seguinte.

## Passo 2

```text
sessions=541 cacheRead=11,176,362,244 prompt=11,471,575,970

by model (turns | cost | share | mean prompt | cache hit | uncached input share):
  anthropic/claude-opus-5-5                 40008 $    2778   67%  195,942  98.3%   0.0%
  anthropic/claude-fable-5-2                 6346 $     882   21%  176,316  96.9%   0.0%
  openai-codex/gpt-6.2-sol                   2803 $     105    3%  159,997  94.7%   5.3%
  openai-codex/gpt-6.2-astra                  540 $      75    2%  125,077  91.4%   8.6%
  openai-codex/gpt-6.1-sol                   1450 $      60    1%  190,023  98.7%   1.3%
  anthropic/claude-opus-4-8                   288 $      56    1%  210,025  95.0%   0.0%
  anthropic/claude-sonnet-5-5                 956 $      30    1%  150,942  97.4%   0.0%
  anthropic/claude-opus-5                     202 $      28    1%  185,627  96.9%   0.0%

sessions by turn count (sessions | cost share): {'101-500': '71 | 32%', '<=10': '353 | 0%', '11-100': '82 | 6%', '>500': '35 | 62%'}

compactions=386 sessions_with_compaction=97 tokensBefore median=251150 min=183623 max=992031

cache breaks (turns where cacheRead < 50% of the previous prompt; rewritten tokens):
  idle_5-60min      453     67,853,611
  active<5min       359     39,121,999
  idle>=60min       138     21,341,551
  model_change      113     18,917,468

prompt composition as token-turns (each token counted once per request that carried it; chars/4):
  all requests                   11,471,575,970 100%
  fixed prefix (first request)    2,270,724,713 19.8%
  tool results                    2,284,294,213 19.9%
  rest (assistant, user, etc.)    6,916,557,044 60.3%

tool-result token-turns by tool | share of all requests | part older than 5 newer results | same, results >= 2000 tokens:
  bash           1,483,693,125  12.9%  12.2%   2.7%
  read             529,243,958   4.6%   4.4%   2.7%
  subagent          78,169,890   0.7%   0.6%   0.2%
  mcp__*            73,094,361   0.6%   0.6%   0.5%
  codemode          55,170,116   0.5%   0.4%   0.4%
  run               17,705,737   0.2%   0.1%   0.0%
  todo              11,073,415   0.1%   0.1%   0.0%
  edit              10,024,442   0.1%   0.1%   0.0%
  web_fetch          8,139,244   0.1%   0.1%   0.0%
  TOTAL old: 18.8%; old and >=2000 tokens: 6.7%

tool calls per assistant turn: {0: '10%', 1: '81%', 2: '6%', 3: '1%', '4+': '1%'}
reads=5529 repeat reads of the same path+range with no edit between=199 (4%), chars=146,289
```

## Passo 3

```text
total prompt token-turns=11,472,812,392
component | token-turns | share of all requests | tokens entering once
  tool_results                         2,284,488,497  19.9%    28,517,432
  call_args:bash                         512,760,161   4.5%     6,476,062
  assistant_thinking                     432,877,394   3.8%     5,828,449
  compaction_summary                     281,871,331   2.5%     2,652,857
  custom_message:subagent-background     194,257,929   1.7%     2,733,479
  later_system                           159,047,660   1.4%     2,581,494
  call_args:subagent                     150,207,442   1.3%     2,335,609
  call_args:write                        139,315,626   1.2%     1,603,253
  assistant_text                         121,526,969   1.1%     2,034,582
  call_args:edit                          52,949,249   0.5%       675,707
  custom_message:goal                     41,476,662   0.4%       635,531
  user                                    17,159,214   0.1%       296,036
  custom_message:run-finished             14,897,894   0.1%       257,102
  call_args:run                           11,460,364   0.1%       159,913
  call_args:read                          10,391,657   0.1%       136,934
  custom_message:claude-hook-context       9,543,922   0.1%       117,131
sum of listed components: 39.1% (the first-request prefix is not in this table)

active (<5 min, same model) cache breaks: 359; what happened since the previous model reply (share of breaks):
  system_message                                  94   26%
  entry:custom_message:subagent-background        76   21%
  tool:bash                                       76   21%
  user                                            71   20%
  entry:custom:plan-mode                          50   14%
  entry:custom:git-checkpoint                     35   10%
  tool:read                                       35   10%
  tool:tool_search                                32    9%
  entry:custom_message:monitor                    27    8%
  tool:todo                                       21    6%
  entry:custom_message:plan-mode-execute          18    5%
  tool:plan_mode_complete                         18    5%
  tool:antigravity                                15    4%
  entry:custom:todo (extensão antiga)                       14    4%
```

## Passo 4: custo das chamadas de resumo da compactação (fora dos totais das mensagens)

```text
compactions=387 without_usage=0 usage={'input': 47669489, 'output': 4816998, 'cacheRead': 267776, 'cacheWrite': 285426} cost_usd=323.18
```

## Passo 5: quebras por duração da pausa; uso de subagentes

```text
same-model cache breaks by idle gap (count | rewritten tokens):
  <5min       360    39,314,745
  5-15min     293    43,235,006
  15-30min     63     9,680,208
  30-60min     98    15,074,478
  60-65min      8     1,006,451
  >=65min     130    20,335,100
subagent runs=1376 cost_usd=402.87 tokens={'input': 13340378, 'output': 14226173, 'cacheRead': 1124102959, 'cacheWrite': 61950658, 'turns': 16160}   (soma de details.results[].usage, sem dupla contagem)
```

## Passo 6: entradas de uso fora das mensagens

```text
entry types: {'message': 133904, 'custom': 10348, 'custom_message': 6727, 'usage': 3193, 'model_change': 769, 'thinking_level_change': 682, 'session': 541, 'compaction': 387, 'session_info': 277, 'context_edit': 209}
usage entries by kind (count | cost | tokens):
  cache_warm               3188 $  135.08 {'input': 7238, 'output': 3188, 'cacheRead': 584248096, 'cacheWrite': 2581553}
  btw                         3 $    0.01 {'input': 104, 'output': 287, 'cacheRead': 41576, 'cacheWrite': 604}
  session-title               2 $    0.00 {'input': 208, 'output': 16, 'cacheRead': 0, 'cacheWrite': 0}
```

## Passo 7: mensagens de subagente em segundo plano

```text
subagent-background messages=2362 entry keys={'type': 2362, 'customType': 2362, 'content': 2362, 'display': 2362, 'id': 2362, 'parentId': 2362, 'timestamp': 2362}
details keys={} sample=None
runs with usage=0 cost_usd=0.00 tokens={}
```

## Passo 8: poda de resultados antigos só com cache frio (simulação)

Preços do Opus 5.5 no catálogo: escrita de cache US$ 5 e leitura US$ 0,2 por milhão. "Ponto frio" é um turno em que o cache já tinha sido perdido; ali a poda não custa reescrita.

```text
cold points with something to prune: 918
tokens not rewritten at cold points: 10,512,425 -> $53 at $5.0/M
token-turns not re-read afterwards: 637,438,520 -> $127 at $0.2/M
old tool-result token-turns in total: 2,169,113,417; reached by cold-point pruning: 29%
left for warm pruning: 1,507,198,538 token-turns -> at most $301, before paying suffix rewrites at $5.0/M
break-even of a warm prune: turns_left > (write/read) * suffix_tokens / pruned_tokens = 25.0 * suffix/pruned
```

## Passo 9: flags do main reexecutadas sobre as sessões gravadas

Script temporário `replay-flags.mjs`: importa `planMicrocompact`, `planToolResultPrune`, `findShakeTargets` e `estimateTokens` do `main` e os aplica às mensagens reconstruídas de cada segmento entre compactações. Sem chamada de modelo.

```text
sessions=542 compaction points replayed=387 tokensBefore median=251156
estimated tokens of the replayed segment (chars/4, no system prefix): median=76840
tokens each planner would remove right before the summary call:
NYCODE_MICROCOMPACT (planMicrocompact) median=  19627 p90=  58063 total=   11661279 median share of context=6.9% points saving >=20k: 190/387
experimental.pruneToolResults      median=   2151 p90=  25627 total=    4068170 median share of context=0.8% points saving >=20k: 46/387
NYCODE_SHAKE (findShakeTargets)    median=   6186 p90=  39003 total=    6621466 median share of context=2.4% points saving >=20k: 88/387

cold points where planMicrocompact found work: 658; tokens cleared there at no rewrite cost: 8333426
```

## Passo 10: subagentes em primeiro e em segundo plano

```text
subagent em primeiro plano: chamadas=1062 execuções=1380 custo=US$ 403.12 -> US$ 0.292 por execução
subagent em segundo plano: chamadas=547 tarefas lançadas=1501; mensagens subagent-background=2370 (com resultado: 638)
outros resultados de subagent (status, erro, cancelamento): 2315
estimativa do custo em segundo plano, supondo o mesmo custo médio por execução: US$ 438
```

## Passo 11: forma das perdas de cache em uso ativo

```text
active same-model misses by what was still read (count | tokens paid again):
  partial (older breakpoint)       792    16,702,755
  nothing read                     234    28,920,421
  only the prefix read             218     9,871,673
by what came between the two requests:
  tool results only                888    22,003,721
  custom_message                   158    18,197,879
  system message                   119    11,131,289
  user message                      71     3,473,447
  thinking_level_change              8       688,513
blocks added between requests, misses: {'0-20': 1244} | hits: {'0-20': 59852, '21-40': 30, '>40': 1}
  miss rate with 0-20 blocks: 2.0% of 61096
  miss rate with 21-40 blocks: 0.0% of 30
  miss rate with >40 blocks: 0.0% of 1
```

## Passo 12: relatório nativo, quebras por provedor, aquecedor e reexecução da poda

Saída de `node scripts/context-cost-stats.ts --all-cwds` (14 dias), sem a composição do prompt.

```text
Sessions: 544  model turns: 64,252  recorded cost: $5106.77

Usage by source (calls, cost, input, cache read, cache write, output):
  assistant messages            65,012 $  4237.38   110,809,330  11,456,707,356   188,212,531   42,729,713
  subagent results               1,384 $   403.26    13,340,438   1,124,415,069    62,106,516   14,236,054
  compaction summaries             391 $   329.00    48,511,048         267,776       285,426    4,848,774
  usage entries: cache_warm      3,244 $   137.12         7,354     594,449,314     2,581,553        3,244
  usage entries: btw                 3 $     0.01           104          41,576           604          287
  usage entries: session-title       2 $     0.00           208               0             0           16

Prompt-cache misses by cause (count, tokens paid again, extra cost):
  prefix_mutated                 1,262      56,678,590 $   150.74
  ttl_expired 5-15min              376      48,257,152 $    91.37
  ttl_expired >=60min              116      17,921,385 $   111.73
  model_changed                    119      17,102,747 $   109.34
  ttl_expired 15-30min             109      12,701,646 $    42.55
  ttl_expired 30-60min              63       8,288,117 $    39.37

Prompt-cache misses by provider and cause (count, tokens paid again, extra cost):
  anthropic: ttl_expired                 333      44,516,714 $   265.16
  openai-codex: prefix_mutated           873      20,120,719 $    64.65
  devin2: ttl_expired                    130      19,549,213 $     0.00
  devin: ttl_expired                     103      16,249,495 $     0.85
  anthropic: model_changed                84      13,398,589 $    99.11
  anthropic: prefix_mutated              113      12,857,577 $    80.30
  devin: prefix_mutated                  122      12,290,214 $     3.10
  devin2: prefix_mutated                  71       8,763,372 $     0.01
  openai-codex: ttl_expired               70       3,180,720 $     8.56
  devin3: ttl_expired                     17       2,577,730 $    10.44
  devin3: prefix_mutated                  30       1,832,673 $     2.68
  openai-codex: model_changed             16       1,501,646 $     6.06
  devin: model_changed                     9       1,294,856 $     0.99
  antigravity-acp: ttl_expired             9         771,353 $     0.00
  antigravity: prefix_mutated             46         575,270 $     0.00
  devin3: model_changed                    5         482,722 $     2.73
  antigravity-acp: model_changed           4         422,136 $     0.45
  antigravity: ttl_expired                 2         323,075 $     0.00
  antigravity-acp: prefix_mutated          6         237,348 $     0.00
  antigravity: model_changed               1           2,798 $     0.00
  faux: prefix_mutated                     1           1,417 $     0.00

Anthropic misses after a pause, by what the cache warmer did (count, tokens paid again, extra cost):
  >=60min, never refreshed                            54       8,921,896 $    64.16
  5-15min, never refreshed                            85       7,858,672 $    42.18
  >=60min, refreshed, then left to expire             41       7,023,811 $    45.82
  5-15min, refreshed, then left to expire             41       6,456,939 $    36.50
  30-60min, never refreshed                           27       3,916,852 $    22.72
  15-30min, refreshed, then left to expire            27       3,643,676 $    19.61
  15-30min, never refreshed                           34       3,554,793 $    18.09
  30-60min, refreshed, then left to expire            24       3,140,075 $    16.08

Settled Anthropic turns: chance of a request within one cache lifetime of each idle refresh:
  idle  4.5 min  still idle  1,475  continued    487  0.330
  idle  9.0 min  still idle  1,014  continued    216  0.213
  idle 13.5 min  still idle    812  continued    111  0.137
  idle 18.0 min  still idle    709  continued     59  0.083
  idle 22.5 min  still idle    658  continued     56  0.085
  idle 27.0 min  still idle    608  continued     47  0.077
Tokens each pruning planner would remove before a summary (391 compactions; median, p90, total):
  unified                         37,703    92,665    18,352,357
  microcompact                    33,689    95,017    18,158,173
  shake                           10,470    59,145     9,016,850
  pruneToolResults                 4,412    35,777     5,221,143
```

## Passo 13: quebras em uso ativo, Anthropic e openai-codex

Turnos com menos de 5 minutos desde o anterior e o mesmo modelo; o que há entre as duas requisições.

```text
Anthropic active turns: 46954; misses: 99 (0.21%), 11,369,270 tokens
  only the fixed prefix read       45    5,089,782
  nothing read                     42    5,876,664
  partial (older breakpoint)       12      402,824
by what sits between the two requests (misses | tokens | hits with the same entry present):
    13   1,448,716     17  custom:plan-mode + custom_message:plan-mode-execute + system message
    13   1,847,335  36870  tool results only
    11     999,253     12  custom:plan-mode + custom_message:plan-todo-list + system message
     8     623,728    274  system message
     8     921,346   1832  user message
     3     412,394     15  custom:git-checkpoint + custom:plan-mode + custom_message:plan-complete + user message
     3     397,294    274  custom:git-checkpoint + system message
     3     421,369     15  custom:plan-gate + custom:plan-mode + custom_message:plan-complete + user message
     2      30,827     17  custom:git-checkpoint + custom:plan-mode + custom_message:plan-mode-execute + system message
     2      59,208     15  custom:plan-mode + custom_message:plan-complete + user message
     2     310,151    119  custom:plan-gate + system message + user message
     2     373,405    168  custom_message:claude-hook-context + system message + user message
     2     239,337    274  custom:git-checkpoint + system message + user message
     1      96,034     62  custom:goal + custom_message:claude-hook-context + custom_message:goal + custom_message:subagent-background + user message
     1      11,138     15  custom:plan-gate + custom:plan-mode + custom_message:plan-complete + custom_message:plan-mode-context + session_info + system message + user message
     1       3,465   1832  custom:git-checkpoint + user message

openai-codex active turns: 4661; misses: 875 (18.77%), 20,169,647 tokens
  partial (older breakpoint)      712   15,340,918
  only the fixed prefix read      151    3,316,357
  nothing read                     12    1,512,372
by what sits between the two requests (misses | tokens | hits with the same entry present):
   474  10,653,680   2757  tool results only
    99   2,221,902     38  custom:plan-mode
    91   1,843,744    113  custom:todo (extensão antiga)
    66   1,571,712     38  custom:todo (extensão antiga) + custom:plan-mode
    38     879,445     82  user message
    34     732,126    133  custom:git-checkpoint
    15     333,744     20  custom:plan-gate + custom:plan-mode + custom_message:plan-execution-context + custom_message:subagent-background
```
