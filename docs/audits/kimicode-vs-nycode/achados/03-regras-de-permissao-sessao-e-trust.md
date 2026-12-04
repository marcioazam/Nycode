# 03. Regras allow/ask/deny configuráveis, "permitir nesta sessão" e divulgação no trust

- Classe: **A** · Prioridade: P1 · Tamanho: M · Candidatos: KC10, KC11, KC12
- Área: [11. Permissões, aprovações e trust](../comparacoes/11-permissoes-e-aprovacoes.md)

## O que o Kimi Code faz

1. Regras `allow`/`ask`/`deny` no formato `Tool(padrão)` em quatro escopos; as de projeto só valem com workspace confiável
   (`packages/agent-core-v2/src/agent/permissionRules/projectPermissionRulesService.ts:51`,
   `packages/agent-core-v2/src/agent/permissionRules/permissionRulesService.ts:26`). `[[permission.rules]]` vale também em
   `-p` (CHANGELOG 2.6.0).
2. Aprovação "para a sessão" gravada no journal
   (`packages/agent-core-v2/src/agent/permissionPolicy/policies/session-approval-history.ts:9`).
3. Antes de confiar numa pasta, lista o que será ativado: servidores MCP do projeto com comando ou URL, diretórios extras,
   skills, `AGENTS.md` e perfis de agente (`packages/agent-core-v2/src/workspace/workspaceTrust/trustDisclosureService.ts:67`).

## Como o Nycode faz

`gateToolCall` (`packages/coding-agent/src/core/permissions/gate.ts:59`) com regras embutidas do motor `decide`; quando
pergunta, é `Allow <tool>?` por chamada (`gate.ts:72`), sem memória na sessão. Não há regras configuráveis (a matriz de
compatibilidade com Claude marca `permissions` como parcial, `extensions/claude-compat/matrix.ts:194-199`). O prompt de trust
(`core/project-trust.ts:25`) é genérico; `hasTrustRequiringProjectResources` (`core/trust-manager.ts:337`) só diz sim ou não.

Exemplo: em modo default, `npm test` é perguntado em toda chamada da sessão; o usuário não tem como dizer "libere
`Bash(npm test)` neste projeto". No trust, o usuário não vê que o projeto traz um MCP stdio `npx algum-pacote`.

## Benefício

Menos interrupções sem afrouxar o guard; decisão de trust informada. Zero tokens no prompt do modelo.

## Custo e riscos

Médio. Riscos: uma regra `allow` larga demais; mitigação: a lista "always deny" do guard e o `dangerous-command` continuam
acima das regras do usuário, e regras de projeto só valem com trust.

## Licença

Formato `Tool(especificador)` é o do Claude Code, já usado no Nycode em filtros de hook; nada copiado do Kimi.

## Spec de execução

1. Contrato em `settings.json` (usuário e `.nycode/settings.json` de projeto):
   `"permissions": { "allow": ["Bash(npm test)"], "ask": [], "deny": ["Edit(**/.env*)"] }`. Ordem: always-deny embutido →
   `deny` → `ask` → `allow` → motor `decide`.
2. Matcher: reutilizar o especificador de `extensions/hooks/matcher.ts:232` (mesma semântica de `Tool(especificador)`),
   movendo-o para `core/permissions/` se o gate precisar dele fora da extensão.
3. `gate.ts`: no `confirm`, oferecer "Sim", "Sim nesta sessão (mesmo padrão)", "Não"; guardar em memória do `AgentSession`.
4. Trust: `describeTrustActivation(cwd)` em `core/trust-manager.ts` devolve a lista de MCP (comando/URL), hooks, skills e
   arquivos de contexto do projeto; `formatProjectTrustPrompt` mostra a lista.
5. Testes: tabela de precedência (deny ganha de allow; always-deny ganha de tudo; regra de projeto ignorada sem trust);
   aprovação de sessão não vaza para outra sessão; prompt de trust lista um MCP de projeto de exemplo.

## Aceite

- `Bash(npm test)` em `allow` não pergunta; `Bash(rm -rf /)` continua bloqueado mesmo com `allow: ["Bash(*)"]`.
- Atualizar a linha `permissions` em `claude-compat/matrix.ts` para `exact` só se a semântica bater com a do Claude Code.

## Rollback

Reverter; sem regras no `settings.json` o comportamento é o atual.
