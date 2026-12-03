# 20. `AGENTS.md` aninhado e recarga automática de contexto

- Classe: **B** · Prioridade: P2 · Tamanho: P-M · Candidatos: KA22, KA24
- Área: [15. Prompts de sistema e contexto](../comparacoes/15-prompts-de-sistema.md)

## O que o Kimi Code faz

1. Ao tocar um diretório por Read/Edit/Write/Glob/Grep ou por `cd`/`ls`/`find` no Bash (via AST), lembra o modelo de ler o
   `AGENTS.md` daquele diretório (`packages/agent-core-v2/src/agent/agentsMdReminder/agentsMdReminderService.ts:189`,
   `packages/agent-core-v2/src/agent/agentsMdReminder/bashTargets.ts:69`).
2. Watcher em `AGENTS.md` e no catálogo de skills; a mudança chega como lembrete incremental sem mexer no system prompt
   (`packages/agent-core-v2/src/agent/changeNotifier/changeNotifierService.ts:164`, `:203`).

## Como o Nycode faz

`context-imports` injeta só `CLAUDE.md` e `CLAUDE.local.md` aninhados e só em tools de arquivo
(`packages/coding-agent/src/extensions/context-imports/nested.ts:91`). Mudanças viram patch de seções do system
(`packages/coding-agent/src/core/system-prompt.ts:226`) apenas em `/reload`.

Exemplo: monorepo com um `AGENTS.md` dentro do pacote `api`; o agente edita um arquivo desse pacote e nunca vê as regras dele.

## Benefício

Regras locais de subprojeto chegam ao modelo; editar `AGENTS.md` durante a sessão tem efeito sem `/reload`.

## Riscos e tokens

Acrescenta o conteúdo do `AGENTS.md` aninhado quando disparar (o mesmo custo de hoje com `CLAUDE.md`). Watcher em árvores
grandes: observar só os arquivos já carregados, não a árvore.

## Spec de execução

1. `nested.ts`: incluir `AGENTS.md` em `NESTED_CONTEXT_NAMES`, com a mesma regra de dedupe do raiz.
2. Para `bash`: extrair diretórios alvo de `cd <dir>` simples (sem AST) e aplicar a mesma regra; o caso completo depende do
   parser AST (codex achado 11).
3. Watcher nos arquivos de contexto e `SKILL.md` já carregados; mudança gera o patch de seções existente.
4. Eval: tarefas em monorepo com regra local que muda o resultado esperado.

## Aceite

Eval com ganho de acerto nas tarefas com regra local; custo dentro do esperado.

## Rollback

Reverter.
