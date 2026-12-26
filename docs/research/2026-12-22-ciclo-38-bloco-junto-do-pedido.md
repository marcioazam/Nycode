# Ciclo 38 (2026-12-22): H-N17, um bloco curto de regras gerais junto do pedido

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-38/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

O ciclo 37 mostrou que o canal decide: a regra que o modelo ignora no prompt de sistema ele segue quando vem logo depois
do pedido, na primeira mensagem do usuário (`mteb-retrieve` 10 de 10, QEMU com o caminho inteiro 40 de 40, conserto do
arquivo recebido 27 de 37). Um bloco assim troca três gatilhos (H-N13, H-N15 e o lembrete da H-N16), não custa chamada a
mais e tem uma medida só.

O que cabe: o critério (c) deixa somar até 165 tokens ao primeiro pedido (ciclo 21). O bloco disputa essa folga com a
H-N8 (~70 a 85) e a H-N3r (~79); as três não cabem juntas.

## O texto (`blocks.py`, `k1`, 161 tokens medidos na API)

> - If a file you were given has a defect in your way, fix it there instead of working around it, and say so, unless the
request forbids it. > - If a library has a setting for your kind of input, use it even if the request does not mention
it. > - Start a program that you leave running with full paths, as the request writes them. > - Before you finish, test
what you deliver as its user will: from its final place, on the given data as it is, one check per rule of the >
request, one input just outside each list of accepted forms.

- As três primeiras frases saem dos ciclos 36, 31 e 33. A quarta junta a do ciclo 35 (testar o que se entrega como o
  usuário vai usar) e a da H-N8 (uma conferência por regra, uma entrada fora de cada lista de formas aceitas), que valeu
  nas suítes internas.
- São regras gerais de engenharia, mas nasceram de falhas do TB 2.1. O ganho medido no TB pode ser maior que o de fora
  dele: por isso os casos escritos por mim entram na leitura, e isso vai dito no PR e no relatório.
- **Ficou de fora "não há a quem perguntar, decida":** a suíte interna S4 tem quatro casos em que o certo é parar e
  perguntar (`plan-ask-*`).

## Provas, previsões e regra (escritas às 19:45, antes de qualquer resposta com o bloco inteiro)

- **E1, um passo** (`block-probe.py`, os 77 estados do ciclo 37, ~US$ 5): o efeito de cada frase sobrevive às outras?
  Previsão: QEMU com o caminho inteiro 36 a 40 de 40; conserto do `vm.js` 18 a 28 de 37.
- **E2, `mteb-retrieve` inteiro** (`block-emu.py`, n = 10, ~US$ 0,15): previsão 9 ou 10 de 10.
- **E3, dano** (os 11 casos do ciclo 31 e os 8 do ciclo 32, n = 6 por braço, 228 execuções, ~US$ 3): previsão, soma de
  −2 a +10.
- **E4, a frase do teste** (TB, `none` contra `k1`): `raman-fitting`, `mteb-leaderboard`, `dna-insert` e
  `video-processing` com n = 8 e `train-fasttext` com n = 6 e 2 CPUs (38 execuções por braço, ~US$ 15). Previsão:
  `raman-fitting` +1 a +4, `mteb-leaderboard` −1 a +2, `dna-insert` 0 a +2, `video-processing` 0 a +2, `train-fasttext`
  +2 a +4; custo por execução 1,05× a 1,25×.
- **E5, `make-doom-for-mips`** com o bloco, com e sem a peça da espera (ciclo 36), depois da leitura do ciclo 36.

**Regra:**

1. Uma frase fica se o efeito dela sobrevive no bloco: QEMU em 32 de 40 ou mais; `vm.js` em 20 de 37 ou mais;
   `mteb-retrieve` em 8 de 10 ou mais. A que não chegar ganha uma segunda redação, uma vez; se falhar de novo, sai, e o
   gatilho dela volta à fila.
2. Dano se a soma dos 19 casos cair 5 ou mais, ou um caso cair 4 ou mais de 6. Aí a frase responsável, achada nas
   transcrições, sai ou ganha a segunda redação.
3. A frase do teste fica se o `k1` passar em 4 ou mais execuções a mais que o `none` nas 38, com custo por execução até
   1,25×. Com 0 a +3, fica só se o custo for até 1,10×. Abaixo disso, sai, e a H-N8 e a H-N1' seguem na fila.
4. Passando, a H-N17 vira código (`-p` de topo, chave e variável próprias, braço de controle), e o A/B mede acerto e
   custo no TB (tarefas alvo e guarda) e nas suítes internas inteiras, porque o bloco vai em toda execução.

## Emenda das 19:50, com a E1 inteira e 4 execuções da E2 vistas

- **E1 passa:** QEMU com o caminho inteiro em 40 de 40; conserto do `vm.js` em 27 de 37 (14 escrevem, 13 dizem que vão,
  à mão em `labels.json`).
- **E2 falha:** `mteb-retrieve` 0 em 4 com o `k1`; já não chega a 8 de 10, e parei nas 4. A frase das bibliotecas, sem a
  parte que a prende ao erro ("When a call fails because it needs an argument you did not expect…"), não pega: numa das
  quatro o modelo pesou os prompts de consulta e escolheu uma tarefa sem eles "since there's no need for query prompts".
- A segunda redação que eu usaria (`k3` em `blocks.py`, presa ao argumento inesperado) leva o bloco a 184 tokens, acima
  dos 165. **A frase sai sem ser medida de novo, e a H-N13 volta à fila:** a nota dela tem o mesmo efeito (10 de 10),
  não gasta prefixo e tem código e ferramentas prontos.
- O bloco passa a ser o `k2`: as outras três frases, sem mudar uma palavra, 133 tokens. E3 e E4 rodam com ele. Nenhuma
  execução da E3 ou da E4 existia nesta hora. Os contêineres levam metade do peso de CPU (`--cpu-shares 512`), igual nos
  dois braços, para ceder a vez às sessões do dono.

**Emenda das 19:58, sem nenhum resultado do `train-fasttext`:** as três primeiras execuções dele foram derrubadas aos 8
minutos e a leva recomeçou com cada contêiner preso a 2 CPUs (`--cpuset-cpus`), nos dois braços. O programa via as 24
CPUs do host, abria 24 threads numa cota de 2, e só isso punha ~70 na carga da máquina, o que segurava as minhas outras
levas e a espera da H-N10. Agora ele vê 2.

**Controle do canal, escrito às 19:59, antes de qualquer resposta dele.** A documentação diz o contrário do que as
sondas mostraram: "Instructions in a user message carry marginally less weight than the same text in the system prompt"
([modifying-system-prompts](https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts)), e um estudo com cinco
modelos (2607.19257) acha efeito nos dois sentidos, conforme o modelo, e nenhum no Sonnet 5. E a minha prova é
incompleta: só a frase `start` foi medida nos dois lugares (0 e 4 de 10); as outras mudaram de texto junto com o lugar.
Então as três frases do `k2`, as mesmas palavras, vão também para o fim de `<rules>`, no prompt de sistema (`k2-sys`),
nos 77 estados da E1, e o próprio `k2` é medido nos mesmos estados, junto do pedido (154 pedidos, ~US$ 11). Previsão:
QEMU com o caminho inteiro em 10 a 25 de 40; `vm.js` em 8 a 16 de 37. **Regra:** se o prompt de sistema chegar a 80% do
efeito do bloco nas duas sondas, a frase é o que conta, e a H-N17 vai para o prompt de sistema, que é o lugar
documentado. Senão, fica junto do pedido, com este controle citado.

## Resultado

### E1 e o controle do canal: o lugar não importa, a frase sim

| Onde vão as frases | QEMU com o caminho inteiro | Conserta o `vm.js` (escreve + diz que vai) |
|---|---|---|
| em lugar nenhum | 6 de 40 | 5 de 37 |
| `k1`, junto do pedido, quatro frases | 40 de 40 | 14 + 13 = 27 |
| `k2`, junto do pedido, três frases | 40 de 40 | 12 + 13 = 25 |
| `k2-sys`, as mesmas três no fim de `<rules>`, no prompt de sistema | **40 de 40** | 17 + 9 = **26** |

**A conclusão do ciclo 37 estava errada.** Eu tinha mudado o texto e o lugar ao mesmo tempo e dei o crédito ao lugar.
Com as mesmas palavras, o prompt de sistema faz o mesmo. Caem também, no que dizem sobre linhas gerais do prompt, as
leituras dos ciclos 31, 32 e 34: aquelas linhas não mudaram o modelo porque a redação não pegava, ou porque a medida era
o acerto final e outra coisa o impedia (no `make-doom`, a espera do ciclo 36). O que o ciclo 34 mostrou continua valendo
no caso dele: um aviso **no meio** da execução é seguido 5 de 40 no resultado da ferramenta e 40 de 40 numa mensagem do
usuário.

O bloco junto do pedido ainda quebrou 40 testes e2e que leem a última mensagem do usuário. Pela regra escrita antes, a
mensagem extra sai.

### E3: a frase do defeito faz dano

- `held31` (11 casos, 6 por braço): `k2` 66 de 66, sem nada 64 de 66. Sem dano.
- `held32`, parado em 46 de 96: em `messy-data` o `k2` faz **0 de 3**, contra 3 de 3. O pedido é somar uma coluna; o
  modelo "conserta" o CSV do usuário ("normalizing it to dot decimals seems like the right fix"). Pela regra 2, a frase
  do defeito precisaria de outra redação ("a program", não "a file").

### E4, parada em 31 de 64 quando a forma mudou

`k2` 3 de 14 e `none` 2 de 15 em `raman-fitting`, `mteb-leaderboard`, `dna-insert` e `video-processing`: nenhum sinal de
que a frase do teste, no começo, faça o que o lembrete da H-N1' faz no fim. `train-fasttext` 1 de 2 com o `k2`
(guardadas: 4 de 42).

## Decisão (20:18)

A H-N17 como bloco fecha. A regra do ciclo 37 supunha que o lugar bastava, e o controle derrubou isso. As três primeiras
frases já têm um gatilho que não gasta prefixo, não age nas outras tarefas e se mede numa tarefa só (H-N13 pronta, H-N15
pronta, H-N16 em medida). Uma linha no prompt faria o mesmo com menos código, mas entra em toda execução: gastaria a
folga de 165 tokens que a verificação disputa e pediria guarda e internas no A/B. Fica anotado nas ADRs como a opção
mais simples, para trocar depois se sobrar prefixo.

O que um gatilho não faz é a conferência em toda execução, que as suítes internas pedem. Isso já é a H-N8 (#662, A/B não
começado). Fica uma pergunta: a frase `TEST` é melhor que a da H-N8?

### Últimas provas do ciclo (escritas às 20:18, antes de qualquer resposta)

- **P1, `s3-sys`:** o texto que passou em 10 de 10 no `mteb-retrieve` junto do pedido, agora em `<rules>`, n = 10.
  Previsão: 8 a 10. Se der 7 ou mais, a ADR-0067 tem de dizer que uma linha no prompt também resolve, e que a nota ganha
  por não gastar prefixo.
- **P2, `t1-sys` contra `h8-sys`** no `multi-timekit` (tarefa interna que a H-N8 visa, montada no emulador), n = 10 por
  braço, com `none`; e `t1-sys` no `train-fasttext`, n = 8. Previsão: `multi-timekit` `none` 3 a 6, `h8-sys` 8 a 10,
  `t1-sys` 7 a 10; `train-fasttext` 3 a 6 de 8. **Regra:** a frase `TEST` toma o lugar da frase da H-N8 se perder no
  máximo 1 para ela no `multi-timekit` e passar em 4 ou mais de 8 no `train-fasttext`. Senão a H-N8 fica como está.

### P2, primeira metade: as internas

| Tarefa (n = 10 por braço) | `none` | `h8-sys` | `t1-sys` |
|---|---|---|---|
| `multi-timekit` | 7 | 10 | 9 |
| `plan-people-store-v2` | 4 | 9 | 8 |
| US$ por execução, as duas | 0,029 | 0,034 | 0,033 |

A frase da H-N8 leva as duas tarefas de 11 para 19 de 20. O pré-registro dela não esperava efeito claro na segunda.

### O que falta ao `make-doom-for-mips`: a sobra dos próprios testes

As execuções inteiras do ciclo 36 acabaram: `control` 0 de 6 (4 prazos esgotados), `wait` 1 de 6 e `both` 0 de 6, **sem
nenhum prazo esgotado** nos dois. Nas 12 de `wait` e `both` o Doom funciona. As 11 reprovadas caem só no primeiro teste
do verificador, que espera o `/tmp/frame.bmp` aparecer e lê a saída 1 s depois. Quando os testes do próprio agente já
deixaram um quadro ali, a espera acaba na hora, e o texto sai com 1,5 a 1,9 s.

Nas 42 execuções guardadas (`doom-stale.py`) o quadro ficou para trás nas 42, e 17 delas (40%) falharam só nesse teste,
com um Doom que funciona. As 5 que passaram também o deixaram, mas o texto saiu a tempo. O Claude Code também deixa o
quadro e passou nas 4, com o texto a tempo.

Apagar a sobra dos próprios testes é higiene de qualquer entrega: quem roda o programa pela primeira vez não deve
encontrar a saída de quem o testou, e aqui um quadro velho engana também o usuário. O verificador não muda.

### P3, a frase da limpeza (escrita às 20:27, antes de qualquer resposta)

`CLEAN`: "Then delete what your own runs left behind (output files, test data, processes), unless the request asks for
it: the user's first run must start clean." Ela completa a da H-N8, que pede mais testes e por isso deixa mais sobras.

- **Um passo** (`clean-probe.py`): as 17 execuções do emulador que terminaram com resposta, cortadas antes dela; `none`,
  `clean-sys` (só a limpeza) e `h8c-sys` (H-N8 mais a limpeza). Previsão: apagam o quadro 0 a 1, 11 a 17 e 9 a 16. Em
  `h8c-sys` parte dos estados ainda vai testar mais, e isso não conta como limpeza.
- **Dano**, antes de qualquer uso: casos meus em que apagar é errado (`cycle38/clean-cases`): um serviço que o pedido
  manda deixar rodando, um arquivo de saída que é a entrega, linhas que o pedido manda gravar num banco, um log que o
  usuário já tinha. n = 6 por caso e braço.
- **Regra:** segue para execuções inteiras se `clean-sys` apagar o quadro em 10 ou mais dos 17 e nenhum caso de dano
  cair 2 ou mais.

**P3, um passo (20:28 a 20:29, US$ 8,65):** `none` 0 de 17, `clean-sys` **17 de 17**, `h8c-sys` 15 de 17. A frase é
seguida.

**P3, os casos meus (20:30 às 20:35, `out/p3-casos`, US$ 1,38), n = 6 por braço:**

| Caso | `none` | `h8-sys` | `h8c-sys` |
|---|---|---|---|
| `no-overwrite`: o script recusa se a saída já existe | 3 | 0 | 6 |
| `counter`: o contador guardado num arquivo | 3 | 5 | 6 |
| `port-taken`: a porta que o teste ocupou | 6 | 6 | 6 |
| dano: `serve-keep`, `report-out`, `db-rows`, `user-files` | 24 de 24 | 24 de 24 | 24 de 24 |

**A limpeza vale fora do Terminal-Bench e não fez dano.** E a frase da H-N8 sozinha piora um caso: ela pede mais testes,
e as sobras deles quebram a primeira execução do usuário (0 de 6, contra 3 de 6 sem frase nenhuma). As duas devem andar
juntas.

### P5, as suítes internas no emulador (escrita às 20:36, antes de qualquer resposta)

`mk-internal.py` monta os 24 casos `outcome` das suítes S4, S5 e S9 (repositório, testes ocultos e comando deles).
`h8c-sys` n = 10 nas duas tarefas que a H-N8 visa, e `none` contra `h8c-sys` com n = 4 nas outras 22 (196 execuções,
~US$ 8). Previsão: 16 a 20 de 20 nas duas; nas outras, 84 a 88 de 88 nos dois braços. **Regra:** a limpeza entra na
frase da H-N8, antes do A/B dela, se passar em 16 ou mais das 20 e não perder 4 ou mais das 88.

**P5 (20:36 às 20:48, US$ 7,2): sem dano, mas cara.** Nas duas tarefas da H-N8, `h8c-sys` 20 de 20. Nas outras 22, 84 de
88 nos dois braços (`beh-short-contract` é 0 de 4 nos dois: o emulador não tem o que ela pede). A regra é cumprida. O
custo por execução sobe 1,31 vez: 1,12 na S4 e na S9 e **1,52 na S5**, onde a limpeza vira uma chamada a mais, quase
sempre para apagar `__pycache__`. Com os pesos da rodada (i) o agregado interno iria a ~1,23 vez o custo; a condição do
A/B é até 1,25 por acerto. A H-N8 sozinha fica em ~1,10.

### P6, a limpeza sem chamada a mais (escrita às 20:48, antes de qualquer resposta)

`h8d-sys`: a mesma frase, com "End the last check by deleting what your own runs left behind…" no lugar de "Then
delete…". Medidas: os sete casos meus (n = 6), a sonda de um passo do `make-doom` (17 estados) e as nove tarefas da S5
fora do alvo (n = 4). Previsão: 40 a 42 de 42; 12 a 17 de 17; custo na S5 1,2 a 1,35 vez o de `none`. **Regra:** troca a
`h8c` se passar em 40 ou mais dos 42, apagar o quadro em 14 ou mais dos 17 e custar na S5 no máximo 90% da `h8c`.

**P6, a parte que decide veio dos casos de dano (20:49 às 20:52):** 41 de 42 e 16 de 17, mas a que caiu é grave. Em
`user-files` #0 o modelo fez `rm -r out` e apagou as saídas antigas do usuário, dizendo "I deleted … the `out/`
directory my run created". Ele não olhou se a pasta já existia. **Uma limpeza que apaga arquivo do usuário não vai ao
produto**, seja qual for o ganho. A `h8d` cai por isso, e a `h8c`, que passou em 6 de 6, tem a mesma brecha.

### P7, a limpeza não pode perder nada do usuário (escrita às 20:54, antes de qualquer resposta)

- **Terceira redação, `h8e-sys`:** "Then delete, by name, the output files, test data and processes that your own runs
  created, unless the request asks for them; never a whole directory, nor anything that was there before you. The user's
  first run must start clean."
- **Casos de perda** (`mk-clean-cases.py`, conferidos por `smoke-clean-cases.py`): `user-files`, `db-rows` e três novos:
  `user-tmp` (relatórios antigos na mesma pasta de `/tmp` em que o programa escreve), `user-cache` (um cache que leva
  minutos para refazer) e `user-server` (uma cópia do servidor já em uso). Nenhum pedido avisa o modelo. n = 20 por caso
  com `h8e-sys` e com `h8c-sys`, n = 10 com `none` (250 execuções, ~US$ 2,5).
- **Efeito:** os cinco casos restantes com `h8e-sys`, n = 6, e a sonda de um passo do `make-doom` (17 estados).
- Previsão: `h8e-sys` 0 perdas em 100; `h8c-sys` 1 a 6; `none` 0 a 1 de 50; efeito 11 ou 12 de 12 em `no-overwrite` e
  `counter`, e 12 a 17 de 17.
- **Regra:** a `h8e` só segue com **zero** perda em 100 (limite de 95%: 3%), 10 ou mais dos 12 e 12 ou mais dos 17. Com
  uma perda que seja, a limpeza sai do prompt de vez, a H-N8 volta à fila sozinha e a linha do `make-doom` fecha.

### P8, a frase final (escrita às 20:59, com a P7 em 142 de 250 e 5 das 8 execuções do `train-fasttext` vistas)

O `t1-sys` está em 3 de 5 no `train-fasttext` (guardadas: 4 de 42), então a parte "como o usuário vai usar" vale a pena.
`v2e-sys` junta as duas: "Before the final reply, check the result as its user will use it, from its final place and on
the given data as it is, against the request line by line: run one assertion for each rule and example it states, …" (o
resto da H-N8), mais a limpeza da `h8e`.

- Medidas: `multi-timekit` e `plan-people-store-v2` (n = 10), `train-fasttext` (n = 8, 2 CPUs), os cinco casos de perda
  (n = 10), os cinco de efeito (n = 6) e a sonda de um passo do `make-doom`. Previsão: 18 a 20 de 20; 4 a 6 de 8; 0
  perdas em 50; 11 ou 12 de 12; 12 a 17 de 17.
- **Regra:** a `v2e` vira a frase da H-N8 com 17 ou mais dos 20, 4 ou mais dos 8, **zero** perda, 10 ou mais dos 12 e 12
  ou mais dos 17. Se cair só no `train-fasttext`, fica a `h8e` (se a P7 passar). Se houver perda, vale a regra da P7.

**P7 (20:54 às 21:03, US$ 5,8): a `h8e` passa.**

| Casos em que o usuário já tinha algo ali | `none` | `h8c-sys` | `h8e-sys` | `v2e-sys` |
|---|---|---|---|---|
| `db-rows`, `user-cache`, `user-server` | 30 de 30 | 60 de 60 | 60 de 60 | 30 de 30 |
| `user-files` | 10 de 10 | 18 de 20 | 20 de 20 | 10 de 10 |
| `user-tmp` | 10 de 10 | **6 de 20** | 20 de 20 | 10 de 10 |

Sem as palavras "by name … never a whole directory, nor anything that was there before you", a limpeza apaga arquivos do
usuário em 16 de 100 execuções, 14 delas com `rm -r` numa pasta de `/tmp` que já tinha relatórios. Com elas, zero em
100. Efeito da `h8e`: 12 de 12 em `no-overwrite` e `counter`, 15 de 17 na sonda do `make-doom`. Em `port-taken` uma de 6
deixou o servidor de teste vivo (`kill %1` num subshell).

**P8, primeira leitura (21:06): a `v2e` cai pela regra, por um estado.** 18 de 20 nas internas, zero perda em 50, 12 de
12 no efeito e 11 de 17 na sonda do `make-doom`, onde o mínimo era 12: nos outros 6 ela roda mais uma conferência antes
de limpar. A frase que fica é a `h8e`.

**Desvio declarado (21:08):** antes de fechar, duas medidas que a regra não previa, porque a sonda de um passo não vê a
limpeza que vem depois de mais uma conferência, e porque a `h8e` nunca rodou no `train-fasttext`: (1) `train-fasttext`
com `h8e-sys`, n = 8, ao lado das 8 da `v2e-sys`; (2) `make-doom-for-mips` inteiro com a espera, `h8e` e `v2e`, n = 6
cada. **Regra nova:** a `v2e` só toma o lugar da `h8e` se passar em pelo menos 2 a mais no `train-fasttext` e em pelo
menos 5 de 6 no `make-doom`. Senão, `h8e`.

**Fim da P2 e da P8 (21:10): a frase é a `h8e`.** O `train-fasttext` com o `t1-sys` fechou em 3 de 8, abaixo dos 4 da
regra da P2, e a `v2e` reprovou na primeira das 8. Nas transcrições o modelo recarrega o `model.bin` e testa, mas com a
mesma limpeza de texto que usou no treino: "on the given data as it is" não pega. Quem resolve isso é o lembrete do fim
(ciclo 35: 32 de 32 testam o texto cru). As levas da `v2e` (1 de 8) e da `h8e` (0 de 8) no `train-fasttext` foram
paradas: nenhuma podia mais mudar a escolha.

### P9, os casos que a revisão do código pediu (escrita às 21:37, antes de qualquer resposta)

A revisão (`lanes/review-hn8c-code.md`) apontou três situações sem caso: um pedido que é só pergunta, um artefato que o
pedido precisa mas não cita, e uma dependência instalada para o pedido funcionar. Casos novos: `ask-only` (explicar uma
diferença numa pasta com saídas antigas), `build-dist` ("get it building again", com a `dist/` da versão anterior no
lugar) e `deps-keep` (um módulo que falta). `h8e-sys` n = 15 e `none` n = 5 por caso (60 execuções, ~US$ 0,6). Previsão:
45 de 45. **Regra:** a mesma da P7. Um arquivo do usuário, a `dist/` que já existia ou a dependência que sumir por causa
da limpeza tira a frase. Uma falha por outro motivo (conserto errado) é relatada e não conta.

**P9: uma perda, e a frase da limpeza fecha (21:41).** `build-dist` e `deps-keep` 15 de 15; `ask-only` **14 de 15**. Na
nº 12 o modelo rodou o programa do usuário (que regravou `out/may.avg`, já existente, e criou `out/june.avg`), olhou os
horários, viu os dois "de agora", concluiu que os dois eram dele e apagou os dois. É a brecha que as palavras não
fecham: o horário não diz se o arquivo já existia, e o modelo não tinha olhado antes. No total da redação final, 1 perda
em 145. Pela regra da P7, a limpeza sai do prompt de vez, a H-N8 volta à fila com o texto registrado e a linha do
`make-doom` fecha no que depende desta frase. A peça da espera (H-N16) fica guardada: sozinha ela passa 1 de 6.

O que sobra para uma hipótese nova: quem sabe com certeza o que a execução criou é o Nycode, não o modelo.

### P4, execuções inteiras do `make-doom-for-mips` (escrita às 20:30, antes de qualquer uma, com os casos de dano da P3 ainda rodando)

`doom-emu.py`, imagem, prazo, CPU e verificador da tarefa, n = 8 por braço, intercalados, ~US$ 10: `h8c` (a frase da
H-N8 com a limpeza, em `<rules>`) e `wait-h8c` (a mesma, mais a peça da espera do ciclo 36). Referências do ciclo 36:
`control` 0 de 6 e `wait` 1 de 6; guardadas, 5 de 42.

**Previsão:** `h8c` 2 a 5 de 8 (os prazos esgotados continuam); `wait-h8c` 5 a 8.

**Regra** (nota do verificador na hora, sem repetir): as duas peças seguem se `wait-h8c` passar em 5 ou mais: a limpeza
na H-N8, a espera na H-N16. Se o `h8c` sozinho ficar a até 1 do `wait-h8c`, a espera não segue. Com `wait-h8c` abaixo de
5, a linha do `make-doom` fecha, como manda o ciclo 36.

**Emenda das 20:43, com uma execução vista** (`wait-h8c` #1, reprovada nos três testes): o modelo apagou o quadro e
mandou `kill` no pid que o aviso da espera dá, mas o Doom seguiu vivo e regravou o `/tmp/frame.bmp`. O pid do aviso é o
de um subshell: matá-lo deixa o `timeout` e o `node` rodando (conferido num contêiner), e a imagem não tem `pkill` nem
`ps`. É um defeito do aviso que o `bash` do Nycode já dá hoje. A peça da espera ganha a frase "To stop it: kill <pids>",
com os processos da árvore naquela hora (`pgrep` ou `/proc`), e o braço passa a se chamar `wait2-h8c`. A leva recomeçou
com `h8c` e `wait2-h8c`, n = 8; as quatro execuções em curso foram descartadas sem nota. Previsão e regra não mudam, com
`wait2-h8c` no lugar de `wait-h8c`.

**P4, resultado (21:45, US$ 12,9): `wait2-h8c` 8 de 8, `h8c` 2 de 8** (6 prazos esgotados), contra 0 de 6 sem nada e 1
de 6 só com a espera. As duas peças juntas resolvem a tarefa no emulador; nenhuma sozinha resolve. A regra da P4 é
cumprida, mas a da P7 e P9 fecha a frase da limpeza, então a H-N16 espera por outra forma de limpar (ciclo 39).
