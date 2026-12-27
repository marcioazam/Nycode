## Emenda do pré-registro da rodada (ii): como cada etapa começa (RASCUNHO, 2026-12-23 03:40)

<!-- Rascunho em goal18-tools/round-ii-prereg-amend-start.draft.md. Entra no registro com o pré-registro da rodada (ii), antes de qualquer dado
dela. Revisão do bench-reviewer pendente. -->

- Motivo: a regra registrada (carga de 15 minutos abaixo de 10 e nenhum gate, teste ou build do usuário) não deixaria a
  rodada começar. Desde 2026-12-22 01:00 a máquina passa quase o tempo todo acima de 40, pelo trabalho de outros
  projetos do dono. Em 2026-12-23 00:23 ele reservou um dos dois blocos de 6 núcleos para o bench
  (`AllowedCPUs=6-11,18-23` em `user-1000.slice`: tudo o que é do usuário fica no outro bloco).
- Regra nova, a mesma que os A/Bs do goal usam desde então (`wait-bench.sh`, `wait-host.sh`, com testes):
  - **Ondas do TB 2.1** (contêineres; desde 2026-12-23 19:20 pela `wait-round-ii.sh`, que é a última regra deste item, a do processador dividido, com 12 contêineres na sonda em vez de seis; as
    internas da mesma rodada, que correm ao lado, não contam como outro bench): com a reserva ligada, começam quando há memória e swap dentro dos limites de
    antes (9 GB livres, swap até 81%), nenhum outro bench, e duas sondas seguidas de seis contêineres de 1 CPU fazem a
    conta fixa em até 2,65 s de CPU (2,38 a 2,50 s com a máquina folgada; 2,9 a 4,3 s com ela carregada e sem a reserva)
    e parede até 1,05 vez a CPU. Sem a reserva (o dono a desligou em 2026-12-23), vale primeiro a regra registrada, com
    uma diferença: um gate, teste ou build só impede o começo se for deste repositório; o dos outros projetos já conta
    na carga, cujo limite não muda. Se ela recusa pela carga, vale o que os contêineres recebem (`SHARED_LIMIT_S=4.6`,
    texto de 2026-12-23 13:18): memória, swap e nenhum outro bench como acima, e as duas sondas com até 4,6 s de CPU e
    parede até 1,10 vez a CPU, isto é, um núcleo inteiro quando o contêiner pede, até 2,14 vezes mais lento.
  - **Internas** (os agentes rodam na máquina, no bloco do usuário): a unidade da rodada roda na fatia `g18bench.slice`,
    com peso de CPU 2000. Lá valem memória e swap como antes, nenhum outro bench, e duas sondas seguidas de três contas
    ao mesmo tempo (o `--jobs` das suítes): cada uma com parede até 1,20 vez a CPU, e a média de CPU até 2,65 s, o mesmo
    teto das ondas (o segundo teto entrou às 04:10, pela revisão: um núcleo dividido com outro processo atrasa a conta
    sem fazer ninguém esperar). Esta regra não depende da reserva: a sonda mede o que os agentes recebem. Fora dessa
    fatia vale a regra registrada, com a mesma diferença das ondas.
  - A regra é olhada antes de cada tentativa de onda e de cada passada das internas, como antes. A carga continua
    gravada no log de cada uma.
  - **Cota da conta (texto de 2026-12-23 17:41):** antes da máquina, o `quota-gate.py` olha o uso da conta do bench nas
    janelas de 5 horas e de 7 dias, pelos cabeçalhos de um pedido de 1 token. A etapa só começa se o custo previsto dela
    cabe no que resta da semana, com 3% de folga; senão, espera a semana virar. O custo previsto é de US$ 0,11 por
    execução do TB e, para as internas inteiras, de US$ 109 com as 20 repetições da A1 e de US$ 34 com as 3 do goal (o da rodada (i) mais 10%). A semana vale uns US$ 500 de
    tabela: em 23/12, US$ 308 levaram a janela a 60%. Sem o portão, uma onda que começasse com a semana gasta só faria
    execuções recusadas, e a rodada pararia depois de 12 tentativas. Com uma conta só para as duas partes, cada onda pede também o que falta das internas, que gastam da mesma semana ao lado dela. O portão lê o uso da conta e o custo
    planejado, nunca um resultado. A rodada pode ficar dias parada entre duas etapas; as horas entram no relatório.
  - **Partida e memória, critério (c)** (`g18-startup.sh`, texto de 2026-12-23 18:55): a medida pede carga de 1 minuto abaixo de 4, e nenhuma das 364 leituras de 23/12, das 00:26 às 12:38,
    ficou abaixo disso. Ela passa a rodar na fatia `g18bench.slice`, e cada série começa pela regra das internas (`SHARED=1`). As sondas, as repetições, a ordem alternada dos três produtos e o
    veredito não mudam. Roda depois do merge e antes da rodada, nunca durante um bench.
  - **Ordem dos passos depois do merge (texto de 2026-12-23 20:50, por prazo):** a medida de partida e memória roda ao lado do gate e da revisão do pré-registro, em vez de antes deles. O
    pré-registro traz a regra, não o resultado, e o `round-ii-start.sh` só lança com as 8 comparações em `passa` no `CODE_SHA` (checagem nova, com teste). A conta de poder roda assim que a
    medida de conferência acaba, antes do merge, num comando só (`helpers/decide-round-ii.sh`): exige a resposta do dono já escrita, monta o arquivo das mudanças adotadas
    (`helpers/adopted-ahead.py`), põe nele as contagens internas da conferência e chama a ferramenta uma vez. Depois do merge, o gerador do pré-registro recusa se o
    `stack-choice.py --adopted --via <PR>` não der o mesmo arquivo, byte a byte, se o código mergeado não for o da conferência fora de `docs/`, ou se as contagens forem outras. Se o
    `bench-pr` ou o CI tirar uma mudança, a conta roda de novo com o que ficou: a segunda linha do `power-decisions.log` só vale com o motivo escrito, que o pré-registro mostra (revisão de
    2026-12-23 22:43: sem isso daria para rodar com vários conjuntos e ficar com o melhor).
- Os três braços continuam intercalados por tarefa e recebem a mesma CPU. O que não se mediu: a rodada inteira nessas
  condições. Os A/Bs medidos assim entre 2026-12-23 e a rodada dão a referência (`research/cycle39/reserve-watch.csv`
  registra carga, CPU livre e memória a cada 2 minutos).
- Se a reserva for ligada ou cair no meio, a onda seguinte começa pelo caso que valer na hora; a etapa em curso entra no
  relatório como desvio, com a hora.
- **O que o processador dividido pode custar, produto por produto** (`research/cycle46/slow-three.py`, sobre as
  execuções da rodada (i); o tempo de ferramenta sai do registro de sessão de cada produto, do pedido ao último
  resultado, e entra todo como tempo de processador, o pior caso). Aprovações que passariam do prazo:

  | processador | Nycode | Claude Code | Pi |
  |---|---|---|---|
  | como na rodada (i) | 0 de 278 | 0 de 276 | 0 de 256 |
  | 1,5 vez mais lento | 3 | 1 | 2 |
  | 1,9 vez (o medido em 23/12 às 14:06, com carga 54) | 3 | 4 | 5 |
  | 2,14 vezes (o pior que a sonda aceita) | 4 | 4 | 6 |

  A perda é de até 1,9 ponto (sem as 3 execuções da suspensão de 19/12) e parecida nos três; ela não escolhe lado. A
  parede do (b) compara os três nas mesmas condições, mas fica mais ruidosa. Se o dono puder reservar de novo os 6
  núcleos só durante a rodada, ela roda pela regra mais apertada, sem mudar nada aqui.
- As linhas de início ficam no log: tempos das sondas, carga e, nas ondas, o identificador da imagem usada na sonda
  (`bash:5.2`). Os nomes de ambiente que os testes dessas ferramentas usam só valem com `WAIT_SELFTEST=1`.
- Arquivos: `round-ii-tb-wave.sh` (duas linhas), `round-ii-internal.sh` (uma), `launch-unit-ii.sh` (a fatia, e recusa
  sem o peso 2000), `round-ii-prep.sh` (copia mais um arquivo) e `round-ii-pins.py`, que passa a fixar `wait-bench.sh`,
  `wait-host.sh`, `wait-own.sh` e `own-work/pgrep`, e o `owner_choices.py`, que o `round-ii-internal.sh` lê; desde as
  17:41 também o `quota-gate.py`, o `internal-by-suite.py` e os três arquivos de que o pedido de 1 token depende (a lista
  inteira, hoje 42 linhas obrigatórias e 52 na tabela, sai do `round-ii-pins.py table`). Mudança em `research/cycle40/round-ii-start-rule.py`; arquivos de antes em
  `research/cycle40/before-start-rule/`. Testes: `round-ii-pins.py --self-test`, `tests/test-start.sh`, `test-armenv.sh`
  e `test-budget.sh`.
- Texto substituído em `round-ii-prereg-draft.md`: "Ordem e carga" ("Antes de cada tentativa, uma janela quieta
  (`wait-quiet.sh`), como na (i)"). A tabela de sha256 sai de novo do `round-ii-pins.py table`.
