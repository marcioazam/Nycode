# Achado 26: Concorrencia AIMD, Fail-Fast `ProviderStop`, Strict Schema Folding e Protecao `other_provider`

- **Classe**: **B** (altera schemas de tool no provedor, resolucao de modelo em `subagent`/`model-resolver`, reparo estruturado e politica de paralelismo/parada em `codemode`; exige eval)
- **Prioridade**: **P3 (Media — alto ganho sob rajadas 429, schemas com restricoes e roteamento multi-provider)**

## Problema

Quatro arestas de orquestracao, schemas e selecao de modelos operam com heuristica fixa ou silenciosa no `nycode`:

1. **Concorrencia estatica vs rajadas 429**: `packages/durable/src/codemode/models.ts:37` fixa `MAX_CONCURRENT_MODEL_CALLS = 4` e `extensions/subagent/core/concurrency.ts:6` fixa `MAX_PARALLEL_TASKS = 8`. Sob rate limit (HTTP 429), novas chamadas paralelas continuam entrando na janela fixa, e erros deterministicos de autenticacao ou modelo nao encontrado rejeitam individualmente Promises que um `try/catch` em script `codemode` pode engolir em silencio.
2. **Rejection silenciosa em Strict Tool Schema**: `makeStrictJsonSchema` (`packages/ai/src/api/constrained-sampling.ts:56-135`) lanca `UnsupportedStrictJsonSchemaError` e faz fallback total para modo *nao-estrito* sempre que o schema contem keywords como `minimum`, `maximum`, `minLength`, `pattern`, `default` ou formatos fora do subconjunto estrito — perdendo garantia gramatical da estrutura JSON para o restante da tool.
3. **Resolvimento silencioso entre providers diferentes (`other_provider`)**: `resolveModelReference` (`core/model-resolver.ts:143-170,229-235`) permite que uma referencia sem prefixo de provider caia silenciosamente em *outro* provider que esteja autenticavel quando o provider atual nao tem aquele modelo ou esta indisponivel, trocando silenciosamente a fatura/endpoint do subagente sem erro claro.
4. **Visibilidade progressiva e reparo de string JSON em `submit_result`**: scripts longos no `codemode` retem logs ate o fim ou crash sem canal progressivo deduplicado por replay, e tool args serializados em string (`"{\"a\":1}"`) por modelos menores nem sempre recebem normalizacao segura separada por violacoes pos-parse.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/dynamic-workflow/src/engine/concurrency.ts:66-145`, `apps/zcode-cli/packages/adapters/src/model/strict-tool-schema.ts:31-125` e `apps/zcode-cli/packages/core/src/tool/handlers/model-reference.ts:66-105` (alem dos mecanismos de `ProviderStop` e `report()` verificados em `dynamic-workflow-runtime/tests/{provider-stop,e2e}.test.ts`) (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. **`ConcurrencyController` AIMD por `(provider, model)`** (`concurrency.ts:66-145`): usa janela inicial `D`, reducao multiplicativa amortecida por `epoch` (`0.75x` no maximo 1 vez por rajada 429), congelamento global por `cooldownUntil` respeitando `Retry-After`, aumento aditivo (`+1` apos `K` sucessos do mesmo epoch com espera em fila), memoria `lastGood`/`lastBad` e reset ocioso apos 5 min.
  2. **`ProviderStop` nao-capturavel e `report()`**: erros deterministicos (`auth_failed`/`model_unavailable`) interrompem imediatamente o run/fan-out inteiro (impedindo `try/catch` do script de esconder falha de credencial) e `report()` transmite resultados intermediarios deduplicados em replay.
  3. **`FOLDED_KEYWORDS` em `toStrictToolSchema`** (`strict-tool-schema.ts:31-125`): antes de desistir do strict mode, dobra restricoes (`minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `default`, `format` extras) dentro da string `description` do campo mantendo a estruturacao gramatical `strict: true` ativa para os campos/tipos, restringindo strict aos endpoints diretos `claude-*` suportados.
  4. **Guarda `other_provider`** (`model-reference.ts:78-90`): se o usuario especificou nome sem prefixo (`!qualified`) e existe entrada `current`, restringe a busca ao provider atual da sessao e retorna erro explicito `other_provider` caso o modelo exista apenas em outro provider (ou `disabled` se estiver desabilitado no atual), nunca trocando silenciosamente de cobranca.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/adapters/src/model/strict-tool-schema.ts:31-43
const FOLDED_KEYWORDS: Record<string, (value: unknown) => string> = {
  minimum: (v) => `minimum ${String(v)}`,
  maximum: (v) => `maximum ${String(v)}`,
  ...
  pattern: (v) => `must match /${String(v)}/`,
  default: (v) => `default ${JSON.stringify(v)}`,
};
```

## Como o Nycode faz hoje (`~/source/nycode-audit-zcode`)

- `packages/durable/src/codemode/models.ts:37` e `extensions/subagent/core/concurrency.ts:6-26`: usam caps estaticos `MAX_CONCURRENT_MODEL_CALLS = 4` e `MAX_PARALLEL_TASKS = 8`.
- `packages/ai/src/api/constrained-sampling.ts:56-135`: lanca `UnsupportedStrictJsonSchemaError` assim que encontra qualquer palavra-chave em `UNSUPPORTED_STRICT_SCHEMA_KEYS`, desligando `strict` inteiro na tool (`prefersJsonSchemaStrictSampling`).
- `packages/coding-agent/src/core/model-resolver.ts:143-170`: `resolveModelReference` aceita `request.provider` opcional; sem ele (`subagent` ou patterns sem prefixo), resolve globalmente em todo o `pool` priorizando providers `usable`.

## Diferenca concreta

- **Necessario testar em eval**:
  1. Em `constrained-sampling.ts`: adicionar opcao de dobrar keywords numericas/string/`default` suportadas semanticamente em `description` (com fallback ainda ativo caso reste `$ref`/`Record<string, T>`), preservando `strict: true` para mais tools.
  2. Em `subagent` / `model-resolver.ts`: distinguir explicitamente lookup estrito do provider atual (`--model` explicitado sem prefixo em invocacao de subagent/API) vs resolucao livre na CLI interativa, evitando troca silenciosa para provider externo em aliases ambiguos.
  3. Avaliar controlador AIMD compartilhado + fail-fast global de erro deterministico `auth_failed` para fan-outs paralelos em `subagent` e `durable/codemode`.

## Beneficio esperado

- Reduz erros `HTTP 429` em cascata nos fan-outs paralelos e reduz falhas de formato JSON em tools cujos schemas apenas tinham `minLength`/`default`/`minimum`.
- Evita cobrancas surpresas em outro provider quando um subagente pede modelo curto indisponivel ou desabilitado no provider ativo.

## Custo

- **Tokens/turno**: **0 a +5 tokens** por campo em schema que tiver restricao dobrada na `description` (ex.: `"(minimum 1)"`, apenas nas tools carregadas); **0** no system prompt bare. **0 tokens** para AIMD e `other_provider`.
- **Latencia**: reduz backoff acumulado em rajadas 429; falha mais rapido em erros deterministicos de auth.
- **Manutencao**: media (~120 linhas no controlador AIMD; ~45 linhas no fold de schema + `model-resolver`).

## Riscos e armadilhas

- Alterar `description` em runtime via `FOLDED_KEYWORDS` **altera bytes enviados em `tools[]`**, portanto precisa ser deterministico e aplicado na construcao fixa da tool para jamais quebrar prompt cache entre turnos (`Achado 02`).
- Bloquear lookup cross-provider sem `other_provider` pode quebrar fluxos legados do `nycode` onde o usuario escreve `--model gpt-5` estando em sessao Anthropic e espera troca automatica na CLI: aplicar guarda principalmente em contexto programatico/subagente onde `provider` deve ser explicito (`provider/id`), mantendo conveniencia opcional no CLI raiz.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao nativa no `nycode`.

## Proposta de desenho no Nycode

- `packages/ai/src/api/constrained-sampling.ts:56-135`: dobrar `UNSUPPORTED_STRICT_SCHEMA_KEYS` elegiveis (`minimum`, `maximum`, `minLength`, `maxLength`, `pattern`, `default`) para `description` antes da checagem de strict mode em um passe deterministico.
- `packages/coding-agent/src/core/model-resolver.ts:143-170`: flag opcional `preferProviderOrError` para subagentes/chamadas de programa avisarem `other_provider` em vez de trocar silenciosamente de provedor.
- `packages/coding-agent/src/extensions/subagent/core/concurrency.ts` e `packages/durable/src/codemode/models.ts`: substituir ou envolver o semaforo estatico por controlador AIMD por chave `provider/model` com propagacao imediata de erro fatal de autenticacao.

## Testes previstos

- `packages/ai/test/`: tool schema com `minimum: 1` e `default: false` sobrevive ao `makeStrictJsonSchema` mantendo `strict: true` e cache estavel byte-a-byte entre chamadas.
- `packages/coding-agent/test/`: simulacao AIMD recebendo rajada de 4 `HTTP 429` no mesmo epoch cai apenas 1x (`0.75x`) e volta a subir apos `K` sucessos; resolucao `other_provider` em subagente recusa troca implicita sem prefixo.

## Plano de eval (`packages/evals` / `bench/`)

- **Baseline vs Candidato**: executar suite `codemode` e `multi` com provider simulado/rate-limited e validar zero regressao de schema cache (`assertPromptPrefixAppendOnly` do [Achado 02](02-harness-continuidade-prefixo-prompt-cache.md)), comparando taxa de erro de parse JSON em tool calls e tempo total em fan-out. Nao re-rodar referencia vanilla (`docs/bench/RUNBOOK.md`).

## Criterios de aceite e rollback

- **Aceite**: cache de `tools[]` 100% estavel byte-a-byte, queda em erros de argumentos fora do range, zero colapso para concorrência `1` por rajada única de 429.
- **Rollback**: reverter fold em `constrained-sampling.ts`, restaurar limites estaticos e flag em `model-resolver.ts`.
