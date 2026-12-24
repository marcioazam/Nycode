# Ciclo 27 (2026-12-22): o ambiente, o desperdício e a carga da máquina; hipótese H-N11

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-27/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura de dados guardados, medidas locais sem modelo e pesquisa; nenhuma execução paga. Previsão da H-N11 escrita antes
do código e de qualquer dado de A/B. Scripts em `analise/ciclo-27/`, com o sha256 no `lanes/status.md`. São varreduras
exploratórias sobre os mesmos dados: servem para achar o que testar, não para provar.

## Perguntas

1. O que o contêiner da tarefa não tem, e isso explica a distância para o Claude Code (CC)?
2. Que turnos e que dinheiro uma execução perde sem mudar o resultado?
3. Quanto a carga da máquina muda o que medimos, e quanto tempo de máquina quieta falta?

Dados: as 3.578 execuções do Nycode no TB 2.1 com trajetória no disco (28.625 chamadas de ferramenta,
`calls-cache.py`), as da rodada (i) nos três braços, e 79 das 81 imagens (as duas `mteb-*` não estão mais aqui).

## 1. Os contêineres dos três braços não são iguais

- Das 79 imagens, faltam `file` em 73, `make` em 67, `git` em 65, `gcc` em 57, `python3` em 25 (`line-table-2.out`).
- O instalador do Harbor para o CC traz 585 a 667 pacotes em três imagens conferidas, entre eles `python3`, `gcc`,
  `make`, `git` e `ps`, porque o `npm` recomenda `build-essential`. O Nycode e o Pi trabalham sem eles
  (`cc-setup-adds.out`). A instalação fica fora da parede medida: 257,9 s na mediana no CC, 13,7 s no Nycode, 27,4 s no
  Pi.
- **Na parede, pesa.** Nas 25 tarefas sem `python3` a do Nycode é 1,30 da do CC; nas outras 54, 0,96 (`env-gap.out`). O
  grosso é instalar compilador, que o CC já tem.
- **No acerto, não aparece.** Em todas as execuções guardadas a distância para o CC é de 3,6 pontos num grupo e 3,4 no
  outro.
- Decisão: nenhum braço muda (regra 5 do goal, já justificada no registro). Igualar os três é escolha do dono
  (`owner-asks-round-ii.md`, item 3, B3c), com o meu conflito de interesse escrito lá.

## 2. O que uma execução perde: H-N11

Texto completo em `research-note.draft.md` (publicado no PR #666). Em resumo:

| Parte | Desperdício | Mudança | Custo do TB, previsto |
|---|---|---|---|
| A' | uma leitura começa antes de o `bash` da mesma mensagem acabar | leituras esperam as chamadas anteriores | −0,4% |
| B | o modelo chama um programa que a imagem não tem | uma linha no prompt com os que faltam, entre 14 | −1,4% a −3,0% |
| C | duas linhas do prompt que não servem ali | saem no `-p` de topo | −0,3% |
| D | o cache vence num comando de mais de 5 minutos | o aquecedor que já existe refresca sempre que compensa | −1,5% |

- Soma: custo ×0,95 a ×0,97, parede ×0,95 a ×0,98, acerto igual, prefixo 22 a 50 tokens menor. A' é correção e entra
  sem chave; B, C e D têm uma chave só.
- **Para que serve no goal:** o ganho de custo abre espaço para a H-N1' (~×1,11) na soma contra o Pi (ciclo 22), e a
  parede menor ajuda o critério (b).
- **O A/B mede B e C.** D só age em comando de mais de 270 s. A única tarefa de custo estável que a exercita leva 11
  minutos por execução e sozinha triplicava a duração; saiu às 11:26, antes de qualquer dado. D entra pela conta
  (`d-net.out`: US$ 0,108 dos US$ 7,00 de uma passada pelas 81 tarefas, refrescos inúteis descontados), pelos testes e
  por uma checagem registrada na primeira rodada do TB depois do merge.
- Risco a vigiar: o modelo ler a linha como "instale isto". O A/B conta as execuções que instalam um dos 14.

## 3. O custo medido deixa os refrescos de fora

O adaptador do Pi no Harbor, que o braço Nycode também usa, soma só as mensagens; o refresco do cache (`cache_warm`)
não entra em `cost_usd`. Na rodada (i): Nycode US$ 0,1088 (0,39%), Pi US$ 0,2980 (1,12%). A omissão favorece o Pi contra
o Nycode e, pouco, o Nycode contra o CC. A métrica não muda (regra do goal). O registro diz isso e dá as duas leituras,
e o A/B da H-N11 soma os refrescos nos dois braços.

## 4. A carga da máquina

- **Quanto muda o acerto** (`load-measured.out`; carga gravada pelo sysstat durante cada execução, comparação dentro da
  mesma tarefa, braço e rodada):

  | Carga | Δ acerto | Erro padrão | Comparações |
  |---|---|---|---|
  | 12 a 24 contra menos de 12 | −0,7 ponto | 2,0 | 267 |
  | 24 ou mais contra menos de 24 | −7,5 pontos | 2,7 | 168 |

- **De onde vem a perda** (`load-cause.out`): 6,3 dos 7,5 pontos são respostas erradas, não prazo estourado; espalhada
  por ~14 tarefas; −5,0 (erro 3,7) entre 24 e 36 e −10,8 (3,9) acima. Quase todas as 196 execuções carregadas são de
  uma rodada só (`goal11-tb21-r3`), então o número pode ter algo dela. A memória não se separa da carga nesses dados.
- **O contêiner não fica sem CPU.** Com carga de 21 a 25, seis contêineres de 1 CPU receberam 100% dela
  (`/tmp/goal18/c27/share-exp.sh`). O que muda é a velocidade: a mesma conta gastou de 4,9 a 6,7 s de CPU, porque os 24
  processadores são 12 núcleos divididos. Dar prioridade ao bench não resolve. A sonda `cpu-probe.sh` está medindo essa
  lentidão por nível de carga.
- **Limites usados:** H-N10 e H-N11 começam com carga abaixo de 20, porque as tarefas delas não mostram perda até 24. A
  H-N8 fica em 10 (`query-optimize`, que ela mede, cai de 14 em 17 para 3 em 9 entre 12 e 24) e a H-N9 também (o tempo
  de CPU decide nela).

## 5. Quanto dura uma medida

O `sota run` só começa uma repetição quando a última execução da anterior acaba: a tarefa mais longa marca o passo. Os
pré-registros da H-N9 e da H-N10 contavam só o trabalho dividido pelas vagas.

| Medida | Horas |
|---|---|
| A/B da H-N8 | 2,5 |
| A/B da H-N9 | 6,4 (o pré-registro dizia ~3) |
| A/B da H-N10 | 1,5 |
| A/B da H-N11 | 2,1 |
| A/B da H-N3r | ~3,4 (parte B com 6 vagas) |
| Rodada (ii), 12 repetições | ~57 (52 a 61) |

A da rodada (ii) sai das 4 repetições da rodada (i), sem as 5,6 h em que a máquina dormiu (`round-hours.out`). Uma
versão anterior desta conta dava 74 h, porque incluía essas horas.

## 6. As maiores distâncias para o CC

Acertos em todas as execuções guardadas (as do Nycode misturam versões; as do CC e do Pi são 6 por tarefa).

| Tarefa | Nycode | CC | Pi | O que se sabe |
|---|---|---|---|---|
| `install-windows-3.11` | 9/42 | 5/6 | 2/6 | caminho absoluto no comando; a H-N6 mirou isso e não passou |
| `make-doom-for-mips` | 5/42 | 4/6 | 3/6 | tempo; relida duas vezes, sem mecanismo |
| `rstan-to-pystan` | 23/42 | 6/6 | 6/6 | só falha por prazo, só em rodada carregada |
| `custom-memory-heap-crash` | 21/46 | 5/6 | 4/6 | a queda escondida por um pipe: H-N10 |
| `compile-compcert` | 27/42 | 6/6 | 5/6 | prazo e memória, só em rodada carregada |
| `mteb-leaderboard` | 10/42 | 3/6 | 2/6 | conteúdo |
| `torch-pipeline-parallelism` | 31/42 | 6/6 | 6/6 | ordem dos microlotes; sem mecanismo de harness |
| `video-processing` | 12/46 | 3/6 | 2/6 | vídeo escondido do verificador: alvo da H-N8 e da H-N1' |
| `query-optimize` | 30/46 | 5/6 | 5/6 | velocidade; a carga explica parte |

## 7. Procurado e descartado

| Pista | O que os dados dizem |
|---|---|
| Outros fatos do ambiente (rede, `sudo`, permissão, pacote apt) | quase nenhum turno; `sudo` ausente em 3 chamadas |
| Programa ausente como causa de falha | −3,1 pontos dentro da tarefa, sem ligação causal; vale pelo custo (H-N11) |
| Diretório persistente entre comandos | no máximo ~0,6 ponto |
| Teto no tamanho dos resultados de ferramenta | economia máxima de 1,7% |
| Resposta cortada pelo limite de saída | nenhuma em 3.578 execuções |
| Recusa do modelo por segurança | já tratada pelo modelo reserva |
| `pkill -f` que mata o próprio shell | a guarda já recusa |
| Recusa de `rm -rf` pela guarda | −0,9 ponto dentro da tarefa; é decisão de segurança |
| Saída de Python perdida ao matar o programa | 39 chamadas, quase todas em tarefas que passam |
| `opam install coq` sem memória | 9 de 42 em `compile-compcert`; ferramenta de uma tarefa só, até 0,2 ponto |
| Qualidade da imagem lida pelo modelo | o tabuleiro sai certo na maioria das falhas de `chess-best-move` |
| `configure-git-webserver` | o modelo cria outro usuário; é o alvo da H-N8 |
| `node` só no shell do agente | diferença zero |
| Ferramenta `edit` | usada em 29 de 3.578 execuções |
| Limites de tempo do `bash` do CC | já recusado no goal de 11/12 (H9) |
| `bash` em fila, como o CC faz | somaria 430 s às 23,1 h de parede da rodada (i); o ganho medido vem só das leituras |

## 8. Erros e correções deste ciclo

- Limite de carga da H-N10: 30 na primeira emenda, sem medir a carga; virou 20 depois da medida. As duas antes de
  qualquer dado.
- As horas dos A/Bs e da rodada (ii), acima.
- Entre 00:24 e 02:08 tomei a espera da H-N8 por medição em curso; nenhum dado afetado.

## 9. O que fica em aberto

- Curva da lentidão por carga (`cpu-probe.csv`), para decidir se a rodada (ii) pode começar com carga até 20.
- Tempo decorrido de um comando lento, que o modelo não vê; variáveis de ambiente do shell do harness que diferem das do
  verificador (`PAGER=cat`, `GIT_EDITOR=true`); shell que não é de login. Nenhuma tem hoje uma falha guardada que as
  ligue ao resultado.
- `cost_usd` sem os refrescos: vale levar ao Harbor depois do goal.
