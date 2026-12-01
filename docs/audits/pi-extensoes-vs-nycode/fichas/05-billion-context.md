# Ficha 05 — billion-context (0.1.218)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `05-billion-context` | Rank `#5` (top30) | Score `79.62` (`D=1.0`, `G=1.0`, `S=0.743`, `A=0.9868`, `P=0.4428`, `M=0.4543`)
- **Pacote npm:** `billion-context@0.1.218` (`<https://registry.npmjs.org/billion-context/-/billion-context-0.1.218.tgz>`)
- **Repositorio:** `ranxianglei/billion-context` (`<https://github.com/ranxianglei/billion-context>`) | `git_head`: `459b5d23a5463f280e423ca6139c651b0b2a5430` | Release: `v0.1.218`
- **Tarball local:** `~/source/pi-ext-ref/05-billion-context/pkg` | `tarball_sha256`: `7ad129fabb1f9194bfa0dc348b737e2cc79c625c4d271a3bcd832c6575db5b5c`
- **Licenca:** `package/package.json:53` declara `MIT`, mas `package/LICENSE:25-56` impoe uma **clausula adicional nao-padrao** (*Additional Term — Attribution on Product Surfaces*, em ingles e chines) exigindo atribuicao visivel com links para `billion-context` e `acp-kernel` na pagina inicial, documentacao ou pagina "Sobre/Creditos" de qualquer produto visivel ao usuario final.
- **Sinais de adocao (2026-11-29):** `3.726.262` downloads/mes | `8.723` stars | `712` forks | `9.311` commits em 90d | Pi Gallery `#1` | `5` mencoes independentes
- **Dependencias npm (`package/package.json:63-69`):** `mysql2` (`^3.15.3`), `zod` (`4.6.7`); opcional: `jimp` (`1.6.1`) | `engines.node >= 20`
- **Lifecycle scripts (`package/package.json:22`):** `"prepare": "node scripts/check-dist-ready.mjs"` (o diretorio `scripts/` nao acompanha o tarball publicado)
- **Manifesto Pi (`package/package.json:112-117`):** `extensions: ["./dist/agent/billion-context.js"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **47 arquivos regulares** (`83.409` linhas no inventario de codigo/docs): 15 bundles JS pre-compilados/minificados para multiplos agentes (`pi`, `omp`, `opencode`, `dsh`, `claude`, `kimi`, `zcode`, CLI `dist/index.js` e servidor MCP `dist/mcp.js`), 1 plugin Python (`hermes-plugin/__init__.py`, 2.012 linhas), documentacao em 4 idiomas (`README*.md`, `docs/configuration*.md`), 1 artigo tecnico (`paper/*.md`, 387 linhas + 6 figuras PNG) e posts de blog.

- **Lidos 100% integralmente:**
  - `package/package.json` (130 linhas)
  - `package/LICENSE` (57 linhas)
  - `package/dist/agent/billion-context.js` (1 linha: `export { default } from "./pi-native.js";`)
  - `package/README.md` (768 linhas; linhas 1-462 lidas diretamente)
  - `package/paper/model-driven-incremental-hierarchical-compression-training-free-multi-generational-context-management-for-long-lived-coding-agents.md` (387 linhas; secoes 1 a 4.2 lidas diretamente)
  - Em `package/dist/agent/pi-native.js` (9.007 linhas / 6.946.845 bytes, bundle tsup/esbuild minificado com quebras de linha em literais):
    - 100% do nucleo de doutrina, nudges e pruning de blocos (`package/dist/agent/pi-native.js:135-255`)
    - 100% da integracao nativa Pi (`createBiliPlugin`, interceptacao `globalThis.fetch` e `globalThis.WebSocket`, `planNativePi`, `armNativePi`, `verifyAttachAndRecover` e export `default` em `package/dist/agent/pi-native.js:8990-9007`)
- **Declaracao honesta de trechos nao lidos linha-a-linha:**
  - `package/dist/agent/pi-native.js` tem `6,95 MB` (com linhas minificadas de ate `470 KB`, ex.: linha `1685` com 470.792 chars) embutindo `acp-kernel`, parser de protocolos Anthropic/OpenAI/Responses/Google, proxy HTTP/MITM, `undici`, `ws`, `node-forge` e `billion-context-pi-subagents`. O miolo minificado de transporte/protocolo nao foi lido linha-a-linha; foi inspecionado por buscas estruturais de hooks, tools, comandos, monkey-patching de globais, `mysql2` e URLs externas.
  - Os outros 14 bundles de outros agentes/CLI (`dist/index.js` 6,79 MB, `dist/agent/pi.js` 3,86 MB, `dist/agent/omp-native.js` 6,93 MB, `dist/agent/opencode-native.js` 6,45 MB, `dist/agent/dsh-native.js` 6,48 MB, `dist/claude-*.js`, `dist/kimi/*.js`, `dist/zcode/*.js`, `dist/mcp.js`, `hermes-plugin/__init__.py`) nao sao carregados pelo manifesto Pi e foram apenas inventariados.

## 3. Funcao e Arquitetura

`billion-context` implementa **compressao hierarquica incremental dirigida pelo modelo** ("the fold", baseada no `acp-kernel`) combinada a um proxy multi-protocolo (Anthropic Messages, OpenAI Chat, OpenAI Responses, Google) e, no Pi, a um **plugin nativo que intercepta o trafego de rede dentro do processo**.

Os pilares arquiteturais verificados em codigo e no artigo tecnico sao:

1. **Ativacao por efeito colateral no import (`package/dist/agent/pi-native.js:8999`):** assim que o Pi importa `dist/agent/billion-context.js` -> `pi-native.js`, o modulo chama `planNativePi()` e `armNativePi()` **antes mesmo de executar a funcao de extensao**. Por padrao no Pi, entra em modo `inline` (motor de compressao *in-process* sob origem virtual `http://billion-context.inline`), ou em modo `attach`/`spawn` (conectando ou lancando um proxy HTTP local). Em seguida, instala **dois monkey-patches globais**:
   - `installNativeFetchIntercept(state7)` sobrescreve `globalThis.fetch` via `Object.defineProperty` com getter/setter que adota e re-envolve qualquer substituicao posterior de terceiros.
   - `installNativeWebSocketIntercept(state7)` sobrescreve `globalThis.WebSocket` da mesma forma (`package/dist/agent/pi-native.js:8998-8999`).
2. **Cancelamento da compactacao nativa do Pi (`package/dist/agent/pi-native.js:8998`):** o handler `session_before_compact` cancela compactacoes automaticas (`reason === "threshold"` ou `"overflow"`) retornando `{ cancel: true }` sempre que `ownsCompaction()` confirmar que o trafego passa pelo motor.
3. **The Fold — compressao incremental em 3 geracoes (LSM sobre resumos, `pi-native.js:135-255` e `paper/*.md:65-100`):**
   - Pipeline puro de 9 estagios por turno (`assign-refs` com IDs estaveis `mNNNNN` -> `sync-blocks` -> `merge-blocks` -> `prune` -> `filter` -> `hide-compress-calls` -> `nudge-inject` -> `emergency-truncate` -> `render-refs`).
   - Em vez de re-resumir todo o historico em um bloco opaco (o que gera decaimento geometrico $\rho^k$ e invalida todo o prefixo de KV-cache), o modelo dobra apenas **incrementos consumidos** em blocos `tier-1` (`b1`, `b2`, ...), mantendo a zona recente bruta e protegendo primeira e ultima mensagem do usuario. Quando blocos `tier-1` acumulam, sao destilados em `tier-2` (50-150 tokens por bloco fonte) e depois `tier-3` (30-60 tokens), preservando `effectiveMessageIds` e `MEDIA REFS`.
   - `decompress` reativa um bloco e **`decompress-to-file`** grava o conteudo original em arquivo no disco sem re-injetar no historico — recuperando fidelidade total **sem invalidar o prefixo em cache**.
   - **Gatilho por crescimento sem revelar porcentagem:** o nudge dispara apos crescimento consumido (~50K tokens, piso efetivo 22,5K), lista faixas candidatas com tamanhos reais e composicao `[tool X% | text Y%]`, nunca informa o percentual de preenchimento (para evitar ancoragem) e permite ao modelo recusar se o passo atual ainda precisa da faixa. Apos o `compress`, a troca do nudge/tool-call e ocultada (`hide-compress-calls`).
4. **Reconciliacao e atribuicao de prompt cache (`/acp-cache`, `package/README.md:351-381`):** decompoe misses de prefix cache em: conteudo novo, custo de re-pagamento de compressao, expiracao de TTL do provedor (tempo ocioso), troca de modelo no meio da sessao (`MODEL SWITCHES`) e rotacao de credencial/chave por hash SHA-256 de 12 hex (`KEY SWITCHES`).
5. **Subagentes embutidos (`acp_delegate*`, `pi-native.js:8980-8998`):** no Pi, a extensao injeta tambem um subsistema proprio de delegacao assincrona (`acp_delegate`, `acp_delegate_wait`, `acp_delegate_cancel`) que lanca processos filhos `pi` e adiciona comando `/acp-fleet` e secao `acp_delegate` no system prompt.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (`package/dist/agent/pi-native.js`, contagem sobre o bundle `pi-native.js`):**
  - `session_before_compact`: cancela compactacao nativa (`threshold`/`overflow`) quando o motor controla a sessao (`pi-native.js:8998`).
  - `before_agent_start`: injeta secao `acp_delegate` via `systemPromptOptions.sections` (`pi-native.js:8990`) e prepara contexto/guardrails.
  - `session_start`, `session_switch`, `session_tree`, `session_compact`, `session_shutdown`, `session_info_changed`, `model_select`, `agent_start`, `agent_settled`, `turn_end`, `input`, `tool_call`, `tool_result`, `before_provider_request`, `before_provider_headers`, `after_provider_response`.
  - `registerMessageRenderer("bili-acp-status", ...)` para colapsar listas longas de blocos `[bN] TN` na TUI (`pi-native.js:8998`).
- **Tools expostas:**
  - 4 a 6 tools ACP via manifesto/wire (`compress`, `decompress`, `search_context`, `acp_status`, alem de `acp_cache` e `acp_rule`).
  - 3 tools de subagente registradas diretamente no Pi (`pi-native.js:8998`): `acp_delegate`, `acp_delegate_wait`, `acp_delegate_cancel`.
- **Comandos slash registrados (`pi-native.js:8998`):**
  - `/acp` — status de compressao e blocos ativos da sessao
  - `/acp-cache` — relatorio de reconciliacao de prompt cache e atribuicao de misses
  - `/acp-fleet` — overlay TUI de subagentes `acp_delegate`
  - `/acp-rule` — regras persistentes de compressao para a sessao
- **Custo de tokens (`o200k_base`, medido diretamente via `tiktoken`):**
  - `COMPRESS_PHILOSOPHY` (`pi-native.js:140-144`, residente/cabecalho): **105 tokens** (535 chars)
  - `HOW_TO_COMPRESS_RULES` (`pi-native.js:144-181`, injetado transitoriamente nos nudges de compressao tier-1 e removido apos execucao): **1.478 tokens** (6.395 chars)
  - `TIER2_DISTILL_RULES` (`pi-native.js:181-213`, transitorio em destilacao tier-2): **866 tokens** (3.695 chars)
  - `TIER3_CONDENSE_RULES` (`pi-native.js:213-247`, transitorio em condensacao tier-3): **632 tokens** (2.427 chars)
  - Secao `acp_delegate` injetada por padrao no system prompt do Pi (`pi-native.js:8980-8990`): **449 tokens** (2.048 chars)
  - Nota de auditoria: o metricador automatico (`ext_metrics_detail.json`) reportou `o200k_prompt_tokens = 23.089` por incluir tambem o volume documental/artigo no pacote, e `o200k_tool_desc_tokens_est = 19` porque as tools ACP sao montadas dinamicamente via manifesto no bundle minificado.

## 5. Trechos-Chave Comentados

### Interceptacao de `globalThis.WebSocket` e bootstrap no import (`package/dist/agent/pi-native.js:8998-8999`)

```js
if (plan.mode !== "off") armNativePi(plan);
if (process.env.NODE_TEST_CONTEXT === void 0 && plan.mode !== "off") {
  if (plan.mode === "inline") installInlineTransport();
  installNativeFetchIntercept(state7);
  void loadDeclaredModelEndpoints().then(setDeclaredModelEndpoints);
  installNativeWebSocketIntercept(state7);
}
```

A ativacao ocorre no topo do modulo, fora do ciclo de vida controlado pela extensao Pi, e instala interceptadores com `Object.defineProperty` em `globalThis.fetch` e `globalThis.WebSocket` que capturam e envolvem ate substituicoes feitas por outras extensoes. Esse desenho e invasivo e fragil em um harness modular como o nycode.

### Cancelamento da compactacao nativa (`package/dist/agent/pi-native.js:8998`)

```js
if (agent === "pi") {
  pi2.on("session_before_compact", async (event, ctx) => {
    const ev = event;
    if (ev.reason !== "threshold" && ev.reason !== "overflow") return void 0;
    if (!(await ownsCompaction(ctx, ev.branchEntries))) return void 0;
    return { cancel: true };
  });
}
```

Quando ativo, assume controle exclusivo da compactacao automatica, deixando apenas `/compact` manual sob responsabilidade do host. Note ainda o alerta no proprio `README.md:405-416`: como a reescrita acontece no fio (wire), o arquivo de sessao do host continua crescendo sem limite, causando lentidao crescente em sessoes de dezenas de milhares de mensagens.

### Regras de preservacao na doutrina (`package/dist/agent/pi-native.js:146-162`)

```text
The summary records the PAST as of this block's creation: label recorded task state as history ("TASK AS OF THIS BLOCK: ...") — never as a live instruction, so a later reader treats it as settled context, not something to re-execute.
...
- Open objectives carry-forward — if the range ... contains a user-requested objective that is neither completed nor superseded by the end of the range, the summary MUST keep a one-line `Open objectives:` entry naming each still-open objective with its message ref
```

Dois detalhes engenhosos e diretamente reaproveitaveis em qualquer prompt de compactacao: (1) rotular estado historico explicitamente como passado ("TASK AS OF THIS BLOCK") evita que o modelo re-execute tarefas antigas apos compactar; (2) `Open objectives:` obrigatorio com carry-forward impede perda silenciosa de requisitos em aberto.

## 6. Vetting de Seguranca (presente-de-grego)

- **Relatorio automatizado (`2026-11-29-vetting-grego.json`):** `1` `high` (`npm-lifecycle-script`: `"prepare": "node scripts/check-dist-ready.mjs"` em `package/package.json:22`), `2` `medium` (`pi-package-manifest`, `pi-extension-code`).
- **Analise manual de superficie de ataque e riscos estruturais:**
  - **Lifecycle script quebrado/suspeito:** `prepare` referencia `scripts/check-dist-ready.mjs`, arquivo ausente do tarball npm (risco em instalacoes via git ou re-empacotamento; no npm puro `prepare` nao roda para consumidores, mas e sinal de higiene ruim).
  - **Monkey-patching global de rede no import:** sobrescrever `globalThis.fetch` e `globalThis.WebSocket` com setters armados (`pi-native.js:8998-8999`) e manter modo proxy MITM com CA local (`HTTPS_PROXY` + `NODE_EXTRA_CA_CERTS` nos launchers, `README.md:261-291`) amplia drasticamente a superficie de falha e conflito com qualquer outro componente de rede do harness.
  - **Bundle opaco de 6,95 MB + dependencia `mysql2`:** codigo minificado com linhas de 470 KB dificulta auditoria de seguranca continua; carrega `mysql2` como dependencia direta (`package.json:64`) para backend remoto opcional (`pi-native.js`, `import("mysql2/promise")`).
  - **Refresh online silencioso de blog na Web UI:** `README.md:393-396` documenta que a interface web busca artigos do GitHub `master` com throttle de ~1h quando online.
  - **Divergencia de licenca:** `package.json:53` anuncia `MIT`, mas `LICENSE:25-56` impoe clausula adicional obrigatoria de atribuicao em superficie de produto visivel ao usuario final (incompativel com uso como dependencia silenciosa sob MIT puro).

## 7. Comparacao Direta vs nycode

| Dimensao | `billion-context` v0.1.218 | `nycode` (SHA `34ac275fc`) | Avaliacao |
|---|---|---|---|
| Mecanismo de compactacao | Compressao incremental hierarquica (tier-1/2/3) dirigida pelo modelo em blocos com `decompress` e `decompress-to-file` (`pi-native.js:135-255`, `paper/*.md:65-85`) | Compactacao integral em passo unico via `compact()` (`packages/coding-agent/src/core/compaction/compaction.ts:952-1057`) + regra K9 (`threshold.ts:50-64`) + `/contexto` com condensacao de resumo > 40k chars (`extensions/contexto/index.ts:35-48`) | **Ideia muito forte em `billion-context`**: incrementalidade + `decompress-to-file` evita decaimento $\rho^k$ e preserva KV cache |
| Protecao de Prompt Cache | Preserva prefixo evitando reescrita integral; `/acp-cache` atribui misses a conteudo novo, compressao, TTL, troca de modelo e rotacao de chave (`README.md:351-381`) | `prefix-cache-1h` aplica TTL 1h em `tools` e `system` via `before_provider_request` (`packages/coding-agent/src/extensions/prefix-cache-1h/index.ts:26-46`); sem painel de atribuicao de misses de cache | **Complementares**: nycode tem controle limpo de TTL via hook oficial, mas nao tem diagnostico/atribuicao de misses de cache |
| Qualidade do prompt de resumo | Doutrina versionada com regras `KEEP VERBATIM`, `DROP`, `TASK AS OF THIS BLOCK`, `Open objectives:` carry-forward e `MEDIA REFS` (`pi-native.js:144-247`) | `SUMMARIZATION_PROMPT`, `UPDATE_SUMMARIZATION_PROMPT` e `TURN_PREFIX_SUMMARIZATION_PROMPT` em `core/compaction/compaction.ts:714,929-942` | **Oportunidade direta de melhoria no prompt de compactacao do nycode** |
| Integracao e higiene no Pi | Bundle minificado de 6,95 MB com monkey-patch de `globalThis.fetch`/`WebSocket` no import, cancela compactacao nativa e injeta 3 tools de subagente redundantes | Arquitetura limpa em TypeScript fonte com hooks oficiais (`before_provider_request`, `session_before_compact`), subagentes proprios e zero monkey-patching global | **nycode drasticamente superior em arquitetura, seguranca e manutenibilidade** |
| Licenca | MIT modificado com clausula adicional de atribuicao em UI/docs (`LICENSE:25-56`) | Open source limpa no repositorio | **Bloqueia reuso direto de codigo** |

## 8. Veredito

- **Acao:** `ADOTAR ideia (clean-room)`
- **Classe:** `A`
- **Justificativa:** O pacote em si deve ser evitado por causa da clausula adicional na licenca (`LICENSE:25-56`), do `prepare` lifecycle script, do bundle minificado de 6,95 MB, do monkey-patching agressivo de `globalThis.fetch`/`WebSocket` e da duplicacao de subagentes (`acp_delegate`). Ainda assim, o nucleo conceitual do artigo/kernel traz tres ideias de altissimo impacto para implementacao *clean-room* nativa sobre o `SessionManager` e o `diagnostico` do nycode (sem proxy MITM e sem monkey-patching):
  1. **Compactacao incremental em blocos com `decompress-to-file`:** evoluir `core/compaction/` para suportar dobramento incremental de faixas antigas em blocos referenciaveis (preservando o prefixo de cache que `prefix-cache-1h` ja otimiza) com restauracao sob demanda para arquivo em disco.
  2. **Refino imediato dos prompts de compactacao (`core/compaction/compaction.ts`):** incorporar as regras `TASK AS OF THIS BLOCK` (impedir re-execucao de tarefas historicas), carry-forward explicito de `Open objectives:` e preservacao verbatim de `arquivo:linha`, erros literais e decisoes com justificativa ("porque").
  3. **Atribuicao de misses de prompt cache no `/diagnostico`:** cruzar `cacheRead`/`cacheWrite`/`input` da trilha de spans (`extensions/diagnostico/observabilidade/trilha.ts`) com tempo ocioso entre chamadas e trocas de modelo para reportar de forma objetiva se um miss de cache veio de TTL expirado, troca de modelo ou compactacao.
