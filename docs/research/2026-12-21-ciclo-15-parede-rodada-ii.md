# Ciclo 15 (2026-12-21): a parede do (b) na rodada (ii) e o custo de parede do lembrete

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-15/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Só leitura de dados guardados: a rodada (i) do TB (`g18-round-i-tb21-7423f7fe2fa2`) e a triagem D2 de 2026-12-18
(`g18-diag-d2-54e547d8fe6b`, braço `nycode-verify-reminder`, sem limite de turnos). Nenhuma execução, nenhum gasto.
Scripts e saídas em `analise/ciclo-15/`: `wall-power.py` (`da45df68f1969405`, saída `6a997bc365ba0f75`),
`wall-power-cf.py` (`24e955122b274072`, saída `a91d59a3d2388cda`) e `reminder-wall.py` (`021b9ec2fcf0da23`, saída
`ace2601079c4fafc`).

## Pergunta

O (b) pede parede não inferior aos dois, com margem 1,10 na razão geométrica e P ≥ 0,80
(`round-ii-prereg-bc.md`). Na rodada (ii), com que chance a parede passa? E quanto a H-N1', que acrescenta chamadas
onde o lembrete dispara, muda essa chance?

## Método

- Poder da parede (`wall-power.py`): as execuções da rodada (i) de cada braço e tarefa são a população; cada rodada
  simulada tira k execuções por braço e tarefa com reposição, toma a média por tarefa e calcula o P da regra
  registrada (`bench/dimensions/rule.py`: log da razão por tarefa menos log 1,10, bootstrap das tarefas; aqui um
  bootstrap numpy de 2.000). Passa com P ≥ 0,80. 400 rodadas simuladas. As execuções da suspensão saem (a rodada (ii)
  roda com o inibidor). Um fator f multiplica toda parede do Nycode.
- `wall-power-cf.py`: o mesmo sobre a parede sem o tempo das instalações de compilador (a leitura `wall-cf.py` do
  ciclo 5).
- Custo de parede do lembrete (`reminder-wall.py`): em cada execução tratada da D2 com 6 ou mais chamadas ao modelo
  antes do lembrete (onde a H-N1' dispararia), o tempo do lembrete ao fim da sessão é tempo acrescentado (sem o
  lembrete a execução terminaria ali): a = depois / (parede − depois). Projeção no TB: cada execução da rodada (i)
  com 6 passos ou mais ganha parede × (1 + a); f é a razão geométrica por tarefa.
- Limites: a média observada de cada tarefa faz o papel da verdadeira (o ruído das 4 execuções entra nela); 4
  execuções por tarefa são uma população pequena; a D2 tem 11 tarefas difíceis, e só 25 execuções passam do limite.

## Resultado

- Parede pela regra registrada (com o tempo de instalar compilador), P(passa) na rodada (ii):

  | Contra | Tarefas | f = 1,00, k4 / k8 | f = 1,03, k4 / k8 | f = 1,06, k4 / k8 |
  |---|---|---|---|---|
  | CC | 81 | 0,383 / 0,398 | 0,092 / 0,033 | 0,013 / 0,000 |
  | Pi | 81 | 0,000 / 0,000 | 0,000 / 0,000 | 0,000 / 0,000 |
  | Pi, sem as 3 recusas | 78 | 0,895 / 0,975 | 0,532 / 0,647 | 0,160 / 0,102 |

- Sem o tempo de instalar compilador em todos os braços:

  | Contra | Tarefas | f = 1,00, k4 / k8 | f = 1,03, k4 / k8 | f = 1,06, k4 / k8 |
  |---|---|---|---|---|
  | CC | 81 | 0,902 / 0,995 | 0,625 / 0,755 | 0,235 / 0,193 |
  | Pi, sem as 3 recusas | 78 | 0,902 / 0,985 | 0,522 / 0,632 | 0,135 / 0,102 |

- A parede contra o CC é um segundo bloqueio do (b), além das recusas do Pi: pela regra registrada ela passa em cerca
  de 4 de 10 rodadas, mesmo sem mudança no Nycode. O P pontual da rodada (i) sem a suspensão é 0,783, logo abaixo de
  0,80; mais repetições não ajudam, porque o bootstrap mede a variação entre tarefas.
- Custo de parede do lembrete na D2, nas 25 execuções com disparo: a mediana 0,151, a média 0,298, p25 0,117, p75
  0,331. Nas três tarefas que também estão na guarda da H-N1' (`configure-git-webserver`, `largest-eigenval`,
  `overfull-hbox`), a fica entre 0,07 e 0,27; em `custom-memory-heap-crash`, de 0,45 a 1,44.
- Projeção no TB inteiro (metade das execuções da rodada (i) com 6 passos ou mais): f 1,077 com a mediana, 1,148 com
  a média e 1,164 com o p75. Bate com a previsão do pré-registro da H-N1' (parede 1,03× a 1,15×).
- Outras margens (`wall-power-margin.py`, `910d34b6054dc3ff`; saídas `b287c98e496a0459` e `f7ffeeac16d54815`; k8, 300
  rodadas): com 1,20 a parede contra o CC pela regra registrada passa com 1,00 em f = 1,00 e 1,03 e com 0,60 em f =
  1,08; sem o tempo de instalar compilador, com 1,00 até f = 1,08 e 0,31 em f = 1,15; contra o Pi sem recusas, 1,00
  até f = 1,08 e 0,18 em f = 1,15. Com 1,15, as duas leituras do dono passam até f = 1,03 e ficam em ~0,6 a 0,7 em
  f = 1,08.
- A parede do bench (`wall_s`, `bench/runners.py`) é a de `agent_execution` do Harbor: a instalação do agente no setup
  fica fora dela. Instalar o compilador no setup do braço Nycode tiraria esse tempo da parede dele.
- A instalação de compilador não explica falha do Nycode (`install-vs-pass.py`, `5010102449c74ab7`; saída
  `af197fcd3ffa484a`): nas 10 tarefas em que ela aparece, as execuções com ela passam 23 de 31. As falhas ficam em
  `make-doom-for-mips` (~9 s de instalação por execução, contra o tempo esgotado), `train-fasttext` (o CC também 0)
  e `install-windows-3.11` (alvo da H-N6). Paridade de compilador mexe só na parede, não no acerto.

## Leitura

- Pela regra registrada o (b) reprova com quase certeza: contra o Pi sempre (as recusas), contra o CC em ~6 de 10
  rodadas. Só uma decisão do dono muda isso.
- Com as duas leituras que só o dono pode escolher (sem as recusas do Pi e sem o tempo de instalar compilador), a
  parede passa com ~0,98 em k8 e f = 1. A folga é pequena: com f = 1,03 o produto das duas comparações cai para
  ~0,48, e com f = 1,06 para ~0,02.
- Troca entre (a) e (b) na H-N1': ela leva o P da parte do TB do (a) de ~0,35 (T6) para ~0,65 (+0,015 no TB; ciclo
  9, k8), mas o f projetado de 1,08 a 1,15 derruba a parede. Mesmo com as duas leituras do dono, a conta favorece a
  H-N1' só com f até ~1,03. Com a margem registrada de 1,10, ela tende a piorar o P do critério final; com 1,20 e as
  duas leituras, só a ponta alta da projeção (1,15) derruba a parede.
- A H-N8 põe a frase de verificação em todo pedido do `-p` (previsão de custo do TB 1,05× a 1,20×) e pode ter efeito
  parecido na parede. O A/B dela não mede parede como desfecho: o tempo fica nas linhas e será lido como descritivo.

## Decisão

- As regras de adoção não mudam. A emenda do dono põe o acerto primeiro e o custo depois; um veto de parede nas
  adoções subordinaria o acerto à parede, e essa troca é do dono. A H-N6, a H-N8 e a H-N1' seguem como estão.
- Novo pedido ao dono (`owner-asks-round-ii.md`, item 3): a parede contra o CC e a margem da parede, com estes números.
- A parede de cada A/B entra no registro como descritiva, ao lado da decisão.
