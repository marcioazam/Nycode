# Ciclo 42 (2026-12-23): a conferência que repete o erro de leitura

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-42/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

O A/B da H-N8 (05:53, ADOTA) levou `plan-people-store-v2` de 5 para 13 de 20. As 7 que ainda falham, e as 15 do
controle, falham nos mesmos dois testes e pelo mesmo motivo: o pedido diz "nome de uma palavra -> last ''", e o Nycode
grava o nome em `last` e deixa `first` vazio. As 7 conferiram esse caso. A asserção estava errada do mesmo jeito que o
código: `assert l[1] == Person("", "Cher", 7)`. O modelo escreve o código e a asserção na mesma mensagem, os dois de
memória, e o segundo confirma o primeiro.

Peso: a parte interna do (a) fica em 0,49 (k 10, crédito prudente) com o que a H-N8 mediu, e iria a 0,75 se esta tarefa
chegasse a 19 de 20 (`int-hn8.py`, supondo a H-N3r em 10 de 10). É a maior alavanca que resta fora do TB.

## O que se sabe

- "Specification Grounding Drives Test Effectiveness for LLM Code" (arXiv 2607.06636, jul. 2026,
  <https://arxiv.org/html/2607.06636>): com testador, número de testes e laço de conserto fixos, trocar uma linha do
  prompt (as regras do pedido em lista, um teste por regra) levou o código certo de 62% para 100% nos três modelos
  Claude. Com o código defeituoso à vista, os testes livres caem de 7 para 0 defeitos achados em 24; os escritos regra
  por regra seguem em 24 de 24.
- "Evaluating and Mitigating the Misguidance Effect of Buggy Code in LLM-Generated Unit Tests" (ISSTA 2026,
  <https://arxiv.org/html/2607.22883v1>): em 13 modelos e 233 defeitos reais, mostrar o código com defeito sobe os
  testes que confirmam o defeito de 0,46% para 3,84% e baixa os que o expõem de 8,51% para 2,98%.
- Citar antes de responder ajuda em documento longo (Anthropic, Claude 2, 0,939 para 0,961). Não achei medida de "copiar
  a regra acima da asserção"; é o que a triagem mede.

## Hipótese (H-N21)

A frase da H-N8 já pede "one assertion for each rule and example it states". Falta amarrar a asserção ao texto: a regra
copiada num comentário, com as palavras do pedido, logo acima dela. Copiar obriga a reler. É a mesma frase, com uma
condição a mais; nenhum código novo.

- `h8`, a de hoje: "…: run one assertion for each rule and example it states, and for each list of accepted forms one
  input just outside the list, which must be rejected."
- `q1`: "…: copy each rule and example it states into a comment, word for word, and under it run one assertion whose
  expected value comes from those words, not from your code; for each list of accepted forms also run one input just
  outside the list, which must be rejected."
- `q2`: "…: run one assertion for each rule and example it states, each under a comment that quotes the rule, and for
  each list of accepted forms one input just outside the list, which must be rejected."

## Triagem 1 (escrita às 06:05, antes de qualquer execução)

`quote-emu.py`: o pedido real do `main` com o bloco `<headless>` como a H-N8 o escreve, só a frase muda; API real,
contêiner com `python3`, repositório com um commit, o teste oculto da própria suíte. `plan-people-store-v2` com 20 por
braço e `multi-timekit` com 10 por braço, intercalados, nas CPUs do usuário (~US$ 3).

- **Previsão:** `plan-people-store-v2`: `h8` 12 a 16 de 20, `q1` 18 a 20, `q2` 17 a 20. `multi-timekit`: 9 ou 10 de 10
  nos três. Custo por execução: `q1` 1,05 a 1,15 vez o do `h8`; `q2` 1,03 a 1,12.
- **Regra:** segue a variante que passar em 4 ou mais de 20 que `h8` na primeira e perder no máximo 1 de 10 para ele na
  segunda. Entre duas que seguem, a de mais aprovações nas duas tarefas; no empate, a mais barata. Se nenhuma seguir, a
  hipótese fecha aqui.
- Depois dela, antes de qualquer código: casos fora do bench, com regras que contrariam o costume da linguagem (ganho),
  e as 34 tarefas internas do emulador (dano).

### Resultado da triagem 1 (06:17, US$ 3,3): nenhuma segue

| | `h8` | `q1` | `q2` |
|---|---|---|---|
| `plan-people-store-v2` | 11 de 20 | 13 de 20 | 11 de 20 |
| `multi-timekit` | 10 de 10 | 10 de 10 | 10 de 10 |
| US$ por execução, a primeira | 0,0368 | 0,0381 | 0,0394 |

Fora da previsão (18 a 20 e 17 a 20). Pela regra, a frase com uma cláusula a mais fecha.

`read-people.py` diz por quê: nas 60 execuções a asserção foi escrita **no mesmo comando que o código**. Quando um
comentário trazia a regra com as palavras do pedido, passaram **11 de 11**; sem ela, 24 de 49. A cláusula só foi
obedecida em 3 de 20 (`q1`) e 6 de 20 (`q2`); sem pedir, o modelo já cita em 2 de 20 (`h8`). O que falta não é o
mecanismo, é o modelo segui-lo. Pode ser que citar seja sinal de uma execução mais cuidadosa, e não a causa: a triagem 2
separa isso, porque sobe a obediência de propósito.

## Triagem 2 (escrita às 06:20, antes de qualquer execução): a segunda redação, a última antes de fechar a linha

É a primeira das duas rodadas de correção que a regra do goal permite. O alvo é o mesmo e eu já vi 60 execuções dele,
então o que sair daqui só vale depois do A/B, com execuções novas.

- `f1`, formato explícito: "Before the final reply, check the result against the request line by line, with one
  assertion for each rule and example it states and, for each list of accepted forms, one input just outside the list,
  which must be rejected. Write each one as two lines: a comment with the rule copied from the request, then the
  assertion."
- `t1`, a conferência antes: "Write the check before the work: from the request alone, one assertion for each rule and
  example it states, and for each list of accepted forms one input just outside the list, which must be rejected. Run it
  before the final reply."
- `ft`, as duas: "Write the check before the work, from the request alone: for each rule and example it states, a
  comment that copies it and one assertion under it, and for each list of accepted forms one input just outside the
  list, which must be rejected. Run it before the final reply."
- `plan-people-store-v2`, 20 por braço, mais 10 do `h8` na mesma hora (US$ 2,6).
- **Previsão:** `f1` 15 a 19, `t1` 14 a 19, `ft` 17 a 20; regra citada em 14 ou mais de 20 em `f1` e `ft`.
- **Regra:** segue a de mais aprovações, com 17 ou mais de 20 (contra 0,60 do `h8`: 24 de 40 no A/B e aqui, p 0,04), se
  em `multi-timekit` ela passar em 9 ou mais de 10. No empate, a mais barata. Se nenhuma chegar a 17, a linha fecha.
- Quem seguir vai aos casos fora do bench (`mk-heldout.py`, seis, escritos às 06:06, antes de qualquer execução deles;
  cada um tem uma regra contra o costume da linguagem, e o teste oculto reprova a leitura trocada) e às 34 tarefas
  internas do emulador, as duas com `h8` ao lado.

### Resultado da triagem 2 (06:28, US$ 2,6): segue a `ft`

| | `h8` | `f1` | `t1` | `ft` |
|---|---|---|---|---|
| `plan-people-store-v2` | 6 de 10 | 16 de 20 | 11 de 20 | **20 de 20** |
| citou a regra acima da asserção | 1 de 10 | 7 de 20 | 0 de 20 | 18 de 20 |
| US$ por execução | 0,0347 | 0,0387 | 0,0374 | 0,0386 |

- A causa ficou separada: escrever a conferência antes, sem citar (`t1`), não muda nada; citar é o que muda. Somando as
  duas triagens, quem citou passou em 37 de 37, e quem não citou, em 51 de 93.
- **Defeito achado antes do código (`check-file.py`):** com a `ft`, 19 de 20 execuções deixam a conferência no projeto
  (`tests/test_people.py`), que ninguém pediu; com a `h8`, nenhuma. Num projeto de verdade é mudança a mais, e no TB há
  tarefas que reprovam por arquivo sobrando. A triagem 3, que já rodava com a `ft`, foi parada às 06:28 sem nenhuma
  execução terminada.

### Conserto do lugar do arquivo (escrito às 06:29, antes de qualquer execução dele)

- `ft2` = `ft` com "in a temporary file": "Write the check before the work, in a temporary file, from the request alone:
  for each rule and example it states, a comment that copies it and one assertion under it, and for each list of
  accepted forms one input just outside the list, which must be rejected. Run it before the final reply."
- `plan-people-store-v2` com 20 e `multi-timekit` com 10. **Previsão:** 18 a 20 e 9 ou 10; nenhum arquivo de conferência
  deixado no projeto. **Regra:** 17 ou mais de 20, 9 ou mais de 10, e no máximo 1 das 30 com arquivo deixado no projeto.
  Senão, a linha fecha: esta é a segunda e última correção de texto.

## Duas pistas do TB lidas no caminho (06:20)

Varredura de traços dentro da mesma tarefa, nas 3.412 execuções guardadas que terminam com resposta (`trait-scan.py`):
quase tudo é ruído (até ~1 ponto, z perto de 1). O que se destaca já tinha hipótese (H-N10, H-N19), menos um caso:

- `polyglot-c-py`: a execução tenta `python3 main.py.c`, a imagem não tem `python3`, e ela entrega sem nunca ter rodado
  a parte em Python, que tem erro de sintaxe. `never-ran-scan.py`: 7 falhas em 11 quando tentou e nunca teve o programa,
  4 em 35 nas outras. Com `overfull-hbox` (5 em 29 contra 1 em 17), no máximo 0,38 ponto do TB. Candidato pequeno, para
  depois da linha principal.
- Contar "programa que não existe" como não rodado no gatilho da H-N19 traria 47 execuções com 5 falhas
  (`not-found-scan.out`). Não vale; a H-N19 fica como está.

**Resultado do conserto (06:32, US$ 1,1): segue.** `plan-people-store-v2` 20 de 20, `multi-timekit` 10 de 10, e a
conferência em `/tmp` nas 30, nenhuma no projeto. US$ 0,0376 por execução (`h8`: 0,0361 nas 30 da manhã). O primeiro
pedido fica 23 tokens maior que o da frase da H-N8 e 90 maior que o do `main`, pela contagem do provedor.

## Triagem 3 (escrita às 06:27, sem nenhuma execução destas; às 06:29 a `ft` deu lugar à `ft2`): ganho fora do alvo e dano

Sempre `ft2` contra `h8`, intercalados, nas mesmas condições.

1. `multi-timekit`: medida com o conserto acima.
2. **Seis casos fora do bench** (`heldout/`), 6 por braço em cada, 36 por braço (~US$ 2). Previsão: `h8` 28 a 35 de 36,
   `ft` 32 a 36; custo por execução 1,0 a 1,15 vez. Regra: `ft2` não perde mais de 1 no total para o `h8`. Se o `h8`
   acertar tudo, o teste só mostra ausência de dano, e isso vai dito.
3. **As 34 tarefas internas do emulador** (s4, s5, s8, s9, menos as duas do alvo), 2 por braço em cada (~US$ 7).
   Previsão: diferença de −2 a +3 em 64; `beh-short-contract` 0 nos dois; custo 1,00 a 1,10 vez. Regra: `ft2` perde no
   máximo 2 no total, nenhuma tarefa vai de 2 de 2 para 0 de 2, e o custo fica em até 1,10 vez o do `h8`.

Se as três passarem, a H-N21 vira PR em cima do #662 e vai a A/B contra a frase da H-N8, com o TB na guarda.

### Resultado parcial da triagem 3 (parada às 06:44)

- **Casos fora do bench: 36 de 36 nos dois braços.** Pela regra, segue. Só mostra ausência de dano: o `h8` já acertava
  tudo. O custo foi de 1,22 vez nesses casos pequenos, fora da previsão (1,0 a 1,15).
- **As 34 internas: parada com 50 de 136 execuções, por defeito do instrumento.** O custo vinha em 1,19 vez nas 24
  tarefas completas, acima do limite de 1,10. O que cresce não é o comentário (190 caracteres), é a conferência inteira,
  de 4,1 mil para 7,6 mil caracteres no comando que a contém: com a `h8` várias execuções nem conferem.

## O precipício de custo nas internas, e o `python` que não existe (06:42)

`int-hn21.py` (300 simulações): a parte interna do (a) depende do US$/acerto contra o Pi, e ele cai de uma vez.

| Custo interno somado | P(US$/acerto contra o Pi passar) | P(parte interna), k 10, crédito prudente |
|---|---|---|
| ×1,26 (H-N8 e H-N3r a ×1,10) | 1,00 | 0,49 |
| ×1,39 (mais a H-N21 a ×1,10) | 0,73 | 0,59 |
| ×1,43 (H-N8 e H-N3r a ×1,25) | 0,01 | 0,01 |
| ×1,51 ou mais | 0,00 | 0,00 |

A H-N8 já usou ×1,145. Daqui para a frente, custo nas internas vale tanto quanto acerto.

- **De onde sai folga** (`python-miss.py`): as internas rodam nesta máquina, que tem `python3` e não tem `python`. Em
  59% a 66% das execuções do Nycode, e em 57% das do Pi, o modelo chama `python`, recebe "command not found" e reenvia o
  comando. No braço da H-N8 uma execução dessas custa **1,19 vez** as outras da mesma tarefa, porque o teste vai de novo
  inteiro (no controle, 1,03). A H-N11 (#666, última da fila) já traz a linha "Not on PATH at start: python"; o A/B dela
  só mede o TB.
- A imagem do emulador tem `python`. Então a triagem 3 comparava custo num ambiente que não é o das internas: ali a
  `ft2` não ganha a vantagem de ter a conferência num arquivo (o reenvio é só `python3 /tmp/check.py`).
- **Fechado aqui:** encerrar a execução sem a última chamada do modelo. A entrada dela é 5,0% do custo nas internas e
  4,4% no TB (`last-request.out`), pouco para um protocolo em que o modelo afirma antes de ver o resultado.

## Triagem 4 (escrita às 06:46, antes de qualquer execução dela): custo e dano no ambiente certo

Imagem `g18c42:py3-only` (a mesma, sem `python`). As 36 tarefas internas do emulador, 2 por braço: `h8`, `ft2`, e as
duas com a linha da H-N11 (`h8-n`, `ft2-n`), intercaladas. 288 execuções, ~US$ 15.

- **Previsão:** `python` ausente chamado em 50% a 70% das execuções de `h8` e `ft2` e em até 10% das com a linha. Custo:
  `h8-n` 0,88 a 0,95 do `h8`; `ft2` 1,02 a 1,15 do `h8`; `ft2-n` 1,02 a 1,12 do `h8-n`. Acerto igual, fora
  `plan-people-store-v2`.
- **Regras, escritas agora:**
  1. Se `h8-n` custar até 0,95 do `h8`, a H-N11 vai para a frente da fila e o A/B dela ganha a parte interna.
  2. A H-N21 só segue se `ft2-n` custar até **1,05 vez o `h8`** (o que a soma aguenta com a H-N3r), perder no máximo 2
     no total para o `h8-n` e nenhuma tarefa for de 2 de 2 para 0 de 2. Senão, fecha, com o acerto registrado e o custo
     como motivo.

**Resultado da triagem 4 (parada às 06:55, por futilidade, com 61 de 288 execuções): a H-N21 fecha pelo custo.** Nas 15
tarefas com os quatro braços, contra o `h8`: `ft2` 1,31, `ft2-n` 1,21 (limite: 1,05), `h8-n` 0,99. O acerto dela fica
registrado (40 de 40 contra 17 de 30 em `plan-people-store-v2`), e o motivo do fechamento é este custo. A linha da H-N11
vale pouco nas internas: 0,99 e 0,92 nos dois pares, e não os ~10% que a conta dentro da tarefa sugeria (quem erra o
nome do programa também roda mais comandos). A regra 1 não se cumpre: a H-N11 fica onde está na fila.

## Onde o custo da H-N8 não compra nada (06:50): hipótese H-N22

Custo por tarefa do A/B da H-N8 (tratamento sobre controle, internas), separado por um fato do repositório:

| Repositório da tarefa | Tarefas | Custo do controle | Custo extra da frase | Ganho de acerto |
|---|---|---|---|---|
| com testes (`hard`, `behavior`) | 18 | US$ 1,861 | +US$ 0,256 (×1,138) | nenhum: já passam (menos `beh-short-contract`, alvo da H-N3r) |
| sem testes (`multi`, `plan`) | 22 | US$ 0,611 | +US$ 0,103 (×1,169) | os dois da H-N8 |

71% do custo extra está onde já existe teste para rodar. A frase manda escrever uma conferência própria também ali.

**H-N22:** a conferência própria só onde o projeto não tem teste para a mudança; onde tem, basta rodá-los. É hábito de
engenharia, não regra de tarefa. O mecanismo é outro (não repetir o que já existe), e o dado que o motiva é o custo por
tarefa do A/B da H-N8, não a leitura das falhas. A segunda parte dela, a regra citada, vem da H-N21 e tem o texto da
`ft2` sem mudança. Fica dito que é a sexta redação lida pela mesma tarefa-alvo no emulador: só o A/B, com execuções
novas, decide.

- `c1`: "If the project has no tests for the change, write the check before the work, in a temporary file, from the
  request alone: for each rule and example it states, a comment that copies it and one assertion under it, and for each
  list of accepted forms one input just outside the list, which must be rejected. Before the final reply, run the check,
  or the project's tests."
- `c2`, só o corte de custo, sem a citação: "Before the final reply, run the project's tests. Where it has none for the
  change, check the result against the request line by line: run one assertion for each rule and example it states, and
  for each list of accepted forms one input just outside the list, which must be rejected."

### Triagem 5 (escrita às 06:50; às 06:56, sem nenhuma execução dela, o `h8-n` entrou intercalado)

Imagem sem `python`, linha da H-N11 nos três braços. Primeiro `plan-people-store-v2` com 20 e `multi-timekit` com 10 do
`c1-n` (~US$ 1,2); se reprovarem, só `h8-n` e `c2-n` seguem. Depois as 36 internas do emulador, 2 por braço, `h8-n`,
`c1-n` e `c2-n` intercalados (~US$ 12).

- **Previsão:** custo total contra o `h8-n`: `c1-n` 0,93 a 1,02 (nas com testes 0,88 a 0,97, nas sem testes 1,05 a
  1,15); `c2-n` 0,88 a 0,96. `c1-n`: 18 a 20 de 20 e 9 ou 10 de 10; `c2-n` igual ao `h8-n` em `plan-people-store-v2`.
- **Regra:** a `c1` vira PR se passar em 17 ou mais de 20 e 9 ou mais de 10, custar no total até 1,00 vez o `h8-n`,
  perder no máximo 2 no total para ele e não derrubar nenhuma tarefa de 2 de 2 para 0 de 2. Se só o custo da `c2`
  cumprir (até 0,95, sem dano), a `c2` vira a candidata. Se nenhuma, a linha fecha e a H-N8 fica como foi adotada.

#### Primeira metade da triagem 5 (06:58): a `c1` sai

`c1-n`: `plan-people-store-v2` **14 de 20** (regra: 17), `multi-timekit` 10 de 10. A condição no começo da frase
derrubou a obediência: citou a regra em 6 de 20, contra 13 a 18 da `ft` e da `ft2`. Quem citou passou, de novo: 6 de 6.
Somando as quatro triagens, **56 de 56 com a regra citada, 66 de 114 sem**. Seguem só `h8-n` e `c2-n` nas 36.

## H-N23 (07:00): o campo que obriga a citar

A frase pede e o modelo obedece quando quer. Um campo obrigatório no esquema da ferramenta não depende disso: com
`strict`, a API só aceita a chamada com os campos na ordem do esquema. Se o `bash` pedir primeiro as regras que o
comando implementa ou confere, o modelo as reescreve **antes** do código, no lugar em que o erro nasce, e não depois, na
conferência. O custo é o das palavras citadas (100 a 300 tokens por comando que escreve), não o de uma conferência duas
vezes maior.

- O que se sabe: repetir o pedido para o modelo ajuda sem raciocínio e quase nada com ele (arXiv 2512.14982: 5 vitórias,
  1 derrota, 22 empates em 28), então trazer o pedido de volta pelo harness, sem o modelo escrever, não promete. Aqui
  quem escreve é o modelo. O Claude Code tem um campo parecido no `Bash` (`description`), com outro fim.
- Campo novo, primeiro do esquema do `bash`, obrigatório: `rules`, "Write this first: the rules and examples of the
  request that this command implements or checks, in the request's own words, one per line. Empty when the command only
  looks."
- `h8-nr`: a frase da H-N8 com o campo. `l8-nr`: só a metade da frase que o campo não cobre, com o campo: "For each list
  of accepted forms the request gives, run one input just outside the list before the final reply: it must be rejected."

### Triagem 6 (escrita às 07:00, antes de qualquer execução dela)

Mesma imagem sem `python`, linha da H-N11 nos dois. `plan-people-store-v2` com 20 e `multi-timekit` com 10 por braço
(~US$ 2,3), contra o `h8` das outras triagens (17 de 30) e o do A/B (13 de 20).

- **Previsão:** `h8-nr` 17 a 20 de 20 e 10 de 10; `l8-nr` 15 a 20 e 8 a 10. Custo na primeira contra US$ 0,036: `h8-nr`
  1,05 a 1,15; `l8-nr` 0,90 a 1,02.
- **Regra:** segue quem passar em 17 ou mais de 20 e 9 ou mais de 10; se os dois, o mais barato. Depois, as 36 internas
  contra o `h8-n`, com o limite de custo da H-N22 (até 1,00) e as mesmas regras de dano. Se nenhum passar, a linha
  fecha.

## H-N22, correção 1 (07:03): quem decide se há teste é o Nycode, não o modelo

A `c1` pediu ao modelo que julgasse a condição, e o preço foi a obediência ao resto. A condição é um fato do disco: há
ou não arquivo de teste no projeto. O Nycode pode vê-lo antes do primeiro pedido, com o reconhecedor que já tem
(`isTestFilePath`, `completion-gate/test-skips.ts`), numa varredura limitada, e mandar uma frase ou a outra:

- **sem arquivo de teste no projeto:** a frase da `ft2`, sem mudar uma palavra (40 de 40 em `plan-people-store-v2` com a
  `ft`);
- **com arquivo de teste:** "Before the final reply, run the project's tests." e mais nada. É onde estavam 71% do custo
  extra da H-N8 e nenhum ganho dela.

Nas suítes internas a regra separa exatamente: 22 casos sem teste (`plan`, `multi`), 20 com (`hard`, `behavior`,
`security` com repositório). Conta prevista contra o `main`: (1,861 × 1,02 + 0,611 × 1,25 + 0,066 × 1,1) / 2,538 =
**×1,08**, no lugar do ×1,145 da H-N8.

### Triagem 7 (escrita às 07:03, antes de qualquer execução dela)

`w1-n`: a frase escolhida pela regra, no emulador pelos arquivos do caso. Imagem sem `python`, linha da H-N11. As 36
internas, 2 por braço, contra o `h8-n` da triagem 5 (mesma manhã, mesma imagem); mais `plan-people-store-v2` com 20 e
`multi-timekit` com 10, que recebem a `ft2` com a linha da H-N11 (~US$ 7 ao todo).

- **Previsão:** 18 a 20 de 20 e 9 ou 10 de 10. Custo contra o `h8-n`: 0,86 a 0,95 nas 18 com testes, 1,05 a 1,20 nas 18
  sem; no total, 0,90 a 1,00.
- **Regra:** vira PR se passar em 17 ou mais de 20 e 9 ou mais de 10, custar no total até 1,00 vez o `h8-n`, perder no
  máximo 2 no total para ele e não derrubar nenhuma tarefa de 2 de 2 para 0 de 2. Senão, fecha, e só resta uma correção.

### Resultado das triagens 5, 6 e 7 (07:15): a `w1` cumpre todas as regras e vira PR

| | `h8-n` (a frase da H-N8) | `c2-n` | `w1-n` (o Nycode decide) |
|---|---|---|---|
| `plan-people-store-v2` | 17 de 30 e, no A/B, 13 de 20 | | **20 de 20** |
| `multi-timekit` | 10 de 10 e, no A/B, 19 de 20 | | 10 de 10 |
| 36 internas, aprovações de 72 | 70 | 69 | 70 |
| custo, 18 com testes | 1 | 0,978 | **0,854** |
| custo, 18 sem testes | 1 | 0,987 | 1,062 |
| custo, total | 1 | 0,980 | **0,901** |
| execuções que deixam a conferência no projeto | 21 de 72 | 25 de 72 | 0 (2 editam um teste que já existia) |

- Dentro da previsão nas quatro medidas (0,86 a 0,95; 1,05 a 1,20; 0,90 a 1,00; 18 a 20 e 9 ou 10). As 2 falhas dos três
  braços são `beh-short-contract`, alvo da H-N3r.
- A `c2` não chega a 0,95 e sai. A H-N23 (campo obrigatório) sai pela regra: `h8-nr` 15 de 20, `l8-nr` 5 de 20. O modelo
  preenche o campo com um resumo ("Implement v2 format"), não com as palavras do pedido.
- Efeito que eu não previa: a frase da H-N8 deixa um arquivo de teste no projeto em 21 de 72 execuções (`test_all.py`
  nas `multi`), e a nova em nenhuma.
- Conta para a soma: ×1,145 da H-N8 (medido) × 0,901 (emulador) = ×1,03 sobre o `main`, no lugar de ×1,145.
- **Contagem refeita** (`copied.py`, 07:18, só com as palavras do próprio pedido, todas as triagens): com a regra
  copiada, 69 de 70; sem ela, 93 de 160. Os "37 de 37" e "56 de 56" de cima contavam também "one word" em inglês e
  deixavam a última leva de fora.
- Limites: as triagens leram a mesma tarefa-alvo oito vezes com textos diferentes; o ganho de acerto fora dela não foi
  mostrado (os seis casos de fora do bench não distinguiram ninguém). O A/B, com execuções novas, decide.

## Triagem 8 (escrita às 07:43, antes de qualquer execução dela): dano no TB

Em 83 das 89 tarefas do TB 2.1 com imagem local não há arquivo de teste, então elas recebem a frase longa. O A/B da
H-N22 só mede 11, escolhidas entre as que o Nycode mais perde. Aqui vão as outras: as 38 tarefas fora da área de
segurança que o Nycode passou 4 de 4 na rodada (i), com parede mediana de até 80 s, sem as da parte B e sem as que têm
arquivo de teste. `h8` contra `ft2`, 2 por braço, intercalados, imagem e verificador oficiais, no emulador (~US$ 6).

- **Previsão:** 74 a 76 de 76 nos dois; custo do `ft2` 1,00 a 1,12 vez o do `h8`.
- **Regra:** é sinal de dano, e a H-N22 volta para a mesa antes do A/B, se o `ft2` perder 4 ou mais no total para o
  `h8`, ou se uma tarefa for de 2 de 2 para 0 de 2 e repetir isso em mais 4 por braço; ou se o custo passar de 1,20 vez.
  Senão, o A/B segue como está registrado.

## Triagem 9 (escrita às 07:48, antes de qualquer execução dela): pedidos do dia a dia

As suítes só têm tarefas com regras para conferir. Um `-p` de verdade também recebe pergunta, correção de uma palavra e
renomeação. Oito pedidos a um projeto pequeno sem testes (`mk-daily.py`), 4 por braço, `h8`, `ft2` e `none` (o pedido do
`main`), ~US$ 1. Passa quem atende o pedido e não deixa no projeto um arquivo que ninguém pediu.

- **Previsão:** 32 de 32 nos três, com uma ou outra sobra no `h8`; custo do `ft2` até 1,15 vez o do `h8` e até 1,30 vez
  o do `none`.
- **Regra:** se o `ft2` deixar arquivo no projeto em 2 ou mais execuções, ou escrever uma conferência em mais de 2 das
  12 perguntas (`explain`, `which-function`, `largest`), o texto ganha emenda antes do PR. O custo só se relata.

## Triagem 10 (escrita às 07:51, antes de qualquer execução dela): a frase curta em quem só pergunta

Da revisão de código (`lanes/review-hn22-code.md`): num projeto com testes, "Before the final reply, run the project's
tests." também vai para quem só fez uma pergunta, e rodar a suíte inteira por nada custa e pode levar o modelo atrás de
falhas que não são da mudança. Alternativa, `rt2`: "If you changed files, run the project's tests before the final
reply." A `c1` mostrou que uma condição no começo pode tirar obediência; aqui a frase só tem um pedido.

1. Os oito pedidos do dia a dia no mesmo projeto com dois testes que passam (`daily-t`), 4 por braço: `rt`, `rt2`, `h8`.
2. As 18 internas com testes, 2 por braço: `rt2-n` contra o `w1-n` (que ali é o `rt`) e o `h8-n` das triagens 5 e 7.

- **Previsão:** nas 3 perguntas o `rt` roda os testes em 3 a 9 de 12 e o `rt2` em 0 a 1; nos 5 pedidos de mudança os
  dois em 16 ou mais de 20. Nas 18 internas, `rt2-n` com 33 a 34 de 36 e custo 0,97 a 1,03 vez o do `rt`.
- **Regra:** o `rt2` entra no PR se rodar os testes em menos perguntas que o `rt`, em pelo menos 80% das mudanças em que
  o `rt` rodou, perder no máximo 1 nas 18 internas e custar até 1,03 vez. Senão fica o `rt`.

### Resultado da triagem 9 (07:51): sem dano, mas a regra pede emenda

32 de 32 nos três braços e nenhum arquivo deixado no projeto. O `ft2` custou 1,28 vez o `h8` (US$ 0,0082 contra 0,0064),
fora da previsão (1,15), e escreveu uma conferência em 3 das 12 perguntas (as três em `largest`, uma listagem). Pela
regra, o texto muda antes do PR.

### Resultado da triagem 10 (08:06): a `rt2` entra

| | `h8` | `rt` | `rt2` |
|---|---|---|---|
| perguntas em que os testes rodaram, de 12 | 0 | 12 | **0** |
| mudanças em que os testes rodaram, de 20 | 7 | 20 | **20** |
| pedidos atendidos, de 32 | 32 | 32 | 32 |
| US$ por pedido | 0,0062 | 0,0063 | 0,0057 |
| 18 internas com testes: aprovações, de 36 | 34 | 34 | 34 |
| custo nelas contra o `h8-n` | 1 | 0,854 | 0,865 |

Cumpre as quatro partes da regra. E mostra um ganho que eu não procurava: num projeto com testes, a frase da H-N8 só
leva o modelo a rodá-los em 7 de 20 mudanças; a curta, em 20 de 20.

## H-N22, correção 2, a última (07:53): os dois textos

A correção 1 foi o Nycode decidir no lugar do modelo. Esta junta o que as revisões de código e de bancada e a triagem 9
pediram:

- a varredura ganha regra própria (nomes de RSpec, Jest, xUnit, JUnit, bats; dados em `test/` não contam), limite de
  10.000 entradas lidas aos poucos, e o projeto abaixo de uma pasta de usuário que é repositório;
- frase curta: `rt2`, se a triagem 10 a confirmar;
- frase longa, `ft4` = `ft2` + "Skip it when no file has to change." A exceção vai no fim, para não tirar força do
  começo, como tirou a condição da `c1`.

### Triagem 11 (escrita às 07:53, antes de qualquer execução dela)

`ft4` (com a linha da H-N11 na imagem sem `python`, como as triagens 5 e 7): `plan-people-store-v2` 20, `multi-timekit`
10, as 18 internas sem teste 2 vezes; e os oito pedidos do dia a dia, 4 vezes, na imagem de antes (~US$ 2,5).

- **Previsão:** 18 a 20, 9 ou 10, 35 ou 36 de 36 com custo 0,97 a 1,04 vez o da `ft2` (triagem 7); conferência em 0 ou 1
  das 12 perguntas; custo do dia a dia 1,10 a 1,25 vez o `h8`.
- **Regra:** a `ft4` entra se passar em 17 ou mais de 20 e 9 ou mais de 10, perder no máximo 1 nas 18, custar até 1,05
  vez a `ft2` nelas e escrever conferência em no máximo 1 pergunta de 12. Senão fica a `ft2`, com o custo do dia a dia
  dito nos limites da ADR. Não há outra correção.

## Erro meu, achado às 07:57: a "sobra" era entrega pedida

As dez tarefas `multi` pedem módulos "com testes próprios". O arquivo de teste que a frase da H-N8 deixa no projeto em
21 de 72 execuções é, nelas, o que o pedido manda entregar. Eu tinha contado como sobra (triagens 2, 5, 7 e o relato
delas). Contado direito (`asked-tests.py`): nas `multi`, a frase da H-N8 entrega os testes no projeto em 35 de 37
execuções; a `ft2`, a `ft` com arquivo temporário, em **0 de 48**: escreve tudo em `/tmp` e entrega os módulos sem
teste. O verificador da suíte só olha os módulos, então nem o acerto nem o A/B mostrariam. Sem conserto, a H-N22 não
segue, com qualquer custo.

A triagem 11 foi parada às 07:58, sem eu ler o resultado dela. O texto da correção 2, a última, muda antes de ser
medido:

- `ft5`: "Write the check before the work, in the tests that the request asks for or else in a temporary file, from the
  request alone: for each rule and example it states, a comment that copies it and one assertion under it, and for each
  list of accepted forms one input just outside the list, which must be rejected. Run it before the final reply. Skip it
  when no file has to change."

### Triagem 12 (escrita às 07:58, antes de qualquer execução dela)

O mesmo desenho da 11, com a `ft5` no lugar da `ft4`: `plan-people-store-v2` 20, `multi-timekit` 10, as 18 internas sem
teste 2 vezes, e os oito pedidos do dia a dia, 4 vezes.

- **Previsão:** 18 a 20; 9 ou 10; 35 ou 36 de 36; nas `multi`, testes no projeto em 28 a 30 de 30; custo nas 18 de 0,95
  a 1,05 vez o da `ft2`; conferência em 0 ou 1 das 12 perguntas.
- **Regra:** a `ft5` entra se passar em 17 ou mais de 20 e 9 ou mais de 10; perder no máximo 1 nas 18; **entregar testes
  no projeto em 27 ou mais das 30 execuções `multi`**; custar até 1,08 vez a `ft2` nelas; não deixar conferência no
  projeto nas `plan`; e escrever conferência em no máximo 1 pergunta de 12. Se falhar em qualquer uma, a H-N22 fecha e a
  H-N8 fica como foi adotada. Não há outra correção.
- O A/B passa a ter a entrega dos testes pedidos como condição de adoção, contada nos diffs guardados.

### Resultado da triagem 12 (08:09): a frase longa fecha, e com ela a H-N22

| Medida | Regra | `ft5` |
|---|---|---|
| `plan-people-store-v2` | 17 de 20 | 17 de 20 |
| `multi-timekit` | 9 de 10 | 10 de 10 |
| 18 internas sem teste, perdas | no máximo 1 | 0 de 36 |
| testes pedidos entregues no projeto | 27 de 30 | 27 de 30 |
| conferência em perguntas | no máximo 1 de 12 | 0 |
| conferência deixada no projeto onde o pedido não fala em teste | nenhuma | **2 de 20** |

Falhou na última, que eu tinha escrito antes. A regra diz que uma falha fecha, e não há outra correção de texto. O
motivo de fundo está na segunda leitura: com a cláusula do lugar, a regra só foi copiada em 5 de 20 (13 a 18 com a `ft`
e a `ft2`). As três versões que funcionam em `plan-people-store-v2` são as que desviam os testes pedidos; a que não
desvia perde a força.

**O que fica registrado da H-N22:** copiar a regra do pedido acima da asserção resolve a leitura errada (87 de 88 contra
112 de 182, em todas as triagens), mas nenhuma redação de uma frase só conseguiu isso sem outro dano, em cinco
tentativas. A triagem 8 (dano no TB da `ft2`) foi parada às 08:10 com 28 por braço, 27 e 27 aprovações, custo 1,08: não
serve mais para nada.

## H-N24 (08:10): só a frase curta

É a segunda hipótese da H-N22, que tinha regra própria e passou nela (triagem 10): **num projeto com testes, a frase de
verificação manda rodá-los, e não escrever outra conferência.** No projeto sem testes nada muda: vai a frase da H-N8,
byte a byte.

- Mecanismo: o Nycode olha o disco uma vez por sessão (`projectHasTests`) e escolhe a frase. Texto: "If you changed
  files, run the project's tests before the final reply."
- O que já se viu: 18 internas com testes, 34 de 36 nos dois textos, custo 0,865; no dia a dia, testes rodados em 20 de
  20 mudanças contra 7 de 20, e em nenhuma pergunta.
- Alcance: 20 das 50 tarefas internas (`s8`, `s9`, `s11`) e 6 das 89 do TB com imagem local. As outras recebem o mesmo
  pedido nos dois braços.
- Conta prevista: custo interno somado ×1,145 (H-N8) × 0,90 = ×1,03 sobre o `main`; acerto igual. É o caminho B do goal
  (o custo cai, o acerto não).

### Triagem 13 (escrita às 08:10, antes de qualquer execução dela): as 6 tarefas do TB que têm testes

O risco é a frase levar a rodar uma suíte enorme: a imagem de `fix-ocaml-gc` tem 1.797 arquivos de teste do OCaml. As
seis, `h8` contra `rt2`, 4 por braço, imagem e verificador oficiais (~US$ 6).

- **Previsão:** 22 a 24 de 24 nos dois; parede mediana do `rt2` até 1,3 vez; nenhum tempo esgotado a mais.
- **Regra:** a H-N24 só vira PR se o `rt2` perder no máximo 1 no total, não tiver mais tempos esgotados que o `h8` e a
  parede somada das seis for até 1,3 vez.

**Resultado (09:53, US$ 4,7): pela regra, a H-N24 não vira PR.** 48 de 48 medidas (uma célula refeita: a conexão com a
API caiu na primeira vez).

| | `h8` | `rt2` | regra |
|---|---|---|---|
| aprovações | 16 de 24 | 15 de 24 | até 1 a menos: cabe |
| tempos esgotados | 2 | 3 | não pode ter mais: **não cabe** |
| parede somada | 9.924 s | 9.923 s | até 1,3 vez: cabe |

- Os 5 tempos esgotados são da `schemelike-metacircular-eval`, que nas execuções guardadas do Nycode passa cortada no
  prazo em 10 de 16; aqui passou nas 8. Duas das seis tarefas deram 0 de 4 nos dois braços, contra a previsão de 22 a 24
  de 24.
- A regra era ruim: com essa taxa e 4 execuções por braço, ela falha em 0,36 das vezes sem efeito nenhum. Ainda assim
  foi escrita antes, e o resultado não muda a regra depois de visto.
- **O que fica decidido:** a H-N24 para aqui, sem PR; a frase da H-N8 fica como está. Ela só volta se o custo interno
  somado das hipóteses adotadas pedir (a H-N3r diz isso em seguida), e então com uma segunda triagem declarada antes,
  com tamanho e margem que separem efeito de ruído. O código, o pré-registro e as ferramentas ficam guardados na árvore
  `nycode-h-n21`.

### O que as revisões da H-N24 acharam (08:39 e 08:42)

- **Código** (`lanes/review-hn24-code.md`): a regra dos nomes custava tempo quadrático na profundidade da pasta (13 s
  numa árvore hostil de 790 níveis; agora 29 ms, olhando só o nome de cada entrada), um erro de leitura saía da função,
  e `Latest.java` contava como teste. Corrigidos com teste, vermelho antes.
- **Bancada** (`lanes/review-hn24-tools.md`): as 8 tarefas de segurança rodam num serviço de exemplo com testes, então o
  pedido delas também muda. Entraram no A/B, com condição própria. O número de tokens e o poder ganharam arquivo
  (`count-rt2.out`, `hn24-power.out`).
- A lista das 6 tarefas do TB vem agora de uma sonda exata, com a função do PR dentro de cada imagem (`tb-probe.out`): 6
  de 89 com teste, 83 sem, nenhuma dúvida. A consulta leva 2 ms na mediana e 61 ms no pior caso.
