# 04. Worktree do subagente com WIP do pai, veto de fuga e mutex de modos

- Classe: **A** · Prioridade: P2 · Tamanho: P-M · Candidatos: KC3, KC4, KC5
- Área: [09. Subagentes, swarm e Tower](../comparacoes/09-subagentes-e-swarm.md)

## O que o Kimi Code faz

1. Snapshot do trabalho não commitado da base por `GIT_INDEX_FILE` temporário (`read-tree`, `add -A`, `write-tree`,
   `commit-tree`) sem tocar o checkout principal; a worktree do worker nasce desse commit
   (`packages/agent-core-v2/src/features/tower/protocol/baseWip.ts:29-40`).
2. Veto de `Write`/`Edit` de worker fora da própria worktree e veto AST de `git reset --hard`/`git clean` no checkout
   principal (`packages/agent-core-v2/src/features/tower/towerService.ts:361`, `packages/agent-core-v2/src/features/tower/bashGuard.ts:55-60`).
3. Mutex central entre `tower` e `plan`/`swarm`/`goal` (`packages/agent-core-v2/src/agent/modeMutex/modeMutexService.ts:19`).

## Como o Nycode faz

A worktree do subagente parte da branch padrão (`origin/HEAD`), ignora o WIP do pai e documenta que não policia comandos
que saem dela (`packages/coding-agent/src/extensions/subagent/core/worktree.ts:1-9`). Não há mutex entre `team`,
`plan-mode` e `goal`.

Exemplo: o pai editou três arquivos sem commit e manda um subagente em worktree implementar o passo seguinte; o filho parte
de `main`, sem as edições, e o resultado não aplica.

## Benefício

Subagente trabalha sobre a base real; escrita acidental no checkout do pai fica impossível.

## Custo e riscos

Baixo. O snapshot cria um commit solto (coletado pelo `git gc`). Risco: arquivos ignorados não entram (desejado).

## Licença

Kimi Code é MIT. Se o algoritmo do `baseWip.ts` for portado literalmente, incluir atribuição e o aviso
`Copyright (c) 2026 Moonshot AI` no cabeçalho do arquivo.

## Spec de execução

1. `core/worktree.ts`: opção `fromParentWorkingTree` (padrão ligado quando o pai tem mudanças): índice temporário em
   `$TMP`, `git add -A`, `write-tree`, `commit-tree -p HEAD`, `worktree add <path> <sha>`; subprocessos git com o
   ambiente endurecido do codex achado 25.
2. Gate: quando o contexto da sessão indica subagente em worktree, `edit`/`write` com caminho resolvido (realpath) fora da
   worktree devolve bloqueio com motivo.
3. Mutex: `team on` recusa com goal ativo e vice-versa; `plan-mode` pausa `goal` (registro em `/docs`).
4. Testes: repo com arquivo modificado e não commitado → a worktree do filho contém a modificação e o checkout do pai fica
   com `git status` idêntico; `edit` para `../fora` recusado.

## Aceite

- Os dois testes acima; `git status --porcelain` do pai idêntico antes e depois do spawn.

## Rollback

Desligar a opção; o comportamento volta a partir da branch padrão.
