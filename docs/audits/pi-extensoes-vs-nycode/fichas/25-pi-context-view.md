# Ficha 25 — pi-context-view (0.9.0)

## 1. Metadados e Rastreabilidade

- **Slug / Rank / Score:** `25-pi-context-view` | Rank `#25` (top30) | Score `56.89` (`D=0.6784`, `G=1.0`, `S=0.4034`, `A=0.8226`, `P=0.3662`, `M=0.2565`)
- **Pacote npm:** `pi-context-view@0.9.0` (`<https://registry.npmjs.org/pi-context-view/-/pi-context-view-0.9.0.tgz>`)
- **Repositorio:** `dimk90/pi-context-view` (`<https://github.com/dimk90/pi-context-view>`) | `git_head`: `df0f9d97b3291d368681c530b55c3d178a092178` | Release: `v0.9.0`
- **Tarball local:** `~/source/pi-ext-ref/25-pi-context-view/pkg` | `tarball_sha256`: `8153a0a331a01112c929b3a17c44e42209559d950753d739f154e8ece2213629`
- **Licenca:** `MIT` (`package/package.json:6`, `package/LICENSE:1-21`, Copyright (c) 2026 Dmitry Makarov)
- **Sinais de adocao (2026-11-29):** `28.710` downloads/mes | `137` stars | `25` forks | `305` commits em 90d | Pi Gallery `#112` | `1` mencao independente
- **Dependencias npm (`package/package.json:21-39`):** zero `dependencies` em runtime; apenas `peerDependencies` (`@earendil-works/pi-agent-core`, `pi-ai`, `pi-coding-agent`, `pi-tui`); `engines.node >= 22.19.0`
- **Lifecycle scripts:** nenhum (`package/package.json:16-19` contem apenas `test` e `lint`)
- **Manifesto Pi (`package/package.json:40-47`):** `extensions: ["./src/index.ts"]`

## 2. Inventario e Cobertura de Leitura

O tarball contem **61 arquivos regulares** (`16.856` linhas no total, sendo `57` modulos TypeScript em `src/` e `4` arquivos raiz: `package.json`, `LICENSE`, `README.md`, `CHANGELOG.md`; zero bundles minificados e zero binarios).

- **Lidos 100% integralmente (21 arquivos — toda a integracao Pi, captura, guarda de payload, redacao, sonda silenciosa, comando e mapa visual):**
  - `package/package.json` (57 linhas), `package/LICENSE` (21 linhas), `package/README.md` (122 linhas)
  - `package/src/index.ts` (218 linhas — ponto de entrada, composicao dos subsistemas e registro de `/context`)
  - `package/src/command.ts` (192 linhas — roteamento `/context [usage|injections|config]`, precondicoes e abertura de overlays)
  - `package/src/compaction.ts` (58 linhas — rastreamento do ciclo de compactacao)
  - `package/src/pi-version.ts` (34 linhas — verificacao `MIN_PI_VERSION = "1.3.0"`)
  - `package/src/settings.ts` (65 linhas — leitura de configuracoes vivas de compactacao e cache warming)
  - `package/src/snapshot.ts` (191 linhas — tipos de `RequestSnapshot`, `GuardResult` e `SnapshotStore`)
  - `package/src/capture/register.ts` (145 linhas — registro dos 8 hooks de captura observe-only)
  - `package/src/capture/request.ts` (280 linhas — `captureRequest`, copia estruturada em `context_with_system` e deteccao de forced prompt)
  - `package/src/capture/tracker.ts` (75 linhas — `RequestTracker`, pareamento de payload e filtro de warm refresh)
  - `package/src/capture/builder.ts` (142 linhas — `SnapshotBuilder` diferido via `setImmediate`)
  - `package/src/capture/guard.ts` (313 linhas — `PayloadGuard`, comparacao de canais de ferramentas e mensagens)
  - `package/src/capture/redact.ts` (64 linhas — `redactMessage`, omissao de base64 de imagens e mascaramento de assinaturas)
  - `package/src/probe/silent-probe.ts` (437 linhas — maquina de estados do `SilentProbe` e seus 8 hooks)
  - `package/src/probe/filter.ts` (143 linhas — `ProbeFilter` e persistencia de identidades sinteticas)
  - `package/src/probe/trigger.ts` (216 linhas — `ProbeTrigger`, precondicoes e espera pelo snapshot)
  - `package/src/probe/token.ts` (28 linhas — correlacao causal via `AsyncLocalStorage` + `randomUUID`)
  - `package/src/ui/usage-map.ts` (173 linhas — modelo matematico do mapa proporcional de celulas com escalas Window/Fit)
  - `package/src/ui/copy.ts` (189 linhas — copia para clipboard via `copyToClipboard` do Pi com notificacao temporizada)
- **Lidos parcialmente (6 arquivos — contratos principais e verificacao de todos os hits de vetting):**
  - `package/src/capture/payload.ts` (linhas 1-120 e 470-560 de 691 — parsers de payload por API e verificacao dos hits em L15 e L511)
  - `package/src/config.ts` (linhas 1-170 e 650-730 de 766 — configuracao global override-only e verificacao dos hits em L139 e L683)
  - `package/src/model.ts` (linhas 1-110 de 569 — modelo semantico de proveniencia e verificacao dos hits em L56-72)
  - `package/src/usage.ts` (linhas 1-140 de 498 — classificacao de categorias de uso de contexto)
  - `package/src/injections.ts` (linhas 1-140 de 742 — composicao da arvore de injecoes)
  - `package/src/measure.ts` (linhas 1-120 de 990 — segmentacao das secoes XML do system prompt)
- **Nao lidos na integra (34 arquivos, inspecionados via varredura `rg` de hooks, IO, spawn, rede e ambiente):**
  - `package/CHANGELOG.md` (333 linhas), auxiliares de diff/replay/projecao (`src/capture/{adjustments,attribution,diff,dispatch,messages,tools}.ts`, `src/{message-preview,model-identity,projection,prompt-additions,prompt-blocks,replay,system-prompt-rows,text,token-diff,transcript}.ts`, `src/probe/{failure,view}.ts`) e renderizadores TUI (`src/ui/{color,diff-preview,injections-model,injections-view,json-preview,layout,markers,notes,overlay,search,section-preview,skill-preview,status-bar,usage-preview,usage-view}.ts`, dos quais `usage-view.ts` tem `1.706` linhas e `injections-view.ts` tem `1.147` linhas).

## 3. Funcao e Arquitetura

`pi-context-view` e um inspetor interativo de contexto e injecoes para Pi, focado em dois problemas concretos que a contagem agregada de tokens nao responde: (1) **quanto cada categoria ocupa na janela de contexto** (prompt base, arquivos de instrucao, habilidades, ferramentas built-in/custom/MCP, mensagens de usuario/assistente/thinking, chamadas/saidas de ferramentas, extensoes, dados compactados e reserva de auto-compactacao); e (2) **o que realmente foi injetado ou alterado por extensoes antes da chamada ao provedor** (secoes XML do system prompt, ferramentas adicionadas/modificadas/removidas, mensagens alteradas apenas no request e mutacoes tardias no payload HTTP).

A arquitetura separa estritamente captura, modelo puro e interface TUI:

1. **Captura *observe-only* fora do caminho critico (`src/capture/{register,request,tracker,builder,redact}.ts`):**
   - No hook `context_with_system`, `captureRequest()` (`src/capture/request.ts:121-135`) compara a lista de mensagens do request contra a projecao canonica da sessao (`sessionManager.buildSessionProjection()`), copia apenas o que difere (`trimMatchedEnds` + `structuredClone`) e despacha o diff completo para `setImmediate` em `SnapshotBuilder` (`src/capture/builder.ts:43-46`). O handler retorna `undefined` (nunca muta o request).
   - Antes de reter qualquer mensagem no snapshot em memoria, `redactMessage()` (`src/capture/redact.ts:19-64`) substitui base64 de imagens por `<size omitted>`, remove `textSignature` e mascara `thinkingSignature`/`thoughtSignature` preservando apenas o comprimento para estimativa de tokens.
   - `SnapshotStore` (`src/snapshot.ts:160-191`) retem apenas o ultimo snapshot em memoria (por ID monotonicamente crescente) e o descarta em `session_shutdown`. Nenhum conteudo de prompt ou mensagem e gravado em disco.
2. **Guarda de payload (`PayloadGuard`, `src/capture/{guard,payload}.ts`):**
   - No hook `before_provider_request`, `PayloadGuard.accept()` (`src/capture/guard.ts:99-110`) faz uma copia rasa de containers JSON (compartilhando strings imutaveis) e agenda comparacao assincrona dos canais de **declaracoes de ferramentas** e **unidades de texto de mensagens** para tres APIs (`openai-completions`, `openai-responses`, `anthropic-messages`, `src/capture/payload.ts:32`).
   - Diferencas nao explicadas pela captura em `context_with_system` aparecem como `payload-change` ou `payload-tool-change` na visualizacao `/context injections`, revelando extensoes que modificam o payload silenciosamente no ultimo instante. Em `message_start`/`message_end`, confirma o provedor/modelo realmente despachado (inclusive para rotas virtuais `pi-virtual`) e descarta *cache-warm refreshes* de 1 token (`src/capture/tracker.ts:61-68`).
3. **Visualizacao `Usage` e `Injections` (`src/usage.ts`, `src/injections.ts`, `src/measure.ts`, `src/ui/usage-map.ts`):**
   - `/context` (ou `/context usage`) calcula as categorias de uso e renderiza um mapa proporcional em grade configuravel (`16x16` por padrao, configuravel de 4 a 64 celulas) com dois modos de escala: **Window** (janela completa com barra de reserva de auto-compactacao) e **Fit** (zoom em 115% do uso atual arredondado para 2 digitos significativos, piso 10k tokens, `src/ui/usage-map.ts:10-51`).
   - `/context injections` decompoe o system prompt pelas secoes XML nativas do Pi (`tools`, `rules`, `docs`, `addendum`, `cwd`, `project_context`, `skills`), atribui proveniencia por pacote/caminho (`npm:...`, `local`, `cli`, `unattributed`), calcula diffs de tokens `+N/-N` por contribuicao e permite inspecionar o conteudo e copiar via clipboard (`src/ui/copy.ts`).
4. **Sonda silenciosa sob demanda (`SilentProbe`, `src/probe/{silent-probe,filter,trigger,token}.ts`):**
   - Se o usuario abrir `/context` antes de enviar qualquer turno real, `ProbeTrigger` verifica 8 precondicoes (nao estar compactando, sem mensagens pendentes, modelo configurado, nao virtual, credenciais presentes, sem cache warming idle ativo, abaixo do limite de compactacao) e dispara um turno sintetico vazio (`pi.sendUserMessage("")`) marcado por `AsyncLocalStorage` (`runWithProbeToken`), abortado imediatamente em `turn_start` (`ctx.abort()`) antes de atingir o provedor.
   - Os artefatos da sonda sao esvaziados em `message_end`, omitidos por `context_edit` em `turn_end`, filtrados em `context_with_system` por `ProbeFilter` e suas identidades (`{role, timestamp}`, sem texto) sao persistidas em uma entrada customizada de sessao (`pi-context-view:probe-identities`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Hooks Pi registrados (16 registros em 5 modulos):**
  - `src/index.ts:213`: `session_shutdown` (limpa `SnapshotStore`).
  - `src/compaction.ts:38-57`: `session_start`, `session_before_compact`, `session_compact`, `session_compact_failed`, `session_shutdown`.
  - `src/capture/register.ts:61-129`: `before_agent_start`, `context_with_system` (observe-only), `cache_warming_decision`, `before_provider_request` (observe-only), `message_start`, `message_end`, `agent_settled`, `session_shutdown`.
  - `src/probe/filter.ts:86-100`: `session_start` (restaura identidades de sonda), `context_with_system` (remove mensagens sinteticas de sonda da sessao).
  - `src/probe/silent-probe.ts:383-436`: `input`, `before_agent_start`, `turn_start` (aborta apenas o turno sintetico da sonda), `message_start`, `message_end`, `turn_end`, `agent_settled`, `session_shutdown`.
- **Tools registradas:** **0** (nenhuma chamada a `pi.registerTool`).
- **Habilidades / prompts injetados no modelo:** **0** (nenhuma modificacao de `systemPrompt`, nenhum arquivo de habilidade).
- **Comandos slash registrados (1 comando com subcomandos):**
  - `/context` (`src/index.ts:154-201`): aceita `usage` (padrao), `injections` e `config` (com autocomplete via `getArgumentCompletions`). Descricao de UI: `"Inspect context window usage and system prompt injections"` (`8` tokens `o200k_base`, exibida apenas no menu de comandos do TUI, nunca enviada ao LLM).
- **Custo de tokens no contexto do modelo (`o200k_base`):**
  - **0 tokens** de system prompt.
  - **0 tokens** de descricoes/schemas de tools.
  - **0 tokens** de habilidades.
  - **Custo total fixo por turno no contexto do modelo:** **0 tokens** (nota: o metricador automatico `ext_metrics_detail.json` reportou `o200k_tool_desc_tokens_est = 17` por heuristica textual sobre campos `description` no codigo-fonte, mas em runtime `pi.registerTool` nunca e chamado e o impacto real no contexto do LLM e exatamente zero).

## 5. Trechos-Chave Comentados

### Redacao obrigatoria antes de reter snapshots em memoria (`package/src/capture/redact.ts:19-59`)

```ts
export function redactMessage(message: RequestMessage): RequestMessage {
  if (message.role === "assistant") {
    return { ...message, content: message.content.map(redactAssistantBlock) };
  }
  if ((message.role === "user" || message.role === "custom" || message.role === "toolResult")
    && Array.isArray(message.content)) {
    return { ...message, content: message.content.map(redactImageBlock) } as RequestMessage;
  }

  return message;
}
```

A copia de captura nunca retem bytes de imagens nem assinaturas opacas de provedores (`textSignature` e removida; `thinkingSignature` e `thoughtSignature` viram `*` com o mesmo tamanho), evitando retencao desnecessaria de memoria e vazamento acidental de metadados opacos na visualizacao ou no clipboard.

### Guarda de payload desacoplada do caminho critico (`package/src/capture/guard.ts:99-110,160-179`)

```ts
public accept(capture: GuardCapture, payload: unknown): void {
  const state: PairedState = {
    id: capture.id,
    requestModel: capture.requestModel,
    capture,
    payload: copyPayload(payload),
    blockImages: this.options.blockImages(),
    finished: false,
  };
  this.open.set(state.id, state);
  this.schedule(state);
}
```

Em `before_provider_request`, a extensao faz apenas uma copia estrutural dos containers JSON (compartilhando strings imutaveis) e agenda a analise em `setImmediate` dentro de `try/catch`, garantindo que falhas ou formatos desconhecidos de provedor jamais lancem excecoes no host nem bloqueiem o envio da requisicao.

### Mapa proporcional com escala Window/Fit (`package/src/ui/usage-map.ts:41-51,85-93`)

```ts
export function calculateFitMapScale(usage: ContextUsageSnapshot): number | undefined {
  const contextWindow = usage.reported?.contextWindow;
  if (contextWindow === undefined || !Number.isFinite(contextWindow) || contextWindow <= 0)
    return undefined;

  const estimatedTotal = usage.categories.reduce((sum, category) => sum + category.tokens, 0);
  const withHeadroom = Math.max(0, estimatedTotal) * FIT_SCALE_PERCENT / PERCENT_DENOMINATOR;
  const rounded = roundUpToSignificantDigits(withHeadroom, FIT_SCALE_SIGNIFICANT_DIGITS);

  return Math.min(contextWindow, Math.max(MINIMUM_FIT_SCALE_TOKENS, rounded));
}
```

Quando a janela do modelo e grande (por exemplo 200k-1M tokens) e a sessao ocupa apenas 15k tokens, a visao em escala total comprime todas as categorias em poucas celulas. O modo `Fit` amplia o denominador para `115%` do uso atual (piso de 10k tokens), preservando legibilidade proporcional sem perder a referencia da janela real.

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado do scanner automatico (`2026-11-29-vetting-grego.json`):** `0` achados `high`, `2` achados `medium` (`pi-package-manifest` e `pi-extension-code` — alertas estruturais genericos de extensao Pi), `0` `eval_hits`, `0` `spawn_hits`, `0` `external_hosts`.
- **Verificacao manual de 100% dos hits sinalizados pelo scanner:**
  - `cred_hits` (`package/src/capture/payload.ts:15` e `:511`): **falso positivo**. A linha 15 define a constante `CLAUDE_CODE_IDENTITY = "You are Claude Code, Anthropic's official CLI for Claude."` (com comentario na linha 14 mencionando "Anthropic OAuth token") e a linha 511 ignora esse bloco inicial ao comparar o `payload.system` contra a projecao esperada do Pi. Nao ha leitura de tokens, arquivos de credenciais ou variaveis de autenticacao.
  - `telem_hits` (`package/src/config.ts:139,683` e `package/src/model.ts:56-72`): **falso positivo**. As ocorrencias correspondem a `new Intl.Segmenter()` (`GLYPH_SEGMENTER.segment(glyphs)`) para contar grafemas de icones no terminal e a `pathSegments(...)` para abreviar caminhos de extensoes locais. Nao existe telemetria nem cliente HTTP.
- **Superficie de IO, ambiente e rede (verificada via `rg` em toda `src/`):**
  - **Rede:** zero (`fetch`, `http`, `https`, `net`, `dgram` ausentes).
  - **Subprocessos / eval:** zero (`child_process`, `spawn`, `execFile`, `eval`, `Function` ausentes).
  - **Variaveis de ambiente:** le apenas `process.env.HOME` (`src/replay.ts:178`, `src/injections.ts:164,272`) para abreviar caminhos de arquivos de instrucao com `~`.
  - **Filesystem:** apenas `src/config.ts:14,286,306,422` le/escreve `<agentDir>/extensions/pi-context-view.json` (e so cria/grava o arquivo quando o usuario executa `/context config` ou salva escolha de estilo de icones; nunca escreve automaticamente no boot).
- **Risco residual digno de nota (nao malicioso, mas operacional):** o mecanismo `SilentProbe` (`src/probe/silent-probe.ts`, `src/probe/trigger.ts`) envia uma mensagem vazia (`pi.sendUserMessage("")`) e aborta o turno em `turn_start` se `/context` for aberto antes do primeiro turno com `autoProbing: true` (padrao). Embora cuidadosamente isolado por `AsyncLocalStorage`, `ProbeFilter`, `context_edit` e 8 precondicoes, pode causar efeito colateral em extensoes de terceiros que reajam a `input`/`before_agent_start`/`turn_start` (o proprio codigo alerta para `WRONG_CLAIM_WARNING` em `src/probe/silent-probe.ts:33-34`).
- **Classificacao de seguranca:** **Limpo (baixo risco)**; sem sinais de presente-de-grego, sem exfiltracao e com postura exemplar de privacidade (redacao de imagens/assinaturas, memoria efemera, zero dependencias externas).

## 7. Comparacao Direta vs Nycode

O Nycode ja possui comando `/context` e infraestrutura de diagnostico, mas com cobertura muito menor de decomposicao de contexto e auditoria de injecoes:

| Aspecto | `pi-context-view` (0.9.0) | `nycode` (`34ac275fc`) | Lacuna / Diferenca |
| :--- | :--- | :--- | :--- |
| Comando `/context` | Overlay interativo com mapa proporcional (`Window`/`Fit`), categorias detalhadas, preview de itens, busca e copia (`src/index.ts:154-201`, `src/command.ts:1-192`) | Toast de 4 linhas via `ctx.ui.notify(formatContextUsage(...))` exibindo apenas `Used`, `Window` e `Free` (`packages/coding-agent/src/extensions/context-usage/index.ts:19-48`) | **Lacuna clara no Nycode**: usuario nao ve o que esta consumindo a janela (prompt vs tools vs arquivos vs historico vs tool outputs) |
| Auditoria de injecoes (`/context injections`) | Decompoe secoes XML do system prompt, atribui proveniencia de extensoes, calcula diffs `+N/-N` e alerta mutacoes tardias via `PayloadGuard` (`src/injections.ts`, `src/capture/guard.ts`) | `/diagnostico` exibe metadados de runtime, contexto do projeto e trilha de eventos (`packages/coding-agent/src/extensions/diagnostico/index.ts:1-150`, `contexto.ts:1-158`), mas nao mede tokens por secao/extensao nem compara payload real vs projecao | **Lacuna clara no Nycode**: falta visibilidade de quais extensoes ou secoes inflam o contexto ou alteram o payload |
| Hooks necessarios no core | Usa `context_with_system`, `before_provider_request`, `cache_warming_decision`, `agent_settled`, `session_compact_failed`, `buildSessionProjection` | **100% ja existem no Nycode**: `packages/coding-agent/src/core/extensions/types.ts:831,917,923,1055,1663,1672,1674,1678,1694` e `packages/coding-agent/src/core/session-manager.ts:258,547,1514` | Paridade total de hooks — integracao nativa no Nycode exige zero alteracao de protocolo de eventos |
| Captura antes do primeiro turno | `SilentProbe` (611+ linhas em `src/probe/*`) dispara turno sintetico e aborta em `turn_start` para observar extensoes | Como extensao built-in do Nycode, pode ler diretamente `ctx.getSystemPrompt()`, ferramentas ativas, `buildSessionProjection()` e configuracoes de compactacao sem turno sintetico | No Nycode, e preferivel evitar o `SilentProbe` (reduz risco de efeito colateral em outras extensoes e corta ~800 LOC de complexidade) |
| Custo de contexto e dependencias | 0 tokens no LLM, 0 deps runtime, 16.856 LOC (MIT) | `extensions/context-usage/index.ts` tem 48 linhas e 0 tokens no LLM | Qualquer evolucao no Nycode deve manter **0 tokens** no LLM e respeitar o limite de 800 linhas / 7 arquivos por diretorio |

## 8. Veredito

- **Acao:** `MELHORAR existente`
- **Classe:** `A`
- **Justificativa:** `pi-context-view` e uma extensao MIT limpa, sem dependencias externas, com **0 tokens** de custo no contexto do modelo e engenharia de alta qualidade em um ponto onde o `/context` atual do Nycode (`packages/coding-agent/src/extensions/context-usage/index.ts:38-48`) entrega apenas um resumo bruto de 3 numeros (`Used`/`Window`/`Free`). Todos os hooks de plataforma usados pela captura (`context_with_system`, `before_provider_request`, `agent_settled`, `buildSessionProjection`) ja estao presentes no Nycode.
- **O que aproveitar (em implementacao enxuta, alinhada as regras de modulo e TUI do Nycode):**
  1. Evoluir `packages/coding-agent/src/extensions/context-usage/` para decompor a janela por categoria (system prompt, arquivos de instrucao, habilidades, tools built-in/custom/MCP, mensagens, thinking, tool calls/results, extensoes e reserva de auto-compactacao) com mapa proporcional compacto e modo de zoom `Fit` (`src/ui/usage-map.ts`).
  2. Adicionar subcomando `/context injections` baseado em captura *observe-only* em `context_with_system` + `before_provider_request` com redacao obrigatoria de imagens/assinaturas (`src/capture/redact.ts`) e `PayloadGuard` diferido via `setImmediate` (`src/capture/guard.ts`), atribuindo proveniencia e detectando mutacoes tardias de payload.
  3. **Nao portar** `SilentProbe` (`src/probe/*`) nem o volume de ~3.900 LOC de TUI customizada (`usage-view.ts` + `injections-view.ts`): antes do primeiro turno, usar fallback direto sobre `buildSessionProjection()` e estado vivo do Nycode, mantendo o modulo sob 800 linhas por arquivo e 7 arquivos por diretorio.
