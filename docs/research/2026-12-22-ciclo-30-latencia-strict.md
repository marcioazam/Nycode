# Ciclo 30 (2026-12-22): a primeira resposta do Nycode demora 0,3 s a mais. Serão as ferramentas `strict`?

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-30/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

A parede do critério (b) contra o CC reprova por pouco: P 0,78 na rodada (i) sem as execuções da suspensão, e a regra
pede 0,80. O ciclo 5 procurou uma alavanca no harness e não achou. Este ciclo separa a primeira mensagem das outras.

## O que os dados guardados mostram (rodada (i) do TB, 78 tarefas sem as recusas do Pi, sem gasto)

Medida: tempo da mensagem menos 7,33 ms por token de saída (a inclinação comum aos três braços). Diferenças pareadas por
tarefa, mediana com IC90 (`turn-latency.py` no ciclo 29, `first-message-heat.py` aqui).

| Mensagem | Nycode − Pi | Nycode − CC |
|---|---|---|
| a primeira | **+0,31 s [0,19; 0,46]** | +0,39 s [0,35; 0,50] |
| as outras, até 10 s depois da anterior | +0,09 s [−0,04; 0,34] | +0,28 s [0,00; 0,38] |
| as outras, 30 s ou mais depois | +0,02 s [−0,51; 0,27] | +0,23 s [0,06; 0,41] |

- Vale nas 11 faixas de 2 h da rodada: não é um período ruim do provedor.
- Não é o cliente. No servidor falso, com Node 22, cota de 1 CPU e TLS, o pedido do Nycode sai 27 ms depois de montado,
  o do Pi, 23 ms; a conexão e o tratamento da resposta levam o mesmo tempo.
- A primeira mensagem do Nycode é mais rápida quando outra execução dele fez pedido há menos de 20 s (1,12 s, n 66) do
  que quando faz mais tempo (1,35 s, n 228). A do CC também (0,60 e 0,96 s); a do Pi, não (0,94 e 0,98 s). Pode ser algo
  que o servidor guarda quente, mas isto sozinho não diz o quê.

## A hipótese

Os dois harnesses mandam as 4 ferramentas com `strict: true`. A API compila os esquemas numa gramática e a guarda por
esquema ("Compiled grammars are cached for 24 hours from last use"; "Changing the JSON schema structure invalidates the
grammar cache", [regras de
esquema](https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules)). A documentação só fala
do atraso da compilação; não diz o que custa carregar uma gramática pouco usada. Um relato público mediu isso em 66
pedidos alternados: mediana até o primeiro byte de 1,17 s sem esquema e 3,29 s com esquema já compilado
([ClaudeForFoundationModels #13](https://github.com/anthropics/ClaudeForFoundationModels/issues/13)). Os esquemas do
Nycode não são os do Pi: ordem de chaves diferente, `replaceAll` no `edit`.

O `strict` tem outro efeito, contado na rodada (i) (`invalid-args.py`): como o esquema obriga todos os campos, o modelo
escreve um `timeout` em 2.198 das 2.206 chamadas de `bash` do Nycode; no CC, em 180 de 2.328. São ~45 tokens de saída
por execução (~0,3 s e 0,5% do custo). E as definições sem `strict` têm 387 caracteres a menos, ~110 tokens do prefixo.
Chamadas de `bash` ou de leitura recusadas por argumento inválido: nenhuma, nos três braços. O CC, que deixa campos de
fora, teve 8 recusas em 2.736 chamadas, todas da ferramenta `Monitor`.

O Claude Code 2.1.336 não marca `strict` em nenhuma das 12 ferramentas que manda (`cc-capture.py`, contra um servidor
falso, 22/12 16:12), e é o mais rápido dos três. Os dois formatos do Nycode com o mesmo esquema (`ny` e `ny-noflag`) têm
o mesmo número de tokens pela contagem do provedor (2.210): a marca não chega ao modelo como texto, só muda como a
resposta é amostrada.

## A sonda (escrita às 15:37, com o quinto braço às 15:38, antes de qualquer resposta)

- `lat-probe.py`: a API real, um pedido por vez, sem ferramenta executada. Cada pedido é o primeiro de uma execução
  `-p`, capturado do CLI (`capture.py`), com uma instrução do TB como mensagem. Cinco braços:
  - `ny`, como hoje;
  - `ny-noflag`, as mesmas definições sem a marca `strict`: é a mudança menor, porque `timeout` continua obrigatório;
  - `ny-loose`, o que o Nycode manda com `compat.supportsStrictTools` desligado (a chave já existe): os campos opcionais
    deixam de ser obrigatórios;
  - `pi`, o pedido do Pi 1.8.0;
  - `ny+pi-tools`, o prompt do Nycode com as ferramentas do Pi.
- 60 blocos; em cada um, a mesma instrução nos 5 braços, em ordem sorteada (semente 20261230), um pedido a cada 9 s.
  Assim cada braço volta a cada ~45 s, como na rodada (i). O bloco 0 só aquece os caches. Instruções de segurança ficam
  fora.
- **Primário:** segundos até o primeiro bloco de conteúdo, diferença por bloco, mediana com IC90 (10.000 reamostras).
- **Regras** (quatro leituras, sem correção para comparações múltiplas: é diagnóstico, não adoção):
  - (1a) a marca `strict` custa tempo se `ny` − `ny-noflag` tem mediana ≥ 0,10 s e IC90 acima de zero;
  - (1b) o mesmo para `ny` − `ny-loose`;
  - (2) as definições custam tempo, seja qual for o motivo, se o mesmo vale para `ny` − `ny+pi-tools`;
  - (3) o pedido reproduz a diferença para o Pi se `ny` − `pi` tem IC90 acima de zero. Se não reproduzir, a causa não
    está no pedido, e a linha fecha aqui.
- **Previsão:** `ny` − `pi` +0,3 s; as outras três diferenças de +0,2 a +0,3 s.
- **Custo previsto:** ~US$ 0,90, 46 min. Uma rodada só: nenhum braço novo depois de ver os números, sem outra nota.
- **O que ela não diz:** nada sobre acerto. O `timeout` que o `strict` obriga também protege: nas 3.578 execuções
  guardadas do Nycode ele cortou 149 de 25.348 chamadas de `bash` (0,6%), umas 40 delas em até 2 minutos. Sem ele, um
  comando travado iria até o padrão de 600 s. Por isso a variante `ny-noflag` é a preferida se as duas renderem o mesmo.
  Qualquer mudança ainda passa por A/B.

## Segunda sonda (escrita às 16:02, com a primeira em curso e sem ter lido nada dela)

A primeira só vê o pedido inicial. A maior parte das mensagens vem depois, e contra o CC elas também são mais lentas
(+0,28 s). `lat2-probe.py` roda só se a regra 1a disser sim:

- 48 conversas reais da D2 (`cycle28/ok48`), cada uma cortada logo depois de um resultado de ferramenta sorteado: o
  pedido é o de um meio de execução. Dois braços: `strict`, como hoje, e `noflag`, a mesma coisa sem a marca.
- Em cada conversa e braço, um pedido enche o cache e fica de fora; mais três são medidos, alternando os braços.
- **Regra 4:** a marca custa tempo também nas mensagens seguintes se a mediana de `strict` − `noflag` (média das três
  medidas, por conversa) tem IC90 acima de zero.
- Previsão: +0,05 a +0,20 s. Custo: 384 pedidos, ~US$ 6, ~10 min.

## Terceira sonda (escrita às 16:47, antes de qualquer resposta dela)

A marca explica metade da distância para o CC na primeira mensagem (0,39 s) e um terço nas seguintes (0,28 s). Os dois
pedidos têm outras diferenças de formato. `lat3-probe.py` parte do `ny-noflag` e muda uma coisa por braço, no sentido do
que o CC faz:

- `no-eager`: ferramentas sem `eager_input_streaming`;
- `omitted`: `thinking.display` em `omitted` no lugar de `summarized`;
- `no-binding`: sem `thinking.block_binding` e sem o beta dele;
- `effort-top`: o esforço no topo do pedido, no lugar da marca entre as mensagens;
- `no-spare`: sem a ferramenta de reserva e sem o beta dela;
- `thread`: com `thread: create` e o beta dele, que o cliente real manda para `api.anthropic.com` e a captura não tinha.

60 blocos de 7 pedidos, um a cada 4 s, ordem sorteada (semente 20270101); o bloco 0 só aquece. ~US$ 1,3, ~30 min.

- **Regra 5:** uma peça é candidata se a mediana de `base` − braço até o primeiro bloco passa de 0,05 s para um dos
  lados com P ≥ 0,99 (são 6 comparações). Candidata não é adoção: ela ainda precisa de confirmação em mensagens do meio
  de execuções, como na segunda sonda, e de saber o que o Nycode perde sem a peça.
- Previsão: nenhuma passa de 0,05 s, a não ser talvez `thread`.

## Por que vale a pena (`wall-f.py`, simulação da regra registrada, k 12)

| Parede do Nycode × | P(passa contra o CC), todas as tarefas |
|---|---|
| 1,00 (hoje) | 0,42 |
| 0,98 | 0,83 |
| 0,96 | 0,99 |

Quanto a parede do TB cairia (`wall-by-latency.py`, 324 execuções, 5,5 mensagens na mediana): com a primeira mensagem
0,3 s mais rápida, ×0,991; com as seguintes também 0,1 s mais rápidas, ×0,979; com 0,2 s, ×0,968.

Contra o Pi a regra registrada continua reprovando por causa das 3 tarefas que ele recusa em segundos (razão 1,147);
sem elas, passa já hoje.

## Resultado

### Primeira sonda (15:47 às 16:33, uma vez; 305 pedidos, US$ 0,84)

60 blocos lidos, nenhum erro (`lat.jsonl` `f7e1cf0d3b5449e5`, `lat-read.out`, `lat-args.out`). Segundos até o primeiro
bloco de conteúdo, diferença por bloco, mediana com IC90:

| Diferença | Mediana | IC90 | Regra |
|---|---|---|---|
| `ny` − `ny-noflag` | **+0,197** | [+0,131; +0,250] | 1a: **sim**, a marca `strict` custa tempo |
| `ny` − `ny-loose` | +0,131 | [+0,062; +0,204] | 1b: sim |
| `ny` − `ny+pi-tools` | +0,064 | [−0,001; +0,117] | 2: não |
| `ny` − `pi` | +0,017 | [−0,118; +0,111] | 3: **não**, o pedido não reproduz a diferença para o Pi |

- A marca custa ~0,2 s por pedido, mas a hipótese original estava errada no motivo: não é gramática "fria" só nossa. O
  pedido do Pi, também `strict`, leva o mesmo tempo que o nosso; o ganho vem de não usar gramática nenhuma, como o CC.
- Argumentos: sem a marca, 4 de 62 chamadas deixaram de fora o `timeout`, que é opcional para a ferramenta; nenhuma
  seria recusada. Com ela, 0 de 62.
- Conferido depois de ler (`lat-cache-check.py`, exploratório): `ny` e `ny-noflag` têm o mesmo texto e dividem o cache
  do prompt, então o segundo do par sempre lê o que o primeiro gravou. A diferença é a mesma nos dois casos: +0,198 s
  quando o `ny` pediu primeiro (31 blocos) e +0,181 s quando pediu depois (29).

### Segunda sonda (16:33 às 16:45, uma vez; 384 pedidos, US$ 1,53)

48 conversas lidas, nenhum erro (`lat2.jsonl`, `lat2-read.out`). `strict` − `noflag` até o primeiro bloco de conteúdo:
**+0,077 s** (IC90 [+0,019; +0,103]), mais lento em 34 de 48. **Regra 4: sim.** A marca custa também nas mensagens
seguintes, menos que na primeira. Ficou no meio da previsão (+0,05 a +0,20 s).

### Terceira sonda (17:19 às 17:49, uma vez; 427 pedidos, US$ 1,04)

60 blocos lidos (`lat3.jsonl`, `lat3-read.out`). `base` − braço até o primeiro bloco de conteúdo:

| Braço | Mediana | IC90 | P(> 0) |
|---|---|---|---|
| `no-eager` | +0,025 | [−0,034; +0,048] | 0,737 |
| `omitted` | −0,004 | [−0,065; +0,034] | 0,456 |
| `no-binding` | +0,011 | [−0,015; +0,035] | 0,685 |
| `effort-top` | −0,006 | [−0,036; +0,040] | 0,248 |
| `no-spare` | −0,023 | [−0,097; +0,019] | 0,254 |
| `thread` | +0,045 | [−0,100; +0,218] | 0,667 |

**Regra 5: nenhuma é candidata.** A previsão se confirmou. A marca `strict` é a única peça do formato com custo medido.
Houve outros pedidos meus na mesma conta durante a sonda (as triagens do ciclo 31); os braços são intercalados dentro de
cada bloco, então isso soma ruído, não viés.

### O que isso vale

Com 0,20 s na primeira mensagem e 0,08 s nas outras, a parede do TB cai para ~×0,985 (`wall-by-latency.out`), e a chance
de o critério (b) passar contra o CC pela regra registrada sobe de 0,42 para ~0,7 (k 12). É pouco por tarefa, mas vale
para todo pedido de todo `-p`, sem mudar o que o modelo lê.

**Decisão:** segue como H-N12 (tirar só a marca, mantendo o esquema; é o formato do CC). Medida e PR sim; merge só se o
dono aceitar um caminho de adoção para velocidade, que a regra do goal não tem (`owner-asks-round-ii.md`, item 8).

### De onde vem então a diferença para o Pi na primeira mensagem

Tudo exploratório, com os clientes de verdade:

- a conexão é igual: até o 401 com credencial falsa, 223 ms no Nycode e 233 no Pi (`connect-timeline.py`, 8 pares);
- o cliente é igual, também com o cache de compilação do Node frio e 1 CPU: do início do pedido à conexão, 38 e 35 ms
  (servidor falso);
- a retomada de conversa no servidor (`thread`) existe nos dois, e nenhum primeiro pedido foi recusado na rodada (i)
  (30 e 34 recusas, todas em mensagens seguintes, por `thread_not_found`);
- com a API de verdade e uma mensagem trivial, todas as etapas empatam, o tempo do servidor inclusive. 50 rodadas com os
  quatro CLIs em ordem sorteada (17:49 às 17:56, `first-real-4.jsonl`, `first-message-real.out`), do início do pedido à
  resposta gravada, diferença por rodada, mediana com IC90:
  - Nycode − Pi: **+8 ms** ([−96; +74]). A diferença de +0,31 s da rodada (i) **não se repete**: não é do pedido, nem do
    cliente, nem do Nycode. Fica sem causa conhecida (pode ser do servidor naquelas horas);
  - Nycode − o mesmo sem a marca `strict`: **+95 ms** ([+10; +228]). A marca custa também numa mensagem trivial;
  - Nycode − o mesmo sem a retomada de conversa: +34 ms ([−51; +146]), não mostrado.
