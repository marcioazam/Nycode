# Auditoria SOTA de `packages/env` (2026-12-09)

Pedido do dono: auditar `packages/env` com a skill `soteiros` em todas as pastas. A auditoria leu o `origin/main`
`2e2649f4e`: o daemon Rust (`daemon/` e cada pasta de `daemon/src`), o cliente TypeScript (cada pasta de `src`),
`test/`, `docs/`, os manifests e o CI que os tocam. Cada achado foi relido no código. O plano aprovado ficou em
`~/.nycode/agent/plans/2026-12-09-01a25c67.md`. Esse arquivo é da sessão e o próximo plano o regrava, então as decisões
que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree `fix/env-soteiros-2026-12-09`, criado de `origin/main` `2e2649f4e`, o mesmo commit da
auditoria.

O #556, aberto, apaga `packages/env`. No `packages/durable` o dono recusou o soteiros por isso. Aqui o plano pedia essa
decisão na aprovação (A1), e o dono o aprovou. Se o #556 entrar, este trabalho perde o valor e o PR é fechado.

## Progresso

- [x] 1. Revisar plano, criar worktree e registro (a revisão T3 passou para antes do gate, Log de decisões)
- [ ] 2. Escrever os testes que falham (um commit)
- [ ] 3. F1: cancelar requisições no fim da sessão
- [ ] 4. F2: relógio monotônico no daemon e relay
- [ ] 5. F2: relógio monotônico no Connection
- [ ] 6. F3: janela cabe num frame
- [ ] 7. Toolchain 1.100.1, cargo em daemon/ e CI
- [ ] 8. Bumps de patch das crates
- [ ] 9. Docs: protocolo, CHANGELOG, MEMORY, registro
- [ ] 10. Gate único (gate-runner)
- [ ] 11. Revisão de código e de segurança
- [ ] 12. Revisão do plano (plan-reviewer)
- [ ] 13. Entrega (PR aberto, sem merge) e captura

## Feito

Preenchido na tarefa 9.

## Não feito

Preenchido na tarefa 9.

## Pesquisa (2026-12-09)

Preenchida na tarefa 9.

## Verificação

Preenchida na tarefa 10.

## Surpresas

- A revisão T3 de contexto novo não rodou durante o planejamento: todos os modelos da política de subagentes
  (`antigravity-acp2/gemini-4-neon`, `gemini-4-carbon` e `gemini-4-hydrogen`) deram `quota exceeded` até
  2026-12-09T23:03Z. O plano a moveu para o começo da tarefa 1, antes de qualquer mudança.
- No começo da execução (18:54) a cota ainda não tinha voltado. O dono mandou continuar. Pelo A7, a sessão principal
  escreve as tarefas 2 a 9, e a revisão T3 roda quando a cota voltar (timer às 20:04), antes do gate.

## Log de decisões

O plano é um arquivo da sessão. Por isso as decisões que valem para o código ficam copiadas aqui (tarefa 9).

- Desvio da tarefa 1: a revisão T3 de contexto novo não rodou antes das mudanças. Todos os modelos da política estavam
  sem cota, e o dono mandou continuar. Ela roda quando a cota voltar, antes do gate (tarefa 10). Um achado que mude
  escopo, contrato ou AC para o trabalho e vai ao dono; os demais entram na tarefa afetada.

## Resultados

Preenchidos na tarefa 9.
