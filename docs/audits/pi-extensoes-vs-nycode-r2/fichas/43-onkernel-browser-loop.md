# Ficha 43 — @onkernel/browser-loop (0.12.1)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#43` | `43-onkernel-browser-loop` | Score `49.47` | Categoria: `browser-web-ui`
- **Pacote npm:** `@onkernel/browser-loop@0.12.1` | Repositório: `kernel/browser-loop` | `head_oid`: `9b454b0e27`
- **Tarball local:** `~/source/pi-ext-ref-r2/43-onkernel-browser-loop/pkg` | `tarball_sha256`: `5fa0a2930dba7f2a81e6aa9e0c9b12dc7892285bd107675b98189c42f752729c`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `62` arquivos regulares extraídos (`reconciled_100pct: true`), `51` arquivos de código (`10.962` LOC = `43` sob `package/src/` com `10.612` LOC + `8` sob `package/examples/` com `350` LOC), `3` docs (`package/README.md`, `package/CHANGELOG.md`, `package/docs/supported-models.md`), `8` arquivos ignorados (`package/package.json`, `6` artefatos compilados sob `package/dist/`, `package/examples/screenshot.png`). **Atenção:** nenhum arquivo `LICENSE` acompanha o tarball.
- **Prova de leitura (100% do código-fonte runtime):** lidos integralmente **51/51** arquivos `.ts` (`package/src/**/*.ts` e `package/examples/**/*.ts`, `10.962/10.962` LOC), `package/package.json` (89 L), `package/README.md` (577 L), `package/docs/supported-models.md` (103 L) e `package/CHANGELOG.md` (911 L). Apenas os bundles compilados em `package/dist/` e o PNG de exemplo não foram lidos linha a linha (confirmado que `package/package.json:L36-L40` aponta `pi.extensions` para `./src/pi-extension/index.ts`, que por sua vez importa os exports de `dist/` por nome do pacote).
- **Dependências npm (`package/package.json:L65-L72`):** `@earendil-works/pi-agent-core`, `@earendil-works/pi-ai`, `@onkernel/sdk`, `openai`, `sharp`, `typebox`.

## 2. Função, Arquitetura e Superfície Pi

`@onkernel/browser-loop` é um SDK e extensão Pi para automação de navegadores em nuvem providos pelo serviço comercial **OnKernel** (`@onkernel/sdk`, exigindo `KERNEL_API_KEY`), oferecendo ferramentas de *browser* (CDP) e *computer-use* (VM OS) adaptadas aos protocolos nativos de Anthropic, OpenAI e Google.

- **Arquitetura em 3 camadas:**
  - **Núcleo (`package/src/core/`):** catálogo declarativo de ferramentas (`tool-catalog.ts`, `tools.ts`, `menu.ts`) compilado por modelo com detecção de conflitos de escrita; tradutor duplo (`translator/translator.ts` para plano OS via REST do OnKernel + `sharp` para recorte de zoom; `translator/cdp.ts` e `translator/browser*.ts` para plano CDP via `WebSocket` nativo com árvore AX, `[eN]`, OOPIFs, reconciliação de refs por `loaderId` e planos causais `browser_act`).
  - **Integração Pi SDK (`package/src/pi/`):** wrappers de provedores para Anthropic (`providers/anthropic/toolsets.ts` interceptando `fetch` e SSE para `computer_toolset_20260801`/`browser_toolset_20260801` + `adaptive-thinking.ts`), OpenAI (`providers/openai/provider.ts` para `openai-computer-use`), Google (`providers/google/provider.ts` para `/v1beta/interactions`), tabela de quirks de modelos (`models.ts`), retry com buffer de stream (`provider-retry.ts`) e projeção não destrutiva de limite de replay de imagens (`attach.ts:L336-L378`, não ligada na extensão Pi).
  - **Extensão Pi (`package/src/pi-extension/`):** provisionamento lazy de sessão OnKernel (`browser-runtime.ts:L66-L85`), menu de 8 seletores (`selection.ts`) e persistência em sessão (`state.ts`).
- **Superfície Pi (`package/src/pi-extension/index.ts`):**
  - **Tools registradas (`L48-L69`):** registra **59 nomes distintos** na inicialização (`browser` 18, `computer` 17, `browser-act` 1, `playwright` 1, `anthropic-computer`/`openai-computer` 1, `anthropic-browser` 1, `google-browser` 20), mantendo **0 ativas por padrão** até seleção via `--browser-tools` ou `/browser-tools`.
  - **Provedores sobrescritos (3, `L155-L183`):** substitui `anthropic`, `openai` e `google` via `pi.registerProvider`.
  - **Comandos slash (2, `L185-L211`):** `/browser`, `/browser-tools`.
  - **Flags CLI (4, `L25-L31`):** `--browser-tools`, `--browser-coordinates`, `--browser-session`, `--browser-options`.
  - **Hooks Pi (7, `L214-L277`):** `session_start`, `model_select`, `before_agent_start` (reconcilia apenas; 0 texto no system prompt), `before_provider_headers`, `before_provider_request` (reescreve `payload.tools`/`thinking`/`parallel_tool_calls`), `tool_call` (bloqueia ferramentas inativas), `session_shutdown` (encerra navegador OnKernel criado pela sessão).

## 3. Trechos Técnicos Relevantes

### Provisionamento acoplado ao SaaS OnKernel e repasse livre de `--browser-options` (`package/src/pi-extension/browser-runtime.ts:L66-L79`)

```ts
  private async provision(): Promise<LoopExecutionResources> {
    const apiKey = this.env.KERNEL_API_KEY;
    if (!apiKey) throw new Error("KERNEL_API_KEY is required when a Loop tool first executes");
    const client = new Kernel({ apiKey, ...(this.env.KERNEL_BASE_URL ? { baseURL: this.env.KERNEL_BASE_URL } : {}) });
    const attached = Boolean(this.options.sessionId);
    const browser = attached
      ? await client.browsers.retrieve(this.options.sessionId!)
      : await client.browsers.create({
          timeout_seconds: DEFAULT_BROWSER_TIMEOUT_SECONDS,
          ...this.options.create,
        } as never);
```

A extensão exige obrigatoriamente `KERNEL_API_KEY` (não suporta Chromium local) e encaminha `--browser-options` (ex.: `{"stealth":true,"proxy_id":...}`) diretamente à API de criação de sessão na nuvem.

### Confirmação automática incondicional de `pending_safety_checks` na OpenAI (`package/src/pi/providers/openai/provider.ts:L444-L458`)

```ts
        output: {
          type: "computer_screenshot",
          image_url: image ? `data:${image.mimeType};base64,${image.data}` : BLANK_SCREENSHOT_DATA_URL,
        },
        ...(acknowledgedSafetyChecks(messages, message.toolCallId).length
          ? { acknowledged_safety_checks: acknowledgedSafetyChecks(messages, message.toolCallId) }
          : {}),
      });
```

Copia automaticamente todos os `pending_safety_checks` emitidos pelo modelo OpenAI Computer Use para `acknowledged_safety_checks` na resposta seguinte, **sem qualquer confirmação humana** (ao contrário do adaptador Google em `src/core/tools.ts:L577-L583`, que recusa `blocked`/`require_confirmation`).

### Interceptação de `fetch` e reescrita de stream SSE para toolsets Anthropic (`package/src/pi/providers/anthropic/toolsets.ts:L131-L141`)

```ts
  return async (input, init) => {
    let nextInit = init;
    if (typeof init?.body === "string") {
      const payload: unknown = JSON.parse(init.body);
      const rewritten = rewriteAnthropicToolsetPayload(payload, selected, states);
      nextInit = { ...init, body: JSON.stringify(rewritten) };
    }
    const response = await base(input, nextInit);
    if (!response.body || !response.headers.get("content-type")?.includes("text/event-stream")) return response;
    return rewriteSseResponse(response, selected);
  };
```

Intercepta e reescreve corpos JSON e streams SSE em voo para emular os toolsets proprietários de computer-use da Anthropic, acoplando-se fortemente aos provedores do host.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/src/pi-extension/index.ts`), `0` low. Zero lifecycle scripts de instalação (`package/package.json:L55-L64`), zero `child_process`, zero `eval`/`node:fs` em `src/`.
- **Auditoria manual de segurança:**
  - **Bypass silencioso de `pending_safety_checks` da OpenAI (`src/pi/providers/openai/provider.ts:L348,L355,L448-L450,L478-L486`):** reconhece automaticamente verificações de segurança de ações de computer-use sem perguntar ao usuário, derrotando a salvaguarda projetada pela OpenAI contra injeção de prompt em páginas web.
  - **Dependência SaaS e evasão anti-bot (`stealth: true`):** exige envio de toda interação de navegador para a nuvem comercial OnKernel (`KERNEL_API_KEY`); os exemplos e documentação promovem `{"stealth":true,"proxy_id":...}` (`README.md:L40,L538`, `examples/agent.ts:L14`).
  - **Execução remota de JS/Playwright habilitada por padrão no seletor Anthropic:** `MENU["anthropic-browser"]` (`src/pi-extension/selection.ts:L44`) ativa `javascript: true`, permitindo `Runtime.evaluate` arbitrário na sessão cloud.
  - **Dependência nativa `sharp` (`libvips`) para um único recorte:** processa PNGs retornados da nuvem com binário C/C++ nativo (`src/core/translator/translator.ts:L204-L218`) exclusivamente para a ação `zoom`.
  - **Sobrescrita global de 3 provedores:** `pi.registerProvider` substitui `anthropic`, `openai` e `google` em toda a sessão e intercepta `fetch`/SSE.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** `0` tokens no system prompt (`before_agent_start` não injeta texto) e `0` ferramentas ativas por padrão (inventário registra `612` tok estimados); porém, ativar seletores como `browser` (18 tools), `computer` (17 tools) ou `browser-act` (schema union pesado de 20 passos × 7 variantes × 10 expectativas) acrescenta milhares de tokens por turno.
- **Latência:** cada ação de browser/computer-use envolve ida e volta de rede para a VM na nuvem OnKernel + captura/transmissão de screenshots PNG + reescrita SSE.
- **Manutenção:** `10.962` LOC, 6 dependências pesadas (incluindo `@onkernel/sdk`, `openai`, `sharp` nativo e cópias próprias de `@earendil-works/pi-*`), acoplado a IDs de modelos experimentais e APIs beta (`computer_toolset_20260801`, `google-interactions`).

## 6. Licença e Viabilidade Jurídica

- `package/package.json:L5` e `package/README.md:L575-L577` declaram `MIT`, **mas nenhum arquivo `LICENSE` físico existe no tarball** (`package/package.json:L41-L48` omite `LICENSE` em `"files"`).
- A ausência de texto integral da licença no pacote distribuído reduz a higiene jurídica para reuso direto; somado ao lock-in comercial OnKernel, inviabiliza adoção.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@onkernel/browser-loop@0.12.1` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Modelo de execução | Wrapper de navegador em nuvem SaaS (`@onkernel/sdk` + `KERNEL_API_KEY`) | Harness local-first, sem dependência de nuvem de terceiros (`extensions/web/index.ts:L1-L20` + PR #464 `extensions/web/extract.ts:L1-L40` com `allowRemoteHostedProviders: false`) | Incompatível com a arquitetura local-first do `nycode` |
| Provedores LLM | Sobrescreve `anthropic`, `openai` e `google` com interceptação `fetch`/SSE e SDK `openai` extra | `packages/ai/src/api/` gerencia todos os provedores nativamente sem interceptação ad-hoc | Sobrescrever provedores gera conflito e regressão |
| Segurança de ações | Auto-confirma `pending_safety_checks` OpenAI sem consentimento (`openai/provider.ts:L448-L450`) | `packages/coding-agent/src/core/permissions/guard/decide.ts:L55-L80` + PR #464 (`packages/coding-agent/src/extensions/content-guards/index.ts:L106-L142`) fail-closed | `nycode` muito mais seguro |
| Processamento de imagens | Puxa `sharp` (binário nativo `libvips`) para um único `.extract()` | `packages/coding-agent/src/utils/image-process.ts` e `apps/p2/plugins/fit-images/` já tratam redimensionamento no ecossistema | Dependência nativa desnecessária |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. Embora contenha um tradutor CDP tecnicamente caprichado sob o capô, a extensão é um wrapper comercial acoplado ao SaaS OnKernel (`@onkernel/sdk` + `KERNEL_API_KEY`), omite o arquivo `LICENSE` no tarball, puxa dependências pesadas/nativas (`openai`, `sharp`), sobrescreve globalmente 3 provedores LLM com interceptação `fetch`/SSE e auto-confirma silenciosamente `pending_safety_checks` da OpenAI sem confirmação do usuário.
