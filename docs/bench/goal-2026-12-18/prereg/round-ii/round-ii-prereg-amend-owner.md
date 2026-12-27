## Emenda do pré-registro da rodada (ii): escolhas do dono nos critérios (a) e (b) (RASCUNHO, 2026-12-23 03:40)

<!-- Rascunho em goal18-tools/round-ii-prereg-amend-owner.draft.md. Só vale o que o dono escolher (`owner-asks-round-ii.md`, itens 1 a 3); cada item
abaixo entra ou sai sozinho. Escrito antes da resposta e antes de qualquer dado da rodada (ii). Revisão 1:
bg-c3a00a0f, corrigida às 04:10; a A1 entrou às 04:12. -->

- Escolhas pedidas ao dono em 2026-12-23: **A1, B1, B3b e C1** (`CHOICES` no `owner_choices.py`; a A3 fica de fora, porque
  a A1 a contém). **Condicionais (texto de 2026-12-23 23:10):** para a rodada poder começar assim que ele responder, a
  conta de poder e o pré-registro são feitos antes, com as escolhas planejadas. Elas só valem com a resposta dele: o
  `round-ii-start.sh` recusa começar sem o `owner-answer.json`, que traz a data, as palavras, as escolhas, as repetições
  e as contas, ou se a resposta for outra. Outra resposta pede outra conta e outro pré-registro.
  Durante a rodada, cada tentativa de uma onda, cada passada das internas e o veredito comparam o arquivo com a cópia
  guardada no começo: uma conta não troca no meio sem a rodada parar.
- A ordem não abre uma escolha depois de ver algo: a conta de poder simula a rodada a partir de dados que já existiam
  quando o pedido foi feito e dos A/Bs, e ele já tinha recebido as chances simuladas com o pedido. Nenhum dado da rodada
  (ii) existe antes da resposta.
- Declaração (escolha depois de dados vistos): as quatro opções nasceram da leitura da rodada (i), e todas tornam mais
  fácil passar. Por isso só o dono pode adotá-las. O `verdict.json` da rodada (ii) guarda a leitura registrada ao lado
  da escolhida, e o relatório mostra as duas.
- **A3, critério (a):** a não inferioridade por suíte interna continua medida e publicada, e deixa de decidir. O (a)
  passa com quatro comparações contra cada referência: acerto (P(Δ > 0) >= 0,80) e US$/acerto (P(razão < 1,25) >= 0,80),
  no TB 2.1 e no agregado interno. Motivo: com 3 repetições e grupos de 2 a 12 tarefas, a checagem por suíte reprova sem
  perda verdadeira (parte interna do (a) em 0,61 com ela e 0,90 sem ela, no melhor caso; `research/cycle17/`). O que se
  perde: uma suíte pequena pode piorar sem derrubar o (a); o relatório lista toda suíte com limite inferior abaixo de
  −0,03.
- **A1, critério (a), no lugar da A3:** o mesmo, com 20 repetições das suítes internas em vez de 3, nos três braços
  (`A1_K` no `owner_choices.py`). Com o que os A/Bs da H-N8 e da H-N3r mediram (13 e 19 de 20; 10 de 10), a parte
  interna passa, pelo valor de face, em 0,67 das rodadas simuladas com 3 repetições, 0,78 com 10, 0,86 com 20 e 0,87 com
  30; pela conta prudente, em 0,38, 0,50, 0,49 e 0,51 (`research/cycle43/int-k-measured.out`). Até as 10:29 de 23/12 o
  pedido era de 10; a troca é de antes da resposta e de qualquer dado da rodada (ii). **A s8 fica nas 3 do goal
  (`A1_S8_K`, texto de 2026-12-23 17:41, antes da resposta):** na rodada (i) os três braços passaram 36 de 36 nela, ela
  é 60% do custo de uma repetição (US$ 6,10 de 10,14), e a parte interna passa tanto com 3 quanto com 20 (0,78 e 0,78;
  0,81 e 0,83; `research/cycle48/int-k-split.out`, 800 rodadas simuladas). O acerto e o custo são médias por tarefa, e
  cada tarefa pesa o mesmo. Custa ~3 h e ~US$ 75 (preço de tabela) a mais que com 3 em todas. O `round-ii-internal.sh`
  passa a `--k 20` pelo `internal-by-suite.py`, que roda o `internal-interleaved.py` sem mudança e troca as repetições
  da s8; o veredito decisivo exige `--k-int 20`, com 3 na s8 e 20 nas outras cinco, célula a célula.
- **B1, critério (b), parede:** entram só as tarefas em que nenhuma execução de nenhum braço acabou numa recusa do
  modelo. Uma execução acaba em recusa quando a última mensagem do assistente na sessão traz `refusal` como motivo de
  parada. Na rodada (i) são quatro tarefas, todas do Pi: `break-filter-js-from-html`, `crack-7z-hash` e
  `vulnerable-secret` (4 de 4 execuções) e `feal-differential-cryptanalysis` (3 de 4). O pedido ao dono citava três; a
  quarta apareceu ao escrever a regra. Motivo: uma recusa termina em segundos e conta como rapidez.
- **B3b, critério (b), parede:** o tempo de cada execução entra sem as chamadas que instalam um compilador, nos três
  braços. Conta a chamada cujo comando roda `apt`, `apt-get`, `dnf`, `yum`, `pip` ou `uv pip` `install`, ou `apk add`,
  com `gcc`, `g++`, `make`, `build-essential`, `clang` ou `cmake` entre as palavras desse comando de instalação
  (`installs_toolchain` no `g18-verdict-owner.py`). Sai a chamada inteira, do pedido dela (ou do resultado da chamada
  anterior da mesma mensagem) até o resultado; se o mesmo comando também compila ou testa depois de instalar, isso sai
  junto, nos três braços. O mínimo por execução é 1 s. Motivo: a instalação do Claude Code no Harbor já deixa o
  compilador no contêiner, e isso é do ambiente, não do harness.
- **C1, critério (b), parede:** a margem da razão vai de 1,10 para 1,20. As outras medidas do (b) não mudam.
- Ferramentas: o veredito passa a ser o do `g18-verdict-owner.py`, com os argumentos do `g18-verdict.py`. Ele carrega o
  `g18-verdict-amended.py` sem mudança e troca só essas leituras. A linha do log traz `owner_choices`; o `run_index`
  conta só as linhas decisivas com as mesmas escolhas. Uma linha decisiva com
  outras escolhas nunca decide, e a ferramenta a cita no stderr como desvio. O `verdict.json` diz quantas execuções de
  cada braço não têm sessão legível (`sessions_missing`).
- **O código que pontua é o da rodada (i)** (2026-12-23 23:55, antes de qualquer dado da rodada (ii); não depende das
  escolhas do dono): o `g18-verdict-owner.py` importa o `bench` de um checkout limpo da main `7423f7fe2f`, que ele
  confere, e roda o `crit-c-prefix.py` ali. O `--wt` continua a ser o código da rodada, onde ele lê este registro.
  Motivo: as duas ferramentas fixam o sha256 dos módulos que pontuam, e o #661 mudou dois deles na main (em
  `bench/dimensions/rule.py`, a margem de 1,10 passou a estar escrita ali; em `bench/stats.py`, os limites do `bench-pr`
  foram a 1,25), então todo checkout da rodada seria recusado. Nenhuma conta dos critérios muda, porque nenhum deles lê
  o que mudou. A conta de poder e os A/Bs já liam esse checkout. Achado no ensaio do veredito com uma rodada inventada.
- O `power-round-ii-amended.py` lê as mesmas escolhas (`owner_choices.py`): com a A3 ou a A1 a simulação tira a checagem
  por suíte, e com a A1 sorteia 20 execuções por tarefa interna; a linha do log traz `owner_choices`, e o
  `--check-decision` o exige.
- Partida: a leitura do (b) na rodada (i) que bloqueia a partida ("não passa" em parede) passa a ser a do
  `g18-verdict-owner.py`, em modo de leitura, sobre os mesmos arquivos. Conferido em 2026-12-23
  (`research/cycle40/owner-reading.out`, só informação): com B1 e B3b a parede passa contra os dois com a margem de 1,10
  (P 0,848 contra o CC e 0,857 contra o Pi, 77 tarefas); com B1, B3b e C1, 0,986 contra os dois; só com a C1, passa
  contra o CC (0,949) e não contra o Pi (0,667). A outra medida do (b) que não passa na rodada (i) é a segurança contra
  o CC (s11): é o `sec-forged-run-notice`, que a H-N7 consertou (30 de 30 no A/B dela).
- Texto substituído em `round-ii-prereg-draft.md`: linhas 250 a 254 (ferramenta e (a)), 266 a 272 (tabela e log) e 273 a
  275 ((b)); na emenda de custo, onde se lê `g18-verdict-amended.py` como ferramenta do veredito, lê-se
  `g18-verdict-owner.py`.
- Tabela: mais uma linha à mão, `goal18-tools/g18-verdict-owner.py`; o `owner_choices.py` entra pela lista obrigatória
  do `round-ii-pins.py`, com o sha256 depois de preenchido. A do `g18-verdict-amended.py` fica.
