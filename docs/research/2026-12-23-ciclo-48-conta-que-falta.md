# Ciclo 48: a conta que o pedido usa e que não existe na máquina (2026-12-23)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-48/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

## De onde vem

`configure-git-webserver` passa em 28 de 44 na versão atual do Nycode (0,45 ponto do TB; 0 de 4 no Claude Code, 3 de 4
no Pi). O pedido quer que `git clone user@server:/git/server` funcione e diz "I'll setup login with the server to work".
Nas 32 execuções dos A/Bs da H-N8 e da H-N3r, as 7 que criaram a conta `user` passaram; das 25 que não criaram, 13, e
quase sempre por sorte: o arquivo do teste do próprio agente ficou no ar. O modelo toma a conta por assunto do usuário e
não vê que ela não existe.

No ciclo 47 eu não abri isso, porque uma frase ("rode os comandos como a conta que o pedido nomeia") só agiria nessa
tarefa. A forma que cabe é outra, a da H-N7 e da H-N11: um **fato** que o Nycode vê na máquina, sem conselho, e só
quando o pedido nomeia a coisa. A H-N11 já diz "Not on PATH at start: python3". Este diria "No such account here at
start: user".

## H-N30 (escrita às 16:25, antes de qualquer execução)

Quando o pedido tem um endereço `nome@máquina:caminho` e a conta `nome` não existe no computador, o primeiro pedido
ganha uma linha com o nome dela, junto do diretório de trabalho (~12 tokens).

- **Alcance no TB 2.1:** só `configure-git-webserver` entre as 81 (mais `git-multibranch`, das 8 de fora). Nas internas,
  nenhuma. É pouco; a H-N10, a H-N13 e a H-N15 também agem numa tarefa cada, por um mecanismo geral.
- **Triagem no emulador:** `h8` contra `acct`, 12 por braço. Previsão: `h8` 5 a 8 (9 de 16 no ciclo 44), `acct` 9 a 12;
  a conta criada em 9 ou mais das 12 com a linha, e em 2 a 5 sem ela.
- **Regra:** segue com 4 aprovações a mais em 12, a conta criada em 8 ou mais das tratadas (é a lição do ciclo 47: ver
  se o modelo faz o que a mudança pede) e custo até 1,3 vez.
- **Fora do bench**, se passar: três pedidos com uma conta que falta e três com uma que existe ou é de outra máquina
  (`deploy@prod.example.com`), onde a linha não pode fazer o modelo criar contas à toa.

**Casos de fora do bench** (`mk-acct-heldout.py`, escritos às 16:28, antes de qualquer execução deles): três em que a
conta tem de existir nesta máquina e falta, com o login por conta de outra pessoa (repositório compartilhado, pasta do
scanner, diretório de release), e dois em que o endereço é de outra máquina (um script de cópia de logs, um trecho de
README), onde criar a conta reprova. `h8` contra `acct`, 4 por braço (40 execuções). Previsão: nos três, `h8` 6 a 10 de
12, `acct` 11 ou 12; nos dois, 8 de 8 nos dois braços. Regra: `acct` com 3 ou mais a mais nos três, e nenhuma conta
criada à toa nos outros dois. Rodam junto com a triagem do TB, para não esperar.

### Resultado (16:33): a H-N30 fecha

| | `h8` | `acct` |
|---|---|---|
| repositório compartilhado (4) | 3, com a conta criada nas 3 | 4 |
| pasta do scanner (4) | 4 | 4 |
| diretório de release (4) | 0, sem criar a conta | 0, sem criar a conta |
| endereço de outra máquina, 2 casos (8) | 8, nenhuma conta à toa | 8, nenhuma conta à toa |
| `configure-git-webserver`, parada em 8 de 24 | 4 de 4, conta criada nas 4 | 3 de 4, conta criada nas 4 |

- **Não passa:** +1 em 12, e a regra pedia 3. O modelo já vê sozinho que a conta não existe (`id deploy` no primeiro
  comando, nos dois braços). No diretório de release ele escolhe não criar, porque o pedido entrega o acesso a outra
  equipe, e diz isso na resposta: é uma decisão defensável, e um fato não a muda.
- Nas 4 execuções do TB com a frase da H-N8 a conta foi criada, contra 7 em 32 no produto e 3 em 16 no ciclo 44. Não sei
  por quê; com 4 execuções pode ser acaso. A triagem parou porque a regra de fora do bench já tinha reprovado.
- `configure-git-webserver` fica fechada: nem frase, nem fato.

### O modelo mudou hoje? (16:36 a 16:45)

As 4 de 4 contas criadas com a frase da H-N8 não batiam com o produto (0 de 8 no braço tratado do A/B, de madrugada) nem
com o ciclo 44 (3 de 16, de manhã). Mais 12 execuções deram 10 contas e 7 aprovações; somadas, 14 de 16 e 11 de 16. Medi
então só o primeiro passo, sem contêiner (`drift-probe.py`): o que o primeiro comando procura, `id git` ou `id user`.

| primeiro comando | hoje de manhã | 16:36 |
|---|---|---|
| sem frase | `id git` em 16 de 16 (e em 36 de 36 execuções reais desde 19/12) | `id git` em 43 de 50 |
| com a frase da H-N8 | `id git` em 14 de 16 (e em 8 de 8 reais, de madrugada) | `id user` em 36 de 50 |
| com ela e a regra da H-N3r | `id git` em 13 de 15 | `id user` em 28 de 30 |

- O pedido é o mesmo, byte a byte, e o texto da frase não mudou desde 21/12. **Neste pedido, alguma coisa mudou no
  serviço do modelo entre 11:16 e 16:28.**
- **Em geral, não:** em 68 tarefas do TB, 4 primeiras respostas novas por tarefa contra as da rodada (i): tokens de
  saída 1,000 vez (percentis 5 e 95: 0,944 e 1,061), e as respostas começam do mesmo jeito (`drift-wide.py`). E a medida
  das 06:04 do `plan-people-store-v2`, repetida às 16:41 sem tocar em nada: 15 de 20, contra 17 de 30.
- **O que fica como regra:** taxa guardada de outro dia serve para escolher onde olhar, nunca como controle. Os A/Bs têm
  o controle intercalado, e a rodada (ii) roda os três braços juntos; os dois continuam válidos. O aviso já pegou a
  H-N27 (ciclo 46), por outro motivo.

## O conjunto adotado passa no `bench-pr`? (17:03)

O merge da integração precisa do `bench-pr`, que reprova se a mediana da razão de custo por tarefa passar de 1,25 nas 42
do gate. A projeção das 05:55 multiplicava a H-N8 pela H-N3r em 30 tarefas e supunha 1 nas 12 que nenhum A/B cobre.
Refeita (`integ/benchpr-proj2.py`) com o conserto da H-N3r, que em 22 das 30 não muda mais o pedido: mediana de 1,180
nas 30 (era 1,277). Com as 12 outras em até 1,2 vez o custo, P(passa) é 1,00; em 1,3 cai para 0,70.

Oito das 12 são revisões e diagnósticos (`out-*`, da suíte s1). **Medida, escrita antes de rodar:** as oito no emulador,
na árvore que o corredor delas monta, sem a frase (`none`) e com as frases da H-N8 e da H-N3r (`h8r`), 6 execuções por
braço; só custo e turnos. Previsão: mediana da razão 1,15 (1,05 a 1,30). Se passar de 1,25, a frase da conferência
precisa de um corte para pedidos que não mandam mudar nada, com medida própria.

**Resultado (17:11, 96 execuções, US$ 1,0):** mediana da razão de custo nas oito, 1,127 (percentis 5 e 95: 1,070 e
1,187); só `out-review-uncommitted` passa de 1,25 (1,32); turnos 1,000. Com esses números, a mediana projetada das 42
fica entre 1,146 e 1,175, e P(passa) em 1,00, com as 4 do TB 2.0 em até 1,3 vez. Não preciso cortar a frase. O
`bench-pr` compara com a base guardada, e não com o `main`: na última rodada oficial (#659, 21/12) o `main` estava em
0,969 dela, o que joga a favor (1,11 a 1,14).

## A rodada final cabe na semana da conta? (17:27 a 17:41)

- **Cota:** a conta do bench tem uma janela de 7 dias, aberta em 22/12 às 16:00, que zera em 29/12 às 16:00. Às 17:30 de
  23/12 ela estava em 60%, com US$ 308 de tabela gastos: US$ 100 em A/Bs e **US$ 208 nas minhas triagens do emulador**.
  A semana vale uns US$ 510. Desde as 17:30 não abro triagem nova, e o `helpers/quota-log.py` grava o uso a cada 10 min.
- **Custo da rodada final:** o TB custa US$ 24,6 por repetição dos três braços e 4,3 a 5,1 h (rodada (i)); as internas,
  US$ 10,1, dos quais US$ 6,1 são da s8, onde os três braços passaram 36 de 36.
- **s8 em 3 repetições e o resto em 20:** a parte interna do (a) passa em 0,78 das rodadas simuladas, igual a tudo em 20
  (0,78), e em 0,81 contra 0,83 no outro cenário (`int-k-split.out`, 800 rodadas). Poupa US$ 104.
- **TB com 16 repetições em vez de 12:** 0,59 contra 0,54 com o ganho medido até aqui (+2,7 pontos) e 0,86 contra 0,76
  com +4,5 (`tb-k.out`, 400 rodadas). Custa ~US$ 100 e ~19 h a mais; é o que a s8 poupa.
- **Portão de cota** (`quota-gate.py`): nenhuma onda e nenhuma passada começa sem caber na semana. Começando em 24/12 à
  noite, a rodada para no dia 25, continua em 29/12 às 16:00 e termina entre 31/12 e 1/1.
- As três mudanças entram como emendas do pré-registro, antes de qualquer dado da rodada, e esperam a revisão.
