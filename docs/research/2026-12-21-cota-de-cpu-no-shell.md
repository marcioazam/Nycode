# O shell diz a cota de CPU do contêiner (2026-12-21)

Hipótese H-N9 do goal de 2026-12-17/18, ciclo 24 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). A análise só leu
execuções guardadas; o experimento de CPU rodou num contêiner local, sem chamada ao modelo. Nenhum acerto novo foi
medido antes do pré-registro do A/B.

## Problema

Um contêiner com cota de CPU (`docker run --cpus=1`, limite do Kubernetes, `CPUQuota=` do systemd) recebe tempo de CPU,
não núcleos. O `nproc` (coreutils anterior ao 9.8) e o OpenMP continuam contando os núcleos da máquina. No
Terminal-Bench 2.1 a cota é 1 CPU em 77 das 81 tarefas, 2 em três e 4 em uma, e a máquina mostra 24. Isso estraga duas
coisas:

1. **O plano do modelo.** Ele lê `nproc` = 24 e planeja força bruta para 24 núcleos. Com 1 CPU, a busca leva 24 vezes
   mais do que ele calculou e o prazo acaba.
2. **Os programas com OpenMP.** As threads a mais gastam a cota do próprio trabalho, girando em falso na espera ou
   disputando a CPU. O Tesseract pede 4 threads sempre.

## Perguntas

1. Em quantas execuções guardadas isso acontece, e o que muda quando o modelo não lê a contagem ou descobre a variável
   do OpenMP sozinho?
2. O que os ambientes de execução e as linguagens fazem com a cota? Algum agente a repassa aos comandos?
3. Que variáveis resolvem os dois casos, e que riscos elas têm?
4. O upstream já tem algo parecido?

## Evidência interna (sem gasto)

Execuções do Nycode com o registro das chamadas (faltam 2 de cada tarefa, sem registro):

| Tarefa (limite de 1.800 s, 1 CPU) | Execuções | Acertos | Tempo esgotado |
|---|---|---|---|
| `feal-linear-cryptanalysis`, leu a contagem de CPUs | 31 | 6 | 25 |
| `feal-linear-cryptanalysis`, não leu | 31 | 30 | 1 |
| `feal-linear-cryptanalysis`, busca paralela larga | 28 | 3 | 25 |
| `feal-linear-cryptanalysis`, sem busca larga | 34 | 33 | 1 |
| `extract-moves-from-video`, terminou | 8 | 8 | 0 |
| `extract-moves-from-video`, cortada pelo prazo | 34 | 0 | 34 |

- Numa das execuções cortadas de `feal-linear-cryptanalysis` o modelo escreve "I have 24 cores available, which makes
  parallelizing the attack worthwhile" e, ~55 mensagens depois, "The container's CPU quota is capped at one core's worth
  of time, which explains why only about one core is usable despite the 24 visible logical CPUs."
- Em `extract-moves-from-video` o modelo roda o Tesseract em centenas de quadros. Nas medidas que ele
  mesmo fez, um quadro leva ~1,32 s sem variável e ~0,22 s com `OMP_THREAD_LIMIT=1`; no experimento abaixo, 1,15 s e
  0,34 s. Em 35 das 44 execuções ele descobre a variável sozinho, em média depois de 840 s (nas que terminam) ou
  1.029 s (nas cortadas). No total são 9 acertos e 35 tempos esgotados em 44.
- São 5 das 44 falhas do Nycode no TB 2.1 da rodada (i) e metade dos 10 tempos esgotados. O Claude Code e o Pi sofrem do
  mesmo: 3 e 4 falhas em `extract-moves-from-video`, 2 e 2 em `feal-linear-cryptanalysis`.
- A tabela mostra associação, não causa: quem lê a contagem já pode ter escolhido a força bruta.
- Contraprova de que a cota no `nproc` não atrapalha o build: a imagem do `compile-compcert` já troca o `nproc` por um
  que imprime 2, a cota da tarefa. As 42 execuções do Nycode o leram: 37 usaram `-j` com 2 ou `$(nproc)`, e 27 delas
  passaram.
- Autores de tarefas já corrigem isso por conta própria. Das 108 imagens de tarefas do Terminal-Bench guardadas na
  máquina do bench, 4 fixam a contagem: `compile-compcert` e `caffe-cifar-10` trocam o `nproc`; `batched-eval-parity` e
  `vpp-loss-divergence`, do Terminal-Bench 4.1, definem `OMP_NUM_THREADS`.
- Nas 3.402 execuções do Nycode guardadas, 231 usam `nproc`, 2 leem `/proc/cpuinfo`, 1 usa `lscpu` e nenhuma lê a
  contagem sem o `nproc`.
- A pesquisa de 2026-12-13 ([achado 11](2026-12-13-quatro-frentes-tb.md)) descartou "informar as CPUs do contêiner"
  porque o TB 2.1 teria corrigido as tarefas afetadas e o Nycode lê `nproc` tanto quanto o Pi. A correção cobre só
  `compile-compcert` e `caffe-cifar-10`, e o giro do OpenMP não tinha sido visto.

## Experimento de CPU (local, sem modelo)

Contêiner com a imagem e os limites do `extract-moves-from-video` (1 CPU, Tesseract 5.3.4, coreutils 9.4, Node 22.24),
2026-12-22 00:21, seis configurações em ordem invertida a cada passagem, mediana de 2 passagens. Estavam previstas 6;
a janela entre dois A/B só deu para 2, e a diferença entre as configurações é bem maior do que a variação entre as
passagens.

| Configuração | `nproc` | Tesseract, s por quadro | CPU cortada pela cota, s | Produto de matrizes 1200x1200 (OpenBLAS), 6 vezes, s |
|---|---|---|---|---|
| nada | 24 | 1,15 | 14,5 | 5,05 |
| `OMP_THREAD_LIMIT=1` | 1 | 0,42 | 0 | 7,56 |
| `OMP_NUM_THREADS=1` | 1 | 0,98 | 12,0 | 0,16 |
| `OMP_NUM_THREADS=1` e `OMP_THREAD_LIMIT=1` | 1 | **0,34** | 0 | 0,16 |
| `OMP_WAIT_POLICY=passive` | 24 | 0,99 | 2,6 | 13,6 |
| `OMP_NUM_THREADS=1` e `OMP_WAIT_POLICY=passive` | 1 | 1,04 | 2,7 | 0,16 |

- O giro não é o problema principal do Tesseract: a espera passiva tira quase todo o corte pela cota e o quadro
  continua em ~1 s. O que resolve é não criar as 4 threads.
- O `OMP_NUM_THREADS` resolve sozinho o que não pede threads: o produto de matrizes fica 30 vezes mais rápido.
- Regra escrita antes do experimento: a espera passiva, se um quadro levasse no máximo 0,40 s com ela; senão o limite
  de threads, se levasse no máximo 0,40 s. Valeu a segunda.

## Evidência externa

| Afirmação | Fonte | Trecho |
|---|---|---|
| O `nproc` do coreutils obedece a `OMP_NUM_THREADS` e a `OMP_THREAD_LIMIT` | [manual do coreutils](https://www.gnu.org/software/coreutils/manual/html_node/nproc-invocation.html) | "will determine the minimum and maximum returned value respectively" |
| Só o 9.8 passou a ler a cota do cgroup v2; a imagem do `extract-moves-from-video` (Ubuntu 24.04) traz o 9.4 | [NEWS do coreutils](https://raw.githubusercontent.com/coreutils/coreutils/master/NEWS) | "nproc now honors any cgroup v2 configured CPU quotas" |
| O libgomp gira antes de dormir, e a espera passiva zera o giro | [libgomp, GOMP_SPINCOUNT](https://gcc.gnu.org/onlinedocs/libgomp/GOMP_005fSPINCOUNT.html) | "0 is used when OMP_WAIT_POLICY is PASSIVE, 300,000 is used when OMP_WAIT_POLICY is undefined" |
| O Tesseract recomenda desligar as threads do OpenMP para lotes | [FAQ do Tesseract](https://tesseract-ocr.github.io/tessdoc/FAQ.html) | "To disable multithreading, use OMP_THREAD_LIMIT=1" |
| NeMo Gym (NVIDIA): os contêineres veem os núcleos da máquina, e o ambiente injeta limites tirados da cota | [boas práticas](https://docs.nvidia.com/nemo/gym/main/infrastructure/sandbox/opensandbox-best-practices/) | "is the portable mitigation: it injects cap variables derived from" |
| NeMo Gym: as suítes de teste dimensionam as threads pela máquina | [issue 5016](https://github.com/NVIDIA-NeMo/Gym/issues/5016) | "container sees every core on the host (124 on our nodes), and test suites size their thread pools to it" |
| Vals AI, serviço do Terminal-Bench 4: um script que não fazia nenhuma iteração em 4 minutos fez as 5 em 14 s com `OMP_NUM_THREADS` igual às CPUs da tarefa | [PR 60](https://github.com/vals-ai/terminal-bench-benchmark-service/pull/60) | "in the same container finished all 5 iterations in 14s with" |
| nemo-helix faz o mesmo para o Terminal-Bench 4 | [PR 3666](https://github.com/NVIDIA-NeMo/nemo-helix/pull/3666) | "get throttled to a crawl, and ML verifiers time out" |
| moyai lê `cpu.max` e só preenche o que falta | [PR 1459](https://github.com/BerriAI/moyai/pull/1459) | "instead of the host CPU count" |
| O Ray define a variável pelas CPUs pedidas | [recursos do Ray](https://docs.ray.io/en/latest/ray-core/scheduling/resources.html) | "Ray sets the environment variable OMP_NUM_THREADS=<num_cpus>" |
| O Go 1.25 passou a respeitar a cota | [blog do Go](https://go.dev/blog/container-aware-gomaxprocs) | "If a Go process is running inside a container with a CPU limit" |
| O libuv lê a cota desde o 1.49, e a cota abaixo de 1 CPU só desde o 1.52 | [ChangeLog do libuv](https://raw.githubusercontent.com/libuv/libuv/v1.x/ChangeLog) | "linux: fix uv_available_parallelism using cgroup"; "linux: handle cgroups cpu.max with limit < period" |
| Cortar um pedido explícito de threads já deu resultado errado e travamento | [TensorFlow 61328](https://github.com/tensorflow/tensorflow/issues/61328), [kraken2 1059](https://github.com/DerrickWood/kraken2/pull/1059) | "Random predictions with intel-tensorflow when OMP_THREAD_LIMIT is set"; "The same hang happens in an OpenMP build when the environment limits OpenMP to one thread" |
| Contra a espera passiva: com núcleos de verdade ela pode ser mais lenta | [ipglasma 121](https://github.com/schenke/ipglasma/issues/121) | "idle threads spin only briefly (GOMP_SPINCOUNT 300000) and then sleep" |

Os trechos foram conferidos por script nas páginas (`goal18-tools/research/cycle24/quotes.out`). Todos os exemplos são
de ambientes de execução ou de linguagens; nenhum agente achado repassa a cota aos comandos que roda.

## Upstream

Nada no upstream até `617e7da0bd` (2026-12-21) nem na história do Nycode: `git log -S` e `git grep` por
`availableParallelism`, `OMP_NUM_THREADS`, `cpu.max` e `nproc`.

## Conclusão

- Desenho escolhido: `OMP_NUM_THREADS` e `OMP_THREAD_LIMIT` iguais à cota, em `getShellEnv()`, só quando
  `os.availableParallelism()` < `os.cpus().length`, as duas ou nenhuma: se a pessoa definiu uma, nada entra, porque o
  limite desfaria um `OMP_NUM_THREADS` que ela escolheu. Nenhum token no pedido e nenhum turno a mais.
  `NYCODE_SHELL_CPU_LIMIT=0` desliga e serve de braço de controle.
- Risco aceito: o limite também corta quem pede threads explicitamente. O OpenMP da LLVM e o da Intel avisam no
  stderr, e há relato de resultado errado (TensorFlow) e de travamento (kraken2). Só vale com cota ou afinidade, está
  na documentação e se desliga.
- Rejeitados: a espera passiva (não resolve o Tesseract), uma linha no prompt (tokens em toda sessão, e não conserta o
  OpenMP), prender o processo a núcleos, trocar o `nproc` por um invólucro. `PYTHON_CPU_COUNT`, `GOMAXPROCS`,
  `PYTEST_XDIST_AUTO_NUM_WORKERS` e `CARGO_BUILD_JOBS` ficam de fora porque nenhuma execução mostrou precisar.
- O efeito no acerto tem de ser medido: A/B pré-registrado (`docs/bench/goal-2026-12-18/prereg/hn9-ab-prereg.md`).

## Lacunas

- O experimento de CPU teve 2 passagens, não 6, numa máquina com carga média entre 4 e 9.
- O Node 22 do contêiner (libuv 1.51) ignora cota menor que 1 CPU: num contêiner de 0,5 CPU nada muda. A cota
  fracionária é arredondada para baixo: 2,5 CPUs viram 2.
- `lscpu`, `/proc/cpuinfo` e o `os.cpu_count()` do Python continuam mostrando a máquina.
- O comando de verificação do `/goal` (`core/goal/verify.ts`) não usa `getShellEnv()` e não recebe as variáveis.
- As duas tarefas-alvo foram escolhidas depois de ver os dados guardados: a previsão vale como priori, não como medida.

## Consultas

- Perplexity (4 perguntas: precedentes de agentes e ambientes que injetam a cota, `nproc` e `OMP_NUM_THREADS`, avisos do
  `OMP_THREAD_LIMIT`, espera passiva) e Brave (3 consultas independentes sobre os mesmos temas); as respostas estão em
  `goal18-tools/research/cycle24/sources/`.
- Upstream: `git fetch upstream`; `git grep` e `git log -S` pelos nomes acima.
