# O argumento obrigatório preenchido com qualquer valor (2026-12-22)

Hipótese H-N13 do goal de 2026-12-17/18, ciclo 31 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). As triagens
chamaram o modelo pelo emulador do goal (API real, ferramentas no contêiner da tarefa); nenhum acerto do produto foi
medido antes do pré-registro do A/B.

## Problema

Uma biblioteca recusa uma chamada porque falta um argumento obrigatório, e o modelo põe um valor qualquer para a chamada
passar. Exemplo real, de uma execução guardada:

```console
$ python r.py
TypeError: SentenceTransformerWrapper.encode() missing 1 required keyword-only argument: 'task_name'
$ sed -i 's/m.encode(q)/m.encode(q, task_name="STS12")/' r.py; python r.py
```

O argumento, com o opcional que fica ao lado dele (`prompt_type`), escolhe o prefixo com que o modelo de embeddings foi
treinado. A chamada passa a rodar, o resultado sai errado e nada acusa. Na resposta final o próprio modelo escreve que
passou um valor de enfeite ("placeholder") e que não testou o efeito.

## Evidência interna (sem gasto)

- `mteb-retrieve` (Terminal-Bench 2.1): 0 de 6 no Claude Code, 0 de 6 no Pi e 0 de 42 nas execuções guardadas do Nycode.
  As 42 receberam esse erro, nenhuma leu o que o argumento faz e todas responderam a mesma linha errada.
- O erro é raro: em 3.578 execuções guardadas do TB 2.1, o aviso proposto apareceria nas 42 dessa tarefa e em nenhuma
  outra. Em `schemelike-metacircular-eval` ele aparece em 3 de 42, sempre numa função que o agente acabou de escrever, e
  fica sem aviso.

## O que outros mediram

- A favor: "After an API migration, an LLM-repaired procedure can run cleanly yet return wrong results" ([Chen et
  al.](https://arxiv.org/abs/2611.08269), 73 tarefas). Em biologia com R, "25% of their error-free runs still generate"
  um resultado errado ([RBioBench](https://arxiv.org/abs/2612.02482)). Um monitor que devolve uma instrução corretiva
  "raises correct recovery from 45.6% to 56.3%" ([Falhas de ferramenta](https://arxiv.org/abs/2611.28341)).
- Contra: numa falha silenciosa de API, "A warning from the same check leaves 70.1% wrong"
  ([SilentGuard](https://arxiv.org/abs/2611.20595)), e conselho depois de um erro às vezes não muda nada
  ([AgentFaultBench](https://arxiv.org/abs/2611.20711)). Daí a triagem antes do código.
- O valor certo está documentado: para o E5, os prefixos são obrigatórios ("Yes, this is how the model is trained,
  otherwise you will see a performance degradation", [ficha](https://huggingface.co/intfloat/e5-small-v2)); para o BGE,
  "we suggest to add the instruction to the query" ([ficha](https://huggingface.co/BAAI/bge-small-zh-v1.5)).
- O upstream (`44c44ee218`) não tem nada parecido.

## Triagem 1: que texto muda a escolha

Tarefa `mteb-retrieve`, 10 execuções por braço, regra escrita antes de cada rodada.

| Braço | Acertos | O que o modelo fez |
|---|---|---|
| sem mudança | 0 de 10 | valor de enfeite |
| uma regra no prompt, em todo pedido: leia o que o argumento faz | 0 de 10 | valor de enfeite |
| aviso no resultado: leia o que o argumento faz | 3 de 10 | leu nas 10; 4 deixaram de fora o opcional ao lado, 3 calcularam as duas respostas e ficaram com a errada |
| o mesmo, e "preencha os que descrevem a entrada" | 1 de 10 | leu nas 10 |
| o mesmo, e "use o ajuste que a biblioteca tem para o seu tipo de entrada, mesmo que a tarefa não o cite" | 10 de 10 | leu nas 10 e preencheu os dois |
| a regra no prompt com as duas ideias da última linha (medida depois, no ciclo 38) | 9 de 10 | preencheu os dois em 9 |

A última frase decide, nos dois lugares. Com ela, uma regra no prompt faz quase o mesmo que a nota, mas soma ~70 tokens
a todo pedido, e o erro apareceu em 42 das 3.578 execuções guardadas. A nota só aparece com o erro.

## Triagem 2: é mecanismo ou ajuste à prova?

Foram três redações julgadas pela mesma tarefa. Por isso escrevi 11 casos fora do TB, com a previsão e a regra antes de
qualquer resposta: bibliotecas conhecidas cuja versão instalada passou a exigir um argumento de rótulo, ao lado de um
opcional que importa (versões pequenas escritas para o teste), e a `mteb` real com outros modelos e outros dados. São 8
execuções por caso e braço.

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

O ganho é estreito: aparece em 1 dos 6 casos em que podia aparecer (p = 0,04), porque nos outros cinco o modelo já lê a
ajuda e acerta sozinho. Nas falhas de `bleu-zh` sem a nota ele leu a ajuda, viu a opção para chinês e não a usou. Nos 5
casos de guarda não houve perda em 40 execuções. O custo nos 11 casos foi 1,07 vez.

## Mudança

Quando o resultado de um `bash` pedido pelo modelo traz, no começo de uma linha, `TypeError: … missing N required
positional|keyword-only argument(s): …`, como o Python e o pytest imprimem, o Nycode põe no fim um bloco de texto:

```text
[`task_name`: a required argument that you did not set can change what the call returns. Read what it and the
arguments next to it do (help(), the docstring or the source), then set every one that describes your input, the
optional ones too: a placeholder, or one left out, can give a wrong result without an error. If the library has a
setting for your kind of input, use it even when the task does not mention it.]
```

- O texto do comando e o status não mudam, e o pedido ao modelo só cresce quando o erro aparece (~110 tokens).
- Vale o último erro do resultado. Fica sem aviso: função dentro de outra ou `lambda` (código do próprio agente), `self`
  (método chamado na classe), chamadas feitas por outra ferramenta (o script delas lê o texto) e outras linguagens, que
  não aparecem nos dados.
- `NYCODE_BASH_ARG_NOTE=0` desliga; é o braço de controle `nycode-arg-note-off`.

## O que isto não prova

- No TB o ganho possível é de uma tarefa em 81 (até +1,2 ponto), e a redação foi escolhida nela. Fora dele, foi mostrado
  em 1 caso.
- O emulador não é o produto: o A/B pré-registrado mede o produto na mesma tarefa, com o verificador oficial.
