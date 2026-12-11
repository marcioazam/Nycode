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

`skill` nunca foi chamada em ~820 execuções headless; `codemode`, 5 vezes. As duas somam ~3.100 caracteres do prefixo.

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

## Leitura

- O prefixo maior que o do Pi vem de quatro blocos: ponytail (2.884), `codemode` mais `<mcp_servers>` (2.113, só pela
  configuração D-40), `skill` (1.527, nunca usada) e descrições de ferramentas mais longas.
- A H11 da rodada 2 (paridade de prompt) já tira o contrato, o ponytail e as seções `<headless>` e `<mcp_servers>`.
  As ferramentas `codemode` e `skill` continuam nela.
- O ponytail tem um modo `compact` para o headless (`harness.headless.ponytail: "compact"`, ~750 caracteres, com a
  regra de verificar antes de terminar) que nunca foi medido no bench. Corta ~2.100 caracteres do prefixo.

## Candidatas

- H8 (já implementada, commit local `ef65a1f71`, decisão G3): desliga a ferramenta `skill` na sessão headless de topo. Os
  números acima (0 chamadas em ~820 execuções) reforçam a medida que a motivou (0 em 404 sessões). PR depois da rodada
  2, com bench-pr.
- H15 (sem pré-registro ainda): `harness.headless.ponytail: "compact"` como padrão. Decide com A/B contra o `full` pela regra da H6, depois do
  resultado da H6.
- O `mcp.json` de exemplo no estágio é decisão D-40 e fica como está: muda o que se mede, não o produto.
