# Partida do CLI: como chegar à do Pi e à do Claude Code (2026-12-11)

Pesquisa do critério (c) de `docs/bench/goal-2026-12-11.md`: a partida não pode ficar pior que a do Claude Code (CC)
2.1.336 nem que a do Pi 1.8.0.

## Pergunta

O `-p` do Nycode leva ~2,7× o tempo do Pi entre o evento `session` e a primeira mensagem do assistente ("boot" do
bench). A TUI fica utilizável em 1,19 s no binário com F1+F2, contra 0,81 s do Pi. Duas perguntas:

- O que os outros CLIs de agente fizeram para partir rápido mesmo com muitas ferramentas e extensões embutidas?
- Que desenho resolve o caso do Nycode?

## Fatos locais (medidos antes desta pesquisa)

- **Perfil boot2** (`~/.local/state/bench/goal11-tools/boot2/report.md`, main `85dcb369b`, perfil de CPU):
  - Do início do processo ao evento `session` (W0): ~410 ms, dos quais 85–90% são carga de módulos ESM.
  - Do evento `session` ao pedido (W1, o "boot" do bench): ~228 ms. O grosso são as 28+ extensões embutidas
    (fábricas, schemas typebox por ferramenta e handlers, 55 ms) e a descoberta de recursos e skills.
  - A CPU fica 100% ocupada até o pedido: não há espera de rede nem de disco.
- **Já ativos, não são alavanca:**
  - o lançador do bundle npm chama `enableCompileCache()` antes de carregar o resto;
  - o binário é compilado com `bun build --compile --bytecode`.
- **Cortes pequenos da lane de startup** (`perf/startup-lazy-2026-12-11`, commit local `65c0fdcd2`): validadores
  typebox, antigravity-acp e cliente LSP preguiçosos, `isPathWithin` e caminho rápido do YAML.
  - A/B intercalado com carga 23–31: −26 a −38 ms em `start_to_session` e −45 a −60 ms em `start_to_exit`.
  - O `boot` não mudou.
  - O próprio boot2 estimou que os cortes pequenos não fecham a distância para o Pi.

## Fontes

| # | Fonte | Situação | O que estabelece |
|---|---|---|---|
| 1 | OpenCode PR #30453, <https://github.com/anomalyco/opencode/pull/30453> | lida (Keenable fetch) | Imports só de implementação passaram para trás dos handlers de comando. Antes, o registro dos comandos carregava runtime Effect, servidor, provedor, GitHub, ACP e configuração da TUI até no `--version`. Primeiro desenho da TUI: ~1.600 → 995 ms. Partida morna (build de produção, macOS ARM64): 244,3 → 163,1 ms. RSS máximo: 214 → 144 MB. Build Bun sem assets: 620 → 336 ms. |
| 2 | OpenCode PR #36798, <https://github.com/anomalyco/opencode/pull/36798> | trecho do resultado da busca | Carrega os módulos de comando sob demanda em vez de importar todos na inicialização. |
| 3 | Gemini CLI, `packages/cli/src/gemini.tsx` e `esbuild.config.js` | via Perplexity, não relida | O módulo da UI interativa é importado dinamicamente só em `startInteractiveUI()`; o build usa `splitting: true`. |
| 4 | pi (upstream), issue #4704, <https://github.com/earendil-works/pi/issues/4704> | trecho do resultado da busca | Proposta de otimizar `loadExtensions` (instância jiti compartilhada com cache, import nativo fora do bundle), com redução de 83% da latência de partida num ambiente de desenvolvimento. Vale para extensões de usuário carregadas por jiti; as embutidas do Nycode já vêm no bundle. |
| 5 | Claude Code 2.1.283, espelho do CHANGELOG em <https://changelogs.directory/tools/claude-code/releases/2.1.283> | lida | "Improved first-request latency by reusing the preconnected API connection". A afirmação de que o `claude -p` deixou de carregar a UI interativa (resposta do Perplexity) **não aparece** no espelho e fica não verificada. O `CHANGELOG.md` atual do repositório começa em versões mais novas. |
| 6 | Node.js, `module.enableCompileCache` (`doc/api/module.md`) | conhecida | Reaproveita a compilação V8 em disco; não evita avaliar módulos. Já em uso. |
| 7 | VS Code, eventos de ativação (`onCommand`, `onStartupFinished`) | via Perplexity | Modelo de ativação no primeiro uso: o manifesto declara nomes e gatilhos, e a implementação carrega quando o gatilho acontece. |

## Conclusão

A distância é de volume de trabalho na partida, não de cache. O que os projetos medidos fizeram foi **carregar
menos código** no caminho até o primeiro uso (fontes 1 a 3). Direção para o Nycode, em ordem de custo:

1. **Grafo de módulos do `-p` sem a TUI** (W0-f do boot2). O modo interativo e o que só ele usa (marked, highlight.js,
   componentes) são importados dinamicamente quando a TUI parte, como no Gemini CLI. Checar com o grafo do bundle que o
   `-p` não alcança a TUI por um import compartilhado.
2. **Implementação das extensões embutidas carregada no primeiro uso.** Na partida ficam só os metadados baratos:
   nome, descrição e schema das ferramentas que o modelo vê, gatilhos de comando e de evento. O código pesado de cada
   extensão carrega quando a ferramenta é chamada ou o evento dispara, no modelo de ativação do VS Code. É uma mudança
   de arquitetura no carregador de extensões; exige ADR e A/B, e mexe no que o modelo vê só se o schema mudar (não
   deve mudar).
3. **Pré-conexão da API em paralelo à partida** (fonte 5). Não muda o "boot" contra o stub local, mas tira o
   handshake TLS do primeiro pedido real. Medir contra a API antes de adotar.

## Lacunas

- **CC:** a partida do `-p` foi medida em 2026-12-11 09:35 (tabela e análise pareada em
  `docs/bench/goal-2026-12-11.md`, item "Partida do `-p` nos três harnesses").
  - O binário do Nycode com F1+F2 fica à frente do Pi no ttfr (P 0,983 na série com pastas em `/tmp`) e do CC
    (P 1,000).
  - Na TUI (09:40, `tui-ready-probe.py`), fica à frente do CC (−214 ms, P 1,000) e atrás do Pi por ~26 ms
    (IC90 +5 a +97 ms). Essa é a diferença que sobra; as direções 1 e 2 acima se aplicam a ela.
  - Falta a memória do CC.
- **Upstream** (`upstream-scout`, `upstream/main` 9f219245b, 2026-12-11):
  - **Recarga e reinício.** O pi tem `/reload` dentro do próprio processo, sem respawn nem exec
    (`core/slash-commands.ts:42`; `AgentSession.reload()` em `core/agent-session.ts:3897-3938`). A sequência é:
    `session_shutdown`, invalidação, recarga de settings e recursos, nova runtime e `session_start`.
  - **Supervisor.** Nem o upstream nem o Pi 1.8.0 têm `/restart`, processo supervisor ou wrapper, ou `execve`. O
    supervisor da TUI é uma adição do Nycode (v2.0.3, #446).
  - **Carga sob demanda.** O upstream carrega sob demanda os módulos de provider (a7559f01e, v0.59.0), o jiti e o
    loader de extensões (c1279a65b, v0.84.3; 40c256ccc, v0.86.0) e os renderizadores de ferramenta (eb3e9feed). As
    extensões embutidas ainda carregam inteiras.
  - **Modo print.** Não há entrada de print sem a TUI: `main.ts:73` importa `InteractiveMode` e `runPrintMode` do
    mesmo `./modes/index.ts`.
  - **Medida de partida.** `PI_TIMING=1` (`core/timings.ts:6`) e `PI_STARTUP_BENCHMARK=1` (`main.ts:1026-1075`,
    só no modo interativo), mais `scripts/profile-coding-agent-node.mjs` (80f527ec2, v0.62.0). Não há teste nem
    orçamento de tempo de partida.
  - **Consequência para o Nycode.** O que separa a TUI do Nycode da do Pi e não existe no Pi é o supervisor, mais as
    extensões embutidas próprias. Reiniciar por `process.execve` (funciona no Bun 1.4.5 e no Node 24, testado em
    2026-12-11) tiraria o segundo processo em Unix. O Windows não tem `execve` e manteria o supervisor.

## Consultas

- Perplexity (`perplexity_ask`): "How do large Node.js/TypeScript CLI coding agents (Gemini CLI, OpenAI Codex CLI's
  former Node version, opencode, Claude Code) keep startup time low when they ship many built-in tools and
  extensions? ..."
- Keenable (busca): "GitHub pull request reducing CLI startup time by lazy loading extensions or tools with dynamic
  import, measured before and after (gemini-cli, opencode, codex)".
- Keenable (busca): "Claude Code changelog 2.1.283 claude -p no longer loads the interactive UI, features load on
  first use".
- Keenable (fetch): o PR #30453, o `CHANGELOG.md` do CC (cortado em versões novas) e o espelho do 2.1.283.
