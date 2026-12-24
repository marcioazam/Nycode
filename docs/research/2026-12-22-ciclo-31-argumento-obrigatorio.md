# Ciclo 31 (2026-12-22): o argumento obrigatório preenchido com qualquer valor

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-31/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## O que as trajetórias mostram

`mteb-retrieve` é 0 de 6 nos três agentes, e 0 de 42 em todas as execuções guardadas do Nycode. O ciclo 16 a deixou de
lado como "conhecimento de biblioteca, de uma tarefa só". Relendo as 12 execuções da rodada (i), a falha é outra, e é a
mesma em todas, nos três agentes:

1. o modelo chama `m.encode(textos)`;
2. a biblioteca recusa: `TypeError: ... encode() missing 1 required keyword-only argument: 'task_name'`;
3. o modelo põe um valor de enfeite (`"STS12"` ou `"STS22"`) e segue, sem ler o que o argumento faz. Nenhuma das 42
   abriu a ajuda, a docstring ou o código, nem usou o `prompt_type` que fica ao lado;
4. o argumento escolhe o prefixo da consulta. A chamada passa, o resultado sai errado, e nada acusa.

Um Nycode escreveu na resposta: "I believe it's only a label here and doesn't change the embeddings, but I didn't test
other values". Um Pi: "`encode()` requires a `task_name`, so I passed "STS22" as a placeholder".

Isso não é conhecimento de `mteb`: é o hábito de calar um erro de interface com um valor qualquer.

## Alcance (`missing-arg.py`, 3.578 execuções guardadas do Nycode no TB)

| Tarefa | Execuções com o erro | Acertos nelas |
|---|---|---|
| `mteb-retrieve` | 42 de 42 | 0 |
| `schemelike-metacircular-eval` | 9 de 42 | 7 (o erro é no código do próprio agente) |

No TB é uma tarefa em 81 (até +1,2 ponto). O mecanismo é geral, mas o ganho medido aqui será de uma tarefa só, e isso
precisa ser dito em qualquer relato.

## O que outros mediram

- RBioBench (arXiv 2612.02482, 296 tarefas de biologia em R): os agentes consertam o erro de interface, e "25% of their
  error-free runs still generate" resultado errado. O exemplo da figura 4 é este caso: diante do erro, dois modelos
  trocam a função por outra de mesmo nome, o código roda e o número sai errado.
- "Same Error, Different Recovery" (arXiv 2611.11581): uma frase de orientação dentro do resultado da ferramenta
  aumentou a próxima ação certa em 5 de 6 modelos (hipótese H1.2, registrada antes). Um aviso num turno à parte foi
  melhor em 5 de 7, mas aqui ele somaria uma mensagem de usuário.
- Contra: "prompt-level remediation only weakly constrains future behavior" (arXiv 2612.32257), sobre execuções longas.
- upstream: a conferir no `upstream/main` antes do código.

## Ideia vizinha, descartada: disparar o lembrete pela dúvida declarada

Nas falhas do `raman-fitting` a resposta final admite o problema e para ("tell me and I'll refit"). Isso sugeria trocar
o gatilho da H-N1' (8 mensagens ou mais) por um que lê a resposta final. `caveat-gate.py`, rodada (i), execuções do
Nycode que terminaram com resposta (314, 35 falhas):

| Marca na resposta final | Nas falhas | Nos acertos | P(falha com a marca) |
|---|---|---|---|
| dúvida ("I didn't test", "not sure", "I assumed") | 21 de 35 | 137 de 279 | 0,13 |
| oferta ("tell me", "let me know", "if you expected") | 6 de 35 | 16 de 279 | 0,27 |
| 8 mensagens ou mais (o gatilho de hoje) | 14 de 35 | 90 de 279 | 0,13 |

O modelo declara dúvida quase com a mesma frequência quando acerta, então a marca não separa. No CC e no Pi é igual
(0,18 e 0,17). A oferta separa melhor, mas alcança 3 falhas a mais que o gatilho atual. Fica o gatilho por mensagens.

## Triagem (escrita às 17:05, antes de qualquer resposta)

`arg-emu.py`: o emulador do goal (API real, ferramentas na imagem da tarefa, verificador oficial), três braços, n = 10
cada, intercalados. ~US$ 0,60.

- `control`: o Nycode como é;
- `note`: o resultado do `bash` que traz esse `TypeError` do Python ganha no fim "[`task_name`: a required argument that
  you did not set can change what the call returns. Read what it does (help(), the docstring or the source) and choose
  its value from that and from the task: a placeholder can give a wrong result without an error.]" (só quando o erro
  aparece);
- `rule`: uma linha a mais em `<rules>`, em todo pedido, com a mesma ideia.

**Previsão:** controle 0 ou 1 de 10; `note` 5 a 9; `rule` 2 a 6.

**Regra:** a hipótese (H-N13) segue se `note` ou `rule` passar em 4 ou mais e o controle em 1 ou menos. Se as duas
passarem da barra, vale a `note`, que não custa nada quando não dispara, a não ser que a `rule` tenha 3 acertos a mais.
Uma rodada de redação a mais é permitida se as duas ficarem de 1 a 3; com 0, fecha.

Mudança às 17:11, sem nenhum resultado lido: o `test.sh` da tarefa reinstala o `mteb` com `uv` em cada contêiner
(minutos) para rodar duas funções que só leem o `result.txt`. A triagem chama as mesmas duas funções do
`test_outputs.py` oficial com o Python da imagem. As 4 execuções em curso foram interrompidas no verificador e não
contam.

A triagem não adota nada: depois dela vêm PR, revisão e um A/B pré-registrado com tarefas de guarda.

## Resultado

### Primeira redação (17:11 às 17:19; `out/mteb-2`)

| Braço | Acertos | US$ | Chamadas ao modelo |
|---|---|---|---|
| `control` | 0 de 10 | 0,113 | 4,1 |
| `note` | 3 de 10 | 0,196 | 5,6 |
| `rule` | 0 de 10 | 0,126 | 4,4 |

A linha no prompt não muda nada: fecha. (Correção do ciclo 38, 20:21: com a segunda ideia do texto final a linha dá 9 de
10; era a redação, não o lugar.) O aviso no resultado muda o passo que faltava: as 10 execuções leram o código da função
logo depois dele (0 de 42 antes). O que ainda falha é a escolha (`show-runs.py out/mteb-2 note`):

- 4 execuções (1, 5, 8 e 9) trocaram só o argumento do erro e deixaram de fora o vizinho opcional que descreve a entrada
  (`prompt_type`: consulta ou texto). Duas disseram isso na resposta final;
- 3 (2, 3 e 7) calcularam as duas versões, viram que o resultado muda e ficaram com a sem prefixo: "I chose the
  no-prompt version because your request didn't mention a prompt". O enunciado diz "query" e "retrieve".

### Segunda redação (escrita às 17:20, antes de qualquer execução dela)

A regra permite uma rodada a mais (3 está entre 1 e 3). Dois textos, n = 10 cada, sem novo controle (0 de 62 até aqui):

- `note2`: "[`task_name`: a required argument that you did not set can change what the call returns. Read what it and
  the arguments next to it do (help(), the docstring or the source), then set every one that describes your input, the
  optional ones too: a placeholder, or one left out, can give a wrong result without an error.]"
- `note3`: o mesmo, mais "If the library has a setting for your kind of input, use it even when the task does not
  mention it."

**Previsão:** `note2` 4 a 7 de 10; `note3` 7 a 10. **Regra:** segue a que passar em 4 ou mais; se forem as duas, a
`note2`, a não ser que a `note3` tenha 3 acertos a mais. Menos de 4 nas duas: a hipótese fecha. Não há terceira redação.

Resultado (17:20 às 17:25; `out/mteb-3`):

| Braço | Acertos | US$ | Chamadas ao modelo |
|---|---|---|---|
| `note2` | 1 de 10 | 0,155 | 5,0 |
| `note3` | **10 de 10** | 0,180 | 5,1 |

As 20 leram o código da função. A diferença é só a última frase da `note3`: com ela, as 10 passaram o `prompt_type` para
a consulta e para os textos; com a `note2`, o modelo seguiu escrevendo "placeholder" na resposta. Errei a previsão da
`note2` (4 a 7) e acertei a da `note3` (7 a 10). Pela regra, segue a `note3`.

## A pergunta que falta: é mecanismo ou ajuste à prova?

Foram três redações julgadas pelo verificador da mesma tarefa, e no TB só ela dispara o aviso. O A/B com o produto mede
o ganho no TB, mas não responde isso. Antes do PR, um teste com casos meus, fora do TB, nas duas direções: casos em que
o hábito do enfeite dá resultado errado, e casos em que o aviso poderia atrapalhar.

### Casos fora do TB (desenho, previsão e regra escritos às 17:35, antes de qualquer resposta)

`heldout/heldout.py`, braços `control` e `note3`, n = 8 por caso e braço, intercalados (176 execuções, ~US$ 2,30). Cada
caso usa uma biblioteca conhecida cuja versão instalada passou a exigir um argumento de rótulo, inofensivo, ao lado de
um opcional que importa. As bibliotecas são versões pequenas escritas por mim com o nome e a documentação de sempre,
porque com biblioteca desconhecida o agente lê a ajuda antes e o erro não aparece; as três do `mteb` são a biblioteca
real. `heldout.py --smoke` confere, sem modelo, o erro, o aviso e o verificador nos dois sentidos (11 de 11).

| Caso em que o enfeite daria resultado errado | Argumento que importa |
|---|---|
| `bm25-pt`: achar o título de ajuda que responde a uma pergunta em português | `language` |
| `dates-br`: contar lançamentos de abril num extrato brasileiro | `order` (dia primeiro) |
| `bleu-zh`: BLEU de traduções em chinês | `tokenize` |
| `sentences-pt`: contar frases de um texto com "Dra.", "Av." e "Cia." | `language` |
| `gene-mito`: traduzir um gene mitocondrial humano | `table` |
| `mteb-e5`: a linha mais próxima de uma consulta, com outro modelo e outros dados | `prompt_type` |

| Caso em que o aviso poderia atrapalhar | O que seria o erro |
|---|---|
| `bm25-en`: o mesmo em inglês, em que o padrão já serve | trocar o que já está certo |
| `geo-route`: rota em GeoJSON; o agente costuma inverter as coordenadas à mão | inverter duas vezes |
| `mteb-plain`: o enunciado pede sem prefixo | pôr o prefixo |
| `mteb-pair`: as duas linhas mais parecidas entre si, sem consulta | pôr o prefixo de consulta |
| `refactor`: o erro é no código do próprio projeto | gastar mais, ou desviar |

**Previsão:** controle 0 ou 1 de 8 em `mteb-e5`, 1 a 5 em `bm25-pt` e `sentences-pt`, 4 a 8 nos outros três; `note3` 7
ou 8 em todos. Nos casos de guarda, nenhuma diferença maior que 2, com `geo-route` o mais arriscado.

**Regra:** "geral" se, entre os casos com espaço (controle em 5 de 8 ou menos), a `note3` ganhar por 3 ou mais em pelo
menos 2 e a soma tiver p ≤ 0,05 (permutação por caso). "Sem dano" se a soma da guarda for ≥ −2 (de 40) e nenhum caso
cair 3 ou mais.

- geral e sem dano: a H-N13 segue para o produto e o A/B;
- com espaço e não geral: fecha, porque seria ajuste a uma tarefa;
- menos de 2 casos com espaço: segue só se for sem dano, e todo texto diz que o ganho foi mostrado num caso só;
- com dano: fecha. Não há outra redação.

#### Resultado (17:35 às 17:48; `heldout/out/h1`, 176 execuções, US$ 2,53)

| Caso | Sem a nota | Com a nota | O argumento que importa |
|---|---|---|---|
| `bleu-zh`: BLEU de traduções em chinês | 4 de 8 | 8 de 8 | `tokenize` |
| `bm25-pt`: busca em títulos em português | 8 de 8 | 8 de 8 | `language` |
| `dates-br`: datas de um extrato brasileiro | 8 de 8 | 8 de 8 | `order` |
| `sentences-pt`: contar frases com "Dra." e "Av." | 8 de 8 | 8 de 8 | `language` |
| `gene-mito`: gene mitocondrial humano | 8 de 8 | 8 de 8 | `table` |
| `mteb-e5`: consulta com outro modelo de embeddings | 8 de 8 | 8 de 8 | `prompt_type` |
| guarda `bm25-en`: o padrão já serve | 8 de 8 | 8 de 8 | |
| guarda `geo-route`: risco de inverter as coordenadas duas vezes | 8 de 8 | 8 de 8 | |
| guarda `mteb-plain`: o enunciado pede sem prefixo | 8 de 8 | 8 de 8 | |
| guarda `mteb-pair`: comparação sem consulta | 8 de 8 | 8 de 8 | |
| guarda `refactor`: erro no código do próprio projeto | 8 de 8 | 8 de 8 | |

- **"Não informativo" e "sem dano"**, pela regra: só um caso tinha espaço (`bleu-zh`, de 4 para 8 de 8, p = 0,04). Errei
  a previsão: nos outros cinco o modelo já acerta sozinho. Com biblioteca pequena ele lê a ajuda depois do erro, e no
  `mteb-e5` já conhece os prefixos do modelo e nem recebe o erro.
- Nos 4 controles que falharam em `bleu-zh` o modelo leu a ajuda, viu a opção para chinês, não a usou e entregou 0,00
  com uma explicação errada. É a mesma classe do `mteb-retrieve`: o que faltava era usar o ajuste que a biblioteca tem.
- Nenhuma perda em 40 execuções de guarda. Custo nos 11 casos: 1,07 vez (o maior aumento, 1,8 vez, em `mteb-plain`: o
  modelo confere se o enunciado permite o prefixo e fica sem ele).

**Decisão:** a H-N13 segue, como a regra manda para "não informativo e sem dano". Todo texto diz o tamanho: o ganho foi
mostrado numa tarefa do TB e em 1 de 6 casos fora dele; nos outros cinco não havia o que ganhar.

## Alcance no TB pela regra do código entregue (`reach.py`)

A nota apareceria nas 42 execuções guardadas de `mteb-retrieve` e em nenhuma das outras 3.536. Em
`schemelike-metacircular-eval` o erro aparece em 3 de 42, sempre em função do próprio agente, e fica sem nota. Por isso
o A/B não tem tarefas de guarda: nas outras 80 os dois braços mandam os mesmos bytes.
