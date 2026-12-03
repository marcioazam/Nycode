# 19. Skills e comandos: Kimi Code x Nycode

Escopo: descoberta, carga e invocação de skills; comandos de barra; segurança de executáveis chamados pelo harness.

## Kimi Code

1. Tool `Skill` para qualquer skill (`packages/agent-core-v2/src/features/skill/tools/skillTool.ts:94`, descrição de 164
   tokens) com profundidade máxima 3 (`MAX_SKILL_QUERY_DEPTH`, `skill/tools/skill.ts:7`), sub-skills e conteúdo grande
   salvo em arquivo. Desde a 2.6.0 o prompt manda usar a tool `Skill` em vez de ler o arquivo (CHANGELOG 2.6.0).
2. Catálogo reativo com watcher e troca sem janela cega (`WorkspaceSkillCatalogService`, nota de
   `inventario/agent-core-v2-22.md`); skills de vários diretórios mescladas com precedência do primário (CHANGELOG 2.5.0);
   skills de plugin qualificadas como `<pluginId>:<skill>` (2.3.0).
3. Skill invocada em qualquer posição do prompt (`apps/kimi-code/src/tui/utils/inline-skill-tokens.ts:33`) e várias
   skills por mensagem.
4. Skills embutidas grandes (por exemplo `import-from-cc-codex.md`, 5.550 tokens; `update-config.md`, 2.453) só entram
   quando invocadas.
5. Executáveis auxiliares resolvidos no `PATH` excluindo qualquer candidato dentro do `cwd`
   (`apps/kimi-code/src/utils/process/resolve-command.ts:55`).

## Nycode

1. `loadSkills` (`packages/coding-agent/src/core/skills.ts:470`) lista as skills no prompt; o modelo lê o `SKILL.md`
   com `read`. Só skills de plugin têm tool (`plugin_skill`,
   `packages/coding-agent/src/extensions/skills-compat/plugin-skills.ts:170`).
2. `/skill:<nome>` expandido só no início da mensagem (`_expandSkillCommand`,
   `packages/coding-agent/src/core/agent-session.ts:2535`, chamado em `:2467`).
3. Recarga por `/reload` (`core/resource-loader.ts`), sem watcher.
4. Achados irmãos já cobrem orçamento do catálogo (codex 16), reparo de YAML e limites (codex 33), ciclos e symlinks
   (zcode 17) e `PATH` sem `cwd` para git/fd/rg (zcode 16).

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Invocação pelo modelo | tool `Skill` | `read` do `SKILL.md` | empate funcional; a tool do Kimi custa 164 tokens fixos e o Nycode usa o `read` que já existe |
| Skill no meio do prompt | sim, várias | só no início | Kimi em ergonomia |
| Recarga | watcher | `/reload` | Kimi; o Nycode evita watcher em árvores grandes |
| Executável plantado no repo | excluído | coberto pelo zcode 16 | empate após o zcode 16 |

## Candidatos a achado

1. **KC18. `/skill:<nome>` em qualquer posição e várias por mensagem** (A): expandir todos os tokens válidos, não só o
   inicial. Custo: P (`core/agent-session.ts:2535`). Novo; não muda o prompt de sistema.
2. **KC19. Tool `Skill` geral** (C): custo fixo de schema sem ganho sobre `read`.
3. **KC20. Watcher de skills** (B, duplicado): coberto pelo zcode achado 10 (catálogo incremental).
4. **KC21. `PATH` sem `cwd`** (C, duplicado): zcode achado 16.

## Veredito

Equivalentes; só a expansão de skill em qualquer posição é ganho novo e barato.
