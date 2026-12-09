# `bash` sem `run_in_background` quando não há UI (2026-12-09)

Pesquisa da iteração 5 do goal de 2026-12-09 (Nycode contra Claude Code 2.1.336 e Pi 1.8.0 no panorama de
2026-12-08). Meta 3 (custo por acerto) e meta 4 (erros de ferramenta, chamadas).

## Perguntas

1. Onde o custo do Nycode difere do Pi no TB 2.1, por componente?
2. O que o esquema das ferramentas faz o modelo escrever sem necessidade?
3. Há um padrão de falha do Nycode que o harness provoque ou possa evitar?

## Evidência

Rodadas guardadas `sota-tb21-nycode210-20261208` e `sota-tb21-pi180-20261208` (162 execuções cada), uso somado das
mensagens do assistente nas transcrições (`agent/pi.txt`).

| Componente | Nycode | Pi |
|---|---|---|
| Requisições | 1.227 | 1.175 |
| Tokens de saída por requisição | 617 | 621 |
| Saída (US$) | 7,58 | 7,30 |
| Escrita de cache (US$) | 4,08 | 4,13 |
| Leitura de cache (US$) | 1,60 | 1,38 |
| 1ª requisição, p50 (tokens) | 3.958 | 2.613 |

- Pergunta 1: por requisição o custo é o mesmo. A diferença total (+US$ 0,44, 3%) vem de 52 requisições a mais e do
  prefixo 1.345 tokens maior, lido do cache a US$ 0,10 por milhão. O custo por acerto pior vem do acerto (128 contra
  138), não da eficiência.
- Pergunta 2: o pedido real foi capturado com um servidor Anthropic falso (bundle da rodada `iter4-guardmsg`, token
  OAuth falso, `--print --mode json`). O `Bash` vai com `strict: true` e `required: [command, run_in_background,
  timeout]`; o esquema estrito torna todo parâmetro obrigatório (`makeStrictJsonSchema`,
  `packages/ai/src/api/constrained-sampling.ts`). O modelo escreveu `run_in_background` em 1.036 de 1.039 chamadas
  `bash`, quase sempre `false`. Sem UI o parâmetro nunca funciona: `backgroundAllowed` exige `hasUI === true`
  (`src/extensions/_shared/seams/background-shell.ts`), e as 2 vezes em que o modelo o usou (compile-compcert)
  viraram erro "Background commands are not available in this session". O `bash` do Pi 1.8.0 não tem o parâmetro; o
  `timeout` aparece nos dois braços (1.036 e 996 chamadas).
- Pergunta 3, padrões vistos e descartados como alvo desta iteração:
  - custom-memory-heap-crash, 0/2 contra 2/2 do Pi: as duas execuções do Nycode rodaram `./release | tail -5; echo $?`.
    Sem `pipefail` o código de saída e a mensagem de falha de segmentação de quem está antes do pipe somem (reproduzido
    com `bash -c`). O Pi rodou `./release >/dev/null; echo $?` e viu o 139. O `pipefail` global já foi recusado
    (ADR-0016: `cmd | head` sai com 141); outra via (armadilha `DEBUG` lendo `PIPESTATUS`) custa em todo comando
    simples e não chega a 90% de certeza para um padrão visto em 1 tarefa (4 chamadas em 1.039).
  - chess-best-move, 0/2 contra 2/2: o Nycode leu o tabuleiro na imagem e respondeu sem calcular; o Pi instalou
    `python-chess` e enumerou os mates. Variância de estratégia; regra de prompt para verificar já foi medida sem ganho
    (iteração 3).
  - Falhas com 1 ou 2 chamadas de ferramenta, sem recusas: 7 no Nycode, 1 no Pi. Lidas uma a uma: polyglot-c-py e
    torch-tensor-parallelism param do mesmo jeito nos dois braços (sem `python` no contêiner, o Pi também não testou);
    a diferença é o código escrito, não o harness.
  - `tool_search`, o marcador `__nycode_deferred_placeholder__` e `web_search` adiado: 0 chamadas em 162 execuções,
    cerca de 250 tokens do prefixo, lidos do cache (US$ 0,03 por rodada). Ganho pequeno demais para mexer agora.

## Mudança

Item 9 de `headless-lean`: sem UI (topo ou subagente; fork snapshot fica de fora), o pedido ao Anthropic leva o
esquema de `bash` e `powershell` sem `run_in_background`, em `properties` e `required`. O payload ganha objetos novos:
sem modo estrito o conversor reusa `properties` do esquema TypeBox da ferramenta, e mudá-lo no lugar afetaria a
validação e outras sessões. Alternativa descartada: esquema por sessão no core, porque as definições de ferramenta são
criadas antes de a sessão saber se tem UI.

## Estimativa

- Saída: cerca de 8 tokens a menos por chamada `bash` (`"run_in_background": false`), 8,3 mil tokens por rodada do TB
  2.1, cerca de US$ 0,08 (0,6% do custo).
- Erros de ferramenta: os 2 erros de segundo plano por rodada somem.
- Acerto: sem efeito esperado; o parâmetro nunca funcionava nessa sessão.

## Certeza

Mais de 90% de que a mudança não piora nada e reduz tokens: o parâmetro só levava a erro sem UI, o modelo não pode
mais escrevê-lo (esquema estrito com `additionalProperties: false`) e o esquema da ferramenta fica intacto. O ganho é
pequeno; a medida é a contagem de tokens por chamada e de erros, não o acerto.

## Medida (2026-12-09)

Rodada `iter5-nobg-20261209`: TB 2.1, as 4 tarefas da iteração 4 (build-pmars, configure-git-webserver,
crack-7z-hash, largest-eigenval), k2, execuções novas, build integ `3379696ea` (iterações 1, 4 e 5).

| Medida | iter4 (sem o item 9) | iter5 (com o item 9) |
|---|---|---|
| Acerto | 8/8 | 7/8 |
| US$ | 0,73 | 0,36 |
| p50 (s) | 120 | 87 |
| Chamadas `bash` com `run_in_background` | 94 de 94 | 0 de 65 |
| Caracteres de argumento por chamada `bash` | 353 | 272 |
| Erros de ferramenta fora `nonzero exit` | 4 (guard) | 3 (guard) |

A falha é build-pmars r0: o modelo baixou só o `orig.tar.xz` e não extraiu `debian/`, que o teste exige
(`test_debian_source_used`). O comando de build, o binário e o teste sem X11 passaram. A tarefa deu 2/2 nos três braços
do panorama e na iteração 4. Nada na falha passa pelo esquema do `bash`: é variância de estratégia. Custo e p50 menores
vêm sobretudo de crack-7z-hash com menos requisições (74 contra 104 no total); a amostra não separa isso do item 9.

## Decisão

Manter. O alvo medido (parâmetro inútil e tokens de argumento) caiu como previsto, sem erro novo, e a única falha não
tem mecanismo ligado à mudança.
