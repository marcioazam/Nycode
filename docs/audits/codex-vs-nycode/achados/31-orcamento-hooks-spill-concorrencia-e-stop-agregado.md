# Achado 31 — Orçamento de Saída de Hooks com Spill em Disco, Agregação `Stop` e Tipagem `mcp_tool`

- **Classificação**: **Classe B** (limita e altera texto de `additionalContext` e `Stop` entregue ao modelo, além de mudar paralelismo assíncrono de hooks — exige testes + eval pareada).
- **Prioridade no backlog**: #14 (Classe B — **P1**).

## 1. Como o Codex faz

- **Limite de tokens + spill para arquivo temporário (`HookOutputSpiller`)**: `codex-rs/hooks/src/output_spill.rs:13,65-131` limita `additionalContext`, fragmentos de `Stop` e `PromptFragment` em `DEFAULT_HOOK_OUTPUT_TOKEN_LIMIT = 2_500`. Quando excede, grava o texto integral em `<temp_dir>/hook_outputs/<thread_id>/<uuid>.txt` e substitui por preview head/tail descontando os tokens do rodapé com o caminho:

```rust
// codex-rs/hooks/src/output_spill.rs:126-131
fn spilled_hook_output_preview(text: &str, path: &AbsolutePathBuf, token_limit: usize) -> String {
    let footer = format!("\n\nFull hook output saved to: {}", path.display());
    let preview_policy =
        TruncationPolicy::Tokens(token_limit.saturating_sub(approx_token_count(&footer)));
    format!("{}{footer}", formatted_truncate_text(text, preview_policy))
}
```

- **Agregação de todos os motivos em hooks `Stop`**: `codex-rs/hooks/src/events/stop.rs:325-365` coleta todos os `block_reason` / `continuation_prompt` emitidos por múltiplos hooks `Stop` no mesmo turno em vez de descartar do segundo em diante.
- **Semáforo de concorrência em hooks assíncronos**: `codex-rs/hooks/src/engine/command_runner.rs:67-80` limita hooks command assíncronos com `Semaphore::new(MAX_CONCURRENT_ASYNC_HOOKS)`.
- **Preservação de tipos JSON em `mcp_tool`**: `codex-rs/hooks/src/engine/mcp_runner.rs:166-172` detecta quando a string inteira é um único placeholder `${field.nested}` e retorna o `serde_json::Value` nativo (número, booleano, objeto ou array).

## 2. Como o `nycode` faz

1. **Injeção sem limite de tokens/spill até `1 MB`**: `preToolContexts` (`packages/coding-agent/src/extensions/hooks/decisions.ts:276-283`) e `promptContext` (`L370-376`) injetam integralmente o `additionalContext` ou `stdout` (limitado em captura bruta apenas por `MAX_HOOK_OUTPUT = 1_000_000` em `runners.ts`, sem spill em disco).
2. **`Stop` descarta motivos após o primeiro**: `stop-events.ts:166` (`packages/coding-agent/src/extensions/hooks/bridge/stop-events.ts:164-175`) usa `verdicts.find((verdict) => verdict.block)` e ignora quaisquer outros hooks `Stop` bloqueantes.
3. **Async sem fila e `${path}` sempre convertido em string**: hooks background em `packages/coding-agent/src/extensions/hooks/index.ts:301-317` chamam `dispatch(...)` sem limite de concorrência; `substituteInputPaths` (`packages/coding-agent/src/extensions/hooks/runners.ts:446-453`) usa `value.replace(...)` serializando números/booleanos/objetos para string mesmo quando o placeholder ocupa a string inteira.

## 3. Diferença Concreta

Em projetos reais com linters/suites pesadas conectadas em `SessionStart`/`PostToolUse`/`Stop`, um hook verboso pode saturar instantaneamente o orçamento de contexto (`MAX_HOOK_OUTPUT = 1 MB` sem spill), ou hooks múltiplos de `Stop` podem forçar ciclos repetidos extras por ocultar a segunda falha até corrigir a primeira.

## 4. Benefício e Custo

- **Benefício**: protege o orçamento de tokens do turno contra hooks ruidosos sem perder acesso ao log completo no disco, evita rodadas extras no `Stop`, evita tempestade de subprocessos async em batches paralelos de tools e conserta schemas `mcp_tool` tipados.
- **Custo em tokens**: redução drástica em hooks verbosos (teto de `~2,500` tok; rodapé do arquivo mede **`17` tok** `o200k_base` em `\n\nFull hook output saved to: /tmp/hook_outputs/thread-id/uuid.txt`). Zero tokens extras quando hooks são curtos.
- **Custo em latência**: `< 1 ms` (escrita de spill em `/tmp` apenas quando excede `2,500` tok).
- **Custo de manutenção**: baixo (~75 linhas concentradas em `extensions/hooks/`).

## 5. Riscos e Licença

- **Riscos**: caso o modelo precise ler o texto completo além de `2,500` tok em `SessionStart`, precisará usar `read` no caminho do rodapé (comportamento explicitamente indicado). Expor `additionalContextLimit` opcional por handler mantém escape controlado.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); implementação limpa reutilizando utilitário `truncateHead`/temp do `nycode`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - Novo helper `spillHookOutputIfOversized` em `packages/coding-agent/src/extensions/hooks/decisions.ts`: aplicar teto padrão `2,500` tokens (~`10 KB` ASCII) com preview head/tail e gravação integral sob `os.tmpdir()/nycode-hook-outputs/`.
  - `packages/coding-agent/src/extensions/hooks/bridge/stop-events.ts`: agregar todos os `reason` bloqueantes com `"\n\n"` em `verdicts.filter((v) => v.block)`.
  - `packages/coding-agent/src/extensions/hooks/index.ts` e `runners.ts`: fila de concorrência (`MAX = 8`) para hooks async e retorno tipado direto quando a string em `substituteInputPaths` for exatamente `${dotted.path}`.
- **Testes unitários**:
  - Hook emitindo `50 KB` de `additionalContext` gera preview limitado + arquivo temporário íntegro no caminho do rodapé.
  - Dois hooks `Stop` bloqueantes retornam ambas mensagens em uma rodada; `${tool_input.line}` numérico em `mcp_tool` permanece `number`.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar braço candidato vs baseline `main` (`docs/bench/RUNBOOK.md`, sem rerodar `cc-vanilla`).
  - **Suites**: `packages/evals` com hook `PostToolUse` verboso (verificando se modelo consegue resolver usando `read` no path spilled com menor consumo de tokens) e múltiplos hooks `Stop` em `bench` S2.
  - **Critério de aprovação**: `MARGIN = -0.10`, economia líquida de tokens de entrada em sessões com hooks verbosos, zero regressão de resolução.
- **Critério de aceite**: testes + `npm run check` + eval pareada aprovada.
- **Rollback**: aumentar default do limite (`0` desativa spill) ou reverter filtro em `stop-events.ts`.
