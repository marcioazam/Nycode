# 15. Prompts de sistema e contexto de projeto: Kimi Code x Nycode

Escopo: tamanho e montagem do prompt de sistema, `AGENTS.md`, lembretes e como mudanças chegam ao modelo sem quebrar o
cache. Medição o200k_base em `fontes.md`.

## Kimi Code

1. Prompt montado por perfil (`packages/agent-core-v2/src/agent/profile/profileService.ts:128`) a partir de
   `system.md` (748 tokens), `coding.md` (194), `delivering-work.md` (526) e `project-information.md` (95), em
   `packages/agent-core-v2/src/app/agentProfileCatalog/profile-shared.ts:12-16`: template de 1.563 tokens antes de skills
   e `AGENTS.md`. Seções de plugins têm teto agregado de 64 KB (`profileService.ts:109`).
2. Prompt congelado no `profile.bind`; mudanças em `AGENTS.md`, skills, subagentes e diretórios chegam como lembretes
   incrementais (`changeNotifier/changeNotifierService.ts:164`, `:203`), com watcher em `AGENTS.md`
   (`workspace/workspaceInstructions/workspaceInstructionsService.ts:28`).
3. Descoberta de `AGENTS.md` sob demanda: ao tocar um diretório por Read/Edit/Write/Glob/Grep ou por `cd`/`ls` no Bash
   (via AST), lembra o modelo de ler o `AGENTS.md` daquele diretório
   (`agent/agentsMdReminder/agentsMdReminderService.ts:189`, `packages/agent-core-v2/src/agent/agentsMdReminder/bashTargets.ts:69`).
4. Motor central de lembretes com prioridade e rearme após compactação (`features/reminder/reminderService.ts:36`);
   lembrete de virada de data (`features/dateChange/dateChangeService.ts:24`).
5. `AGENTS.md` acima de 32 KB gera aviso sem cortar; perfis de agente só substituem os embutidos com `override: true`.

## Nycode

1. `buildSystemPrompt` (`packages/coding-agent/src/core/system-prompt.ts:217`): 415 tokens sem a lista de tools, e as
   tools `read`+`bash`+`edit`+`write` custam 618 tokens com schema (`fontes.md`).
2. Mudanças viram mensagem `system` com só as seções alteradas (`diffSystemPromptSections`, `system-prompt.ts:226`,
   aplicado em `agent-session.ts:2002`), o que preserva o prefixo; acontece em `/reload` e na troca de tools, sem watcher.
3. `AGENTS.md`/`CLAUDE.md` da raiz e ancestrais (`core/resource-loader.ts`); arquivos aninhados só `CLAUDE.md` e
   `CLAUDE.local.md` abaixo do `cwd` em tools de arquivo (`extensions/context-imports/nested.ts:91`). Teto de 32 KiB por
   arquivo atrás de `NYCODE_CONTEXT_BUDGET=1` (`resource-loader.ts:225-231`, codex achado 16).
4. Lembretes por extensão (`<system-reminder>`), sem motor central nem lembrete de data.
5. Perfis de subagente substituem embutidos por precedência de diretório
   (`extensions/subagent/registry/agents.ts:568`).

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Tamanho fixo | ≥1.563 tokens de template | 415 tokens | nycode: quase 4x menor por sessão |
| Mudança de contexto | lembrete incremental + watcher | patch de seções em reload | empate no cache; Kimi percebe edição externa sozinho |
| `AGENTS.md` aninhado | inclui `AGENTS.md`, também via Bash | só `CLAUDE.md` aninhado, só tools de arquivo | Kimi: subprojetos com `AGENTS.md` ficam visíveis |
| `AGENTS.md` grande | aviso sem corte | corte opcional | empate de escolha |
| Override de perfil | exige `override: true` | silencioso | Kimi evita troca acidental de agente embutido |

## Impacto

- Tokens: o Nycode economiza cerca de 1.150 tokens fixos por sessão frente ao template do Kimi; o lembrete de
  `AGENTS.md` aninhado custa ~30 tokens quando dispara.
- Assertividade: `AGENTS.md` de subdiretório visível melhora aderência em monorepos (exige eval).

## Candidatos a achado

1. **KA22. `AGENTS.md` aninhado no `context-imports`** (B): incluir `AGENTS.md` na lista de nomes aninhados e disparar
   também para `cd` em comandos bash. Custo: P (`extensions/context-imports/nested.ts:91`). Novo.
2. **KA23. `override: true` para substituir agente embutido** (A): sem a chave, manter o embutido e avisar. Custo: P
   (`extensions/subagent/registry/agents.ts`). Novo.
3. **KA24. Watcher de `AGENTS.md` e skills com patch automático** (B): reaproveitar `diffSystemPromptSections` ao mudar
   o arquivo em disco. Custo: M. Relacionado ao zcode achado 10 (catálogo incremental de skills).
4. **KA25. Prompt de sistema maior no estilo Kimi** (C): +1.150 tokens fixos sem ganho medido; segue a linha do codex
   C-01.
5. **KA26. Lembrete de virada de data** (C): sessões que cruzam meia-noite são raras; custo de manutenção sem ganho
   medido.

## Veredito

O prompt do Nycode é muito mais barato e já preserva cache em mudanças; vale incluir `AGENTS.md` aninhado e proteger
agentes embutidos.
