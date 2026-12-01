# 11. Permissões, aprovações e trust: Kimi Code x nycode

Escopo: como uma chamada de ferramenta é liberada, pedida ou negada; modos; regras configuráveis; trust de workspace.

## Kimi Code

1. Cadeia ordenada de políticas (`packages/agent-core-v2/src/agent/permissionGate/permissionGateService.ts:20`,
   `permissionPolicy/permissionPolicyService.ts:27`); `dangerous-command-ask` vale até em `yolo`.
2. Regras `allow`/`ask`/`deny` no formato `Tool(padrão)` em quatro escopos: `turn-override`, `session-runtime`,
   `project` (só com workspace confiável, `permissionRules/projectPermissionRulesService.ts:51`) e `user`
   (`packages/agent-core-v2/src/agent/permissionRules/permissionRulesService.ts:26`); `[[permission.rules]]` vale também em `-p` (`apps/kimi-code/CHANGELOG.md`, 2.6.0).
   Aprovações "para a sessão" ficam no journal (`permissionPolicy/policies/session-approval-history.ts:9`).
3. Desde a 2.8.0, em "Always Ask", comandos bash provados só leitura por análise estática são liberados sem pergunta; uma
   regra `ask` volta a pedir (CHANGELOG 2.8.0; classificador `apps/kimi-code/src/utils/readonly-bash.ts:183`).
4. Negação a subagente leva instrução para não repetir nem contornar (`toolApproval/toolApprovalService.ts:257`).
5. Trust de workspace com divulgação detalhada do que será ativado: servidores MCP do projeto com comando ou URL,
   diretórios extras, skills, `AGENTS.md`, perfis de agente (`packages/agent-core-v2/src/workspace/workspaceTrust/trustDisclosureService.ts:67`); trust
   agregado por várias raízes (`packages/agent-core-v2/src/workspace/workspaceTrust/workspaceTrustStore.ts:241`). Modos ACP: `default`, `plan`, `auto`, `yolo`
   (`packages/acp-server/src/modes.ts:4-25`).

## nycode

1. `gateToolCall` (`packages/coding-agent/src/core/permissions/gate.ts:59`) com motor `decide`
   (`guard/decide.ts:55`) de regras embutidas; em caso de dúvida pergunta `Allow <tool>?` (`gate.ts:72`).
2. Modos `default`, `acceptEdits` (alias `auto`), `plan`, `bypassPermissions` (`guard/modes/decide.ts:5-11`) e bypass
   independente (`permissions/bypass-state.ts`).
3. Não há regras `allow`/`ask`/`deny` configuráveis por usuário ou projeto nem "permitir nesta sessão"; a sintaxe
   `Tool(especificador)` existe só em filtros `if` de hooks (`extensions/hooks/matcher.ts:232`). A matriz de
   compatibilidade com Claude marca `permissions` como parcial (`extensions/claude-compat/matrix.ts:194-199`).
4. Classificador só leitura conservador (`guard/modes/classify.ts`), sem liberar `git`/`gh` de leitura.
5. Trust por projeto com digest (`core/project-trust.ts:25`, `staleDigest`) e teste booleano de recursos que exigem
   trust (`hasTrustRequiringProjectResources`, `core/trust-manager.ts:337`); o prompt não lista o que será ativado.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Regras configuráveis | `Tool(padrão)` em 4 escopos | não há | Kimi: o usuário libera `Bash(npm test)` uma vez e não é mais perguntado |
| Aprovação por sessão | sim, no journal | não | Kimi: menos interrupções |
| Bash só leitura | liberado por AST | classificação conservadora | Kimi: menos aprovações falsas |
| Guard embutido | políticas + `dangerous-command-ask` | motor `decide` com regras de bloqueio sempre ativas | empate; o nycode tem lista "always deny" própria |
| Divulgação no trust | lista o que ativa | aviso genérico | Kimi: o usuário vê o MCP que vai rodar antes de confiar |
| Instrução a subagente negado | sim | não | Kimi: evita contorno por outra tool |

## Impacto

- Tokens: regras e aprovação por sessão economizam turnos de pergunta; zero tokens no prompt.
- Assertividade: neutra para regras; a instrução a subagente negado muda texto que o modelo vê.
- Manutenção: média (formato de regra, persistência, escopos).

## Candidatos a achado

1. **KC10. Regras `allow`/`ask`/`deny` por `Tool(padrão)` em `settings.json` de usuário e projeto (projeto só com
   trust)** (A): avaliadas antes do motor `decide`, nunca abaixo da lista "always deny". Custo: M (`core/permissions/gate.ts`,
   `core/settings-manager.ts`, matcher reaproveitado de `extensions/hooks/matcher.ts`). Novo; completa a linha
   `permissions` da matriz Claude.
2. **KC11. "Permitir nesta sessão" no prompt de aprovação** (A): lembra a decisão por ferramenta e padrão até o fim da
   sessão. Custo: P (`gate.ts`). Novo.
3. **KC12. Divulgação do que o trust ativa** (A): listar servidores MCP com comando/URL, hooks, skills e
   `AGENTS.md` do projeto no prompt de trust. Custo: P-M (`core/project-trust.ts`, `core/trust-manager.ts`). Novo;
   complementa o zcode achado 04 (trust por digest).
4. **KC13. Liberação de bash só leitura em modo default** (B): depende do classificador por AST (KB12, codex 11).
5. **KC14. Instrução anti-contorno em negação a subagente** (B): texto curto no resultado negado. Custo: P. Novo.

## Veredito

Esta é a área com mais ganho prático para o usuário: regras configuráveis, aprovação por sessão e divulgação no trust
são classe A e reduzem interrupções sem afrouxar o guard.
