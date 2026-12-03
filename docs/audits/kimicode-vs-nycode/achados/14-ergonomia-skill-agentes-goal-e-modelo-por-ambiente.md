# 14. Ergonomia: skill em qualquer posição, override de agente, código de saída do goal e modelo por ambiente

- Classe: **A** · Prioridade: P3 · Tamanho: P · Candidatos: KC18, KA23, KB19, KD29
- Áreas: [19. Skills](../comparacoes/19-skills-e-commands.md), [15. Prompts de sistema](../comparacoes/15-prompts-de-sistema.md),
  [08. Todo e goal](../comparacoes/08-todo-e-goal.md), [26. Config](../comparacoes/26-config-e-login.md)

## O que o Kimi Code faz

1. Skill invocada em qualquer posição do prompt e várias por mensagem (`apps/kimi-code/src/tui/utils/inline-skill-tokens.ts:33`).
2. Perfil de agente de arquivo só substitui um embutido com `override: true`; sem a chave, o embutido fica e o conflito é
   registrado (nota de `inventario/agent-core-v2-28.md`).
3. `kimi -p '/goal ...'` sai com 0 (concluído), 3 (bloqueado) ou 6 (pausado) e um resumo JSON (`apps/kimi-code/src/cli/goal-prompt.ts`).
4. `KIMI_MODEL_*` cria provedor e modelo efêmeros sem gravar no config
   (`packages/agent-core-v2/src/app/kosongConfig/envOverlay.ts:87`).

## Como o Nycode faz

1. `/skill:<nome>` só no início (`_expandSkillCommand`, `packages/coding-agent/src/core/agent-session.ts:2535`).
2. Agente de diretório substitui o embutido por precedência, sem aviso (`packages/coding-agent/src/extensions/subagent/registry/agents.ts:568`).
3. Goal em `-p` termina com o código do processo, sem distinguir concluído de impossível.
4. Modelo por `--model`; sem variável de ambiente equivalente verificada nesta auditoria.

## Benefício

Pequenos ganhos de uso e automação; o item 2 evita trocar sem querer um agente embutido revisado (por exemplo `Explore`).

## Custo e riscos

Muito baixo. Item 4: confirmar antes se `--model` cobre os casos de CI; se cobrir, descartar o item.

## Spec de execução

1. `_expandSkillCommand`: expandir cada `/skill:<nome>` válido em qualquer posição, na ordem, sem duplicar.
2. `agents.ts`: nome igual a embutido sem `override: true` no frontmatter mantém o embutido e emite aviso; com a chave,
   substitui.
3. `extensions/goal` + `modes/print-mode.ts`: códigos 0 (met), 3 (impossible), 6 (orçamento esgotado), mais uma linha JSON
   final em `--mode json`.
4. Testes por item.

## Aceite

Testes; documentação dos códigos em `docs/`.

## Rollback

Reverter por item.
