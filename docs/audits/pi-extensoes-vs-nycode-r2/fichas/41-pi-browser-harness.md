# Ficha 41 — pi-browser-harness (0.19.2)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#41` | `41-pi-browser-harness` | Score `50.41` | Categoria: `subagentes-orquestracao`
- **Pacote npm:** `pi-browser-harness@0.19.2` | Repositório: `amankumarsingh77/pi-browser-harness` | `head_oid`: `f71c690c60`
- **Tarball local:** `~/source/pi-ext-ref-r2/41-pi-browser-harness/pkg` | `tarball_sha256`: `d8e4b98b202ad782d6670474c9cd0c7e8edb3ed156b93d356e2c2c04f5a56ec3`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `128` arquivos regulares extraídos (`reconciled_100pct: true`), `121` arquivos de código (`15.040` LOC em `package/src/**/*.ts`), `3` docs/prompts (`package/README.md`, `package/CHANGELOG.md`, `package/skills/pi-browser-harness/SKILL.md`), `4` arquivos ignorados (`package/package.json`, `package/LICENSE`, `package/tsconfig.json`, `package/assets/hero.png`).
- **Prova de leitura (100% do código runtime):** lidos integralmente **121/121** arquivos `.ts` sob `package/src/` (`15.040/15.040` LOC), além de `package/package.json` (83 L), `package/LICENSE` (21 L), `package/README.md` (602 L), `package/skills/pi-browser-harness/SKILL.md` (214 L) e `package/tsconfig.json` (13 L). Apenas `package/CHANGELOG.md` e o binário `package/assets/hero.png` não entraram na leitura linha a linha.
- **Dependências npm (`package/package.json:L67-L72`):** `acorn`, `tsx`, `ws`, `yaml` (opcional: `sharp`). Manifesto Pi: `extensions: ["./src/index.ts"]`, `skills: ["./skills"]`.

## 2. Função, Arquitetura e Superfície Pi

`pi-browser-harness` é um harness completo de automação de navegador Chrome/Chromium local via CDP (*Chrome DevTools Protocol*), conectando-se diretamente ao perfil autenticado do usuário através de `DevToolsActivePort` (`package/src/cdp/discovery.ts:L148-L184`).

- **Arquitetura em 5 camadas:**
  - **Daemon multiplexador (`package/src/daemon/`):** processo destacado `node + tsx` (`spawn.ts:L126-L155`) ouvindo JSON delimitado por quebra de linha em `/tmp/pi-browser-daemon.sock` (POSIX) ou pipe nomeado Windows (`protocol.ts:L116-L119`, `server.ts:L64-L243`, limite de 16 clientes, desligamento ocioso em 30 min). Multiplexa IDs CDP (`IdMultiplexer`), roteia eventos por sessão (`EventRouter`, `bridge.ts:L64-L136`) e faz *dial* single-flight com validação de consentimento via `Target.setDiscoverTargets` (`connection.ts:L144-L362`).
  - **Sessão CDP e propriedade de janelas (`package/src/cdp/`):** tabela tipada de comandos/eventos com TypeBox (`commands.ts:L170-L483`, `events.ts:L40-L176`), ring buffers de rede/console com teto de 500 entradas (`record-store.ts`), e janela dedicada com adoção automática de popups (`session.ts:L200-L209`).
  - **Fixação de perfil (`package/src/profile/`):** lê `Local State` e `Preferences` do Chrome (`list.ts:L62-L127`) e usa um arquivo HTML sentinela + `--profile-directory=<dir> --new-window` para descobrir `browserContextId` (`bind.ts:L41-L121`, `launch.ts:L49-L89`).
  - **Domínios e funções de página (`package/src/domains/`):** snapshot de árvore AX (`ax-tree.ts`, `snapshot.ts`) com refs `[eN]` e `interactiveDiff` pós-mutação (`ref-resolve.ts:L90-L132`); funções DOM em `*.page.ts` serializadas via `fn.toString()` (`page/inject.ts:L19-L37`); scraper SERP multi-motor (`domains/search/`: Google, Bing, DuckDuckGo, Brave) e extrator Readability (`domains/readpage/`).
  - **Receitas YAML (`package/src/recipes/`):** grava mutações em `~/.pi/agent/browser-harness/journal/<sessionId>.jsonl`, compila receitas YAML parametrizáveis, executa replay determinístico sem LLM (`replay.ts:L269-L354`) e aplica verificação de confiança por hash SHA-256 (`trust.ts:L64-L172`).
- **Superfície Pi:**
  - **Tools registradas (`package/src/registry.ts:L30-L74`):** **43** ferramentas `browser_*` registradas incondicionalmente em `session_start` (27 serializadas sob `mutationMutex`, 16 paralelas), incluindo `browser_setup`, interação (10), página/espera/screenshot (6), navegação/abas (10), arquivos/viewport (4), rede/console/snapshot (6), JS/script (`browser_execute_js`, `browser_run_script`), pesquisa (`browser_web_search`, `browser_read_page`) e receitas (`browser_save_recipe`, `browser_run_recipe`).
  - **Comandos slash (6):** `/browser-background`, `/browser-status`, `/browser-reload-daemon`, `/browser-setup`, `/browser-profile`, `/browser-recipe`.
  - **Flags CLI (2):** `--browser-namespace`, `--browser-debug-clicks`.
  - **Hooks Pi (5 em `package/src/index.ts:L147-L236`):** `session_start`, `agent_start`, `session_shutdown`, `session_tree`, `before_agent_start` (anexa `getBrowserSystemPrompt` ao system prompt em todo turno).
  - **Habilidade empacotada:** `package/skills/pi-browser-harness/SKILL.md` (214 linhas, 14.529 caracteres).

## 3. Trechos Técnicos Relevantes

### Socket Unix fixo em `/tmp` sem `chmod(0o600)` nem autenticação (`package/src/daemon/protocol.ts:L115-L119`, `package/src/daemon/server.ts:L152-L162`)

```ts
export const DAEMON_SOCKET_PATH =
  process.platform === "win32"
    ? "\\\\.\\pipe\\pi-browser-daemon"
    : "/tmp/pi-browser-daemon.sock";
```

```ts
  const listenOnce = (): Promise<NodeJS.ErrnoException | null> =>
    new Promise((resolve) => {
      const candidate = createServer({ pauseOnConnect: false }, acceptClient);
      candidate.once("error", (e: NodeJS.ErrnoException) => { resolve(e); });
      candidate.listen(socketPath, () => {
        candidate.removeAllListeners("error");
        candidate.on("error", () => undefined);
        server = candidate;
        resolve(null);
      });
    });
```

O socket fica em diretório global `/tmp` sem subdiretório `0o700` por usuário, sem `chmod(0o600)`, sem `SO_PEERCRED` e sem token de sessão.

### Execução arbitrária de código no processo host em `browser_run_script` (`package/src/domains/js.ts:L201-L213`)

```ts
  let executeFn: (...a: ReadonlyArray<unknown>) => Promise<unknown>;
  try {
    executeFn = new AsyncFunction(
      "params", "daemon", "require", "signal", "onUpdate", "ctx",
      "console", "fetch", "JSON", "Buffer", "setTimeout", "clearTimeout",
      `"use strict";\n${source}`,
    );
  } catch (e) {
    return err({
      kind: "invalid_args",
      message: `Syntax error: ${e instanceof Error ? e.message : String(e)}`,
    });
  }
```

Compila arquivos arbitrários do disco com `new AsyncFunction`, injetando `require` irrestrito, `ctx` e `daemon` (que expõe `.transport()` e `.session().attach(...)`, contornando propriedade de abas) sem confirmação interativa.

### Verificação de confiança de receitas com `steersOrigin` e `paramScope` (`package/src/recipes/trust.ts:L64-L89`)

```ts
const FIXED_ORIGIN = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*[/?#]/i;
const steersOrigin = (template: string): boolean => {
  const at = template.indexOf("{{");
  return at !== -1 && !FIXED_ORIGIN.test(template.slice(0, at));
};
```

Padrão defensivo bem construído no módulo de receitas (embora contrastado pelas brechas críticas no daemon e nas ferramentas de arquivo/script).

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/src/index.ts`), `0` low. Sem lifecycle scripts de instalação (`package/package.json:L47-L56`).
- **Auditoria manual de riscos críticos não capturados pela varredura rasa:**
  - **Squatting e MITM local em `/tmp/pi-browser-daemon.sock` (`protocol.ts:L116-L119`, `server.ts:L154-L162`):** em ambientes multiusuário, outro usuário pode ocupar o socket fixo ou conectar-se ao daemon da vítima e controlar o Chrome autenticado via CDP.
  - **RCE irrestrita no processo do harness (`domains/js.ts:L150-L155,L203-L252`):** `browser_run_script` executa código Node via `new AsyncFunction` com `require` irrestrito, sem `ctx.ui.confirm`, e valida caminhos com `path.resolve` sem `realpath` (contornável por symlink em `cwd` ou `tmpdir()`).
  - **Acesso ao perfil autenticado real do usuário + exfiltração local:** conecta-se ao Chrome logado (cookies, sessões, extensões); `browser_upload_file` (`domains/files.ts:L104-L149`) envia qualquer caminho absoluto legível do disco (exfiltração trivial sob injeção de prompt web); `browser_print_to_pdf` (`L253-L272`) grava em qualquer destino; `browser_download` (`L190-L247`) altera `Browser.setDownloadBehavior` globalmente no contexto padrão do Chrome.
  - **SSRF irrestrito em `browser_http_get` (`domains/network.ts:L21-L57`):** chama `fetch(args.url, { headers })` no processo Node sem bloqueio de loopback/RFC1918/link-local.
  - **Fuga de escopo de abas:** `browser_list_tabs({ scope: "all" })` (`domains/tabs.ts:L28-L42`) expõe URLs/títulos de abas não pertencentes à sessão, e `browser_execute_js` (`domains/js.ts:L83`) aceita `targetId` sem checar propriedade.
  - **Navegação externa hardcoded em setup:** `performSetup` (`src/setup.ts:L169`) abre `https://github.com` automaticamente como teste de conectividade.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens por turno:** o inventário estima `6.375` tokens (`prompt_tokens_o200k_est`); a contagem estática de superfície sempre ativa soma **26.358 caracteres** de texto puro conectado (`26.656` desconectado) entre `getBrowserSystemPrompt` (1.554–1.852 chars), 43 descrições de ferramentas (8.138 chars), 43 `promptSnippet` (1.834 chars), 81 `promptGuidelines` (8.056 chars) e descrições de parâmetros (6.028 chars) — equivalendo a **~7.500–8.500 tokens/turno** somada a sintaxe JSON Schema, mesmo quando o navegador não está em uso. A habilidade `pi-browser-harness` adiciona mais 14.529 chars (~3.632 tok) quando carregada.
- **Latência:** spawn de daemon `tsx`, sondagem de processos (`ps`/`powershell.exe`), handshake `ProcessSingleton` por arquivo sentinela e captura de árvore AX + `DOM.getBoxModel` (orçamento 1,5 s por snapshot).
- **Manutenção:** 15.040 LOC em 121 arquivos, 4 dependências (`acorn`, `tsx`, `ws`, `yaml` + `sharp` opcional) e fragilidade documentada com `typebox` como `peerDependency` no processo filho daemon (`package/skills/pi-browser-harness/SKILL.md:L206-L214`).

## 6. Licença e Viabilidade Jurídica

- `package/package.json:L15-L16` e `package/LICENSE:L1-L21` declaram **MIT** (`Copyright (c) 2025 Pi Browser Harness Contributors`), consistente e permissiva.
- A viabilidade jurídica de reuso é limpa, mas o pacote é descartado por razões técnicas, arquiteturais e de segurança.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-browser-harness@0.19.2` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Acesso web e extração | 43 tools CDP + scraper SERP em navegador + Readability (`src/domains/search/`, `readpage/`) | `packages/coding-agent/src/extensions/web/index.ts:L1-L160` + PR #464 (`packages/coding-agent/src/extensions/web/extract.ts:L1-L60`, `search-providers.ts:L1-L60`, `pdf.ts`, `cache-store.ts`): extração Readability, PDF local, DNS pinning contra SSRF e busca plugável | `nycode` cobre pesquisa e leitura web de forma mais segura, local-first e com custo ínfimo de tokens |
| Custo de contexto sempre ativo | ~7.500–8.500 tok/turno (43 tools + 81 guidelines + system prompt) mesmo desconectado | `web_fetch` compacto; `web_search` opt-in; PR #464 mantém 0 tok extras fora de uso | `pi-browser-harness` viola gravemente o orçamento de tokens |
| Segurança de rede e arquivos | `/tmp` socket sem auth/`0o600`, RCE em `browser_run_script`, SSRF em `browser_http_get`, upload arbitrário de arquivos locais, acesso ao Chrome logado | DNS pinning com bloqueio RFC1918/loopback/IPv6 mapeado (`web/index.ts:L128-L160`), guard de permissões (`core/permissions/guard/decide.ts:L37-L80`) e PR #464 (`packages/coding-agent/src/extensions/content-guards/index.ts:L106-L142`) | `nycode` radicalmente superior em fronteira de confiança |
| Escopo de automação de browser | Harness CDP acoplado ao perfil Chrome do usuário (15k LOC) | Fora do escopo core do CLI (`docs/PRD.md`); automação de browser fica sob demanda via MCP/servidor externo quando o usuário desejar | Manter fora do core evita 15k LOC de passivo e superfície de ataque |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. O pacote impõe um imposto fixo de ~7,5k–8,5k tokens/turno com 43 ferramentas sempre registradas, carrega 15.040 LOC e 4 dependências extras, e introduz falhas graves de segurança (socket fixo sem autenticação em `/tmp`, RCE in-process sem confirmação em `browser_run_script`, SSRF em `browser_http_get`, upload arbitrário de arquivos locais e acesso direto ao perfil autenticado do Chrome). O `nycode` (com PR #464) já cobre leitura web, PDF e busca de forma segura e leve, mantendo automação de navegador fora do núcleo.
