# 20. Hooks, plugins e features de agente: Kimi Code x nycode

Escopo: hooks externos, plugins e as features opcionais do Kimi (`btw`, `NotifyUser`, `cron`, previsão de prompt,
lembrete de data) contra as extensões do nycode.

## Kimi Code

1. Hooks externos (`packages/agent-core-v2/src/features/externalHooks/externalHooksFeature.ts`) com eventos extras
   (`SessionHeartbeat` de 60 s, `PermissionRequest`/`PermissionResult`, `StopFailure`, `TurnStarted`, `Interrupt`) e
   timeout tratado como `allow` (fail-open) (nota de `inventario/agent-core-v2-21.md`).
2. Hooks internos em cadeia com ordem `before`/`after` declarativa (`packages/agent-core-v2/src/hooks.ts:35`) e hook de
   lote de tools que pode negar o lote inteiro.
3. Plugins `kimi.plugin.json` (`packages/agent-core-v2/src/app/plugin/manifest.ts:17`) com marketplace, cache de ZIP por
   SHA-256, staging e rollback, bloqueio de path traversal e de cabeçalhos em redirecionamento entre origens.
4. `btw`: fork do agente principal com o mesmo system, tools e histórico (cache hit), veto em runtime a tudo fora de
   `Read`/`Grep`/`Glob` (`packages/agent-core-v2/src/features/btw/btw.ts:3`, `btwService.ts:39-40`), com follow-up.
5. `NotifyUser`: tool de progresso no meio do turno (358 tokens) e lembrete após 8 rodadas sem atualizar
   (`NOTIFY_USER_NUDGE_THRESHOLD`, `features/notify/notifyUserNudge.ts:6`); experimental.
6. `cron` em sessão (`features/cron/cronService.ts:39`, até 50 jobs, jitter determinístico, expira em 7 dias),
   previsão do próximo prompt (`features/promptPrediction`, experimental) e lembrete de virada de data.

## nycode

1. Hooks no formato Claude Code (`packages/coding-agent/src/extensions/hooks/index.ts`) com tipos `command`, `http`,
   `prompt`, `agent`, `mcp_tool` e filtro `if`; `PreToolUse` e `UserPromptSubmit` falham fechados no timeout
   (`extensions/hooks/runners.ts:22-25`).
2. `ExtensionRunner` (`packages/coding-agent/src/core/extensions/runner.ts:364`) chama handlers na ordem de carga.
3. Pacotes npm/git/locais pelo `DefaultPackageManager` (`packages/coding-agent/src/core/package-manager.ts`).
4. `/btw` (`packages/coding-agent/src/extensions/ui/btw.ts:62`): resposta única, sem tools, histórico achatado até
   200.000 caracteres (`:14`) e `cacheRetention: "none"` (`:92`), ou seja, sem cache.
5. `notify` só no fim do turno (SO, OSC, som); sem tool de progresso, `cron` ou previsão de prompt.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Timeout de hook | fail-open | fail-closed em hooks de bloqueio | nycode: um hook de segurança travado não libera a ação |
| Tipos de hook | comando | comando, http, prompt, agent, mcp_tool | nycode |
| `/btw` | fork com cache e tools só leitura | sem tools, sem cache | Kimi: pergunta lateral lê do cache e pode consultar o código |
| Plugins | manifesto único, SHA-256, rollback | npm/git | Kimi em integridade de instalação |
| Progresso no meio do turno | `NotifyUser` (experimental) | não | Kimi em UX; custa 358 tokens fixos |
| `cron` | sim | não | Kimi; nicho |

## Impacto

- Tokens: `/btw` com fork lê o prefixo do cache (0,1x) em vez de reenviar até 200.000 caracteres sem cache; numa sessão de
  100k tokens isso é cerca de 90% a menos de custo de entrada por pergunta lateral.
- Assertividade: `/btw` com `read`/`grep`/`find` responde sobre o código atual, não só sobre o histórico.

## Candidatos a achado

1. **KC22. `/btw` como fork com o mesmo prefixo e tools só leitura** (B): reenviar o system, as tools e o histórico do ramo
   com cache, vetando em runtime tudo fora de `read`, `grep`, `find`, `ls`. Custo: M (`extensions/ui/btw.ts`). Novo;
   exige eval de custo e de resposta.
2. **KC23. Integridade na instalação de pacotes** (A): conferir SHA-256 do artefato baixado contra o lock e instalar com
   staging e rollback. Custo: M (`core/package-manager.ts`). Relacionado ao codex achado 25 (self-update) e ao zcode
   achado 16; registrar como complemento.
3. **KC24. Hook de lote de tools** (C): os hooks `PreToolUse` por chamada já cobrem os casos reais.
4. **KC25. `NotifyUser`, `cron`, previsão de prompt e lembrete de data** (C): experimentais ou de nicho no próprio Kimi,
   com custo fixo de tokens.
5. **KC26. Timeout de hook fail-open** (C): pior que o nycode.

## Veredito

O motor de hooks do nycode é mais completo e mais seguro; o ganho claro é o `/btw` com fork e cache.
