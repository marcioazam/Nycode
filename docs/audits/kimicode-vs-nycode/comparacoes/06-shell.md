# 06. Shell, tarefas em segundo plano e parser de bash: Kimi Code x Nycode

Escopo: a ferramenta `Bash`, timeout e segundo plano, tarefas (`TaskList`/`TaskOutput`/`TaskStop`/`WaitFor`) e o parser
de bash usado por permissões e pela classificação de comandos só leitura.

## Kimi Code

1. `BashTool` (`packages/agent-core-v2/src/agent/tools/os/bash/bashTool.ts:73`) aceita `cwd` por chamada (`:135`),
   `run_in_background` com `description` e `disable_timeout` (`:43`). No timeout, move para segundo plano por padrão
   (`autoBackgroundOnTimeout`, `:96`, `:112`). Descrição de 396 tokens (`bash.md`).
2. Tarefas ficam no journal (`task.started`/`task.terminated`) e sobrevivem a crash como `lost`
   (`packages/agent-core-v2/src/agent/task/taskService.ts`, nota de `inventario/agent-core-v2-16.md`); o modelo é
   notificado na conclusão. `WaitFor` limita a espera a 90 s e é interrompido por steer
   (`packages/agent-core-v2/src/agent/tools/task/task-wait/taskWaitTool.ts:110`; `apps/kimi-code/CHANGELOG.md`, 2.2.0).
   As quatro tools de tarefa somam 635 tokens de descrição (`medicoes`).
3. Parser de bash próprio em TS puro, sem dependências: `packages/tree-sitter-bash` (gramática do `tree-sitter-bash`
   0.25.0), com `ParseBudget` de 50 ms e 50.000 nós (`packages/tree-sitter-bash/src/budget.ts:1-2`) e suíte diferencial
   contra o WASM oficial. Usado em `packages/agent-core-v2/src/app/bashParser/bashParserService.ts:1` e no classificador
   só leitura `isReadonlyBash` (`apps/kimi-code/src/utils/readonly-bash.ts:183`, `timeoutMs: 500`, `maxNodes: 20_000`),
   que libera `git`/`gh` de leitura e redirecionamentos seguros.
4. Saída de bash em primeiro plano é saneada contra sequências de escape que mudam o terminal (CHANGELOG 2.2.0).

## Nycode

1. `bash` (`packages/coding-agent/src/core/tools/bash.ts:43-48`) com `command`, `timeout`, `run_in_background`; 144
   tokens. Sem `cwd` por chamada.
2. No timeout, o comando fica em segundo plano por um wrapper de shell (`wrapForBackground`,
   `packages/coding-agent/src/core/tools/bash-timeout.ts:57`) e o modelo recebe a receita `kill -0` + `tail`.
3. Tarefas longas pela tool `run` (`start`/`list`/`tail`/`stop`/`wait`,
   `packages/coding-agent/src/extensions/run/tool.ts:18-29`); registro só em memória
   (`packages/coding-agent/src/extensions/run/registry.ts`), sem estado `lost` após crash.
4. Guard com lexer próprio (`packages/coding-agent/src/core/permissions/guard/shlex.ts:19`,
   `guard/lex/tokens.ts:62`, `guard/lex/segments.ts:54`), teto `MAX_CMD = 262_144` bytes e profundidade 3
   (`guard/bash/rules.ts:16-20`); classificador só leitura conservador (`guard/modes/classify.ts`) que recusa qualquer
   redirecionamento e não trata `git`/`gh` de leitura.

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Auto-background no timeout | nativo, vira tarefa | wrapper de shell + receita | Kimi integra; Nycode funciona sem estado extra |
| Tarefas | duráveis, `lost` após crash, notificação | em memória | Kimi em sessões retomadas |
| `cwd` por chamada | sim | não (usa `cd` no comando) | empate prático; `cd &&` funciona |
| Parser | AST completa com orçamento | lexer especializado | Kimi em precisão; Nycode em custo e superfície |
| Só leitura | AST, libera `git`/`gh` | conservador | Kimi gera menos pedidos de aprovação |
| Custo de schema | 396 + 635 tokens | 144 + `run` | Nycode bem mais barato |

## Impacto

- Tokens: o modelo de tarefas do Kimi custa cerca de 900 tokens a mais por sessão.
- Assertividade: classificação só leitura por AST reduz aprovações falsas.
- Manutenção: parser AST é grande (4.031 linhas no Kimi).

## Candidatos a achado

1. **KB11. Parser AST no guard** (C, duplicado): já coberto pelo codex achado 11 (tree-sitter) e pelo zcode achado 12
   (`unbash`). O pacote do Kimi (MIT, zero dependências, suíte diferencial) entra como alternativa de implementação
   nesses achados, não como achado novo.
2. **KB12. Classificador só leitura que libera `git`/`gh` de leitura** (B): reduz aprovações; depende de KB11. Custo: M
   (`guard/modes/classify.ts`). Novo.
3. **KB13. Estado `lost` para tarefas após crash** (C): o `run` do Nycode é por sessão viva; persistir exigiria journal
   próprio, custo alto para caso raro.
4. **KB14. Saneamento de escapes na saída de bash** (A): remover sequências que mudam o estado do terminal antes de
   renderizar. Custo: P (`packages/coding-agent/src/modes/interactive/components/`). Relacionado ao codex achado 27
   (OSC 8/0), conferir no plano se já cobre.
5. **KB15. `cwd` por chamada** (C): `cd dir && cmd` já resolve, sem tokens extras.

## Veredito

O Nycode é mais barato e cobre o essencial; o ganho real é a classificação só leitura melhor, que depende do parser AST
já previsto em achados irmãos.
