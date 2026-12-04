# 01b - coding-agent core: models, providers, auth, mcp (lane CORE-MOD)

Prefixo dos achados: `U01-MOD`. Regra do dono em vigor: apenas leitura e escrita de código e testes; nenhum teste, `tsc`, build, cobertura ou varredura de estrutura foi executado nesta lane.

## Inventário

### Código-fonte (`packages/coding-agent/src/core/{models,providers,auth,mcp}/**`)

| arquivo | linhas | lido | achados |
|---|---:|---|---|
| `src/core/auth/auth-guidance.ts` | 26 | sim | — |
| `src/core/auth/auth-storage.ts` | 745 | sim | `U01-MOD-001`, `U01-MOD-002`, `U01-MOD-004`, `U01-MOD-005` |
| `src/core/auth/credential-pin.ts` | 36 | sim | — |
| `src/core/auth/resolve-config-value.ts` | 293 | sim | `U01-MOD-006` |
| `src/core/auth/runtime-credentials.ts` | 72 | sim | — |
| `src/core/mcp/auth-crypto.ts` | 117 | sim | `U01-MOD-009` |
| `src/core/mcp/catalog-cache.ts` | 115 | sim | `U01-MOD-007` |
| `src/core/mcp/mcp-servers.ts` | 279 | sim | `U01-MOD-008` |
| `src/core/models/model-config.ts` | 220 | não | |
| `src/core/models/model-registry.ts` | 248 | não | |
| `src/core/models/model-resolver.ts` | 704 | não | |
| `src/core/models/model-runtime.ts` | 1183 | não | (> 800 linhas: concluir divisão) |
| `src/core/models/models-store.ts` | 166 | sim (parcial da execução anterior; verificar teste) | `U01-MOD-003` |
| `src/core/models/runtime/availability-tracker.ts` | 199 | sim | |
| `src/core/models/runtime/credential-operation-queue.ts` | 30 | sim | |
| `src/core/models/runtime/provider-slots.ts` | 68 | sim | |
| `src/core/models/runtime/virtual-model-registry.ts` | 40 | sim | |
| `src/core/models/thinking-levels.ts` | 12 | não | |
| `src/core/models/virtual-models.ts` | 238 | não | |
| `src/core/providers/client-identity.ts` | 16 | não | |
| `src/core/providers/nycode-ai-schemas.ts` | 40 | não | |
| `src/core/providers/preferred-providers.ts` | 27 | não | |
| `src/core/providers/provider-composer.ts` | 764 | não | |
| `src/core/providers/provider-matching.ts` | 11 | não | |
| `src/core/providers/radius/radius-mcp.ts` | 46 | não | |
| `src/core/providers/radius/radius.ts` | 16 | não | |
| `src/core/providers/remote-catalog-provider.ts` | 301 | não | |

### Testes (`packages/coding-agent/test/core/{models,providers,auth,mcp}/**`)

| arquivo | linhas | lido | achados |
|---|---:|---|---|
| `test/core/auth/auth-storage-first-write-race.test.ts` | 44 | sim | — |
| `test/core/auth/auth-storage-parse-failures.test.ts` | 49 | sim | — |
| `test/core/auth/auth-storage.test.ts` | 726 | sim | — |
| `test/core/auth/config-value-command-limits.test.ts` | 47 | sim | — |
| `test/core/auth/resolve-config-value.test.ts` | 132 | sim | — |
| `test/core/auth/runtime-credentials.test.ts` | 122 | sim | `U01-MOD-006` |
| `test/core/mcp/mcp-core.test.ts` | 136 | sim (novo) | — |
| `test/core/models/default-network-traffic.test.ts` | 61 | não | |
| `test/core/models/model-catalog-protocol.test.ts` | 150 | não | |
| `test/core/models/model-registry/api-key-resolution.test.ts` | 625 | não | |
| `test/core/models/model-registry/base-url-and-merge.test.ts` | 634 | não | |
| `test/core/models/model-registry/dynamic-providers.test.ts` | 424 | não | |
| `test/core/models/model-registry/model-overrides.test.ts` | 466 | não | |
| `test/core/models/model-registry/model-registry-test-support.ts` | 102 | não | |
| `test/core/models/model-resolver/default-model-selection.test.ts` | 220 | não | |
| `test/core/models/model-resolver/model-resolver-test-support.ts` | 297 | não | |
| `test/core/models/model-resolver/references-and-cli-models.test.ts` | 375 | não | |
| `test/core/models/model-runtime/auth-options.test.ts` | 329 | não | |
| `test/core/models/model-runtime/classifiers.test.ts` | 122 | não | |
| `test/core/models/model-runtime/cloudflare-compat.test.ts` | 90 | não | |
| `test/core/models/model-runtime/credential-sync.test.ts` | 375 | não | |
| `test/core/models/model-runtime/extension-provider-lifecycle.test.ts` | 376 | não | |
| `test/core/models/model-runtime/images.test.ts` | 324 | não | |
| `test/core/models/model-runtime/offline.test.ts` | 73 | não | |
| `test/core/models/models-example.test.ts` | 54 | não | |
| `test/core/models/models-store.test.ts` | 160 | não | |
| `test/core/models/virtual-models.test.ts` | 447 | não | |
| `test/core/providers/preferred-providers.test.ts` | 35 | não | |
| `test/core/providers/provider-matching.test.ts` | 35 | não | |
| `test/core/providers/radius/radius.test.ts` | 188 | não | |
| `test/core/providers/remote-catalog-provider.test.ts` | 455 | não | |

## Diário

- Início (execução anterior): relatório criado; corrigidos `U01-MOD-001` e `U01-MOD-002` em `src/core/auth/auth-storage.ts` com testes `auth-storage-parse-failures.test.ts` e `auth-storage-first-write-race.test.ts`; corrigido `U01-MOD-003` em `src/core/models/models-store.ts`; extraídos 4 colaboradores em `src/core/models/runtime/` (`availability-tracker.ts`, `credential-operation-queue.ts`, `provider-slots.ts`, `virtual-model-registry.ts`), ainda não conectados em `model-runtime.ts`.
- 2026-12-03 12:03: retomada da lane; estado reconstruído de `git status` e `git diff`.
- 2026-12-03 12:15: concluída leitura e revisão completa de `src/core/auth/**` (5 arquivos) e `test/core/auth/**` (6 arquivos). Corrigidos `U01-MOD-004`, `U01-MOD-005` e `U01-MOD-006`.
- 2026-12-03 12:22: concluída leitura e revisão completa de `src/core/mcp/**` (3 arquivos) e criado `test/core/mcp/mcp-core.test.ts` (não havia testes em `test/core/mcp`). Corrigidos `U01-MOD-007` (validação de `inputSchema` não-nulo/não-array, `updatedAt`/`instructions`, chaves de protótipo e segredos string em `catalog-cache.ts`), `U01-MOD-008` (lookup de `Object.prototype` em `getMcpToolExposure`/`resolveExposureAlias` para nomes de ferramentas de servidores MCP não confiáveis, `auth` em stdio / `auth.provider` em branco, remoção de cast em `orderMcpSlots` e clone defensivo em `McpServerRegistry`) e `U01-MOD-009` (validação de IV canônico de 12 bytes dentro do `try/catch` em `openAuthStore`). Próximo passo: `src/core/providers/**` e `test/core/providers/**`.

## Achados

| id | severidade | arquivo:linha | evidência | correção | status |
|---|---|---|---|---|---|
| `U01-MOD-001` | high | `src/core/auth/auth-storage.ts:38-49,329,459` | `JSON.parse` em `ReadOnlyAuthStorage.load()` e `AuthStorage.parseStorageData()` propagava `SyntaxError.message` do V8, que cita trecho bruto do `auth.json` ao redor do token inválido (podendo vazar chaves de API ou tokens OAuth em erros/logs), e `parseStorageData` aceitava arrays/primitivos no topo. | `parseAuthObject` captura `SyntaxError` e lança `"Failed to read auth.json: not valid JSON"` sem citar o conteúdo, além de rejeitar topo não-objeto (`"Invalid auth.json: expected an object"`). | corrigido |
| `U01-MOD-002` | high | `src/core/auth/auth-storage.ts:136-145` | `FileAuthStorageBackend.ensureFileExists()` checava `existsSync` e gravava `"{}"` sem `flag: "wx"`; se outro processo criasse `auth.json` com credenciais nesse intervalo, `writeFileSync` truncava e apagava as credenciais antes de adquirir o lock. | Escrita exclusiva `{ flag: "wx", mode: AUTH_FILE_MODE }`, ignorando `EEXIST`. | corrigido |
| `U01-MOD-003` | medium | `src/core/models/models-store.ts:68-75` | `FileModelsStore.parse()` não tratava falha de `JSON.parse`: um `models-store.json` corrompido fazia falhar toda leitura e também `write()`/`delete()` (que chamam `parse` sob lock), impedindo auto-reparo do cache. | `try/catch` em `parse()` retorna `{}` para que leituras degradem a cache vazio e a próxima escrita substitua o arquivo corrompido (adicionar teste em `models-store.test.ts`). | corrigido |
| `U01-MOD-004` | high | `src/core/auth/auth-storage.ts:540-625` | `selectPoolAccount` e `rotateOnQuotaError` gravavam o pin da conta selecionada apenas em `sessionPins` quando `activeSessionId` estava definido; no estado padrão (`activeSessionId === undefined`, ex.: modo print, SDK ou antes de `setSessionAffinity`), `setSessionPinHash` era no-op, fazendo `read()` perder a afinidade após expirar o cooldown da conta 0 e `rotateOnQuotaError` colocar novamente a conta 0 em cooldown em vez de rotacionar da conta 1 para a conta 2 num pool de 3 contas. | Mapa `defaultPins` usado por `getActivePinHash`/`setActivePinHash` quando `activeSessionId` é `undefined`, mantendo `getSessionPinHash` restrito a sessões explícitas. | corrigido |
| `U01-MOD-005` | medium | `src/core/auth/auth-storage.ts:74-110,330-355,630-725` | `AuthStorage` e `readStoredCredential` assumiam que qualquer entrada em `auth.json` era `Credential` ou `{ type: "pool", accounts: [...] }` válido (`entry.accounts[0]` lançava `TypeError` com `accounts: null` e `read`/`list` devolviam strings ou `type: undefined`); além disso, `AuthStorage.read` devolvia referência direta ao cache para OAuth e `{ ...credential, key: resolveConfigValue(...) }` violava `exactOptionalPropertyTypes` deixando `"key": undefined` quando `$ENV` não resolvia. | Validação unificada `asStoredAuthEntry` (preservando chaves brutas não relacionadas em escritas), `resolveStoredCredential` com `structuredClone` e `delete cloned.key` quando `undefined`. | corrigido |
| `U01-MOD-006` | low | `src/core/auth/resolve-config-value.ts:6,22,67` e `test/core/auth/runtime-credentials.test.ts:35-80` | Import `"child_process"` sem protocolo `node:`; indexação `parts[parts.length - 1]` / `match[0]` sob `noUncheckedIndexedAccess`; casts `as AbortSignal` e `!` desnecessários em `runtime-credentials.test.ts`. | Trocado por `"node:child_process"`, `parts.at(-1)` e `?. [0]`; tipado `Array<AbortSignal \| undefined>` e `respond?.()` no teste. | corrigido |
| `U01-MOD-007` | medium | `src/core/mcp/catalog-cache.ts:28-38,75-92` | `isTool` aceitava `inputSchema: null`, `inputSchema: []` e `name: ""`; `validEntries` não validava `updatedAt` nem `instructions` (aceitando números/objetos) e `readCachedCatalog` indexava `servers[entry.name]` sem `Object.hasOwn`; `configHash` não redigia valores escalares de chaves em `SECRET_KEYS` (`bearerToken`). | Validação estrita de objeto plano em `inputSchema`, `name.length > 0`, `updatedAt: string`, `instructions?: string`, `Object.create(null)` + `Object.hasOwn` e redação uniforme de `SECRET_KEYS` em `configHash`. | corrigido |
| `U01-MOD-008` | high | `src/core/mcp/mcp-servers.ts:60,152,175-178,205-228,245-260` | `getMcpToolExposure` fazia `overrides[toolName]` direto sobre nome de ferramenta vindo de servidor MCP não confiável: uma ferramenta chamada `"constructor"` ou `"toString"` retornava função de `Object.prototype` em vez de `McpExposure`; `resolveExposureAlias` sofria do mesmo lookup em `MCP_EXPOSURE_ALIASES`; `validateMcpServerConfig` aceitava `auth.provider` só com espaços e ignorava silenciosamente `auth` em servidor `stdio`; `McpServerRegistry.register`/`get` não clonavam `config`. | `Object.hasOwn` em `getMcpToolExposure` e `resolveExposureAlias`; rejeição de `auth.provider` vazio após `trim()` e de `auth` fora de HTTP; `mcp[next++] ?? name` sem cast; `structuredClone` em `register` e `get`. | corrigido |
| `U01-MOD-009` | medium | `src/core/mcp/auth-crypto.ts:81-98` | `createDecipheriv` rodava fora do `try/catch` e sem validar tamanho do IV (`IV_BYTES = 12`): um envelope adulterado com `ivBase64: ""` lançava `RangeError [ERR_CRYPTO_INVALID_IV]` cru do OpenSSL e IVs de outro tamanho passavam ao modo GHASH não canônico. | Decodificação do IV e checagem `iv.length !== IV_BYTES \|\| tag.length !== GCM_TAG_BYTES` movidas para dentro do `try/catch`, falhando fechado com a mensagem uniforme de decriptação. | corrigido |

## TDD

| id | arquivo de teste | nome do teste | falha esperada sem a correção |
|---|---|---|---|
| `U01-MOD-001` | `test/core/auth/auth-storage-parse-failures.test.ts` | `read-only storage reports invalid JSON without quoting the file` / `writable storage reports invalid JSON without quoting the file and leaves it unchanged` / `rejects %s as a top-level value` | `expect((error as Error).message).not.toContain("sk-secret")` falha com `SyntaxError` do V8 contendo `sk-secret`, e valores de topo como `[]`/`null` não rejeitam com `"Invalid auth.json: expected an object"`. |
| `U01-MOD-002` | `test/core/auth/auth-storage-first-write-race.test.ts` | `a file another process created after the existence check keeps its credentials` | `expect(seen).toBe(stored)` falha com `'{}'` porque `ensureFileExists` sobrescreve o arquivo recém-criado. |
| `U01-MOD-004` | `test/core/auth/auth-storage.test.ts` | `rotates across a 3-account pool without session affinity and keeps the rotated account sticky` | `expect(await storage.read("anthropic")).toMatchObject({ key: "sk-1" })` falha retornando `key: "sk-0"` (e a segunda rotação falha retornando `key: "sk-1"` em vez de `key: "sk-2"`). |
| `U01-MOD-005` | `test/core/auth/auth-storage.test.ts` | `ignores malformed provider entries on read/list/rotation while keeping valid siblings usable` / `omits unresolved key references and returns cloned credentials so caller edits do not mutate cache` | `storage.read("brokenString")` devolve `"raw-secret"`, `storage.read("brokenPool")` lança `TypeError`, `"key" in unresolved` é `true` e a mutação de `oauth.access` corrompe a leitura seguinte. |
| `U01-MOD-007` | `test/core/mcp/mcp-core.test.ts` | `rejects cached tools with null/array inputSchema, empty names, or non-string metadata` | `expect(readCachedCatalog(file, serverEntry)).toBeUndefined()` falha retornando a entrada inválida com `inputSchema: null`. |
| `U01-MOD-008` | `test/core/mcp/mcp-core.test.ts` | `getMcpToolExposure ignores Object.prototype keys for untrusted server tool names` / `validateMcpServerConfig rejects prototype exposure names, blank auth.provider, and auth on stdio` | `expect(getMcpToolExposure(config, "constructor")).toBe("codemode")` falha retornando `[Function: Object]`; `auth: { provider: "   " }` e `auth` em `stdio` passam sem erro. |
| `U01-MOD-009` | `test/core/mcp/mcp-core.test.ts` | `fails closed with uniform decryption error when IV length is empty or non-canonical` | `openAuthStore(emptyIv, ...)` lança `Invalid initialization vector` em vez de `/mcp-auth\.json could not be decrypted/`, e `shortIv` falha por tag em vez de recusar IV de 4 bytes. |

## Estrutura

Antes: `src/core/models/model-runtime.ts` com 1183 linhas (> 800). Demais arquivos de código <= 800; diretórios <= 7 arquivos diretos (atenção: `src/core/models/` tem 7 arquivos `.ts` diretos; `test/core/auth/` passou a 6 arquivos `.ts` diretos).

## Mapa de renomeações

(nenhum até o momento)

## Tipagem estrita

Não executada (regra do dono). Revisão manual sob ADR-0023 em andamento.

## Testes

Não executados (regra do dono). Base registrada em `progresso.md`.

## Achados herdados

(a revalidar na leitura de `model-runtime.ts` e `remote-catalog-provider.ts`: `S01B1-003`, `S01F-002`, `S01F-003`)

## Ripples fora do escopo

(nenhum ainda)

## Candidatos a teste de propriedade

(pendente)

## O que não foi feito e por quê

(em andamento)
