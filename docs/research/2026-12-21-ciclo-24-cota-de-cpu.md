# Ciclo 24 (2026-12-21): o shell mostra a cota de CPU do contêiner (H-N9)

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-24/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Escrito em 2026-12-21 ~23:10, antes do código, do experimento de CPU e de qualquer execução paga. A análise só leu
execuções guardadas: rodada (i), rodadas do goal 11, A/B da H-N4 e panorama de 2026-12-08. As pastas do A/B da H-N6, que
está rodando, ficaram fora de todos os scripts.

## Problema

Um contêiner com cota de CPU (`docker run --cpus=1`, limite do Kubernetes, `CPUQuota=` do systemd) recebe tempo de CPU,
não núcleos. O `nproc` e o OpenMP continuam contando os núcleos da máquina. No TB 2.1 a cota é 1 CPU em 77 das 81
tarefas, 2 em três e 4 em uma, e a máquina mostra 24. Isso estraga duas coisas:

1. **O plano do modelo.** Ele lê `nproc` = 24 e planeja força bruta para 24 núcleos. Com 1 CPU, a busca leva 24 vezes
   mais do que ele calculou e o prazo acaba.
2. **Os programas com OpenMP.** O time de threads espera girando em falso (o libgomp gira 300.000 voltas antes de
   dormir) e o giro gasta a cota do próprio trabalho. O Tesseract pede 4 threads sempre.

## O que os dados guardados mostram

| Tarefa (limite de 1.800 s, 1 CPU) | Execuções do Nycode | Acertos | Tempo esgotado |
|---|---|---|---|
| `feal-linear-cryptanalysis`, leu a contagem de CPUs | 31 | 6 | 25 |
| `feal-linear-cryptanalysis`, não leu | 31 | 30 | 1 |
| `feal-linear-cryptanalysis`, busca paralela larga | 28 | 3 | 25 |
| `feal-linear-cryptanalysis`, sem busca larga | 34 | 33 | 1 |
| `extract-moves-from-video`, terminou | 8 | 8 | 0 |
| `extract-moves-from-video`, cortada pelo prazo | 34 | 0 | 34 |

- **O que a tabela conta.** Só as execuções com o registro das chamadas; faltam 2 de cada tarefa. Nas 44 de
  `extract-moves-from-video` são 9 acertos e 35 cortes.
- **`feal-linear-cryptanalysis`.** Todas as falhas são por prazo. Trecho de uma delas
  (`goal11-tb21-h7-20261211`, `fDbSiUQ`): "I have 24 cores available, which makes parallelizing the attack worthwhile";
  uma busca de 2^40 "Spread across 24 cores with OpenMP"; e, ~55 mensagens depois, "The container's CPU quota is capped
  at one core's worth of time, which explains why only about one core is usable despite the 24 visible logical CPUs."
  Das 10 execuções cortadas no A/B da H-N4, 9 começam a busca na 2ª ou 3ª chamada, e ela não termina.
- **`extract-moves-from-video`.** O modelo roda o Tesseract em centenas de quadros. Antes da primeira variável `OMP_`
  gasta em média 840 s (nas que terminam) e 1.029 s (nas cortadas); depois, 169 s e 249 s. Um quadro leva ~1,32 s sem a
  variável e ~0,22 s com `OMP_THREAD_LIMIT=1`, nas medidas que o próprio modelo fez dentro das execuções (as do
  experimento estão em "Resultado do experimento"). Em 35 das 44 execuções o modelo descobre a variável sozinho, tarde
  demais.
- **Tamanho.** São 5 das 44 falhas do Nycode no TB da rodada (i) (3 e 2), metade dos 10 tempos esgotados. O CC e o Pi
  sofrem do mesmo: 3 e 4 falhas em `extract-moves-from-video`, 2 e 2 em `feal-linear-cryptanalysis`.
- **Quem lê a contagem já pode ter escolhido a força bruta.** A tabela mostra associação, não causa: por isso a previsão
  de `feal-linear-cryptanalysis` é bem menor do que os 30 de 31 sugerem.
- **Contraprova de que `nproc` com a cota não atrapalha o build.** A imagem do `compile-compcert` já troca o `nproc` por
  um que imprime 2, a cota da tarefa. As 42 execuções do Nycode o leram: 37 usaram `-j` com 2 ou `$(nproc)`, e 27 delas
  passaram; as 5 sem nenhum `-j` esgotaram o prazo (`compcert-path.py`). Na rodada (i) passaram as 4.

### Por que isto foi descartado antes

- `docs/research/2026-12-13-quatro-frentes-tb.md` (achado 11) descartou "informar as CPUs do contêiner" porque o TB 2.1
  já teria corrigido as tarefas afetadas e porque o Nycode lê `nproc` tanto quanto o Pi. A correção do TB 2.1 cobre só o
  `compile-compcert` e o `caffe-cifar-10`; nenhuma das duas tarefas acima foi corrigida, e o giro do OpenMP não tinha
  sido visto. Ler tanto quanto o Pi dizia que não é uma lacuna para o Pi; aqui a pergunta é outra, se há ganho.
- O ciclo 16 contou as duas entre as "falhas por tempo esgotado nos três" sem ver a causa comum.

## O que já existe

- **Ambientes de execução.** O NeMo Gym, da NVIDIA, injeta por padrão, nas configurações do SWE-bench,
  `OMP_NUM_THREADS`, `GOMAXPROCS` e outras a partir da cota, e o valor de quem configura vence. O serviço da Vals AI
  para o TB 4 põe `OMP_NUM_THREADS` = CPUs da tarefa: um script que não fazia nenhuma iteração em 4 minutos fez as 5 em
  14 s. O nemo-helix faz o mesmo para o TB 4. O moyai lê `cpu.max` e só preenche o que falta.
- **Medida de custo de CPU.** NeMo Gym, issue 5016: limitar as threads cortou 54% do tempo de CPU por execução.
- **Plataformas.** O `nproc` do coreutils 9.8 já respeita a cota; a imagem do `extract-moves-from-video` (Ubuntu 24.04)
  traz a 9.4. O Go 1.25 e o libuv 1.49 também respeitam. O Node 22.24 que o Harbor instala, então, já sabe a cota:
  `os.availableParallelism()` dá 1 onde `os.cpus().length` dá 24. O Ray define `OMP_NUM_THREADS` pelas CPUs pedidas.
- **Autores de tarefas.** Das 108 imagens de tarefas do Terminal-Bench guardadas nesta máquina, 4 já corrigem isso por
  conta própria: `compile-compcert` e `caffe-cifar-10` trocam o `nproc`; `batched-eval-parity` e `vpp-loss-divergence`,
  do TB 4.1, definem `OMP_NUM_THREADS`. Nenhuma das 8 tarefas do A/B está entre elas (`image-env.py`).
- **Upstream e concorrentes.** Nada no upstream até `617e7da0bd`, nem em outro agente que eu tenha achado: todos os
  exemplos são do ambiente, não do agente.

## Hipótese H-N9

Quando a cota é menor que os núcleos visíveis, o ambiente dos comandos que o Nycode roda passa a dizer a cota. Em
`getShellEnv()` (`packages/coding-agent/src/process/shell.ts`), se `os.availableParallelism()` < `os.cpus().length`,
entram as variáveis abaixo, cada uma só se a pessoa não definiu. Vale para `bash`, `run`, `monitor` e o sandbox, que já
usam essa função. Sem cota, nada muda. Nenhum token no prefixo, nenhum turno a mais.

| Desenho | Variáveis | A favor | Contra |
|---|---|---|---|
| D1 | `OMP_NUM_THREADS` e `OMP_THREAD_LIMIT` = cota | corta também quem pede threads explicitamente (Tesseract) | o corte de um pedido explícito dá aviso no libomp e já deu resultado errado (TensorFlow, #61328) e travamento (kraken2, #1059) |
| D2 | `OMP_NUM_THREADS` = cota, `OMP_WAIT_POLICY=passive` | nunca reduz um pedido explícito, só tira o giro | depende de o Tesseract ficar rápido só sem o giro |

O `nproc` do coreutils lê `OMP_NUM_THREADS`, então os dois desenhos fazem o `nproc` imprimir a cota. OpenBLAS e PyTorch
também leem essa variável.

**Regra da escolha, fixada antes do experimento de CPU** (`cpu-exp.sh`, contêiner com a imagem e os limites da tarefa):

- D2, se um quadro no Tesseract levar no máximo 0,40 s com ela;
- senão D1, se levar no máximo 0,40 s, com o risco escrito na ADR;
- se nenhuma chegar a 0,40 s, a H-N9 fica só com `OMP_NUM_THREADS` e a previsão de `extract-moves-from-video` cai para
  "sem efeito".

**Segunda regra, escrita às 23:22, também antes do experimento** (`cpu-exp-q2.sh`, cota de 2 CPUs): com cota de 2 ou
mais, um time do tamanho da cota pode ganhar com o giro. Se o laço de regiões curtas levar mais de 1,25x o tempo com a
espera passiva (mediana de 6 passagens de cada), a D2 só põe `OMP_WAIT_POLICY=passive` quando a cota é 1; senão, sempre.

### Resultado do experimento (acrescentado em 2026-12-22) e desenho escolhido

Contêiner com a imagem e os limites do `extract-moves-from-video`, 2026-12-22 00:21, carga entre 4 e 9
(`cpu-exp.out`, `cpu-exp-median.py`). Foram 2 passagens em ordem espelhada, não as 6 planejadas: a janela entre dois
A/Bs só deu para isso.

| Configuração | Tesseract, s por quadro (as duas passagens) |
|---|---|
| nada | 1,15 (1,11 e 1,18) |
| `OMP_THREAD_LIMIT=1` | 0,42 (0,34 e 0,50) |
| `OMP_NUM_THREADS=1` | 0,98 (0,94 e 1,01) |
| as duas | 0,34 (0,33 e 0,34) |
| `OMP_WAIT_POLICY=passive` | 0,99 (0,96 e 1,02) |
| `OMP_NUM_THREADS=1` e `OMP_WAIT_POLICY=passive` | 1,04 (1,04 e 1,05) |

- Pela primeira regra, **vale a D1**: a D2 leva 1,04 s, acima de 0,40, e a D1 leva 0,34 s. A distância entre as duas é
  bem maior que a variação entre as passagens.
- A segunda regra não chegou a valer: ela só refinava a D2.
- **Refinamento da D1, na revisão do código:** as duas variáveis entram juntas ou nenhuma entra. Se a pessoa já definiu
  uma, nada muda, porque um limite ao lado do `OMP_NUM_THREADS=4` dela desfaria a escolha dela.
- O risco da D1 (cortar quem pede mais threads de propósito) está escrito na ADR-0063.
- O código foi para o PR #664; o A/B está em `hn9-ab-prereg.md` (k = 10, 8 tarefas, 160 execuções).

Chave de desligar: `NYCODE_SHELL_CPU_LIMIT=0`, irmã de `NYCODE_SHELL_ENV_FILTER`, que serve de braço de controle.

Fora do desenho, porque nenhuma execução mostrou precisar: `PYTHON_CPU_COUNT`, `PYTEST_XDIST_AUTO_NUM_WORKERS`,
`CARGO_BUILD_JOBS`, `GOMAXPROCS`. Recusados: prender o processo a núcleos (afinidade), trocar o `nproc` por um
invólucro, e uma linha no prompt.

## Previsão (escrita antes de qualquer dado novo)

| O quê | Controle | Tratamento (faixa) |
|---|---|---|
| `extract-moves-from-video`, acerto | 0,19 | ~0,70 (0,45 a 0,85) |
| `feal-linear-cryptanalysis`, acerto | 0,58 | ~0,78 (0,58 a 0,92) |
| TB 2.1, acerto | | +0,85 pp (+0,3 a +1,2) |
| TB 2.1, custo por execução | | 1,07x (1,03 a 1,12) |
| TB 2.1, US$/acerto | | 1,06x |
| TB 2.1, parede | | -13 s por execução |
| Suítes internas | | sem efeito: rodam sem cota de CPU |

- O custo sobe porque, em `extract-moves-from-video`, uma execução cortada custa US$ 0,21 e uma que termina custa
  US$ 1,16. Nas duas tarefas o US$/acerto cai (~0,6x e ~0,7x).
- **O que mostraria que a ideia está errada:** o modelo passa a ler 1 e mesmo assim faz a força bruta; o Tesseract
  continua lento; ou o OCR rápido não basta e a execução esgota o prazo depois, nas imagens.

## Desenho do A/B (a pré-registrar, com análise de poder)

- Braços do mesmo pacote: `nycode` e `nycode-cpu-limit-off` (`NYCODE_SHELL_CPU_LIMIT=0`).
- R = as duas tarefas. Guarda = sorteio entre as tarefas que a mudança toca (`nproc`, OpenMP, BLAS, PyTorch, `make -j`)
  e que passam 4 de 4 na rodada (i).
- Leitura e regra como na H-N6: agregado do TB com o resto em zero, P(Δ > 0) >= 0,80, razão pontual de US$/acerto
  <= 1,25, veto da guarda.
- No custo somado do ciclo 22, a H-N9 entra com linha própria. Com a H-N1' (1,128x) a pilha passa de 1,15 e vai para a
  regra da projeção.

## Limites conhecidos

- O libuv 1.51 do Node 22 ignora cota menor que 1 CPU (corrigido no 1.52): num contêiner de 0,5 CPU nada muda.
- A cota fracionária é arredondada para baixo: 2,5 CPUs viram 2.
- `lscpu`, `/proc/cpuinfo` e `os.cpu_count()` do Python continuam mostrando a máquina. Nas 3.402 execuções do Nycode
  guardadas, 231 usam `nproc`, 2 leem `/proc/cpuinfo`, 1 usa `lscpu` e nenhuma lê a contagem sem o `nproc`
  (`ask-kinds.py`).

## Fontes

Trechos conferidos por script (`quotes.json`, `quotes.out`): todos achados na página.

- coreutils: <https://www.gnu.org/software/coreutils/manual/html_node/nproc-invocation.html> e o `NEWS` da 9.8
  <https://raw.githubusercontent.com/coreutils/coreutils/master/NEWS>.
- libgomp: <https://gcc.gnu.org/onlinedocs/libgomp/GOMP_005fSPINCOUNT.html> e
  <https://gcc.gnu.org/onlinedocs/libgomp/OMP_005fWAIT_005fPOLICY.html>.
- Tesseract: <https://tesseract-ocr.github.io/tessdoc/FAQ.html>.
- Ambientes: <https://docs.nvidia.com/nemo/gym/main/infrastructure/sandbox/opensandbox-best-practices/>,
  <https://github.com/vals-ai/terminal-bench-benchmark-service/pull/60>,
  <https://github.com/NVIDIA-NeMo/nemo-helix/pull/3666>, <https://github.com/BerriAI/moyai/pull/1459>,
  <https://github.com/AgentsLastExam/orbit/issues/188>, <https://github.com/NVIDIA-NeMo/Gym/issues/5016>.
- Riscos do `OMP_THREAD_LIMIT`: <https://github.com/tensorflow/tensorflow/issues/61328>,
  <https://github.com/Rdatatable/data.table/issues/3300>, <https://github.com/DerrickWood/kraken2/pull/1059>.
- Espera passiva: <https://github.com/pytorch/pytorch/pull/204055> (padrão no Windows),
  <https://github.com/schenke/ipglasma/issues/121> (contra: mais lenta com 8 núcleos de verdade).
- Go, Node, libuv e Ray: <https://go.dev/blog/container-aware-gomaxprocs>, <https://nodejs.org/api/os.html>,
  <https://raw.githubusercontent.com/libuv/libuv/v1.x/ChangeLog>,
  <https://docs.ray.io/en/latest/ray-core/scheduling/resources.html>.
