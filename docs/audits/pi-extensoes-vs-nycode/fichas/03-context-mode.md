# Ficha 03 — context-mode (2.2.4)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `03-context-mode` | Rank `#3` (top30) | Score `79.99` (`D=0.8251`, `G=1.0`, `S=0.8558`, `A=0.9332`, `P=0.3662`, `M=0.6874`)
- **Pacote npm:** `context-mode@2.2.4` (`<https://registry.npmjs.org/context-mode/-/context-mode-2.2.4.tgz>`)
- **Repositorio:** `mksglu/context-mode` (`<https://github.com/mksglu/context-mode>`) | `git_head`: `311f2ee5446a465d731b6d4787fc3877564810b4` | Release: `v2.2.4`
- **Tarball local:** `~/source/pi-ext-ref/03-context-mode/pkg` | `tarball_sha256`: `462366b21d631ad5a0da41b7af224c83164a1d87273f2a485f55807b3ecd79b5`
- **Licenca:** `Elastic-2.0` (`package/package.json:58`, `package/LICENSE:1-94`, Copyright 2026 Mert Koseoglu) — licenca *source-available* (nao OSI open source; proibe oferta como servico hospedado/gerenciado a terceiros em `package/LICENSE:18-20`)
- **Sinais de adocao (2026-11-29):** `264.324` downloads/mes | `34.601` stars | `2.387` forks | `2.623` commits em 90d | Pi Gallery `#9` | `17` mencoes independentes
- **Dependencias npm:** `0` (`dependencies` ausente em `package/package.json`; tudo pre-empacotado em bundles JS) | `engines.node >= 24.15.0` (`package/package.json:10`)
- **Lifecycle scripts:** nenhum
- **Manifesto Pi (`package/package.json:66-73`):** `extensions: ["./pi/index.js"]`, `skills: ["./pi/skills"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **40 arquivos regulares** (`185.229` linhas totais no inventario): 11 integracoes multi-agente (`claude-code`, `codex`, `gemini`, `qwen`, `copilot-cli`, `vscode`, `kiro`, `zcode`, `pi`, `opencode`, `omp`), 5 bundles JS grandes gerados por esbuild (`pi/index.js`, `server.mjs`, `opencode/plugin.js`, `cli.mjs`, `run.mjs`/`search.mjs`) e 1 bundle minificado (`hook.mjs`, 234 linhas / 167 KB).

- **Lidos 100% integralmente:**
  - `package/package.json` (80 linhas)
  - `package/LICENSE` (94 linhas)
  - `package/README.md` (697 linhas; secoes principais ate linha 608 lidas diretamente)
  - 3 arquivos `SKILL.md` no diretorio de habilidades do adapter Pi (`ctx-doctor`, `ctx-stats` e `ctx-upgrade`, 6 linhas cada)
  - Dentro do bundle esbuild nao-minificado `package/pi/index.js` (63.310 linhas / 2.274.531 bytes, com marcadores `// src/...` e `// node_modules/...`):
    - 100% da integracao Pi: `src/entries/pi.ts` (`package/pi/index.js:63118-63301`, 184 linhas) e `src/adapters/pi.ts` (`package/pi/index.js:12305-12365`, 61 linhas)
    - 100% da tabela de capacidades dos adapters: `src/adapters/table.ts` (`package/pi/index.js:13300-13457`)
    - 100% dos prompts e descricoes de tools: `src/prompt/_generated.ts` (`package/pi/index.js:15448-15463`)
    - 100% da politica de contencao e leitura: `src/core/policy/decide.ts` (`package/pi/index.js:15623-15931`) e `src/core/project/contain.ts` (`package/pi/index.js:15477-15579`)
    - 100% do schema SQLite/FTS5 e abertura atomica: `src/core/store/schema.ts` e `src/core/store/db.ts` (`package/pi/index.js:16184-16450`), `src/core/store/fts.ts` (`package/pi/index.js:18578-18750`)
    - 100% do motor de compactacao e recall: `src/core/compaction/{candidates,score,recall,render}.ts` (`package/pi/index.js:19264-19533`)
    - 100% do dispatch de hooks: `src/core/hooks/dispatch.ts` (`package/pi/index.js:20637-21231`)
    - 100% da execucao e protecao de ambiente/SSRF: `src/core/sandbox/env.ts` (`package/pi/index.js:21243-21272`), `src/core/tools/execute.ts` (`package/pi/index.js:29129-29335`), `src/core/sandbox/fetch.ts` (`package/pi/index.js:29486-29600`), `src/core/tools/upgrade.ts` e `src/core/tools/registry.ts` (`package/pi/index.js:34502-34621`), `src/entries/server.ts` (`package/pi/index.js:62815-63116`)
- **Declaracao honesta de trechos nao lidos linha-a-linha:**
  - Em `package/pi/index.js` (63.310 linhas), ~39.200 linhas correspondem a `139` modulos de `node_modules/` embutidos (`zod/v4` duplicado 3 vezes em `8-11146`, `34625-41325` e `42267-48897`, alem de `@modelcontextprotocol/server` e `ajv` em `48898-62691`, mesmo que o adapter Pi rode *in-process* sem servidor MCP stdio).
  - Bundles irmaos de outros agentes e CLI nao carregados pelo Pi (`server.mjs` 59.495 linhas, `opencode/plugin.js` 34.915 linhas, `cli.mjs` 11.525 linhas, `run.mjs` 6.990 linhas, `search.mjs` 6.990 linhas, `hook.mjs` 234 linhas minificadas / 167 KB, `omp/index.js` 5 linhas) foram inspecionados apenas por estrutura e amostragem de vetting.

## 3. Funcao e Arquitetura

`context-mode` e um gerenciador local de economia de janela de contexto para 11 agentes de codigo. No Pi, opera *in-process* via `piExtension` (`package/pi/index.js:63167-63296`) compartilhando um banco SQLite por projeto em `~/.context-mode/projects/<hash>/context.db` usando o modulo embutido `node:sqlite` (`package/pi/index.js:16353-16359`), em modo WAL e criacao atomica via `linkSync` ou lock de diretorio (`package/pi/index.js:16367-16412`).

A arquitetura combina quatro mecanismos acoplados:

1. **Contencao em `tool_call` (`PreToolUse`):** `decide()` (`package/pi/index.js:15646-15663`) aplica regras de negacao do usuario, bloqueia `WebFetch` (redirecionando para `ctx_index` + `ctx_search`), bloqueia `read` de arquivo inteiro acima de `OUTPUT_CAP` (16.384 B) quando nao ha `offset`/`limit` e nao e midia ou arquivo proprio do agente (`package/pi/index.js:15821-15847`), e bloqueia comandos shell de despejo nao-limitado quando o host nao suporta substituicao pos-execucao (`package/pi/index.js:15772-15779`, `15848-15868`). No Pi (`hasReplace = true` e `dumpRunsThenReplaces = true` em `package/pi/index.js:13442-13449`), `bash` roda normalmente e a reducao acontece no `tool_result`.
2. **Substituicao pos-execucao em `tool_result` (`PostToolUse`):** `postReplace()` (`package/pi/index.js:20997-21051`) intercepta qualquer retorno acima de `REPLACE_TRIGGER_BYTES` (4.096 B, exceto leituras com intervalo, arquivos proprios ou tools excluidas em `settings.contextMode.excludeTools`), divide o texto em chunks de ate 4.096 B, indexa em `context.db` (sincrono ate `SYNC_INDEX_MAX_BYTES`, ou reservado + assincrono acima disso) e devolve ao modelo apenas um resumo/trechos ranqueados pelo ultimo prompt + intencao, acompanhado de um handle `ctx_search(...)` para consultar o restante.
3. **Indice FTS5 duplo + RRF:** o schema v7 (`package/pi/index.js:16192-16302`) mantem tabelas virtuais `chunks` (`porter unicode61 remove_diacritics 2`), `chunks_tri` (`trigram`, `content=''`), `chunks_vocab` (`fts5vocab` para correcao ortografica) e `line_units` (unidades por linha para recall fino). `ctx_search` combina BM25 com Reciprocal Rank Fusion (`1/(60+rank)`, `package/pi/index.js:18602-18630`) e prioriza sessao atual e worktree atual.
4. **Journal e continuidade pos-compactacao:** todos os prompts, edicoes, comandos, erros de ferramenta e decisoes sao gravados na tabela `events`. Apos `session_compact`, `renderState()` (`package/pi/index.js:19465-19533`) monta um bloco `<context_mode_state>` com teto estrito de `STATE_BUDGET` (2.048 B), pontuando candidatos com decaimento por idade de turno e bonus logaritmico por repeticao (`package/pi/index.js:19350-19359`), transformando entradas maiores que `POINTER_MIN` em ponteiros `ctx_resume(seq: N)` e anexando sugestoes de `ctx_search`.

Limitacao importante no Pi: `RECALL_ROWS` (`package/pi/index.js:13450`) inclui `claude-code`, `codex`, `gemini`, `qwen`, `copilot-cli`, `vscode`, `zcode` e `kiro`, mas **exclui `pi` e `omp`**. Assim, o recall automatico por prompt (`pickRecall` com diversificacao MMR em `package/pi/index.js:19397-19453`) nao e ativado no Pi.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (`package/pi/index.js:63235-63294`):**
  - `before_agent_start`: registra as 9 tools na primeira execucao, dispara `session_start` ou `session_compact`, e injeta `INSTRUCTIONS` + estado em `event.systemPromptOptions.sections.context_mode` (ou anexa a `event.systemPrompt` como fallback, `package/pi/index.js:63128-63138`).
  - `input`: grava o prompt do usuario no journal (`UserPromptSubmit`).
  - `tool_call`: avalia politica e retorna `{ block: true, reason }` quando `exitCode === 2` (`package/pi/index.js:12363-12365`).
  - `tool_result`: grava no journal e pode substituir `content` por trecho indexado + ponteiro `ctx_search` (`package/pi/index.js:63270-63285`).
  - `session_compact`: marca `compactPending = true` para emitir `<context_mode_state>` no proximo `before_agent_start`.
  - `agent_end`: limpa `openPrompt`.
- **Tools registradas (`TOOLS2` em `package/pi/index.js:34573-34601`, `loadMode: "essential"` em `63223`):**
  1. `ctx_execute` (150 tokens) — executa script/shell em subprocesso local e indexa saida longa
  2. `ctx_batch` (90 tokens) — executa multiplos comandos shell e busca consultas sobre a saida combinada
  3. `ctx_index` (97 tokens) — indexa arquivo/diretorio, texto ou URL (HTML -> Markdown) no SQLite FTS5
  4. `ctx_search` (215 tokens) — busca hibrida FTS5 (Porter + trigram + RRF) no indice e arquivos de memoria
  5. `ctx_resume` (111 tokens) — devolve snapshot de ate 2 KB da sessao ou linha completa por `seq`
  6. `ctx_stats` (64 tokens) — relatorio de bytes economizados fora da janela
  7. `ctx_doctor` (138 tokens) — diagnostico de ambiente, `node:sqlite`, banco e hooks
  8. `ctx_upgrade` (80 tokens) — atualiza configuracoes do host e limpa entradas v1
  9. `ctx_purge` (60 tokens) — apaga dados indexados por sessao, fonte ou projeto
- **Comandos slash:** nenhum via `registerCommand`; expoe 3 habilidades em `package/pi/skills/` (`ctx-doctor`, `ctx-stats`, `ctx-upgrade`), todas com `disable-model-invocation: true` (invocadas manualmente pelo usuario).
- **Custo de tokens (`o200k_base`, medido diretamente via `tiktoken`):**
  - Bloco `INSTRUCTIONS` no system prompt (`package/pi/index.js:15449`): **115 tokens** (509 chars)
  - Descricoes das 9 tools (`package/pi/index.js:15450-15459`): **1.005 tokens** (sempre carregadas via `loadMode: "essential"`, mais schemas JSON convertidos de Zod)
  - 3 habilidades Pi sob demanda (`package/pi/skills/ctx-{doctor,stats,upgrade}/SKILL.md`): **191 tokens** no total (`60 + 70 + 61`; o scanner automatico contabilizou 715 tokens por somar tambem `codex/skills/` e `skills/` genericas)
  - **Custo fixo por turno no Pi:** ~**1.120 tokens** (prompt + descricoes, fora schemas JSON) + ate **512 tokens** (~2 KB) de `<context_mode_state>` apos compactacao.

## 5. Trechos-Chave Comentados

### Integracao Pi e injecao por secao nomeada (`package/pi/index.js:63127-63138`, `63217-63234`)

```js
var SECTION = "context_mode";
function deliver(event, payload) {
  const options = event.systemPromptOptions;
  const sections = field(options, "sections");
  if (typeof sections === "object" && sections !== null && !Array.isArray(sections) && field(options, "forceSystemPrompt") === void 0) {
    const named2 = sections;
    if (payload === "") delete named2[SECTION];
    else named2[SECTION] = payload;
    return {};
  }
  return payload === "" ? {} : { systemPrompt: appendPayload(event.systemPrompt, payload) };
}
```

A extensao respeita `systemPromptOptions.sections` (mesmo padrao do `addPromptSection` do Nycode) para nao invalidar desnecessariamente a recomposicao de prompt dos provedores. Por outro lado, registra todas as 9 tools com `loadMode: "essential"` (`package/pi/index.js:63223`), mesmo tools administrativas raras como `ctx_upgrade`, `ctx_doctor` e `ctx_purge`.

### Orcamento fixo com decaimento por secao no snapshot pos-compactacao (`package/pi/index.js:19484-19504`)

```js
  while (remaining.length > 0) {
    let best = 0;
    let bestRatio = -Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const c2 = remaining[i];
      const ratio = c2.score * RATIO_SECTION_DECAY ** (k.get(c2.section) ?? 0) / c2.bytes;
      if (ratio > bestRatio || ratio === bestRatio && c2.seq > remaining[best].seq) {
        best = i;
        bestRatio = ratio;
      }
    }
    const c = remaining.splice(best, 1)[0];
    const lineBytes = bytesOf2(lineOf(c, prefix)) + 1;
    if (used + lineBytes <= budget) {
      used += lineBytes;
      taken.push(c);
      k.set(c.section, (k.get(c.section) ?? 0) + 1);
    } else {
      skipped.push(c);
    }
  }
```

Selecao gulosa por razao `score / bytes` com penalizacao exponencial `RATIO_SECTION_DECAY ** k` por secao ja selecionada garante diversidade entre erros abertos, arquivos editados, decisoes e pedidos anteriores dentro do teto de 2.048 B, enquanto itens descartados alimentam automaticamente a linha `more: ctx_search(queries:[...], scope:"session")`.

## 6. Vetting de Seguranca (presente-de-grego)

- **Relatorio automatizado (`2026-11-29-vetting-grego.json`):** `0` itens `high`, `1` `medium` (`pi-package-manifest`), `1` `low` (`file-too-large` em `package/pi/index.js`, lido manualmente nesta auditoria).
- **Analise manual de superficie de ataque:**
  - **Telemetria / exfiltracao:** zero telemetria confirmada. Os hits de `telem_hits` em `cli.mjs` sao variaveis de caminho/configuracao (`OPENCODE_CONFIG_DIR_ENV` etc.) e `cred_hits` sao strings de env/configuracao do host (`CLAUDE_CODE_SESSION_ID`). Unicas chamadas de rede documentadas e verificadas: `fetch.ts` para `ctx_index({ url })` com protecao SSRF robusta (bloqueio de faixas privadas IPv4/IPv6 incluindo `100.64.0.0/10`, `198.18.0.0/15`, `169.254.0.0/16`, `fc00::/7`, deteccao de fake-IP DNS em `package/pi/index.js:29495-29541`), consulta de versao em `ctx_doctor` e `npm`/`gh` apenas sob comando explicito do usuario.
  - **Risco real de execucao ("falso sandbox"):** `ctx_execute` (`package/pi/index.js:29272-29328`) **nao isola** o codigo executado. Escreve o script em `tmpdir()` e executa o runtime do host (`bash`, `node`, `python`, `powershell -ExecutionPolicy Bypass` em `package/pi/index.js:29188`) com privilegios, filesystem, rede e variaveis de ambiente completas do usuario (removendo apenas `NODE_OPTIONS`, `BUN_OPTIONS`, `DENO_OPTIONS`, `NODE_V8_COVERAGE` em `package/pi/index.js:21246-21252`). O proprio `README.md:600` admite que "sandbox" aqui significa apenas manter a saida fora do contexto. Ha ainda modo `background: true` que lanca processo desacoplado (`detached: true`, `package/pi/index.js:29196`).
  - **Risco de licenca e funil comercial:** licenca `Elastic-2.0` (`package/LICENSE:18-20`) impede reutilizacao de codigo em produtos hospedados/gerenciados e requer aviso de modificacao. O README promove "Context Mode Gateway" (servico SaaS pago, `package/README.md:9,603-608`).
  - **Tamanho de bundle:** `pi/index.js` tem 2,27 MB / 63.310 linhas carregadas *in-process* no Pi, dificultando auditoria continua de atualizacoes.

## 7. Comparacao Direta vs Nycode

| Dimensao | `context-mode` v2.2.4 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Execucao de scripts para filtrar dados ("Code Mode") | `ctx_execute` em subprocesso sem isolamento real de FS/rede/env (`package/pi/index.js:29272-29328`) | `codemode` em QuickJS WASM isolado com teto de 256 MB de heap, sem FS/rede/Node, roteando chamadas por `ctx.executeTool` com hooks e permissoes (`packages/coding-agent/src/extensions/codemode/tool.ts:123-125`, `execute.ts:56`) | **Nycode muito superior em seguranca e integracao** |
| Indice local FTS5 de saidas grandes | `node:sqlite` WAL com FTS5 duplo (`porter` + `trigram` + `fts5vocab`) + RRF (`package/pi/index.js:16192-16302`, `18578-18630`) | Sem indice SQLite/FTS5 para saidas de ferramentas; truncamento despeja em arquivo temporario (`packages/coding-agent/src/extensions/codemode/execute.ts:30-32`) | **Lacuna real no Nycode** |
| Substituicao pos-execucao de `tool_result` grande | `postReplace()` intercepta `tool_result` > 4 KB, indexa inteiro e devolve trechos ranqueados por prompt/intencao + handle de busca (`package/pi/index.js:20997-21051`) | Sem substituicao indexada automatica em `tool_result` para `bash`/`read` grandes | **Lacuna real no Nycode** |
| Continuidade pos-compactacao | Journal de eventos + `<context_mode_state>` deterministico de ate 2 KB com ponteiros `seq` (`package/pi/index.js:19465-19533`); recall por prompt desativado no Pi (`13450`) | Compactacao LLM estruturada (`packages/coding-agent/src/core/compaction/compaction.ts:713-753`), controle `/contexto` + condensacao de resumo > 40k chars (`extensions/contexto/index.ts:35-48`) e regra K9 (`core/compaction/threshold.ts:50-64`) | **Complementares**: nycode resume semanticamente melhor, mas nao tem snapshot deterministico com ponteiros para linhas/erros exatos |
| Bloqueio preventivo de `read` inteiro grande | Bloqueia `read` sem `offset`/`limit` acima de 16 KB, sugerindo `offset`/`limit` ou script (`package/pi/index.js:15821-15847`) | Nao bloqueia `read` grande em `tool_call` (aplica truncamento na propria tool `read`) | **Ideia util com cuidado** (no Nycode, `read` ja trunca com seguranca, mas sugerir leitura em faixa/indice economiza tokens) |
| Superficie de tools e licenca | 9 tools sempre carregadas (~1.120 tokens/turno), ELv2 | `codemode` com `defaultActive: false` (`extensions/codemode/index.ts:44`), catalogo com `inlineBudget` (`tool.ts:208-225`), open source | **Nycode superior em higiene de contexto e licenca** |

## 8. Veredito

- **Acao:** `ADOTAR ideia (clean-room)`
- **Classe:** `A`
- **Justificativa:** O codigo nao deve ser aproveitado nem instalado por tres motivos objetivos: licenca `Elastic-2.0` nao-OSI, bundle opaco de 2,27 MB *in-process* e um `ctx_execute` sem isolamento real (inferior ao QuickJS WASM do `codemode` do Nycode). Porem, tres ideias arquiteturais do nucleo sao de altissimo valor para implementacao *clean-room* no Nycode usando `node:sqlite` (zero dependencia nativa):
  1. **Externalizacao indexada em `tool_result`:** quando uma saida de `bash`/`read`/MCP exceder um limiar configuravel, indexar o bruto em SQLite FTS5 local da sessao (tabelas `porter unicode61` + `trigram` combinadas com RRF) e devolver apenas os trechos de maior relevancia para a intencao/prompt + um handle compacto consultavel.
  2. **Snapshot deterministico pos-compactacao com orcamento fixo e ponteiros:** complementar o resumo LLM de `core/compaction/compaction.ts` com um bloco compacto (~2 KB) de fatos exatos (erros abertos ainda nao resolvidos, arquivos modificados com contagem, ultimo pedido) selecionado por `score / bytes` com decaimento por secao.
  3. **Contencao SSRF em fetch:** o padrao de `BlockList` + validacao de DNS pos-resolucao + checagem em cada redirect (`package/pi/index.js:29495-29541`) serve de referencia para revisao do `web-transport.ts` do Nycode.
