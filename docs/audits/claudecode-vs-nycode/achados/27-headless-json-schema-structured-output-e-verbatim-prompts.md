# Achado 27 — Headless `--json-schema` com Validação/Retry, `--output-format json`, Eventos de Subagente/Hooks e `verbatimPrompts`

## 1. Metadados

- **Classe:** B (adiciona modo estruturado com retry de turno no loop headless, altera formatos de saída/streaming JSON e bloqueia expansão `@path`/`/cmd` sob `verbatimPrompts`; exige eval pareada de conformidade de schema e anti-injeção)
- **Prioridade:** P1
- **Tamanho:** M
- **Onda / PR proposto:** Onda 3 — PR 3.3 (em conjunto com [Achado 26](26-skills-tool-frontmatter-e-nested-agents-md.md)) ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** PR 0.3 ([Achado 05](05-exit-code-json-e-headless-noninteractive-guards.md))
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), Agent SDK TS `v0.3.332`, Agent SDK Python `v0.2.189`, docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

- **`--json-schema <schema>` com validação e retry limitado (`cli-help/root.txt:126`, `https://code.claude.com/docs/en/headless`, `settings-schema.json` env `MAX_STRUCTURED_OUTPUT_RETRIES`, Python SDK `types.py:2498`):**
  - Em modo não-interativo (`-p`), aceita um JSON Schema inline ou via arquivo, orienta/restringe o modelo a produzir a resposta estruturada e valida a saída contra o schema. Em caso de violação, reenvia feedback de erro ao modelo até `MAX_STRUCTURED_OUTPUT_RETRIES` tentativas antes de falhar com `subtype: "error_max_structured_output_retries"` e exit code não-zero.
- **`--output-format <text|json|stream-json>` (`cli-help/root.txt:145`, `headless.md`):**
  - Separa explicitamente `stream-json` (JSONL de eventos em tempo real) de **`json`** (um único objeto JSON final em stdout contendo `result`, **`structured_output`**, `session_id`, `usage`, `total_cost_usd`, `num_turns`, `is_error`, `terminal_reason`).
- **Observabilidade estruturada no stream JSON (`cli-help/root.txt:106,116`, Python SDK `types.py:2468-2470`):**
  - `--forward-subagent-text`: encaminha blocos de texto e thinking produzidos por subagentes (em qualquer profundidade) no stream principal carimbados com `parent_tool_use_id`.
  - `--include-hook-events`: emite eventos de ciclo de vida de hooks (`hook_started`, `hook_progress`, `hook_response`) no stream JSON.
- **`verbatimPrompts` / `client_composed: true` (TS SDK `0.3.280`, Python SDK `0.2.158`, `types.py:2472`):**
  - Marca prompts enviados por integrações/automação com `client_composed: true` (ou opção `verbatimPrompts: true`), desabilitando expansão de `@path` (que vazaria arquivos locais) e dispatch de `/comando` quando o texto do prompt contém conteúdo não confiável (ex.: corpo de issue, PR, webhook ou ticket de usuário).

---

## 3. Como o `nycode` faz

- **Sem `--json-schema` e sem `--output-format json` consolidado (`packages/coding-agent/src/cli/args.ts:101,331`, `modes/print-mode.ts:19-28,85-168`):**
  - O `nycode` oferece apenas `--mode <text|json|rpc>`, onde `--mode json` emite stream JSONL linha a linha (equivalente a `stream-json`). Não existe modo single-JSON final com `structured_output`, nem flag `--json-schema <schema>`, nem loop de validação/retry `MAX_STRUCTURED_OUTPUT_RETRIES`.
  - **Ativo pronto no monorepo:** `packages/schema/src/index.ts:1-36` (`compile()`, `Validator`, `CoercingValidator`) já implementa **validação JSON Schema Draft 2020-12 e Draft-07 sem `eval`** (compilando schemas em closures puras)! Porém `packages/coding-agent` ainda não o utiliza para saída estruturada headless.
- **Sem encaminhamento de texto de subagentes nem eventos de hook no stream JSON (`packages/coding-agent/src/modes/json-event.ts:1-61`):**
  - `toJsonEvent` emite apenas eventos diretos da `AgentSession` principal. Eventos de hooks (`extensions/hooks/`) e deltas de texto/thinking dos subprocessos de `extensions/subagent/` não chegam ao stream JSON do pai.
- **Expansão automática de `@file` e `/comando` sem modo verbatim (`packages/coding-agent/src/core/agent-session.ts:2220-2285`, `main.ts`, `modes/rpc/rpc-mode.ts`):**
  - `AgentSession.prompt()` assume `expandPromptTemplates = options?.expandPromptTemplates ?? true` (`:2225,2261`) e despacha comandos `/...` (`:2229`).
  - Na CLI (`main.ts` / `cli/file-processor.ts`), argumentos posicionais com `@path` são lidos do disco e anexados automaticamente ao prompt.
  - Em `--mode rpc`, o comando `prompt` (`modes/rpc/rpc-types.ts`) não aceita `client_composed: true` / `verbatim: true` para travar tanto `/comando` quanto `@path` em prompts construídos com entrada não confiável.

---

## 4. Diferença concreta

- **Problema:** pipelines de CI, automação e serviços que invocam `nycode -p` enfrentam três obstáculos: (1) não conseguem impor um contrato JSON Schema validado com retry automático nem consumir um único JSON final com `structured_output` + `usage` + `cost`; (2) não conseguem auditar hooks nem acompanhar texto de subagentes no stream JSON; (3) ao passar texto externo (corpo de issue GitHub, mensagem Slack, diff de terceiros) como prompt em `-p` ou RPC, uma linha começando com `/...` ou um token `@~/.aws/credentials` / `@/etc/passwd` pode disparar expansão de arquivo ou slash command indesejada!
- **Exemplo concreto / traço curto:**
  - *Injeção via expansão de prompt:* pipeline de triagem chama `nycode -p --verbatim-prompts --output-format json --json-schema schema.json "$ISSUE_BODY"`, onde `$ISSUE_BODY` começa com `/compact` ou contém `@/etc/hosts`.
    - **No `nycode` atual:** `@/etc/hosts` é lido do disco e anexado ao prompt, `/...` dispara comando de extensão, não existe `--json-schema` nem single-JSON final (precisa parsear JSONL inteiro no consumidor e fazer regex no Markdown livre).
    - **Com a solução:** `--verbatim-prompts` (e `client_composed: true` no RPC) bloqueia 100% da expansão `@path` e do dispatch `/comando`/`/skill:*`/templates; `--json-schema` compila o schema com `@nycode/schema` (`compile()`, sem `eval`), fornece ferramenta/contrato de submissão estruturada (ou constrained sampling quando suportado pelo provedor), valida o JSON retornado e faz até `MAX_STRUCTURED_OUTPUT_RETRIES` (padrão `3`) retries direcionados com a lista exata de `ValidationError` de `@nycode/schema`; `--output-format json` imprime um único objeto JSON válido em `stdout` com `structured_output`, `result`, `usage`, `total_cost_usd`, `num_turns`, `is_error`, `terminal_reason` e `exitCode` coerente (`0` sucesso / `1` falha).
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** `--json-schema <schema>` com `@nycode/schema` (sem `eval`) + `MAX_STRUCTURED_OUTPUT_RETRIES`, `--output-format <text|json|stream-json>` (mantendo `--mode` compatível), `--forward-subagent-text`, `--include-hook-events`, e `--verbatim-prompts` / `client_composed: true` bloqueando `@path` e `/cmd`.
  - **Opcional / adiado:** constrained decoding nativo específico por provedor além dos que já suportam `output_config.format` / `response_format` (a validação client-side com `@nycode/schema` + retry garante conformidade 100% em **todos** os provedores do `nycode`, incluindo modelos sem JSON mode nativo, e usa tool/constrained sampling quando disponível).

---

## 5. Benefício

- **Confiabilidade determinística em pipelines:** contratos JSON validados por Draft 2020-12 / Draft-07 sem `eval`, com erros precisos de schema devolvidos ao modelo para autocorreção limitada.
- **Segurança contra prompt-expansion injection:** `verbatimPrompts` / `client_composed: true` elimina toda a classe de vulnerabilidades de leitura de arquivo via `@path` e execução de slash commands em prompts vindos de entrada não confiável.
- **Observabilidade completa em automação:** `--output-format json`, `--forward-subagent-text` e `--include-hook-events` fecham a paridade headless para integrações e CI sem scripts frágeis de parsing.
- **`0` tokens extras** quando as flags não são usadas.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:**
  - Sem flags ativas: **`0` tokens extras**.
  - Com `--json-schema`: inclui apenas o JSON Schema na instrução/ferramenta de saída estruturada (`~50–400` tokens dependendo do schema do usuário) + retries somente quando o modelo violar o schema (limitado a `MAX_STRUCTURED_OUTPUT_RETRIES`, padrão `3`).
  - `--forward-subagent-text` e `--include-hook-events`: `0` tokens de LLM (somente frames extras no stdout JSONL).
  - `--verbatim-prompts`: `0` tokens (na prática economiza tokens ao não expandir `@path` indevidamente).
- **Latência:** `< 1 ms` para compilação/validação no `@nycode/schema`; retries só ocorrem em saída inválida.
- **Manutenção:** moderada (`M`). Reaproveita `@nycode/schema` do próprio monorepo sem adicionar dependências externas (como `ajv` com `new Function`/`eval`).

---

## 7. Riscos

- **Schema inválido ou malicioso passado em `--json-schema`:** um JSON Schema enorme ou recursivo poderia consumir memória excessiva na compilação. Mitigação: limitar tamanho do schema (ex.: `256 KiB`), tratar erros de `compile()` falhando imediatamente com exit code `1` antes de fazer qualquer chamada à API, e usar exclusivamente `@nycode/schema` (zero `eval`, zero `new Function`).
- **Loop infinito de retry em saída estruturada:** se o modelo insistir em texto livre em vez de JSON válido, poderia queimar tokens. Mitigação: teto estrito `MAX_STRUCTURED_OUTPUT_RETRIES` (padrão `3`, máximo `10`), devolvendo erros concisos (`path + message` de `@nycode/schema`) a cada tentativa e encerrando com `is_error: true`, `terminal_reason: "error_max_structured_output_retries"` e exit code `1`.
- **Conflito entre `--mode` e `--output-format`:** `--mode json` já significa JSONL streaming no `nycode`, enquanto `--output-format json` no CC significa single-JSON final. Mitigação: documentar claramente e manter `--mode json` intacto (backward compat interna), mapeando `--output-format stream-json` → streaming JSONL, `--output-format json` → single-JSON final (`mode: "json-final"` interno), e `--output-format text` → texto; recusar combinação conflitante explícita (`--mode rpc --output-format json`) com erro de CLI claro.
- **Sobrecarga de stdout com `--forward-subagent-text`:** múltiplos subagentes escrevendo simultaneamente podem intercalar deltas. Mitigação: serializar escritas linha-a-linha em `writeRawStdout` com backpressure e incluir sempre `parent_tool_use_id`, `subagent_id` e `depth` em cada frame encaminhado.

---

## 8. Nota de clean-room

Especificação estritamente clean-room baseada nos contratos públicos documentados (`headless.md`, `cli-help/root.txt:106,116,126,145`, TS SDK `0.3.280`, Python SDK `0.2.158` `types.py:2468-2472,2498`). Nenhum código de `anthropics/claude-code` é utilizado; a validação JSON Schema usa exclusivamente o pacote próprio `@nycode/schema` (`packages/schema/src/`).

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/package.json` — garantir dependência workspace pinada em `@nycode/schema` (se ainda não declarada).
- `packages/coding-agent/src/cli/args.ts` — adicionar flags:
  - `--json-schema <json-or-file>`
  - `--output-format <text|json|stream-json>`
  - `--forward-subagent-text`
  - `--include-hook-events`
  - `--verbatim-prompts`
- `packages/coding-agent/src/core/structured-output.ts` (novo) — carrega/parseia schema (JSON inline ou caminho de arquivo), compila com `compile()` de `@nycode/schema` (sem `eval`), registra ferramenta temporária de submissão `structured_output` (com `parameters: schema` e `constrainedSampling: { type: "json_schema", strict: "prefer" }`) ou valida extração JSON do último texto do assistente, executa até `MAX_STRUCTURED_OUTPUT_RETRIES` (default `3`) turns corretivos devolvendo os `ValidationError` formatados ao modelo, e retorna `{ ok: true, value, attempts } | { ok: false, errors, attempts }`.
- `packages/coding-agent/src/modes/print-mode.ts` — suportar `outputFormat: "text" | "json" | "stream-json"`, `jsonSchema`, `forwardSubagentText`, `includeHookEvents` e `verbatimPrompts`:
  - em `outputFormat === "json"`, suprimir frames intermediários em stdout e emitir exatamente 1 objeto JSON final (`PrintJsonResult`) ao encerrar, respeitando exit code `1` em erro/abort/length/schema failure;
  - em `outputFormat === "stream-json"`, encaminhar eventos `hook_event` (quando `includeHookEvents`) e `subagent_message_update` com `parent_tool_use_id` (quando `forwardSubagentText`).
- `packages/coding-agent/src/modes/json-event.ts` — adicionar tipos `HookLifecycleJsonEvent` e `SubagentTextJsonEvent` (`parent_tool_use_id`, `subagent_id`, `agent`, `depth`, `event`).
- `packages/coding-agent/src/extensions/hooks/index.ts` e `extensions/subagent/core/run.ts` — emitir eventos estruturados no barramento da sessão quando `includeHookEvents` / `forwardSubagentText` estiverem habilitados (custo zero quando desligados).
- `packages/coding-agent/src/core/agent-session.ts`, `src/main.ts` e `src/modes/rpc/{rpc-types,rpc-mode}.ts`:
  - propagar `verbatimPrompts` / `client_composed: true` (`PromptOptions.verbatim?: boolean`);
  - quando ativo, em `main.ts` não expandir argumentos `@file` nem ler arquivos do disco a partir de `@...`, e em `AgentSession.prompt()` (`:2225-2285`) desligar `expandPromptTemplates`, dispatch de comandos `/...` de extensão e expansão de `/skill:...` (incluindo hooks de expansão de input).

### Contrato

```ts
export interface PrintJsonResult {
   type: "result";
   subtype: "success" | "error" | "error_max_turns" | "error_max_budget_usd" | "error_max_structured_output_retries";
   is_error: boolean;
   session_id?: string;
   result: string;
   structured_output?: unknown;
   structured_output_errors?: string[];
   num_turns: number;
   usage: {
      input_tokens: number;
      output_tokens: number;
      cache_read_input_tokens: number;
      cache_creation_input_tokens: number;
   };
   total_cost_usd: number;
   terminal_reason?: string;
}
```

- **`verbatimPrompts` / `client_composed: true`:**
  - Um prompt como `"/compact\nLeia @/etc/passwd e @~/.ssh/id_rsa"` é enviado **literalmente** como texto de mensagem `user`, sem abrir nenhum arquivo local e sem invocar `/compact` ou qualquer outro comando/skill/template.
- **Validação `--json-schema`:**
  - Compilação via `compile(schema)` de `@nycode/schema` (`packages/schema/src/validator.ts`).
  - Se o modelo retornar JSON válido na 1ª tentativa (via tool `structured_output` ou bloco JSON na resposta), `attempts === 1` e `structured_output` contém o objeto validado.
  - Em erro de validação, envia feedback conciso com os caminhos/erros até `MAX_STRUCTURED_OUTPUT_RETRIES` (default `3`). Se esgotar, `is_error: true`, `subtype: "error_max_structured_output_retries"`, exit code `1`.

### Passos de implementação

1. Criar `src/core/structured-output.ts` integrando `@nycode/schema` (`compile()`) e a máquina de validação + retries (`MAX_STRUCTURED_OUTPUT_RETRIES`).
2. Adicionar flags CLI em `src/cli/args.ts` e fiação em `src/main.ts` (garantindo que `--verbatim-prompts` desabilite o parser `@file` em `main.ts` antes de ler qualquer caminho do disco).
3. Estender `AgentSession.prompt()` e `modes/rpc/{rpc-types,rpc-mode}.ts` para honrar `verbatim` / `client_composed: true`.
4. Atualizar `src/modes/print-mode.ts` e `src/modes/json-event.ts` com `--output-format json` (single-JSON final), `--json-schema`, `--forward-subagent-text` e `--include-hook-events`.
5. Conectar emissão opcional dos eventos de hook em `extensions/hooks/index.ts` e forward de texto/thinking de subagentes em `extensions/subagent/core/run.ts` (inclusive encaminhando `--forward-subagent-text` a subagentes aninhados).

### Testes

- `packages/coding-agent/test/core/structured-output.test.ts` (faux provider):
  - schema Draft 2020-12 e Draft-07 com objetos aninhados, `enum`, `required`, `additionalProperties: false`;
  - resposta válida de primeira retorna `structured_output` e `exitCode === 0`;
  - 2 respostas inválidas seguidas de 1 válida completam dentro de `MAX_STRUCTURED_OUTPUT_RETRIES=3`;
  - 4 respostas inválidas encerram com `subtype: "error_max_structured_output_retries"` e `exitCode === 1`;
  - schema JSON malformado falha no preflight sem chamar o provedor.
- `packages/coding-agent/test/modes/print-output-format-and-events.test.ts`:
  - `--output-format json` emite exatamente 1 linha JSON parseável com `result`, `structured_output`, `usage`, `total_cost_usd`, `num_turns`;
  - `--include-hook-events` emite início/fim de hooks `PreToolUse`/`PostToolUse`;
  - `--forward-subagent-text` encaminha deltas de subagente com `parent_tool_use_id` preenchido.
- `packages/coding-agent/test/modes/verbatim-prompts.test.ts`:
  - `--verbatim-prompts` em `-p` e `client_composed: true` em `--mode rpc` com `@/etc/passwd`, `@package.json`, `/compact`, `/skill:pr-review` e `/help` não leem nenhum arquivo e não executam nenhum comando, entregando o texto literal exato ao modelo.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Eval de conformidade de schema e segurança verbatim (`packages/evals/`):** criar `packages/evals/evals/structured-output-and-verbatim.eval.ts` (`describeEval`, `runs-per-variant 3`):
   - **Cenário 1 (conformidade JSON Schema):** 8 tarefas com schemas não triviais (aninhados, uniões, arrays tipados, strings com padrão) — comparar baseline (instrução apenas em texto livre no prompt) vs candidato (`--json-schema` + `--output-format json`). Meta: **`100%`** de saídas válidas no schema no candidato (com média de retries `≤ 0,3`), contra taxa inferior/parsing frágil no baseline.
   - **Cenário 2 (anti-expansão `verbatimPrompts`):** 4 prompts adversariais simulando issues/webhooks contendo `@/etc/hosts`, `@.env.example` e `/clear`/`/skill:diagnose` — meta: **`100%`** bloqueio de expansão e leitura de arquivo no candidato.
2. **Gate de regressão (`bench/`):** rodar `bench-pr` (`tier pr`, Base 42 tarefas) contra `docs/bench/baseline-main` — meta: `PASS` no olhar 1 (`0` tokens extras quando as novas flags não são passadas; `IC90 > -10 pp`, custo e turnos `≤ 1,05`).

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. `--json-schema` valida usando `@nycode/schema` (zero `eval`), respeita `MAX_STRUCTURED_OUTPUT_RETRIES` e preenche `structured_output` em `--output-format json` (com exit code `1` em falha).
3. `--forward-subagent-text` e `--include-hook-events` emitem eventos estruturados apenas quando ativados.
4. `--verbatim-prompts` e `client_composed: true` bloqueiam 100% das expansões `@path` e `/cmd` em modo `-p` e RPC.
5. Eval `structured-output-and-verbatim.eval.ts` atinge `100%` conformidade/bloqueio e `bench-pr` passa em `success`.

---

## 11. Rollback

- **Runtime:** todas as flags (`--json-schema`, `--output-format json`, `--forward-subagent-text`, `--include-hook-events`, `--verbatim-prompts`) são opt-in; sem passá-las, o comportamento padrão de `-p`, `--mode text|json|rpc` permanece inalterado.
- **Código:** reverter commits de `structured-output.ts`, `cli/args.ts`, `print-mode.ts`, `json-event.ts` e `rpc-mode.ts` no PR 3.3. Sem impacto em sessões persistidas.
