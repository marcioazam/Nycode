# Achado 05 — Endurecimento MCP: Ordenacao por Slot, Supressao Fail-Closed, Redacao e Cache

- **Classificacao:** Classe A (robustez de infraestrutura MCP, cache hit, higiene de segredos e startup; 0 tokens/turno)
- **Acao:** MELHORAR existente (`packages/mcp/src/` e `packages/coding-agent/src/extensions/mcp/`)
- **Prioridade:** P1
- **Tamanho:** M
- **Extensoes de origem:** `pi-mcp-extension` (`1.16.8`, licenca `MIT`, [19-pi-mcp-extension.md](../fichas/19-pi-mcp-extension.md)), `pi-mcp-adapter` (`7.0.1`, licenca `MIT`, [02-pi-mcp-adapter.md](../fichas/02-pi-mcp-adapter.md)) e `pi-agent-browser-native` (`0.9.47`, licenca `MIT`, [17-pi-agent-browser-native.md](../fichas/17-pi-agent-browser-native.md))

## 1. Problema e Trace Concreto no nycode

A pilha MCP nativa do nycode (`packages/mcp/src/` + `packages/coding-agent/src/extensions/mcp/`) ja e superior em economia de contexto (`exposure: "codemode"` por padrao em `extensions/mcp/index.ts:136-138`, limite de `20 KiB` em `packages/mcp/src/output-limit.ts:9,28-77` e `idle-disconnect` em `extensions/mcp/runtime/runtime.ts:55-61,429-436`). Ainda assim, a auditoria encontrou cinco lacunas concretas:

1. **Invalidacao de prompt cache por ordem nao-deterministica de tools `direct`/`deferred`:** quando dois servidores MCP conectam em ordem assincrona diferente ou apos `/tree`, as declaracoes de tools MCP no payload outgoing mudam de posicao, quebrando o prefixo cacheavel e deslocando marcadores `cache_control`.
2. **Fallback silencioso para servidor global em override de projeto quebrado (`extensions/mcp/config.ts:108-138`):**
   - Trace concreto: `~/.nycode/agent/mcp.json` define o servidor global `prod-db`. O projeto define em `.nycode/mcp.json` um override `{ "prod-db": { "enabled": false, "typo": true } }` ou um objeto com schema invalido. Em `config.ts:113-118` e `123-126`, o erro entra em `errors`, o loop faz `continue`, e a entrada global `prod-db` permanece ativa em `state.servers` — o oposto de fail-closed.
3. **Risco de heranca de credenciais em override de URL:** ao mesclar ou atualizar definicoes onde `url` muda entre camadas (`config.ts:116,171-180`), credenciais (`headers`, `auth`, `oauth`) herdadas de uma origem anterior precisam ser descartadas explicitamente para evitar envio de token a outro host.
4. **Spills temporarios e logs sem redacao de segredos (`extensions/mcp/tools.ts:62-64,91-106`, `extensions/mcp/log.ts:26-60`):** `saveToTempFile()` grava texto completo > 20 KiB em `/tmp` via `writeOutputFile("nycode-mcp", ...)` e `McpServerLog.write()` grava `notifications/message` em `mcp.log` sem passar por strip ANSI nem redator delimiter-aware de tokens/cookies/chaves; tampouco ha validacao fail-closed de ancestralidade/dono do diretorio em `/tmp`.
5. **Startup sem cache persistente e credenciais OAuth em texto claro:** a cada nova sessao o runtime precisa reconectar servidores para descobrir schemas (sem cache indexado por `configHash`), e `~/.nycode/agent/mcp-auth.json` armazena tokens OAuth em JSON plaintext sem opcao de keyring do SO ou arquivo cifrado AES-256-GCM.

## 2. Como as Extensoes Pi Resolvem

- **`pi-mcp-extension@1.16.8`:**
  - `src/tool-order.ts:97-119`: ordena deterministicamente apenas os slots pertencentes a extensao MCP em `activeTools` e no payload outgoing (`before_provider_request`), ancorando `cache_control` na posicao original do slot em 4 formatos de provedor (Anthropic/OpenAI/Mistral, Bedrock, Google/Vertex, mensagens internas).
  - `src/config.ts:664-714`: isola erros por servidor e registra overrides de projeto invalidos em `suppressedServers`, suprimindo o servidor global correspondente (fail-closed).
  - `src/secret-redaction.ts:263-282` e `src/terminal-text.ts`: aplica strip de sequencias ANSI/C0/C1 antes da redacao delimiter-aware de segredos em logs e erros.
- **`pi-mcp-adapter@7.0.1`:**
  - `package/config.ts:1070-1134`: strip automatico de credenciais (`headers`, `bearerToken`, `auth`, `oauth`) sempre que uma camada de maior precedencia sobrescreve `url`.
  - `package/metadata-cache.ts` e `output-shape.ts`: cache persistente em disco indexado por `configHash` SHA-256 (sem segredos), armazenando catalogo de tools e formatos observados (tipos/chaves, nunca valores).
  - `package/mcp-auth.ts:378-466`: armazenamento opt-in cifrado AES-256-GCM (IV 12 bytes, AAD, chave por env/keyring) ou keyring do SO fail-closed.
- **`pi-agent-browser-native@0.9.47`:**
  - `dist/packaged/lib/results/snapshot.js:595` e `dist/extensions/agent-browser/index.js:14029-14050`: grava arquivos spill **ja redatados** e executa `validatePosixDirectory()` verificando `lstat`, ausencia de symlink, UID do dono, modo `0700` e ancestralidade confiavel em `/tmp`.

### Essencial vs. Descartado

- **Essencial (adotar em clean-room):** ordenacao deterministica de slots MCP preservando `cache_control`, supressao fail-closed de override de projeto invalido, strip de credenciais em override de URL, redacao delimiter-aware pos-strip ANSI antes de gravar spills/logs + validacao `/tmp`, cache persistente por `configHash` e camada opt-in cifrada (AES-256-GCM / keyring) para `mcp-auth.json`.
- **Descartado:** dependencias externas pesadas (`@modelcontextprotocol/sdk`, `recheck` beta, `smol-toml`), servidores HTTP de MCP Apps, execucao de shell `!cmd` por request HTTP (`ps axeww`), e auto-mutacao de `settings.json`.

## 3. Beneficio, Custo e Riscos

| Dimensao | Impacto estimado |
| :--- | :--- |
| Tokens por turno (`o200k_base`) | **0 tokens** adicionais (e melhoria real de prompt cache hit rate em sessoes com tools MCP `direct`/`deferred` e apos `/tree`) |
| Latencia no caminho critico | Reducao de startup (descoberta instantanea via `configHash` cache sem spawn/handshake quando config nao mudou); ordenacao e redacao < 0,5 ms |
| Manutencao / LOC | ~600-850 LOC distribuidos entre `packages/mcp/src/` e `packages/coding-agent/src/extensions/mcp/` (arquivos < 800 linhas) |
| Seguranca | Fecha fallback silencioso de override quebrado, evita vazamento de headers/auth entre hosts, remove segredos de spills/logs em `/tmp` e protege tokens OAuth em repouso |
| Licenca / atribuicao | Implementacao clean-room inspirada em `pi-mcp-extension@1.16.8` (`MIT`), `pi-mcp-adapter@7.0.1` (`MIT`) e `pi-agent-browser-native@0.9.47` (`MIT`); zero novas dependencias npm obrigatorias (AES-256-GCM usa `node:crypto`) |

Riscos operacionais: (1) cache de metadados desatualizado apos upgrade de servidor stdio/HTTP — mitigar incluindo `configHash` (sem valores de segredos) + TTL/revalidacao em background na primeira conexao; (2) corrupcao ou chave ausente no modo cifrado de `mcp-auth.json` — mitigar mantendo migracao opt-in fail-closed com mensagem clara de reautenticacao (`/mcp`).

## 4. Especificacao Tecnica (Arquivos, Contratos e Testes)

### Arquivos a alterar ou criar

- `packages/mcp/src/redaction.ts` — `stripAnsiControl(text)` e `redactSecrets(text)` (delimiter-aware para `Bearer`, `Basic`, `Cookie`, `Authorization`, chaves API/JWT/PEM e query params `token`/`key`/`secret`).
- `packages/mcp/src/tmp-guard.ts` — `validatePrivateTempDir(dirPath)` validando `lstat`, nao-symlink, UID dono, modo `0700` e ancestralidade confiavel antes de gravar spills.
- `packages/coding-agent/src/extensions/mcp/tool-order.ts` — `orderOwnedMcpToolSlots(definitions, isOwned)` preservando `cache_control` no indice original do slot em `activeTools` e `before_provider_request`.
- `packages/coding-agent/src/extensions/mcp/config.ts` — rastrear `suppressedServers: Set<string>` quando entrada de projeto falhar validacao/override (removendo o global de `state.servers`) e aplicar `stripCredentialsOnUrlOverride(base, next)` sempre que `url` mudar.
- `packages/coding-agent/src/extensions/mcp/tools.ts` e `log.ts` — aplicar `redactSecrets(stripAnsiControl(...))` antes de `saveToTempFile()` e `McpServerLog.write()`, usando diretorio validado por `validatePrivateTempDir()`.
- `packages/coding-agent/src/extensions/mcp/metadata-cache.ts` — cache persistente em `<agentDir>/mcp-cache.json` (`0600`, escrita atomica) indexado por `configHash` (SHA-256 dos campos estruturais sem valores de credenciais).
- `packages/coding-agent/src/extensions/mcp/oauth/store-crypto.ts` — envelope opcional `encrypted-v1` (AES-256-GCM com IV 12B + AAD vinculado ao caminho/servidor via `node:crypto`, ou adaptador opcional de keyring do SO), retrocompativel na leitura quando desativado.

### Contratos TypeScript (erasable TS, sem `any`, unioes tipadas por `kind`)

```ts
export interface McpMetadataCacheEntry {
  readonly configHash: string;
  readonly updatedAt: string;
  readonly tools: readonly {
    readonly name: string;
    readonly description?: string;
    readonly inputSchema: Record<string, unknown>;
  }[];
}

export type AuthStorePayload =
  | { readonly kind: "plaintext"; readonly entries: Record<string, unknown> }
  | {
      readonly kind: "aes-256-gcm";
      readonly ivBase64: string;
      readonly tagBase64: string;
      readonly ciphertextBase64: string;
    };

export type TempDirValidation =
  | { readonly kind: "ok"; readonly path: string }
  | { readonly kind: "rejected"; readonly reason: string };
```

### Testes

- `packages/mcp/test/redaction-and-tmp.test.ts` — strip ANSI antes de redacao (ex.: `\x1b[31mBearer\x1b[0m tok_123`), delimitadores de JSON/query/header, e rejeicao fail-closed de symlink/modo `0755`/UID divergente em `validatePrivateTempDir`.
- `packages/coding-agent/test/extensions/mcp-hardening.test.ts` — ordenacao deterministica de slots preservando `cache_control` em Anthropic/OpenAI/Google/Bedrock, supressao fail-closed de servidor global quando `.nycode/mcp.json` tem override invalido, strip de `headers`/`auth`/`oauth` em troca de `url`, hit/invalidacao do cache por `configHash` e round-trip + tamper rejection de AES-256-GCM em `mcp-auth.json`.

## 5. Plano de Eval, Aceite e Rollback

- **Por que e Classe A (invariante de modelo):** preserva exatamente as mesmas capacidades MCP para o LLM com 0 tokens extras, atuando apenas em determinismo de payload, fail-closed de configuracao, sanitizacao de disco e latencia de startup.
- **Verificacao deterministica:**
  1. `npm run check` limpo.
  2. Testes unitarios em `packages/mcp` e `packages/coding-agent`: `node "$(git rev-parse --show-toplevel)/node_modules/vitest/dist/cli.js" --run test/redaction-and-tmp.test.ts` e `test/extensions/mcp-*.test.ts`.
  3. `./test.sh` e `python3 bench/contract/speed.py`.
- **Criterios de aceite:**
  1. Reordenar a ordem de conexao de dois servidores MCP produz payload `before_provider_request` byte-a-byte identico com `cache_control` intacto no mesmo indice de slot.
  2. Override invalido em `.nycode/mcp.json` remove o servidor global correspondente (`suppressedServers`) em vez de usa-lo.
  3. Troca de `url` entre camadas limpa `headers`, `auth` e `oauth` herdados.
  4. Spills > 20 KiB e `mcp.log` nao contem tokens/cookies mesmo quando embrulhados em escapes ANSI; diretorio `/tmp` inseguro e rejeitado.
  5. `mcp-cache.json` acelera sessoes repetidas sem guardar valores de credenciais; modo cifrado de `mcp-auth.json` falha fechado em adulteracao de tag GCM.
- **Rollback (two-way door):** modulos isolados em `packages/mcp/src/` e `extensions/mcp/`; reverter o commit apaga apenas o uso do cache (`mcp-cache.json` e descartavel) e mantem leitura do formato JSON existente de `mcp-auth.json`.
