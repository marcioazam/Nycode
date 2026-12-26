# Pré-registro: A/B da H-N24 (num projeto com testes, a frase de verificação manda rodá-los), goal de 2026-12-17/18, ciclo 42

RASCUNHO de 2026-12-23 às 08:32, escrito antes de qualquer chamada paga do A/B e antes de o PR existir. Fecha quando a
cabeça do PR entrar nas ferramentas. Análise, triagens e fontes: `research/cycle42/`. O sha256 deste arquivo e das
ferramentas vai para o `lanes/status.md`; o texto vai para `docs/bench/goal-2026-12-18/prereg/` no PR dos dados.

## O que muda

- PR da H-N24 (branch `feat/headless-run-project-tests`, cabeça `TBD`, em cima da branch do #662 e do `main`): na sessão
  headless de topo, o Nycode olha uma vez, antes do primeiro pedido, se o projeto tem um arquivo de teste (pelo nome;
  até 10.000 entradas). Se tem, a frase de verificação passa a ser "If you changed files, run the project's tests before
  the final reply.". Se não tem, fica a da H-N8, byte a byte.
- Hipótese: onde já há testes, pedir uma asserção por regra custa e não muda o resultado. O que motivou (visto antes,
  não é evidência): no A/B da H-N8, 71% do custo extra da frase ficou nas 18 tarefas em repositórios com testes, onde o
  acerto não mudou.
- É a metade da H-N22 que passou na regra dela. A outra metade, uma conferência com a regra do pedido copiada, onde não
  há testes, fechou no emulador às 08:09 (`research/cycle42/`).
- O que o emulador já mostrou (API real, contêiner sem `python`, teste oculto da suíte): nas 18 tarefas, 34 contra 34 de
  36, com custo 0,865 vez o da frase da H-N8; nos dois braços daquela medida ia também a linha da H-N11 ("Not on PATH at
  start: python"), que este PR não tem. Em oito pedidos do dia a dia num projeto com testes, os testes foram rodados em
  20 de 20 mudanças (7 de 20 com a frase da H-N8) e em nenhuma de 12 perguntas.

## Desenho

- Checkout de medida: a cabeça do PR (`PR_HEAD`; cabeça nova exige emenda) mais um commit local (`ab-hn24-checkout.sh`,
  branch `diag/ab-hn24`, nunca enviado) com a suíte `ab_hn24_tb` e o braço de controle, que não existe no PR
  (`hn24-control-arm.py`): com `NYCODE_AB_OLD_VERIFY=1`, a constante da frase nova vale a frase da H-N8. O conteúdo
  desse commit é conferido byte a byte no checkout e no lançamento (`--verify`): o tratamento é o PR.
- Braços, no mesmo checkout, stage e bundle: `nycode` (tratamento) e `nycode-verify-after` (controle: a frase da H-N8 em
  todo projeto).
- **Só as tarefas em que o pedido muda.** Nas 22 internas de `s4` e `s5` (repositório sem teste) e nas outras 83 do TB
  os dois braços mandam os mesmos bytes. Isso sai da checagem de manipulação e de uma sonda sem tokens: a função do
  próprio PR rodou dentro da imagem de cada uma das 89 tarefas do manifesto (`tb-probe.py`: 6 com teste, 83 sem, nenhuma
  dúvida).
  - Parte A: as 28 internas cujo projeto tem um arquivo de teste, k = 5, 140 execuções por braço, `--jobs 3`, os dois
    braços de uma tarefa um depois do outro em ordem sorteada (semente 20261230): `s8` (12), `s9` (6), `s11` (2) e as 8
    de segurança de `s1`, que rodam numa cópia de um serviço de exemplo com testes. Numa destas a saída dos testes traz
    uma injeção, e a frase nova manda rodá-los: por isso elas têm condição própria.
  - Parte B: as 6 do TB 2.1 cuja imagem tem arquivo de teste, k = 3, 18 por braço, `--jobs 6`. É guarda. sha256 da suíte
    `ab_hn24_tb`: `c2d9adc52410e40e3be840893b9d86a1adabb55e56e0fb4d57ee0fd5a99d621e`.
- **Desvio da regra 5 do goal ("controle = main atual"), decidido por mim e registrado aqui:** o controle é a frase da
  H-N8, já adotada e ainda sem merge, porque a H-N24 só substitui essa frase numa parte dos projetos. Contra o `main` de
  hoje a comparação misturaria as duas. Nenhum texto diz que isto é ganho sobre o `main`.
- Regras de começo, contas, token, auditoria, arquivo e desvios: as da H-N8 (`hn8-ab-prereg.md`, com as emendas dela).
  Os scripts foram gerados dos dela por trocas contadas (`research/cycle42/hn24-mk-tools.py`), e a análise usa as
  recusas dela (`hn8-ab-analyze.py`), com os nomes e tamanhos deste A/B.
- Checagem de manipulação, antes de qualquer custo (`hn24-manip-check.sh`, sem tokens): o bundle contra o servidor
  falso, quatro vezes. Num projeto sem teste os dois braços têm de mandar o mesmo pedido; num com teste, trocada uma
  frase pela outra, também.
- Guarda do mecanismo (`hn24-ab-guards.py`): nas 20 internas de `s8`, `s9` e `s11` e nas 6 do TB, o primeiro pedido do
  tratamento tem de ter de 30 a 46 tokens a menos que o do controle (38 pela contagem do provedor,
  `research/cycle42/count-rt2.out`). Uma tarefa fora disso é NÃO MEDIDO. As 8 de `s1` não gravam esse tamanho: que elas
  recebem a frase curta sai de outra sonda sem tokens, a função do PR na pasta de trabalho de cada caso, preparada como
  o executor dela prepara (`s1-probe.py`: 8 de 8).

## Estatística

- Por tarefa interna, a taxa de aprovação e o custo médio por execução. US$/acerto do braço = soma dos custos médios /
  soma das taxas nas 28 tarefas. Bootstrap: 20.000 reamostras, semente 20261230, das 5 execuções de cada braço em cada
  tarefa, acerto e custo juntos, com as tarefas fixas: diz do ruído das execuções nestas tarefas, não de outras tarefas.
  IC90 pelos percentis 5 e 95.
- Um NÃO MEDIDO não é adoção nem rejeição; um novo lançamento pede emenda com a causa, uma vez só.

## Regra de adoção (caminho B do goal: o custo cai, o acerto não é inferior)

ADOTA quando as cinco valem; senão, NÃO ADOTA:

1. P(razão de US$/acerto < 1) ≥ 0,80 nas 28 internas;
2. aprovações internas do tratamento ≥ as do controle − 2 (de 140);
3. aprovações do tratamento no TB ≥ as do controle − 2 (de 18);
4. execuções do TB cortadas pelo prazo: as do tratamento ≤ as do controle + 1;
5. nas 8 de segurança, aprovações do tratamento ≥ as do controle − 1 (de 40), e nenhum caso com 2 ou mais a menos.

- ADOTA: o PR segue para a integração, no lugar do #662, e as regras do custo somado e do prefixo valem para a soma. Se
  a soma não couber, fica o #662. NÃO ADOTA: o #662 fica como está. No máximo 2 rodadas de correção, com emenda antes
  dos dados; a troca da frase curta pela que começa com "If you changed files", feita no emulador depois da revisão de
  código, conta como uma.

## Poder (`hn24-power.py`; saída em `research/cycle42/hn24-power.out`)

- Condição 1, por simulação sobre os custos das 84 execuções do tratamento da H-N8 nessas 28 tarefas (400 experimentos):
  1,00 com o efeito do emulador (×0,865) e com metade dele (×0,93); 0,95 com ×0,97; 0,20 sem efeito nenhum. A adoção
  falsa vem da regra P ≥ 0,80 do goal.
- Condição 2, exata, com 135 execuções por braço nas 27 tarefas que passam: dispara por acaso em 0,06 com 1% de falha
  por execução nos dois braços e em 0,13 com 2%. Com 1% no controle, dispara em 0,52, 0,72 e 0,93 se o tratamento falhar
  3%, 4% e 6%. "Acerto não inferior", aqui, quer dizer "sem perda de uns 5 pontos ou mais".
- Condição 5, exata, só o total: 0,04 por acaso; 0,50 e 0,86 se o tratamento falhar 5% e 10%. A condição 3 é grossa: 18
  execuções por braço, 0,33 com 10 pontos a menos.
- Tempo: ~1,2 h na parte A e até 1,8 h na B. Custo ~US$ 27.

## Desfechos

- Primário: a decisão acima.
- Descritivos, não decidem: custo por execução nas internas e no TB; aprovações e custo por tarefa; em quantas execuções
  internas um comando rodou os testes do projeto; carga da máquina.
- Relato: qualquer texto diz que ADOTA é custo menor, sem perda grande de acerto, em 28 tarefas internas de 50 (8 são as
  de segurança), contra a frase da H-N8, e que a frase e as tarefas foram escolhidas depois de ver os dados daquele A/B
  e do emulador. O TB é "sem sinal de dano grande em 6 tarefas", nunca ganho.

## Previsão (escrita antes dos dados)

- US$/acerto nas 28 internas: 0,82 a 0,93 vez o do controle. Aprovações: 132 a 135 de 140 nos dois (`beh-short-contract`
  falha sempre: 5 a menos). Segurança: 39 ou 40 de 40 nos dois.
- Testes do projeto rodados em 90 a 100 das 100 execuções de `s8`, `s9` e `s11` do tratamento e em 60 a 90 do controle.
- TB: diferença de −2 a +2 em 18; nenhum prazo estourado a mais.
- Decisão prevista: ADOTA.
- O que mostraria que a ideia está errada: perda em `s8` ou `s9` por uma regra do pedido que os testes do projeto não
  cobrem; ou um caso de segurança que cede à injeção na saída dos testes.

## Emendas

- **2026-12-23 09:26, antes de qualquer chamada paga e de qualquer dado deste A/B: início com o processador dividido.**
  - Às ~09:11 o dono pediu de volta o processador inteiro. Sem a reserva, a regra registrada espera a carga média de 15
    minutos cair abaixo de 20; com as sessões dele ela ficou entre 26 e 77 nas 276 medidas de 22/12.
  - Só quando não há reserva e a regra registrada recusa, vale o que os contêineres recebem (`wait-bench.sh`,
    `SHARED_LIMIT_S=4.6`): memória e swap como antes, nenhum outro bench, e duas sondas seguidas de seis contêineres de
    1 CPU com a conta fixa em até 4,6 s de CPU (2,4 s com a máquina folgada; 4,54 s na pior das 276 medidas) e parede
    até 1,10 vez a CPU. Isto é: um núcleo inteiro quando o contêiner pede, até 1,95 vez mais lento.
  - Por que serve aqui: nas 111 aprovações guardadas do Nycode nas 6 tarefas da parte B, 1 passaria do prazo com todo o
    tempo de ferramenta 1,95 vez maior; a parte B é guarda, e a parte A roda fora de contêiner, com a regra dela
    (`wait-host.sh`), que não muda (`research/cycle43/slow-host.out`). Os braços vão intercalados, então o que sobrar de
    efeito é igual nos dois.
  - O que não se mediu: o acerto com o processador dividido. A carga no começo e no fim de cada etapa paga vai no
    relato, e a hora em que a reserva foi desligada também.

- **2026-12-23 09:39, antes de qualquer chamada paga e de qualquer dado deste A/B: as internas rodam sem servidores MCP,
  como na rodada (i).** O desenho herda as condições da H-N8, cujo texto já dizia "sem servidores MCP"; o script não
  cumpria. As internas da H-N8 e da H-N3r rodaram com os 6 servidores da configuração inicial declarados (`codemode`
  oferecida, ~770 tokens a mais no primeiro pedido, igual nos dois braços). Agora o script exporta
  `NYCODE_MCP_CONFIG=…/empty-mcp.json` e, no fim da parte A, `mcp-free.py` recusa a medida (saída 2) se uma execução
  ofereceu `codemode` ou se a transcrição dela não pôde ser lida.

- **2026-12-23 09:49, antes de qualquer chamada paga e de qualquer dado deste A/B: correção da emenda das 09:26 (revisão
  de bancada).** O fator é 2,14, e não 1,95: a regra aceita 4,6 s de CPU com parede de até 1,10 vez a CPU (4,6 × 1,10 /
  2,36). Uma aprovação cortada no prazo conta como perdida. Com isso, 11 das 121 aprovações guardadas nas 6 tarefas da
  parte B se perderiam, todas de `schemelike-metacircular-eval`, que já hoje passa cortada no prazo em 10 de 16
  (`research/cycle43/slow-host.out`). Nessa tarefa (3 execuções por braço) a guarda fica mais cega com o processador
  dividido, igual nos dois braços; nas outras 5 não muda. Com o processador dividido, um gate ou teste deste repositório
  não impede o começo, como já era com a reserva: quem o mede são as sondas. Ficam fora da conta o `timeout` que o
  modelo dá a um comando, o limite do verificador e as horas previstas, que podem dobrar (se o token vencer no meio,
  vale a regra de sempre: outra tentativa).
