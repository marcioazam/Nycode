# Inventário `dsh`: `packages-guard`

Total: **4** arquivos (1049 linhas; `codigo`: 2, `teste`: 2, `gerado`: 0; `sem equivalente`: 1).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/guard/repeat-tool-reminder/src/index.ts` | codigo | `packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts` | [232L] Detecta repeticoes consecutivas de (tool, args canonicalizados) por agente em tools/post-execute e injeta lembretes escalonados \[3, 5, 8\] sem veto. |
| `packages/guard/repeat-tool-reminder/tests/repeat-tool-reminder.spec.ts` | teste | `sem equivalente` | [480L] Suite unitaria de escalonamento, canonicalizacao, reset e transparencia de repeat-tool-reminder. |
| `packages/guard/timeout-policy/src/index.ts` | codigo | `packages/coding-agent/src/core/tools/bash-timeout.ts` | [81L] Intercepta tools/execute, combina exec.signal com timeoutMs da tool via deadline e converte expiracao propria em ToolTimeoutError. |
| `packages/guard/timeout-policy/tests/timeout-policy.spec.ts` | teste | `packages/coding-agent/src/core/bash-executor.ts` | [256L] Suite unitaria de deadline, AbortSignal e erro TOOL\_TIMEOUT de timeout-policy. |
