# Ficha 05 — pi-cursor-sdk (0.5.48)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-cursor-sdk@0.5.48` (`fitchmultz/pi-cursor-sdk`, `head_oid: abc6738725`)
- **Autor / Licença**: Mitch Fultz / `MIT` (`package.json:5-6`, `LICENSE`)
- **Tarball / Integridade**: `sha256: 52d1d132ca139b45e0fe20787400f34f4e30f300e7403848c260037fee231ec0` (`tar_regular_files: 2682`, `extracted_files: 2682`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/05-pi-cursor-sdk/pkg/package/`
- **Categoria / Score R2**: `provedores-auth` / `61.3`
- **Manifesto Pi (`package.json:121-125`)**: `{"extensions": ["./dist/index.js"]}`; `dependencies` diretas: 6 (`@cursor/sdk@1.4.2`, `@hono/node-server@2.1.8`, `@modelcontextprotocol/hono@2.0.2`, `@modelcontextprotocol/server@2.3.1`, `hono@4.13.18`, `zod@4.6.6`), sendo 4 em `bundledDependencies`; **lifecycle script**: `"prepare": "node ./scripts/prepare.mjs"` (sinalizado `high` pelo `grego.py`).
- **Reconciliação de arquivos (2.682 arquivos regulares; 1.592 arquivos de código, 370.370 LOC no total incluindo `bundledDependencies` + `dist/`)**:

| Grupo | Arquivos | LOC / Obs | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Raiz, docs e scripts (`package.json`, `README.md`, `scripts/prepare.mjs`, `scripts/build.mjs`, `docs/*.md`, `LICENSE`, `CHANGELOG.md`) | 11 | — | **100% lido** (`package.json:1-143`, `scripts/prepare.mjs:1-103`, `README.md:1-132`) |
| Código-fonte próprio da extensão (`src/**/*.ts`) | 128 | 34.874 LOC | Entrypoint `src/index.ts:1-123` lido na íntegra; todos os 128 arquivos varridos para ferramentas, comandos, hosts externos, `child_process` e resolução de credenciais (`cursor-api-key.ts`, `cursor-provider-binding.ts`, `cursor-pi-tool-bridge.ts`) |
| Build compilado (`dist/`) e compartilhados (`shared/`) | 140 | Artefatos gerados de `src/` | Reconciliado 100% contra `src/` |
| Dependências embutidas (`node_modules/@modelcontextprotocol/*`, `node_modules/hono/*`, `node_modules/@hono/*`) | 2.403 | 1.797 + 577 + 29 arquivos | Reconciliado como `bundledDependencies` (`package.json:92-97`), não código autoral |

## 2. Função, Arquitetura e Superfície Pi

Extensão provedora para Pi que encapsula o SDK proprietário de agente da Cursor (`@cursor/sdk`, modo local ou Cursor Cloud), registrando um provedor `cursor` no Pi e subindo um servidor HTTP/MCP local (`hono` + `@modelcontextprotocol/server`) para expor ferramentas de extensões do Pi como `pi__*` ao agente interno da Cursor.

- **Ferramentas registradas (`src/cursor-native-tool-display-tools.ts:219`, `src/cursor-question-tool.ts:231`, `src/cursor-skill-tool.ts:176`)**: ferramentas de replay/exibição nativa do Cursor + ponte de `question` e `skill` (7 chamadas de registro detectadas entre `src/` e `dist/`).
- **Comandos registrados (11)**: `/cursor-abort`, `/cursor-refresh-models`, `/cursor-runtime`, `/cursor-cloud`, `/cursor-fast`, `/cursor-tools`, `/cursor-http`, `/cursor-local-resume-cleanup`, `/cursor-refresh-config`, `/cursor-mode`, `/cursor-usage`.
- **Hooks Pi (18 eventos no inventário)**: `session_start`, `session_shutdown`, `session_before_compact`, `session_compact`, `session_compact_failed`, `session_before_tree`, `session_tree`, `session_info_changed`, `before_agent_start`, `before_provider_headers`, `model_select`, `project_trust`, `turn_start`, `turn_end`, `message_end`, `tool_call`, `tool_result`.
- **Incompatibilidade arquitetural central**: diferentemente de um provedor de LLM sem estado, o agente da Cursor executa suas próprias ferramentas de arquivo, shell e MCP **fora** do loop de execução de ferramentas do host.

## 3. Trechos Técnicos Relevantes

### 3.1 Contorno explícito dos controles de ferramentas e hooks `tool_call` do host

```text
// ~/source/pi-ext-ref-r2/05-pi-cursor-sdk/pkg/package/README.md:61,81
Pi's --no-tools, --tools, and --exclude-tools do not disable Cursor tools or Cursor MCP servers.
...
Pi tool_call hooks cannot govern already-executed Cursor-native work; hiding replay or disabling the bridge is not enforcement.
```

### 3.2 Script de lifecycle `prepare` executando `npm install --include=dev` durante a instalação

```js
// ~/source/pi-ext-ref-r2/05-pi-cursor-sdk/pkg/package/scripts/prepare.mjs:81-98
async function main() {
  if (hasBuildDependencies()) {
    await runBuild();
    return;
  }
  await runNpm(["install", "--include=dev", "--ignore-scripts"]);
  try {
    await runBuild();
  } catch (buildError) {
    reportError(buildError);
    await pruneQuietly();
    process.exitCode = 1;
    return;
  }
  await pruneDevDependencies();
}
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `1` high (`npm-lifecycle-script`: `prepare` executa `node ./scripts/prepare.mjs`), `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/dist/index.js`), `0` low.
- **Avaliação do achado `high`**: `scripts/prepare.mjs:86-97` chama `npm install --include=dev --ignore-scripts` (com acesso à rede para baixar `typescript`, `playwright`, `node-pty`, etc. em instalações via fonte/git) e depois `npm prune --omit=dev`. Embora desative lifecycle scripts dos subpacotes, violaria a política estrita de instalação segura sem scripts de lifecycle do Nycode.
- **Contorno do gate de permissões (risco crítico)**: ao delegar execução de bash/edição/MCP ao agente interno de `@cursor/sdk`, as ações acontecem fora do `gateToolCall` do Nycode (`packages/coding-agent/src/core/permissions/gate.ts:86-123`).
- **Autenticação e ToS**: postura correta — exige explicitamente chave de API oficial (`CURSOR_API_KEY` ou `/login`, `src/cursor-api-key.ts:4-51`) e recusa reutilizar login/cookies do Cursor Desktop ou Agent CLI (`src/cursor-provider-errors.ts:6-13`). Hosts externos restritos a `api.cursor.com` e `cursor.com`.
- **Rede local e spawns**: sobe servidor HTTP/MCP local via `hono` + `@hono/node-server` e executa `execFileSync`/`spawnSync` em `src/cursor-cloud-local-state.ts:1` e `src/cursor-pi-tool-bridge.ts:1`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**: ~**1.064 tokens** estimados de superfície (ferramentas de ponte + replay + comandos), além de duplicação de contexto de sessão quando a reconexão local falha e o transcript é reenviado para o agente da Cursor.
- **Latência**: overhead de inicialização do agente local `@cursor/sdk`, ponte HTTP/MCP local (`hono`) e cold-start de servidores MCP da Cursor (documentado como >10s na primeira resposta em `README.md:118`).
- **Manutenção**: altíssima — 34.874 LOC próprios em 128 arquivos TS + 2.403 arquivos vendored em `bundledDependencies` + acoplamento estreito a versões específicas de `@cursor/sdk@1.4.2` e Node `>=24.22.3`.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` (`package.json:6`, `LICENSE`) para o wrapper; porém depende diretamente do pacote proprietário/SaaS `@cursor/sdk` (sujeito aos Termos de Serviço da Cursor e cobrança Max Mode / API Cursor).
- **Viabilidade**: inadequada para incorporação no core open-source do Nycode.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-cursor-sdk@0.5.48` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Modelo de provedor | Wrapper de agente proprietário (`@cursor/sdk`) com loop, shell e ferramentas próprios fora do host. | **Arquitetura limpa**: 30+ provedores stateless em `packages/ai/src/providers/` (`anthropic.ts`, `openai.ts`, `openai-codex.ts`, `google.ts`, `deepseek.ts`, `xai.ts`, `github-copilot.ts`, etc.), onde o Nycode mantém 100% do controle do loop e das ferramentas. |
| Aplicação do guard de permissões | **Contornado** para ferramentas nativas do Cursor (`README.md:61,81`). | **Integral e fail-closed**: `packages/coding-agent/src/core/permissions/gate.ts:86-123` + `PR #464` governam todas as chamadas antes de qualquer execução. |
| Ponte para CLI/agente externo | Específica para Cursor, 34,9k LOC + 2.403 arquivos vendored. | **Mais genérico e seguro**: `PR #464 (packages/coding-agent/src/modes/acp/)` (servidor ACP nativo `--mode acp`) e `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/)` (ponte defensiva sem bloat). |

## 8. Veredito, Ação e Classe

- **Ação**: **REJEITAR**
- **Classe**: **C**
- **Justificativa objetiva**: Wrapper de SaaS/agente proprietário (`@cursor/sdk`) que contorna diretamente o `gateToolCall` e os controles de ferramentas do host, carrega 2.682 arquivos (2.403 vendored em `bundledDependencies`), executa `npm install --include=dev` em `prepare` e exige 34,9k LOC de manutenção acoplada ao ciclo de quebra de um único fornecedor. O Nycode já cobre provedores diretos sem perda de controle em `packages/ai/src/providers/` e interoperabilidade de agente em `PR #464 (modes/acp + _shared/cli-bridge)`.
