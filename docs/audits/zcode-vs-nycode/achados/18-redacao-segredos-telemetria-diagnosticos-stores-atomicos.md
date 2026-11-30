# Achado 18: Redacao de Segredos em Telemetria/Diagnosticos, Dreno HTTP e Escrita Atomica de Stores

- **Classe**: **A** (0 tokens extras no modelo; atua apenas em logs/telemetria, cofre de arquivos JSON em disco e camada HTTP cliente/dispatcher)
- **Prioridade**: **P1 (Alta dentro da Classe A)**

## Problema

Mesmo quando o fluxo do agente roda localmente com segurança, credenciais, cookies, URLs assinadas e caminhos pessoais vazam ou corrompem estado em seis fronteiras de infraestrutura do `nycode`:

1. `observeModelRequest` (`packages/ai/src/telemetry.ts:195`) envia `message.errorMessage` bruto (ate 500 chars) para atributos OTEL sem mascarar chaves, `Bearer` ou tokens em query strings;
2. `crash-log.ts:134-139` grava `error.message` e `stack` crus em `crashes.json`, e `bug-report.ts:203-272` inclui `diagnostics.json` (`assistant[].errorMessage` e `crashes`) e `session.jsonl` sem aplicar `redactJsonValue` sobre eles;
3. `McpServerConnection` (`extensions/mcp/runtime/runtime.ts:420-456`) concatena `sliceTail(transport.stderr)` cru em erro/estado de conexao — se a cauda cortar a metade da chave `FOO_TOKEN=...`, nem sequer sobra o nome da chave na primeira linha;
4. `withConfiguredAuth` (`core/provider-composer.ts:388`) interpola `Bearer ${auth.apiKey}` diretamente sem remover prefixo `"Bearer "` duplicado ou caracteres nao-ASCII colados acidentalmente (`Headers` explode com erro criptico de ByteString);
5. Falhas consecutivas HTTP 429/4xx com corpo grande clonado sem consumo integral da resposta original podem reter slots no pool Undici; e `http-dispatcher.ts` nao mescla CAs customizadas com `tls.rootCertificates`;
6. `settings-manager.ts:253`, `auth-storage.ts:77,108` e `mcp/config.ts:243` fazem `writeFileSync` in-place (sem rename atomico + modo `0o600` em `mcp/config.ts`), e JSON invalido em `settings-manager.ts` fica no disco gerando erro repetido sem quarentena `.corrupt-*`.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/telemetry/src/error-sanitizer.ts:46-145`, `packages/shared/src/feedbackPrivacy.ts:35-135`, `packages/shared/src/agent-crash-diagnostic/agentCrashDiagnostic.ts:60-95`, `apps/zcode-cli/packages/adapters/src/mcp/index.ts:2915-2969`, `packages/services/src/providers/api/apiKeyHeaders.ts:4-22`, `apps/zcode-cli/packages/adapters/src/model/model-execution.ts:545-561,615-635`, `packages/services/src/providers/api/nodeApiNetwork.ts:35-40` e `packages/services/src/setting/settingService.ts:73-163` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  - `sanitizeErrorMessage` (`error-sanitizer.ts:54-90`) trunca antes da regex (limite 4096 chars anti-ReDoS), limpa URLs/queries/Bearer/tokens/`sk-`/`gh_`/`AKIA`/`AIza`/e-mails/paths e usa `WeakSet` (`claimSanitizedTelemetryError`) para evitar registro duplicado na cadeia de `cause`.
  - `feedbackPrivacy.ts:35-129` e `agentCrashDiagnostic.ts:60-95` redigem tambem JSON embutido em strings de log, blocos PEM e segmentos de webhook/assinatura em path de URL, falhando fechado se `decodeURIComponent` quebrar.
  - `createBoundedTextBuffer` + `sanitizeMcpStdioStderr` (`mcp/index.ts:2915-2969`) descartam a primeira linha truncada (onde o prefixo da chave `TOKEN=` pode ter sido cortado) e removem sequencias VT antes de mascarar credenciais.
  - `normalizeApiKeyForHeader` (`apiKeyHeaders.ts:4-22`) limpa prefixo `"Bearer "` duplicado e extrai apenas ASCII visivel seguro para `Headers`.
  - `consumeBusinessErrorResponseBodyBestEffort` (`model-execution.ts:615-635`) drena o corpo original com timeout de seguranca apos erro nao-2xx, e `mergeHostApiCaCertificates` (`nodeApiNetwork.ts:35-40`) concatena `rootCertificates` + CA customizada para nao quebrar CAs publicas.
  - `quarantineCorruptSettingsFile` (`settingService.ts:73-163`) retenta leituras rapidas contra escrita concorrente e renomeia arquivos realmente corrompidos para `*.corrupt-<ts>`.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/adapters/src/mcp/index.ts:2931-2938
if (!truncated) return value;
const lineEnd = value.search(/[\r\n]/);
return lineEnd < 0 ? "" : value.slice(lineEnd + 1);
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- `packages/ai/src/telemetry.ts:192-197` envia `errorMessage` bruto para o span OTEL.
- `packages/coding-agent/src/core/crash-log.ts:124-144` e `core/bug-report.ts:185-275`: apenas `report.json` passa por redacao em `bug-report.ts`; `crashes.json`, `diagnostics.json` e `session.jsonl` saem sem mascaramento de URLs/tokens.
- `packages/coding-agent/src/extensions/mcp/runtime/runtime.ts:420-456`: `sliceTail` mantem stderr bruto sem descartar linha parcial nem limpar VT/credenciais.
- `core/provider-composer.ts:388`: interpola `Bearer ${auth.apiKey}` diretamente.
- `core/settings-manager.ts:232-260,388-402`, `core/auth-storage.ts:98-116` e `extensions/mcp/config.ts:230-244`: gravam via `writeFileSync` direto, `mcp/config.ts` sem `{ mode: 0o600 }`, e `settings-manager.ts` apenas guarda `globalSettingsLoadError` em memoria sem quarentenar arquivo corrompido.

## Diferenca concreta

- **Necessario**: extrair um sanitizador unico leve compartilhavel entre `packages/ai/src/telemetry.ts`, `crash-log.ts`, `bug-report.ts` (`diagnostics.json` e linhas `session.jsonl`) e `mcp/runtime.ts` (descartando primeira linha parcial apos tail cut), normalizar API key para ByteString em `provider-composer.ts`, e trocar gravacoes in-place em `settings-manager.ts`, `auth-storage.ts` e `mcp/config.ts` por `writeFile` atomico (`wx` + `0o600` + `renameSync`) com backup `.corrupt-*` em erro de parse persistente.
- **Separado em outro achado**: redacao e sanitizacao de mensagens retornadas *ao modelo* em hooks (`decisions.ts`) mudam texto visivel ao LLM e ficam no [Achado 25](25-headless-settle-hooks-recheck-blindagem-subagentes.md).

## Beneficio esperado

- Impede vazamento acidental de chaves API, tokens OAuth, URLs assinadas e caminhos locais em spans de telemetria, ZIPs de bug-report e logs MCP.
- Impede travamento por `Headers` nao-ASCII, esgotamento de pool HTTP em rajada de 429 com clone e corrupcao silenciosa de `settings.json`/`auth.json`/`mcp.json` durante crash ou escrita concorrente.

## Custo

- **Tokens/turno**: **0** (`o200k_base`).
- **Latencia**: <1 ms apenas nos caminhos de erro, persistencia ou exportacao de diagnostico.
- **Manutencao**: baixa-media (~150 linhas reutilizando o padrao `atomic-write.ts` ja existente).

## Riscos e armadilhas

- Em `bug-report.ts`, preservar contadores numericos de tokens/custo ao redigir strings JSON para nao inutilizar o diagnostico de suporte.
- Na quarentena `.corrupt-*` em `settings-manager.ts`, fazer 2-3 micro-retentativas rapidas antes de renomear (como `settingService.ts:136`) caso um leitor sem lock leia no exato instante da troca em sistemas sem atomicidade estrita, ou depender do `proper-lockfile` ja presente.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao limpa nativa no `nycode`.

## Proposta de desenho no nycode

- Criar modulo compartilhado de redacao em `packages/ai/src/utils/` (ou reusar/estender no `coding-agent`) para aplicar em `telemetry.ts:195`, `crash-log.ts:134-135`, `bug-report.ts:253-263` e `mcp/runtime/runtime.ts:421,454`.
- `packages/coding-agent/src/core/provider-composer.ts:386-389`: aplicar normalizacao ASCII + remocao de prefixo `"Bearer "` duplicado.
- `packages/coding-agent/src/core/{settings-manager,auth-storage}.ts` e `extensions/mcp/config.ts`: reutilizar escrita temporaria com `0o600` + `renameSync` + quarentena `.corrupt-*` para JSON irreparavel.

## Testes previstos

- `packages/ai/test/telemetry.test.ts`: erro com `Bearer sk-secret` e `?token=xyz` -> span recebe texto redigido.
- `packages/coding-agent/test/`: `bug-report` ZIP nunca contem Bearer/API keys em `diagnostics.json` nem `session.jsonl`; `mcp/runtime` descarta primeira linha truncada com chave parcial no `stderrTail`; `auth.json` e `mcp.json` gravados atomicamente com `0o600`.

## Plano de eval

- **Classe A — verificacao deterministica offline**: 100% validavel via Vitest unitario, sem impacto em modelo ou tokens.

## Criterios de aceite e rollback

- **Aceite**: cobertura unitaria de todas as regexes de redacao, `0o600` verificado em `stat`, zero falha em `Headers` com API key colada com espaco/texto nao-ASCII.
- **Rollback**: reverter cada arquivo pontualmente; formatos em disco (`settings.json`, `auth.json`, `mcp.json`) permanecem compativeis.
