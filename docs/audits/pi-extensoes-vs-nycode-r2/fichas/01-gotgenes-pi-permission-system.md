# Ficha 01 — @gotgenes/pi-permission-system (46.1.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@gotgenes/pi-permission-system@46.1.0` (`gotgenes/pi-packages`, `head_oid: 8cdaf33a3b`, diretório `packages/pi-permission-system`)
- **Autor / Licença**: Chris Lasher / `MIT` (`package.json:41-44`, `LICENSE`)
- **Tarball / Integridade**: `sha256: 6eaa2a5cc68cea348015b0ee1e233e11c017d4e623aad0801f99fb77b7f57d49` (`tar_regular_files: 207`, `extracted_files: 207`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/01-gotgenes-pi-permission-system/pkg/package/`
- **Categoria / Score R2**: `sandbox-permissoes` / `65.16`
- **Manifesto Pi (`package.json:60-64`)**: `{"extensions": ["./src/index.ts"]}`; `dependencies` diretas: 4 (`jsonc-parser`, `tree-sitter-bash`, `web-tree-sitter`, `zod`); scripts de lifecycle npm: nenhum.
- **Reconciliação de arquivos (207 arquivos regulares; 177 arquivos de código, 33.145 LOC; 23 docs; 7 auxiliares)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Raiz + entrada (`package.json`, `README.md`, `src/index.ts`, `src/{service,types,value-guards,permission-request-id}.ts`) | 9 | 1.458 | **100% lido** (`src/index.ts:1-441`, `package.json:1-103`, `README.md:1-317`) |
| Análise Bash AST e intenção (`src/access-intent/` + `src/access-intent/bash/`) | 34 | 9.653 | Reconciliado 100%; lidos `parser.ts:1-155`, `wrapper-analysis.ts:1-140`, inventário completo de 34 módulos |
| Autoridade, filas e forwarding (`src/authority/`) | 36 | 7.277 | Reconciliado 100%; lido `ask-dialog-queue.ts:1-100`, inspecionados sinais de spawn/IO |
| Handlers e gates (`src/handlers/` + `src/handlers/gates/`) | 21 | 3.147 | Reconciliado 100%; lidos `tool-call-boundary.ts:1-134`, `before-agent-start.ts:1-203` |
| Caminhos, política, config, exposição, logging, apresentação, sessão, tool-input | 85 | 11.610 | Reconciliado 100%; lidos `canonicalize-path.ts:1-37`, `native-tool-target.ts:1-137`, `node-modules-discovery.ts:1-76`, `command-redaction.ts:1-150` |
| Documentação, migrações, schema, config de exemplo e assets | 22 | — | Reconciliado no inventário (inclui `schemas/permissions.schema.json` e `docs/migration/*.md`) |

## 2. Função, Arquitetura e Superfície Pi

Extensão de controle de permissões determinístico no estilo OpenCode (regras em `config.json` / `config.local.json` por escopo global, projeto confiável e frontmatter por agente), com veredito tri-estado (`allow` / `ask` / `deny`) e quatro camadas compostas por regra mais restritiva: `path` (e direções `path_read`/`path_write`), `external_directory` (`_read`/`_write`), padrões por ferramenta (`read`/`write`/`edit`/`find`/`grep`/`ls`/`mcp`) e padrões `bash`.

- **Ferramentas registradas**: `0`
- **Comandos registrados (2)**: `/permission-system` (`src/index.ts:281-290`), `/permission-system:auto-approve` (`src/index.ts:291-294`), além da flag `--auto-approve` (`src/index.ts:160-164`).
- **Hooks Pi (`src/index.ts:423-440`)**: `session_start`, `resources_discover`, `session_shutdown`, `before_agent_start`, `input`, `tool_call`.
- **Destaques arquiteturais**:
  1. **Parser Bash via WASM (`web-tree-sitter` + `tree-sitter-bash`)**: corrige peculiaridades de heredocs/redirecionamentos na AST (`hoistHeredocTails`, `reattachRedirectArguments` em `src/access-intent/bash/parser.ts:87-107`) e classifica wrappers de indireção (`bash -c`, `eval`, `sudo`, `env`, `xargs`, `find -exec`, `fd -x/-X` em `src/access-intent/bash/wrapper-analysis.ts:56-69`).
  2. **Canonicalização de caminhos alinhada ao host**: `canonicalizePath` (`src/path/canonicalize-path.ts:15-37`) resolve symlinks e grafia real em disco (relevante em volumes case-insensitive como macOS APFS e Windows); `resolveNativeToolTarget` (`src/path/native-tool-target.ts:47-137`) replica normalização de espaços Unicode, prefixo `@`, `~`, `file://` e fallbacks NFD/aspas curvas.
  3. **Mascaramento de segredos ancorado em AST no log**: `redactCommandSecrets` (`src/logging/command-redaction.ts:67-127`) mascara atribuições de variáveis e headers sensíveis apenas em nós AST válidos, descendo recursivamente em `bash -c` até profundidade 4.
  4. **Fila de diálogos e forwarding de subagentes**: `AskDialogQueue` (`src/authority/ask-dialog-queue.ts:47-100`) serializa diálogos no slot único do Pi e `ForwardedRequestServer` encaminha `ask` de subagentes para o processo pai.
  5. **Não-objetivo explícito (`README.md:245-248`)**: não possui lista embutida de segredos nem sandbox de isolamento.

## 3. Trechos Técnicos Relevantes

### 3.1 Classificação de wrappers de indireção incluindo `fd`

```ts
// ~/source/pi-ext-ref-r2/01-gotgenes-pi-permission-system/pkg/package/src/access-intent/bash/wrapper-analysis.ts:56-69
export function classifyWrapperWords(
  words: readonly CommandWord[],
): WrapperKind | undefined {
  const commandName = wrapperName(words);
  if (commandName === undefined) return undefined;
  const args = words.slice(1).map((word) => word.text);
  if (commandName === "eval") return "opaque-payload";
  if (SHELL_WRAPPER_NAMES.has(commandName) && hasShortFlagC(args)) {
    return "opaque-payload";
  }
  if (INDIRECTION_WRAPPER_NAMES.has(commandName)) return "indirection";
  if (execFlagIndex(commandName, args) !== -1) return "indirection";
  return undefined;
}
```

Cobre explicitamente `find` e `fd` com flags de execução por resultado (`-exec`/`-x`/`-X`), evitando que `fd -x cat .env` ou `fd -x rm -rf {}` escape da inspeção do comando interno.

### 3.2 Canonicalização ancestral até o componente existente em disco

```ts
// ~/source/pi-ext-ref-r2/01-gotgenes-pi-permission-system/pkg/package/src/path/canonicalize-path.ts:21-35
  const { impl } = flavor;
  const root = impl.parse(absolutePath).root;
  const rest = absolutePath.slice(root.length);
  const parts = rest.split(impl.sep).filter(Boolean);
  for (let i = parts.length; i >= 0; i--) {
    const candidate = root + parts.slice(0, i).join(impl.sep);
    try {
      const real = flavor.realpath(candidate);
      const tail = parts.slice(i);
      return tail.length === 0 ? real : impl.join(real, ...tail);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "ENOTDIR") return absolutePath;
    }
  }
```

Resolve tanto symlinks quanto a capitalização real em disco via `realpathSync.native`, fechando evasões por variante de caixa (`.ENV`, `~/.SSH/id_rsa`) em sistemas de arquivos case-insensitive.

### 3.3 Fronteira fail-closed no hook `tool_call`

```ts
// ~/source/pi-ext-ref-r2/01-gotgenes-pi-permission-system/pkg/package/src/handlers/tool-call-boundary.ts:44-59
  return async (event, ctx) => {
    try {
      const outcome = await gate(event, ctx);
      audit.recordDecision(outcome.action);
      return outcome.action === "block"
        ? { block: true, reason: outcome.reason }
        : {};
    } catch (error) {
      recordGateError(reporter, audit, event, error);
      return { block: true, reason: formatGateErrorReason(error) };
    }
  };
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/src/index.ts`, padrão para extensões Pi), `0` low.
- **Lifecycle npm**: nenhum script `postinstall`/`preinstall`/`prepare`/`prepack`.
- **Spawns de processo**: apenas um fallback local de desenvolvimento em `src/path/node-modules-discovery.ts:38` (`spawnSync("npm", ["root", "-g"], { timeout: 5000 })`), acionado apenas quando não há ancestral `node_modules`.
- **Rede externa / credenciais / `eval`**: `0` chamadas HTTP/rede no runtime, `0` `eval`/`new Function`, `0` leitura de credenciais/cookies/keychain, `0` bypass de ToS/CAPTCHA.
- **Risco residual**: carrega dois módulos WASM em tempo de execução (`web-tree-sitter`, `tree-sitter-bash`) e soma 4 dependências diretas (`jsonc-parser`, `zod`, `web-tree-sitter`, `tree-sitter-bash`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo por turno: **0 tokens** em operação normal (0 ferramentas registradas; `before_agent_start` apenas filtra ferramentas/habilidades negadas via `setActiveTools` e `systemPromptOptions.skills`, reduzindo tokens quando há negações). O número `9.601` do inventário reflete textos de documentação/migração estáticos no tarball, não injeção por turno.
- **Latência**: warm-up assíncrono do parser WASM (`warmBashParser()` em `before_agent_start`); parsing por comando ~1–3 ms após aquecimento.
- **Manutenção**: base extensa (33.145 LOC em 177 arquivos) e 4 dependências diretas, incluindo binários WASM de tree-sitter. Portar o motor inteiro seria custo de manutenção desproporcional.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` (`package.json:44`, `LICENSE`).
- **Viabilidade**: totalmente permissiva para estudo e implementação clean-room no Nycode sem contaminação de licença.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@gotgenes/pi-permission-system@46.1.0` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Ponto de interceptação | Extensão Pi no hook `tool_call` (`src/index.ts:432-440`). | **Superior**: `gateToolCall` no core (`packages/coding-agent/src/core/permissions/gate.ts:86-123`) executa antes de qualquer extensão, fail-closed, com anti-TOCTOU de modo em `PR #464 (packages/coding-agent/src/core/permissions/gate.ts:96-112)`. |
| Proteção de segredos e Git destrutivo | Sem catálogo embutido de segredos (não-objetivo em `README.md:245`). | **Superior**: catálogo completo em `guard/rules/read.ts:10-20`, `PR #464 (guard/rules/{git,bash-secrets,interpreters}.ts)` e auditoria JSONL `0o600` com redação em `PR #464 (guard/audit-log.ts:37-161)`. |
| Serialização de diálogos `ask` | `AskDialogQueue` (`src/authority/ask-dialog-queue.ts:47-100`). | **Já coberto nativamente**: pilha de diálogos em `packages/coding-agent/src/modes/interactive/mode/extension-dialogs.ts:97-119`, com suporte a `timeout` (`L151,214`) e OSC 7501 (`L117`). |
| Normalização `file://` / `@` / `~` / espaços Unicode | `resolveNativeToolTarget` (`src/path/native-tool-target.ts:80-100`). | **Já coberto**: `asNycodeReadsIt` (`packages/coding-agent/src/extensions/_shared/rules/tool-target.ts:27-39`), usado por `claudePreCall` (`extensions/hooks/claude-tools.ts:38-41`). |
| Indireção Bash (`fd -x` / `fd -X` / `fdfind`) | **Cobre `find` e `fd`** (`src/access-intent/bash/wrapper-analysis.ts:50-68`). | **Gap real (main e PR #464)**: `checkIndirection` em `packages/coding-agent/src/core/permissions/guard/bash/rules.ts:107-126` analisa `find -exec/-execdir/-ok/-okdir`, `xargs`, `eval`, `bash -c`, mas **ignora `fd`/`fdfind` com `-x`/`--exec`/`-X`/`--exec-batch`**. |
| Evasão por caixa em FS case-insensitive (`.ENV`, `~/.SSH/`) | **Cobre**: `canonicalizePath` (`src/path/canonicalize-path.ts:15-37`) resolve grafia real em disco via `realpathSync.native`. | **Gap real (main e PR #464)**: `guard/rules/read.ts:19,53-74` usa regex case-sensitive (`READ_DENY_ENV_RE = /^\.env(\.[^\n]+)?\n?$/`) e comparação exata; `guard/py-path.ts:108-154` resolve symlinks sem `fs.realpathSync.native`, permitindo evasão por `.ENV` ou `~/.SSH/id_rsa` em macOS APFS / Windows. |

## 8. Veredito, Ação e Classe

- **Ação**: **MELHORAR existente** (não instalar o pacote nem adicionar `web-tree-sitter`/33k LOC; fechar em clean-room os 2 bypasses pontuais no guard nativo).
- **Classe**: **A** (`0` tokens/turno, fora de prompt/schema/loop, `0` dependências novas).
- **Justificativa objetiva**: A arquitetura de permissões do Nycode (`main` + PR #464) já supera `@gotgenes/pi-permission-system` em profundidade (gate pré-extensão, catálogo nativo de segredos/Git/interpretadores, zero dependências WASM e pilha nativa de diálogos). Contudo, o contraste direto revelou **2 brechas reais e fecháveis em ~40 LOC** sem dependência externa:
  1. Estender `checkIndirection` em `packages/coding-agent/src/core/permissions/guard/bash/rules.ts` para desempacotar `fd`/`fdfind` com `-x`/`--exec` e `-X`/`--exec-batch` (mesmo padrão de `find -exec`), bloqueando `fd -x cat .env` e `fd -x rm -rf {}`.
  2. Endurecer `packages/coding-agent/src/core/permissions/guard/rules/read.ts` e `packages/coding-agent/src/core/permissions/guard/py-path.ts` com `fs.realpathSync.native` (fallback ancestral) e correspondência case-insensitive para segredos (`.env`, `.ssh`, credenciais) em plataformas case-insensitive (`darwin`/`win32`).
