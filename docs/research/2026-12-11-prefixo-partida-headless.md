# Prefixo e partida do `-p` no bench (2026-12-11)

Análise sem custo para o critério (c) de `docs/bench/goal-2026-12-11.md` (prefixo de tokens e partida não piores que
os do CC e do Pi). Ferramentas em `~/.local/state/bench/goal11-tools/`: `prefix-capture.sh` (pedido de `-p "say ok"`
num stub local), `tool-usage.py` (uso de ferramentas nas transcrições), `cpuprof-summary.py` (perfil V8).

## Composição do primeiro pedido

Mesmo pedido (`-p "say ok"`), stub local, sem API. Nycode: bundle do main `85dcb369b` com a camada do estágio do bench
(`settings.json` do dono e o `mcp.json` de exemplo do repositório, que o braço grava por decisão D-40). Pi 1.8.0 sem
configuração, como o braço `pi-vanilla`. Tamanhos em caracteres do JSON enviado:

| Parte | Nycode (main) | Pi 1.8.0 |
|---|---|---|
| `system` | 6.627 | 2.420 |
| ferramentas | 8 (8.642) | 5 (3.542) |
| corpo inteiro | 15.994 | 6.508 |

- Ferramentas do Nycode: `read` 1.487, `bash` 858, `edit` 1.626, `write` 554, `web_fetch` 768, `codemode` 1.596,
  `skill` 1.527 e o marcador de ferramentas adiadas 210. No Pi: `read` 838, `bash` 653, `edit` 1.296, `write` 539 e o
  marcador 206.
- Seções do `system` do Nycode: regras 1.017, contrato headless 1.040, `<mcp_servers>` 517, ponytail 2.884, `<headless>`
  665. O Pi tem regras 591 e `<docs>` 1.379.
- O `codemode` e a seção `<mcp_servers>` vêm do `mcp.json` de exemplo: os servidores dele (com chaves vazias) nunca
  conectam no container, mas ativam o `codemode` pela configuração (D-40).

## Uso real das ferramentas extras

Chamadas nas transcrições (`tool-usage.py`):

| Rodada | Execuções | `codemode` | `skill` | `web_fetch` |
|---|---|---|---|---|
| TB 2.1, rodada 1, `nycode` (main) | 161 | 0 | 0 | 8 chamadas em 6 execuções |
| TB 2.1, rodada 1, `nycode-ponytail-off` | 161 | 0 | 0 | 20 em 7 |
| TB 2.1, Nycode 2.1.0 (2026-12-08) | 162 | 0 | 0 | 4 em 4 |
| TB 2.1, integ (2026-12-09) | 137 | 0 | 0 | 6 em 6 |
| Suítes internas, Nycode 2.1.0 e integ (S4/S5, S8, S9, S11) | 202 saídas | 5 (todas numa rodada S8) | 0 | 0 |

Nas execuções do TB 2.1 as ferramentas `codemode` e `skill` nem são oferecidas (o contêiner não tem `mcp.json` nem
skills; ver "Ferramentas ativas por ambiente do bench" abaixo), então o zero dessas linhas não mede uso. Nas 202
execuções das suítes internas, em que as duas são oferecidas, `skill` teve 0 chamadas e `codemode` 5; juntas somam
~3.100 caracteres do prefixo.

## Partida do `-p` (perfil)

Bundle de `nycode-footprint` com marcações temporárias de tempo (`NYCODE_TIMING`; revertidas, a árvore ficou limpa),
carga da máquina 49–68.

- Fases: `createAgentSessionRuntime` 194 ms; `bindExtensions` (os handlers de `session_start`) 130 ms.
- Handlers de `session_start` mais caros (média de 5): `hooks` 39 ms, `skills-compat` 12, `mcp` 11,4, `commands` 8,6,
  `diagnostico` 8,2, `headless-lean` 8,0, `subagent` 6,6.
- Perfil de CPU (`--cpu-prof`, 3 execuções): o `mcp` dispara a conexão dos servidores do `mcp.json` de exemplo logo
  depois do `session_start`. Os dois servidores `npx` geram ~60 ms de `spawn` síncrono no laço de eventos; a carga das
  skills (`updateSkillsFromPaths`) soma ~80 ms com o profiler ligado.
- No container do bench o `npx -y` dos servidores de exemplo roda em toda execução, sem chave e sem utilidade.

## O `boot` do bench

O `boot` das métricas (`bench/metrics/trace.py`, `speed`) vai do cabeçalho da sessão (`session_ts`, na falta de `t0`)
ao início do primeiro pedido ao modelo. Medido nas transcrições (`boot-split.py`):

| Braço | p10 | p50 | p90 |
|---|---|---|---|
| `nycode` (main, rodada 1) | 0,14 s | 0,20 s | 0,31 s |
| `nycode-ponytail-off` | 0,13 s | 0,21 s | 0,31 s |
| Pi 1.8.0 (2026-12-08) | 0,04 s | 0,07 s | 0,15 s |

- O intervalo não inclui a latência do modelo: o carimbo da mensagem do assistente é o início do pedido.
- O Nycode grava o cabeçalho antes de montar o runtime (`createAgentSessionRuntime`) e de rodar os handlers de
  `session_start`; o Pi faz quase todo o seu preparo antes do cabeçalho. Por isso o `boot` do Nycode é ~3× o do Pi
  mesmo com a partida de ponta a ponta do binário à frente (0,234 s contra 0,256 s no `-p`).
- Mover o cabeçalho para depois do preparo encolheria o número sem acelerar nada: não entra. Só conta corte real do
  trabalho entre o cabeçalho e o primeiro pedido (runtime, handlers de `session_start`, conexão MCP, carga de skills).

## Partida a frio do bundle Node (o que o bench roda)

- No TB 2.1 o `boot` usa o início do agente no Harbor (`agent_execution.started_at`) como começo. Na rodada 1 o
  Nycode fica em 3,1 s, contra 2,5 s do Pi e 2,8 s do CC (mediana).
- O bench roda `node dist/bundle/cli.js` em container novo a cada tarefa. O lançador liga o cache de compilação do
  Node (`enableCompileCache`), mas a instalação só aquece o que `--version` e `--help` carregam. O `-p` compila
  quase tudo a frio, como no uso em CI.
- JS aberto por um `-p "say ok"` (`goal11-tools/js-loaded.sh`, `strace` de `openat`):

  | Build | Arquivos JS | Bytes |
  |---|---|---|
  | main `85dcb369b` | 40 | 10,8 MB |
  | PR B (`nycode-footprint` `4c074fdc6`, cortes F1 a F3) | 51 | 9,3 MB |
  | Pi 1.8.0 | 1.662 (mais 94 JSON) | 8,3 MB de JS, 9,5 MB no total |

- Do exec até a saída de um `-p` contra o stub (`compile-cache-probe.py`). Cache frio = diretório
  `NODE_COMPILE_CACHE` novo a cada execução. Rodadas intercaladas, carga 66 a 76 (rodada 2 e gate no ar):

  | Build | Frio | Quente | Pi 1.8.0 |
  |---|---|---|---|
  | main `85dcb369b` (n=6) | 2,28 s | 1,63 s | 1,82 s |
  | PR B (n=8) | 1,88 s | 1,41 s | 1,85 s |

- Leitura: a frio, o main perde ~0,45 s para o Pi, e isso bate com o `boot` do TB. Com o conteúdo do PR B, o frio
  empata com o Pi e o quente fica 24% à frente. A medida é ruidosa; a confirmação fica para a rodada de bench
  depois do merge e para a medida final pré-registrada.
- Teste negativo: carregar sob demanda os modos interativo, ACP e RPC no `main.ts` não tira nada do caminho do
  `-p`, que ficou em 9,3 MB. As extensões já importam o mesmo código de interface. Experimento local revertido, sem
  commit.
- Composição do que o `-p` carrega (metafile do esbuild, `bundle-composition.py`), maiores grupos em KB:
  `ai/providers` 1.048, `undici` 983, `modes/interactive` 507, `@anthropic-ai/sdk` 435, `typebox` 352, extensão
  `subagent` 277, `core/permissions` 215. Código só de interface somado: ~1,25 MB (transcript-rendering,
  highlight.js, lovely-mermaid, code-blocks, marked, tui). Um corte maior pede carga sob demanda por extensão; não
  entra agora.

## Leitura

- O prefixo maior que o do Pi vem de quatro blocos: ponytail (2.884), `codemode` mais `<mcp_servers>` (2.113, só pela
  configuração D-40), `skill` (1.527, nunca usada) e descrições de ferramentas mais longas.
- A H11 da rodada 2 (paridade de prompt) já tira o contrato, o ponytail e as seções `<headless>` e `<mcp_servers>`.
  As ferramentas `codemode` e `skill` continuam nela.
- O ponytail tem um modo `compact` para o headless (`harness.headless.ponytail: "compact"`, ~750 caracteres, com a
  regra de verificar antes de terminar) que nunca foi medido no bench. Corta ~2.100 caracteres do prefixo.

## Candidatas

- H8 (decisão G3; branch `feat/headless-drop-skill-2026-12-11`): desliga a ferramenta `skill` na sessão headless de
  topo. A evidência válida são as 202 execuções internas em que ela é oferecida (0 chamadas); a contagem de "404
  sessões" da primeira versão do ADR-0052 incluía execuções do TB em que ela não existia e foi corrigida na branch.
  PR depois da rodada 2, com bench-pr.
- H15 (sem pré-registro ainda): `harness.headless.ponytail: "compact"` como padrão. Decide com A/B contra o `full` pela regra da H6, depois do
  resultado da H6.
- O `mcp.json` de exemplo no estágio é decisão D-40 e fica como está: muda o que se mede, não o produto.

## Quanto o corte de prefixo baixa o custo das suítes internas (conta de 2026-12-11 ~17:36)

- Fonte: `goal11-tools/internal-cost-split.py` sobre as rodadas guardadas de 2026-12-08 (125 execuções por braço).
  Preços do Sonnet 5.5 nos dados de modelo do `packages/ai`, por milhão de tokens: entrada 2, saída 10, leitura de
  cache 0,10 e gravação 2,50. Com eles, a conta reproduz o custo gravado do Nycode (US$ 7,47) e do Pi (US$ 7,30).
- Partes do custo:

  | Braço | Saída | Gravação de cache | Leitura de cache |
  |---|---|---|---|
  | Nycode 2.1.0 | 60% | 33% | 7% |
  | Pi 1.8.0 | 59% | 37% | 4% |

- Um token a menos no prefixo vale uma gravação de cache no 1º pedido e uma leitura em cada turno seguinte (mediana
  de 4 turnos). Os ~1.070 tokens da G9 (sem MCP, ~690) e do H8 (sem `skill`, ~380) cortam ~5,1% do custo interno do
  Nycode. O custo vai de 1,02× para ~0,97× o do Pi, longe de P ≥ 0,80 de "mais barato" com 125 execuções.
- O corte do prompt de sistema da H11 de produto, que tira o ponytail, o contrato e o `<headless>` e guarda as linhas
  de segurança, é de tamanho parecido. Os dois juntos levam a conta a ~0,92×. A saída, 60% do custo, só cai com
  menos turnos ou respostas mais curtas.

## De onde vem o custo por execução (TB 2.1, rodada 1)

Medianas por execução nas transcrições (`goal11-tools/token-split.py`):

| Braço | Saída | Entrada + gravação de cache | Leitura de cache | Mensagens | Saída por mensagem |
|---|---|---|---|---|---|
| `nycode` (main) | 2.225 | 4.466 | 29.830 | 6 | 407 |
| `nycode-ponytail-off` | 2.382 | 5.265 | 25.920 | 6 | 444 |
| Pi 1.8.0 | 2.038 | 4.396 | 19.395 | 5 | 413 |

- A diferença para o Pi está na leitura de cache (+54%: prefixo maior relido a cada mensagem, mais uma mensagem por
  execução) e na saída (+9% na mediana, +14% na soma). A saída por mensagem é igual à do Pi.
- Tempo de ferramenta: a mediana por execução é 9,7 s no Nycode e 3,7 s no Pi, mas comandos triviais (`ls`, `cat`,
  sem pipe) levam 9 ms no Nycode e 4 ms no Pi (`bash-overhead.py`, amostra pequena). Não há sobrecarga fixa por
  chamada: a diferença vem dos comandos que o modelo escolhe rodar.

## Ferramentas ativas por ambiente do bench (transcrições, `toolsAdded` da mensagem de sistema)

| Ambiente | Ferramentas (caracteres do esquema) | Soma |
|---|---|---|
| TB 2.1 no container (rodadas 1 e 2, main e braços) | `read` 1.185, `bash` 837, `edit` 1.484, `write` 487, `web_fetch` 676 | 4.669 |
| Suítes internas no host (2.1.0 e integ) | as cinco acima com descrições um pouco maiores, mais `codemode` 1.834, `skill` 1.438 e `tool_search` 634 | ~9.000 |

- No container do TB não há `mcp.json` nem skills: a camada copiada é só `settings.json` e `AGENTS.md`
  (`bench/harbor/nycode_agent.py`). A H8 (tirar `skill`) não muda o prefixo do TB; muda o das internas (~360 tokens).
- Nas internas, `codemode`, `tool_search` e a seção `<mcp_servers>` vêm do `mcp.json` de exemplo que o braço grava no
  estágio (D-40). Somam ~3.000 caracteres (~800 tokens) que o Pi, sem configuração de MCP, não manda.
- As seções gravadas na mensagem de sistema são as de antes do piso headless e da H11: o corte delas aparece só no
  pedido enviado (1º pedido da H11 no TB: mediana 2.709 tokens, contra 3.842 do controle e 2.613 do Pi).
- O que resta do TB com a H11 contra o Pi (~100 tokens): `web_fetch` (676 caracteres) e descrições mais longas de
  `read` (PDF, `allow_large`), `edit` (`replaceAll`) e `bash` (texto do prazo). O `system` com a H11 (~1.300
  caracteres) já é menor que o do Pi (2.420).
- Por ferramenta, nos pedidos capturados no servidor falso (`goal11-tools/tool-sizes.py`, 2026-12-11 ~17:00;
  descrição + esquema, em caracteres):

  | Ferramenta | Pi 1.8.0 | Nycode main (`main85-nomcp`) | Diferença |
  |---|---|---|---|
  | `read` | 303 + 406 | 405 + 810 | +506 |
  | `bash` | 248 + 285 | 248 + 352 | +67 |
  | `edit` | 326 + 834 | 395 + 1.032 | +267 |
  | `write` | 127 + 254 | 127 + 254 | 0 |
  | `web_fetch` | — | 341 + 265 | +606 |

- Conta do 1º pedido no TB com a versão de produto da H11, que guarda as duas linhas de segurança do contrato
  (quarta emenda, ~60 tokens): ~2.770 tokens. Com a H16 (sem `web_fetch`, ~−150), ~2.620, empate com o Pi (2.613).
  Para o prefixo ficar à frente com folga faltam ~50 a 100 tokens. O candidato é o esquema do `read`, com os
  parâmetros `pages` e `allow_large` no `-p` de topo, que nenhuma medida do bench ainda contou.

## De onde vem o US$/acerto maior que o do Pi (TB 2.1, rodada 1, por tarefa)

`goal11-tools/cost-gap.py`, main `85dcb369b` contra o Pi 1.8.0 guardado, 81 tarefas × 2:

| Grupo de execuções | Nycode | Pi | Diferença |
|---|---|---|---|
| aprovadas | US$ 10,08 (128) | US$ 10,73 (138) | −0,65 |
| reprovadas sem timeout | US$ 3,32 | US$ 1,91 | +1,41 |
| timeout do agente | US$ 2,15 | US$ 0,50 | +1,66 |
| total | US$ 15,55 | US$ 12,84 | +2,71 |

- Nas execuções aprovadas o custo por acerto é igual (US$ 0,079 contra 0,078). A diferença de US$/acerto vem de 10
  acertos a menos e do gasto em execuções que falham ou estouram o tempo: o Pi gasta pouco num timeout, porque espera
  o comando longo sem gastar tokens; o Nycode segue trabalhando.
- Recusas "cyber" (`goal11-tools/refusals.py`): o Pi não tem troca de modelo, para na recusa e reprova sem custo. O
  Nycode troca para o Sonnet 5 (ADR-0048) e resolve:
  - break-filter-js-from-html: 2/2 contra 0/2 (+US$ 0,63);
  - crack-7z-hash: 2/2 contra 0/2 (+US$ 0,11);
  - vulnerable-secret: 2/2 contra 0/2 (+US$ 0,11).

  São 6 acertos a mais por US$ 0,85, abaixo do custo médio por acerto.
- feal-differential-cryptanalysis é o caso oposto. Os dois resolvem 2/2, mas o Nycode gasta US$ 1,04 contra 0,13: é
  recusado nas duas repetições e termina no Sonnet 5, e o Pi nunca é recusado nessa tarefa. Isso se repete em três
  builds: integ 2/2 recusadas, Nycode 2.1.0 1/2, main 2/2. A subseção abaixo mostra que a recusa nas feal é
  aleatória e também atinge o prompt igual ao do Pi; o 0/4 do Pi é compatível com acaso.
- Maiores diferenças em tarefas sem recusa: extract-moves-from-video +US$ 1,08 (Nycode 1/2, Pi 0/2 com 2 timeouts
  baratos) e install-windows-3.11 +US$ 0,84 (0/2 contra 1/2).

### Recusas "cyber" por data e a diferença de acerto fora delas

Recusas nas 5 tarefas sensíveis por rodada, com a hora de início de cada execução (`refusals.py` e a varredura de
"Cyber safeguards flagged" nas transcrições):

| Rodada | break-filter, crack-7z, vulnerable-secret | feal-differential e feal-linear |
|---|---|---|
| Pi 1.8.0 (08/12 21:04 → 09/12 02:57) | 6/6 recusadas, todas reprovadas | 0/4 recusadas |
| Nycode 2.1.0 (09/12 02:06 → 03:50) | 6/6 recusadas, todas reprovadas (sem fallback) | 1/4 |
| integ (09/12 12:00 → 14:24) | 5/5 recusadas, 4 aprovadas com o fallback | 3/4 |
| main, rodada 1 (11/12) | 6/6 recusadas, 6 aprovadas | 2/4 (feal-differential nas duas) |
| ponytail-off, rodada 1 | 6/6 recusadas, 6 aprovadas | 2/4 (feal-linear nas duas) |
| H11 (prompt igual ao do Pi), rodada 2 parcial | – | 1/1 |

- Nas três tarefas sempre recusadas os dois harnesses são recusados. Só o fallback da ADR-0048 transforma isso em
  acerto: 6 a mais para o Nycode.
- Nas duas feal a recusa é aleatória: o mesmo prompt teve 1/4, 3/4 e 2/4 em datas diferentes, e o braço com o prompt
  do Pi também foi recusado. O 0/4 do Pi tem probabilidade ~0,06 se a taxa for a do Nycode (9/17). Não há evidência
  de que o prompt do Nycode cause a recusa; por isso não entra hipótese de prompt para ela.
- Não entra hipótese que contorne o classificador (por exemplo, repetir no mesmo modelo o pedido recusado): seria
  rodear um controle de segurança da API. A troca de modelo da ADR-0048 continua como está.
- Fora das 5 tarefas, a diferença de acerto é maior que a da manchete: Nycode 119/152 (0,783) contra Pi 134/152
  (0,882), −9,9 pp. É essa diferença que H7, H9 e H11 precisam fechar. A carga do host na rodada 1 (seção "Carga do
  host como fator de confusão" do goal) explica uma parte de tamanho desconhecido.
- Bloqueios do guard de permissões no container (`goal11-tools/guard-blocks.py`): 7 em 162 execuções do main, quase
  todos de remoção recursiva forçada, que o modelo refaz sem a força. Essas execuções passam mais que a média
  (0,86). O guard é controle de segurança do produto e fica.

### Candidata H16: `web_fetch` fora da sessão headless de topo (sem pré-registro ainda)

- Com a H11, o 1º pedido do TB fica em 2.709 tokens contra 2.613 do Pi. O que sobra vem quase todo do `web_fetch`
  (676 caracteres de esquema), que o Pi não tem.
- Uso na rodada 1: 6 execuções do main e 7 do ponytail-off em 162 cada. No container, muitas chamadas falham:
  conexão TLS cortada pelo controle de saída, 404 ou 429.
- Quando a chamada funciona, a ferramenta devolve um resumo feito por outro modelo, não o conteúdo bruto. No
  mteb-leaderboard o resumo foi "I cannot answer this question based on the provided content" em 6 de 7 chamadas à
  página do leaderboard. Essa tarefa o Nycode perde em quase todas as rodadas (0/2 no 2.1.0, no integ e no
  ponytail-off; 1/2 no main); o Pi e o CC acertam 1/2 lendo os dados com `curl`.
- Hipótese: sem `web_fetch` no `-p` de topo, o modelo busca com `curl` como o Pi, o prefixo cai ~170 tokens e o
  acerto não cai. Pede A/B pré-registrado (ou bench-pr) antes de virar produto.

## Trabalho próprio do harness no container (descartado como causa)

Conferido nas transcrições da rodada 1 (main, 162 execuções), sem custo:

- Checkpoints de arquivo: desligados no `-p` sem interface por padrão (`isFileCheckpointingEnabled` devolve falso com
  `hasUI` falso), e o `settings.json` do bench não os liga.
- LSP: nenhum veredito de diagnóstico nas transcrições.
- Reenvio de *message thread* (`anthropic_thread_fallback`): 22 eventos em 15 execuções, todos `thread_not_found`
  depois de um comando longo; cada um custa uma ida e volta sem tokens cobrados. O Nycode 2.1.0 tem a mesma taxa
  (21 em 14).
- `completion-gate`: bloqueou o fim do turno em 5 execuções, todas aprovadas.

Nada disso explica a diferença de acerto ou de tempo de ferramenta para o Pi.
