# Pré-registro: medida de conferência da cabeça integrada (goal de 2026-12-17/18)

Escrito em 2026-12-23 às 04:12, antes de existir a cabeça integrada e antes de qualquer resultado interno dos A/Bs lido.
Emendado no mesmo dia: as duas partes ao mesmo tempo (19:35) e a cabeça identificada pelo commit que traz este arquivo
(21:38). Fechado em 2026-12-24 08:22, antes da primeira chamada paga.

## Para quê

1. As contagens internas que entram na conta de partida da rodada (ii) (`round-ii-prereg-amend-cost.draft.md`, "Medida
   de conferência").
2. Conferir que os ganhos medidos um a um continuam lá com as mudanças juntas, antes de gastar a rodada (ii).

Não decide adoção, não compara com o CC nem com o Pi, não entra no placar e roda uma vez só.

## Desenho

- Cabeça: o commit que traz este arquivo ao branch da integração, braço `nycode`, sem controle. Modelo, esforço, camada
  do dono, verificador e contas: os dos A/Bs.
- **Internas:** as 50 tarefas da rodada (i), `--jobs 3`, ordem sorteada (semente 20261225); k 30 nas tarefas-alvo das
  hipóteses adotadas (`plan-people-store-v2`, `multi-timekit` e `beh-short-contract`) e nas quatro `plan-ask-*`, k 3 nas
  outras. As `plan-ask` não são alvo de ninguém, mas pesam muito no (a): 5% de perda em cada uma leva a parte interna de
  0,80 para 0,65 (`research/cycle43/int-ask.out`), e k 3 não vê 5%. Ferramenta `integ/check-internal.py`. Início por
  `wait-host.sh`, na `g18bench.slice`.
- **TB 2.1:** as tarefas de R das hipóteses adotadas (`chess-best-move`, `custom-memory-heap-crash`, `dna-insert`,
  `install-windows-3.11`, `make-doom-for-mips`, `mteb-leaderboard`, `mteb-retrieve`, `raman-fitting`, `train-fasttext`,
  `video-processing`), k 4, verificador oficial. Ferramentas `integ/check-head.sh` (checkout, pacote, espera, execuções,
  auditoria e arquivo), `integ/check-tb-suite.py` e `integ/check-tb-read.py` (a leitura abaixo; testada nas 20 execuções
  tratadas da H-N13).
- **As duas partes ao mesmo tempo** e o TB numa fila só, com 10 contêineres, desde 2026-12-23 19:35 (pedido do dono de
  18:13; antes, uma depois da outra e `--jobs 6`): são as condições da rodada (ii). O começo é pela regra dela
  (`wait-round-ii.sh` e `wait-host.sh`).
- Execução com erro de infraestrutura ou limite: refeita pela regra da rodada (i). Uma execução que passa depois de
  estourar o tempo do agente conta como falha, como no placar.
- **Sem servidores MCP**, como nas rodadas (i) e (ii): a ferramenta das internas fixa a lista vazia, e `mcp-free.py`
  recusa a medida se uma execução ofereceu `codemode`. As internas dos A/Bs da H-N8 e da H-N3r rodaram com 6 servidores
  declarados nos dois braços, contra os pré-registros delas (achado em 23/12 às 09:35): esta medida é também a
  confirmação desses dois resultados nas condições registradas.

## Leitura, fixada antes

- Internas: as contagens vão para o `round-ii-adopted.json` por `integ/check-counts.py`, as 50 tarefas, sem mais nenhuma
  escolha.
- Cada tarefa-alvo (internas e TB) é comparada com o braço tratado do A/B dela. Com p = percentil 10 da posterior do
  A/B, "não confirma" quando a chance de x ou menos aprovações em k execuções com taxa p fica abaixo de 0,05.
- Uma tarefa medida em mais de um A/B é lida contra o da mudança que a mira: `mteb-leaderboard`, contra a H-N28 se ela
  for adotada, senão contra a H-N1' (regra escrita às 21:38, com a H-N28 ainda medindo).
- "Não confirma" numa tarefa: a causa é procurada nas trajetórias (carga, uma peça que atrapalha a outra, a tarefa que
  mudou de imagem) antes do registro da rodada (ii). Um conserto é hipótese nova, com A/B próprio. A medida não se
  repete para trocar o resultado; se a causa for de infraestrutura e estiver escrita, só a parte atingida roda de novo,
  e isso entra como desvio.
- Uma tarefa que não é alvo e cai (menos aprovações que na rodada (i)) entra na conta como caiu.

## Custo e tempo

Internas: 339 execuções com três alvos e as quatro `plan-ask`, ~US$ 14, ~1,1 h. TB: 40 execuções, ~US$ 15, ~1 h, ao
lado.
