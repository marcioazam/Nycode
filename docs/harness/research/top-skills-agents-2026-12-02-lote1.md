<!-- markdownlint-disable -->

# Top Skills e Top Agents — links verificados (lote 1 de 2)

> Registro: relatório de pesquisa externa entregue pelo dono em 2026-12-02 e gravado sem alteração de conteúdo.
> Dado de terceiros, não autoridade: nenhum item foi instalado nem auditado aqui. Instalar qualquer item exige
> intake (`presente-de-grego`) e aprovação item a item. O lote 2 (CSV da Parte 2 e fontes pendentes) ainda não chegou.

Entreguei 80 skills e 84 agents, e não 100 de cada. Só entrou item com caminho conferido no repositório de origem. O resto ficaria inventado ou fraco. O núcleo para o seu CORE é este: superpowers (obra), mattpocock/skills, addyosmani/agent-skills, anthropics/skills e trailofbits/skills nas skills. Nos agents, os oficiais da Anthropic (feature-dev e pr-review-toolkit) e um subconjunto curto de ECC, wshobson e VoltAgent.

## TL;DR
- **Skills: 80 itens.** O topo S é verification-before-completion, systematic-debugging, grill-with-docs, tdd, writing-plans, code-review-and-quality, skill-creator e differential-review. No skills.sh, em 13/09/2026, find-skills tinha 3.4M installs e grill-me 1.1M. Em 12/11/2026, brainstorming tinha 425.9K e systematic-debugging 329.9K.
- **Agents: 84 itens.** O topo S é code-explorer, code-architect e code-reviewer (feature-dev), pr-test-analyzer, os security reviewers (ECC e addyosmani) e o codebase_investigator do Gemini CLI. Segundo a página do repo no GitHub, wshobson/agents tem 199 agents, 185 skills e 103 commands em 93 plugins, e 41.9k stars. Outro trecho do README já cita 202 agents, então as contagens mudam rápido. VoltAgent/awesome-claude-code-subagents tem 26.9k stars e 3.1k forks e se descreve como uma coleção de 161+ subagents em 10 categorias. Ambos são grandes demais para instalar inteiros: escolha a dedo.
- **Verificação:** "sim" quer dizer que o arquivo ou a pasta apareceu numa listagem do GitHub que eu mesmo abri ou que veio na busca. "parcial" quer dizer que o caminho vem do catálogo oficial do próprio repo (README ou docs), mas o arquivo não foi aberto. "não" quer dizer que só o repo foi confirmado. O CSV da Parte 2 vem no lote 2.

**Tiers:** S = instale já · A = forte para o core · B = situacional ou específico de stack · R = referência para estudar.

## Parte 1 — Top Skills (80)

| # | Skill | Link direto | Repo/Autor | Subcategoria | Tier | Para que serve | Verificado |
|---|---|---|---|---|---|---|---|
| 1 | verification-before-completion | https://github.com/obra/superpowers/tree/main/skills/verification-before-completion | obra/superpowers | testes/TDD | S | Proíbe declarar "pronto" sem rodar e ler a verificação | sim |
| 2 | systematic-debugging | https://github.com/obra/superpowers/tree/main/skills/systematic-debugging | obra/superpowers | debugging | S | Causa raiz em 4 fases antes de qualquer fix | sim |
| 3 | grill-with-docs | https://github.com/mattpocock/skills/tree/main/skills/engineering/grill-with-docs | mattpocock | planejamento | S | Entrevista o plano e grava glossário e ADRs | sim |
| 4 | tdd | https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd | mattpocock | testes/TDD | S | Loop red-green-refactor enxuto, aplicável a qualquer stack | sim |
| 5 | writing-plans | https://github.com/obra/superpowers/tree/main/skills/writing-plans | obra/superpowers | planejamento | S | Plano de implementação em tarefas pequenas e verificáveis | sim |
| 6 | code-review-and-quality | https://github.com/addyosmani/agent-skills/tree/main/skills/code-review-and-quality | addyosmani | review | S | Review em 5 eixos com severidade e tamanho de mudança | sim |
| 7 | skill-creator | https://github.com/anthropics/skills/tree/main/skills/skill-creator | anthropics | meta-skills | S | Criar, avaliar e otimizar o trigger de skills | sim |
| 8 | subagent-driven-development | https://github.com/obra/superpowers/tree/main/skills/subagent-driven-development | obra/superpowers | planejamento | S | Executa o plano com subagente por tarefa e review | sim |
| 9 | using-git-worktrees | https://github.com/obra/superpowers/tree/main/skills/using-git-worktrees | obra/superpowers | git/PR | S | Isola cada trabalho num worktree | sim |
| 10 | brainstorming | https://github.com/obra/superpowers/tree/main/skills/brainstorming | obra/superpowers | planejamento | S | Refina a ideia em design antes de codar | sim |
| 11 | grilling | https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling | mattpocock | planejamento | S | Primitivo de entrevista usado por grill-me e grill-with-docs | sim |
| 12 | improve-codebase-architecture | https://github.com/mattpocock/skills/tree/main/skills/engineering/improve-codebase-architecture | mattpocock | arquitetura | S | Encontra módulos rasos e propõe deep modules | sim |
| 13 | differential-review | https://github.com/trailofbits/skills/tree/main/plugins/differential-review/skills/differential-review | trailofbits | segurança | S | Review de segurança de diff com blast radius | sim |
| 14 | executing-plans | https://github.com/obra/superpowers/tree/main/skills/executing-plans | obra/superpowers | planejamento | S | Executa o plano com ledger, TDD e checkpoints | sim |
| 15 | mcp-builder | https://github.com/anthropics/skills/tree/main/skills/mcp-builder | anthropics | meta-skills | S | Guia para MCP servers (Python/TS SDK v2) | sim |
| 16 | diagnosing-bugs | https://github.com/mattpocock/skills/tree/main/skills/engineering/diagnosing-bugs | mattpocock | debugging | A | Reproduzir, minimizar, hipótese, instrumentar, corrigir | sim |
| 17 | domain-modeling | https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling | mattpocock | docs/ADR | A | Mantém GLOSSARY.md e ADRs vivos | sim |
| 18 | planning-and-task-breakdown | https://github.com/addyosmani/agent-skills/tree/main/skills/planning-and-task-breakdown | addyosmani | planejamento | A | Quebra o spec em tarefas ordenadas | sim |
| 19 | test-driven-development | https://github.com/obra/superpowers/tree/main/skills/test-driven-development | obra/superpowers | testes/TDD | A | TDD estrito com guia de bons testes | sim |
| 20 | requesting-code-review | https://github.com/obra/superpowers/tree/main/skills/requesting-code-review | obra/superpowers | review | A | Dispara review em subagente com template próprio | sim |
| 21 | receiving-code-review | https://github.com/obra/superpowers/tree/main/skills/receiving-code-review | obra/superpowers | review | A | Avalia o feedback tecnicamente em vez de concordar cegamente | sim |
| 22 | security-and-hardening | https://github.com/addyosmani/agent-skills/tree/main/skills/security-and-hardening | addyosmani | segurança | A | OWASP, validação de input, menor privilégio | sim |
| 23 | insecure-defaults | https://github.com/trailofbits/skills/tree/main/plugins/insecure-defaults | trailofbits | segurança | A | Caça defaults fail-open com verificador refutador | parcial |
| 24 | sharp-edges | https://github.com/trailofbits/skills/tree/main/plugins/sharp-edges | trailofbits | segurança | A | APIs perigosas, configs e footguns | parcial |
| 25 | writing-skills | https://github.com/obra/superpowers/tree/main/skills/writing-skills | obra/superpowers | meta-skills | A | Escrever skills com teste de pressão (TDD para docs) | sim |
| 26 | dispatching-parallel-agents | https://github.com/obra/superpowers/tree/main/skills/dispatching-parallel-agents | obra/superpowers | planejamento | A | Paraleliza tarefas independentes em subagentes | sim |
| 27 | finishing-a-development-branch | https://github.com/obra/superpowers/tree/main/skills/finishing-a-development-branch | obra/superpowers | git/PR | A | Fecha a branch: merge, PR ou descarte, com testes | sim |
| 28 | context-engineering | https://github.com/addyosmani/agent-skills/tree/main/skills/context-engineering | addyosmani | eficiência de tokens | A | Organiza o contexto e as regras do agente | sim |
| 29 | incremental-implementation | https://github.com/addyosmani/agent-skills/tree/main/skills/incremental-implementation | addyosmani | código/refactor | A | Fatias verticais pequenas e testadas | sim |
| 30 | debugging-and-error-recovery | https://github.com/addyosmani/agent-skills/tree/main/skills/debugging-and-error-recovery | addyosmani | debugging | A | Triagem de falhas e recuperação segura | sim |
| 31 | code-simplification | https://github.com/addyosmani/agent-skills/tree/main/skills/code-simplification | addyosmani | código/refactor | A | Reduz complexidade sem mudar comportamento | sim |
| 32 | documentation-and-adrs | https://github.com/addyosmani/agent-skills/tree/main/skills/documentation-and-adrs | addyosmani | docs/ADR | A | ADRs e docs mínimos úteis | sim |
| 33 | git-workflow-and-versioning | https://github.com/addyosmani/agent-skills/tree/main/skills/git-workflow-and-versioning | addyosmani | git/PR | A | Commits atômicos, branches e versionamento | sim |
| 34 | interview-me | https://github.com/addyosmani/agent-skills/tree/main/skills/interview-me | addyosmani | planejamento | A | Levanta requisitos com uma pergunta por vez | sim |
| 35 | constraint-driven-development | https://github.com/addyosmani/agent-skills/tree/main/skills/constraint-driven-development | addyosmani | testes/TDD | A | CONSTRAINTS.md e detecção de barra rebaixada no diff | sim |
| 36 | doubt-driven-development | https://github.com/addyosmani/agent-skills/tree/main/skills/doubt-driven-development | addyosmani | review | A | Revisão adversarial em contexto limpo | sim |
| 37 | webapp-testing | https://github.com/anthropics/skills/tree/main/skills/webapp-testing | anthropics | testes/TDD | A | Testa web local com Playwright e scripts | sim |
| 38 | code-review | https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review | mattpocock | review | A | Review do fim da cadeia spec→tickets→implement | sim |
| 39 | research | https://github.com/mattpocock/skills/tree/main/skills/engineering/research | mattpocock | pesquisa | A | Pesquisa estruturada antes de decidir | sim |
| 40 | to-spec | https://github.com/mattpocock/skills/tree/main/skills/engineering/to-spec | mattpocock | planejamento | A | Converte a conversa em spec | sim |
| 41 | codebase-design | https://github.com/mattpocock/skills/tree/main/skills/engineering/codebase-design | mattpocock | arquitetura | A | Desenho de módulos e interfaces | sim |
| 42 | handoff | https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff | mattpocock | eficiência de tokens | A | Passa o contexto para uma nova sessão | sim |
| 43 | code-review (Sentry) | https://github.com/getsentry/skills/tree/main/skills/code-review | getsentry | review | A | Checklist de review: runtime, perf, segurança | sim |
| 44 | commit | https://github.com/getsentry/skills/tree/main/skills/commit | getsentry | git/PR | A | Conventional commits, branch obrigatória fora da main | parcial |
| 45 | security-review | https://github.com/getsentry/skills/tree/main/skills/security-review | getsentry | segurança | A | Review de vulnerabilidades em código | parcial |
| 46 | gha-security-review | https://github.com/getsentry/skills/tree/main/skills/gha-security-review | getsentry | segurança | A | Exploração de workflows do GitHub Actions | parcial |
| 47 | agentic-actions-auditor | https://github.com/trailofbits/skills/tree/main/plugins/agentic-actions-auditor | trailofbits | segurança | A | Audita Actions que rodam agentes de IA | parcial |
| 48 | supply-chain-risk-auditor | https://github.com/trailofbits/skills/tree/main/plugins/supply-chain-risk-auditor | trailofbits | segurança | A | Risco de dependências e supply chain | parcial |
| 49 | static-analysis | https://github.com/trailofbits/skills/tree/main/plugins/static-analysis | trailofbits | segurança | A | CodeQL, Semgrep e SARIF | parcial |
| 50 | terraform-style-guide | https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/terraform-style-guide | hashicorp | DevOps/infra | A | HCL no padrão oficial, com fmt e validate | sim |
| 51 | observability-and-instrumentation | https://github.com/addyosmani/agent-skills/tree/main/skills/observability-and-instrumentation | addyosmani | DevOps/infra | A | Logs, métricas e traces desde o código | sim |
| 52 | ci-cd-and-automation | https://github.com/addyosmani/agent-skills/tree/main/skills/ci-cd-and-automation | addyosmani | DevOps/infra | A | Quality gates automáticos em CI | sim |
| 53 | performance-optimization | https://github.com/addyosmani/agent-skills/tree/main/skills/performance-optimization | addyosmani | código/refactor | A | Medir antes de otimizar | sim |
| 54 | deprecation-and-migration | https://github.com/addyosmani/agent-skills/tree/main/skills/deprecation-and-migration | addyosmani | arquitetura | A | Migrações e remoções seguras | sim |
| 55 | shipping-and-launch | https://github.com/addyosmani/agent-skills/tree/main/skills/shipping-and-launch | addyosmani | DevOps/infra | A | Checklist de go-live e rollback | sim |
| 56 | frontend-ui-engineering | https://github.com/addyosmani/agent-skills/tree/main/skills/frontend-ui-engineering | addyosmani | frontend/UI | A | UI de produção com acessibilidade | sim |
| 57 | frontend-design | https://github.com/anthropics/skills/tree/main/skills/frontend-design | anthropics | frontend/UI | A | Fuga do visual genérico de IA | sim |
| 58 | react-best-practices | https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices | vercel-labs | frontend/UI | B | Regras de performance React/Next por impacto | sim |
| 59 | composition-patterns | https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns | vercel-labs | frontend/UI | B | Compound components em vez de props booleanas | sim |
| 60 | grill-me | https://github.com/mattpocock/skills/tree/main/skills/productivity/grill-me | mattpocock | planejamento | B | Atalho de uma linha; exige grilling instalado | sim |
| 61 | implement | https://github.com/mattpocock/skills/tree/main/skills/engineering/implement | mattpocock | código/refactor | B | Implementa ticket da cadeia mattpocock | sim |
| 62 | prototype | https://github.com/mattpocock/skills/tree/main/skills/engineering/prototype | mattpocock | código/refactor | B | Protótipo descartável para validar a ideia | sim |
| 63 | pr | https://github.com/mattpocock/skills/tree/main/skills/engineering/pr | mattpocock | git/PR | B | Monta a PR com descrição útil | sim |
| 64 | retro | https://github.com/mattpocock/skills/tree/main/skills/engineering/retro | mattpocock | docs/ADR | B | Retro da sessão e aprendizados | sim |
| 65 | setup-matt-pocock-skills | https://github.com/mattpocock/skills/tree/main/skills/engineering/setup-matt-pocock-skills | mattpocock | meta-skills | B | Config por repo exigida pelas skills mattpocock | sim |
| 66 | writing-for-agents | https://github.com/mattpocock/skills/tree/main/skills/productivity/writing-for-agents | mattpocock | meta-skills | B | Escrever prompts e docs para agentes | sim |
| 67 | using-superpowers | https://github.com/obra/superpowers/tree/main/skills/using-superpowers | obra/superpowers | meta-skills | B | Bootstrap que força o uso de skills (invasivo) | sim |
| 68 | using-agent-skills | https://github.com/addyosmani/agent-skills/tree/main/skills/using-agent-skills | addyosmani | meta-skills | B | Roteador: qual skill usar em cada fase | sim |
| 69 | skill-scanner | https://github.com/getsentry/skills/tree/main/skills/skill-scanner | getsentry | segurança | B | Escaneia skills de terceiros antes de instalar | parcial |
| 70 | fp-check | https://github.com/trailofbits/skills/tree/main/plugins/fp-check | trailofbits | segurança | B | Verifica falsos positivos de achados | parcial |
| 71 | audit-context-building | https://github.com/trailofbits/skills/tree/main/plugins/audit-context-building | trailofbits | segurança | B | Contexto profundo, função a função, antes de auditar | parcial |
| 72 | semgrep-rule-creator | https://github.com/trailofbits/skills/tree/main/plugins/semgrep-rule-creator | trailofbits | segurança | B | Cria regras Semgrep customizadas | parcial |
| 73 | trailmark | https://github.com/trailofbits/skills/tree/main/plugins/trailmark | trailofbits | segurança | B | Grafo de código, diagramas e review estrutural | sim |
| 74 | doc-coauthoring | https://github.com/anthropics/skills/tree/main/skills/doc-coauthoring | anthropics | docs/ADR | B | Coautoria guiada de docs técnicos | sim |
| 75 | claude-api | https://github.com/anthropics/skills/tree/main/skills/claude-api | anthropics | dados | B | Uso correto da API e SDK da Anthropic | sim |
| 76 | terraform-test | https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/terraform-test | hashicorp | DevOps/infra | B | Testes nativos de Terraform | parcial |
| 77 | refactor-module | https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/refactor-module | hashicorp | DevOps/infra | B | Refatora módulos Terraform | parcial |
| 78 | aws-ami-builder | https://github.com/hashicorp/agent-skills/tree/main/plugins/packer/skills/aws-ami-builder | hashicorp | DevOps/infra | B | Build de AMI com Packer | parcial |
| 79 | find-skills | https://github.com/vercel-labs/skills | vercel-labs | meta-skills | R | Descobre e instala skills via skills.sh | não |
| 80 | agent-browser | https://github.com/vercel-labs/agent-browser | vercel-labs | testes/TDD | R | Automação de browser via CLI para agentes | não |

```csv
rank,nome,url,repo,subcategoria,tier,verificado
1,verification-before-completion,https://github.com/obra/superpowers/tree/main/skills/verification-before-completion,obra/superpowers,testes/TDD,S,sim
2,systematic-debugging,https://github.com/obra/superpowers/tree/main/skills/systematic-debugging,obra/superpowers,debugging,S,sim
3,grill-with-docs,https://github.com/mattpocock/skills/tree/main/skills/engineering/grill-with-docs,mattpocock/skills,planejamento,S,sim
4,tdd,https://github.com/mattpocock/skills/tree/main/skills/engineering/tdd,mattpocock/skills,testes/TDD,S,sim
5,writing-plans,https://github.com/obra/superpowers/tree/main/skills/writing-plans,obra/superpowers,planejamento,S,sim
6,code-review-and-quality,https://github.com/addyosmani/agent-skills/tree/main/skills/code-review-and-quality,addyosmani/agent-skills,review,S,sim
7,skill-creator,https://github.com/anthropics/skills/tree/main/skills/skill-creator,anthropics/skills,meta-skills,S,sim
8,subagent-driven-development,https://github.com/obra/superpowers/tree/main/skills/subagent-driven-development,obra/superpowers,planejamento,S,sim
9,using-git-worktrees,https://github.com/obra/superpowers/tree/main/skills/using-git-worktrees,obra/superpowers,git/PR,S,sim
10,brainstorming,https://github.com/obra/superpowers/tree/main/skills/brainstorming,obra/superpowers,planejamento,S,sim
11,grilling,https://github.com/mattpocock/skills/tree/main/skills/productivity/grilling,mattpocock/skills,planejamento,S,sim
12,improve-codebase-architecture,https://github.com/mattpocock/skills/tree/main/skills/engineering/improve-codebase-architecture,mattpocock/skills,arquitetura,S,sim
13,differential-review,https://github.com/trailofbits/skills/tree/main/plugins/differential-review/skills/differential-review,trailofbits/skills,segurança,S,sim
14,executing-plans,https://github.com/obra/superpowers/tree/main/skills/executing-plans,obra/superpowers,planejamento,S,sim
15,mcp-builder,https://github.com/anthropics/skills/tree/main/skills/mcp-builder,anthropics/skills,meta-skills,S,sim
16,diagnosing-bugs,https://github.com/mattpocock/skills/tree/main/skills/engineering/diagnosing-bugs,mattpocock/skills,debugging,A,sim
17,domain-modeling,https://github.com/mattpocock/skills/tree/main/skills/engineering/domain-modeling,mattpocock/skills,docs/ADR,A,sim
18,planning-and-task-breakdown,https://github.com/addyosmani/agent-skills/tree/main/skills/planning-and-task-breakdown,addyosmani/agent-skills,planejamento,A,sim
19,test-driven-development,https://github.com/obra/superpowers/tree/main/skills/test-driven-development,obra/superpowers,testes/TDD,A,sim
20,requesting-code-review,https://github.com/obra/superpowers/tree/main/skills/requesting-code-review,obra/superpowers,review,A,sim
21,receiving-code-review,https://github.com/obra/superpowers/tree/main/skills/receiving-code-review,obra/superpowers,review,A,sim
22,security-and-hardening,https://github.com/addyosmani/agent-skills/tree/main/skills/security-and-hardening,addyosmani/agent-skills,segurança,A,sim
23,insecure-defaults,https://github.com/trailofbits/skills/tree/main/plugins/insecure-defaults,trailofbits/skills,segurança,A,parcial
24,sharp-edges,https://github.com/trailofbits/skills/tree/main/plugins/sharp-edges,trailofbits/skills,segurança,A,parcial
25,writing-skills,https://github.com/obra/superpowers/tree/main/skills/writing-skills,obra/superpowers,meta-skills,A,sim
26,dispatching-parallel-agents,https://github.com/obra/superpowers/tree/main/skills/dispatching-parallel-agents,obra/superpowers,planejamento,A,sim
27,finishing-a-development-branch,https://github.com/obra/superpowers/tree/main/skills/finishing-a-development-branch,obra/superpowers,git/PR,A,sim
28,context-engineering,https://github.com/addyosmani/agent-skills/tree/main/skills/context-engineering,addyosmani/agent-skills,eficiência de tokens,A,sim
29,incremental-implementation,https://github.com/addyosmani/agent-skills/tree/main/skills/incremental-implementation,addyosmani/agent-skills,código/refactor,A,sim
30,debugging-and-error-recovery,https://github.com/addyosmani/agent-skills/tree/main/skills/debugging-and-error-recovery,addyosmani/agent-skills,debugging,A,sim
31,code-simplification,https://github.com/addyosmani/agent-skills/tree/main/skills/code-simplification,addyosmani/agent-skills,código/refactor,A,sim
32,documentation-and-adrs,https://github.com/addyosmani/agent-skills/tree/main/skills/documentation-and-adrs,addyosmani/agent-skills,docs/ADR,A,sim
33,git-workflow-and-versioning,https://github.com/addyosmani/agent-skills/tree/main/skills/git-workflow-and-versioning,addyosmani/agent-skills,git/PR,A,sim
34,interview-me,https://github.com/addyosmani/agent-skills/tree/main/skills/interview-me,addyosmani/agent-skills,planejamento,A,sim
35,constraint-driven-development,https://github.com/addyosmani/agent-skills/tree/main/skills/constraint-driven-development,addyosmani/agent-skills,testes/TDD,A,sim
36,doubt-driven-development,https://github.com/addyosmani/agent-skills/tree/main/skills/doubt-driven-development,addyosmani/agent-skills,review,A,sim
37,webapp-testing,https://github.com/anthropics/skills/tree/main/skills/webapp-testing,anthropics/skills,testes/TDD,A,sim
38,code-review,https://github.com/mattpocock/skills/tree/main/skills/engineering/code-review,mattpocock/skills,review,A,sim
39,research,https://github.com/mattpocock/skills/tree/main/skills/engineering/research,mattpocock/skills,pesquisa,A,sim
40,to-spec,https://github.com/mattpocock/skills/tree/main/skills/engineering/to-spec,mattpocock/skills,planejamento,A,sim
41,codebase-design,https://github.com/mattpocock/skills/tree/main/skills/engineering/codebase-design,mattpocock/skills,arquitetura,A,sim
42,handoff,https://github.com/mattpocock/skills/tree/main/skills/productivity/handoff,mattpocock/skills,eficiência de tokens,A,sim
43,code-review-sentry,https://github.com/getsentry/skills/tree/main/skills/code-review,getsentry/skills,review,A,sim
44,commit,https://github.com/getsentry/skills/tree/main/skills/commit,getsentry/skills,git/PR,A,parcial
45,security-review,https://github.com/getsentry/skills/tree/main/skills/security-review,getsentry/skills,segurança,A,parcial
46,gha-security-review,https://github.com/getsentry/skills/tree/main/skills/gha-security-review,getsentry/skills,segurança,A,parcial
47,agentic-actions-auditor,https://github.com/trailofbits/skills/tree/main/plugins/agentic-actions-auditor,trailofbits/skills,segurança,A,parcial
48,supply-chain-risk-auditor,https://github.com/trailofbits/skills/tree/main/plugins/supply-chain-risk-auditor,trailofbits/skills,segurança,A,parcial
49,static-analysis,https://github.com/trailofbits/skills/tree/main/plugins/static-analysis,trailofbits/skills,segurança,A,parcial
50,terraform-style-guide,https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/terraform-style-guide,hashicorp/agent-skills,DevOps/infra,A,sim
51,observability-and-instrumentation,https://github.com/addyosmani/agent-skills/tree/main/skills/observability-and-instrumentation,addyosmani/agent-skills,DevOps/infra,A,sim
52,ci-cd-and-automation,https://github.com/addyosmani/agent-skills/tree/main/skills/ci-cd-and-automation,addyosmani/agent-skills,DevOps/infra,A,sim
53,performance-optimization,https://github.com/addyosmani/agent-skills/tree/main/skills/performance-optimization,addyosmani/agent-skills,código/refactor,A,sim
54,deprecation-and-migration,https://github.com/addyosmani/agent-skills/tree/main/skills/deprecation-and-migration,addyosmani/agent-skills,arquitetura,A,sim
55,shipping-and-launch,https://github.com/addyosmani/agent-skills/tree/main/skills/shipping-and-launch,addyosmani/agent-skills,DevOps/infra,A,sim
56,frontend-ui-engineering,https://github.com/addyosmani/agent-skills/tree/main/skills/frontend-ui-engineering,addyosmani/agent-skills,frontend/UI,A,sim
57,frontend-design,https://github.com/anthropics/skills/tree/main/skills/frontend-design,anthropics/skills,frontend/UI,A,sim
58,react-best-practices,https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices,vercel-labs/agent-skills,frontend/UI,B,sim
59,composition-patterns,https://github.com/vercel-labs/agent-skills/tree/main/skills/composition-patterns,vercel-labs/agent-skills,frontend/UI,B,sim
60,grill-me,https://github.com/mattpocock/skills/tree/main/skills/productivity/grill-me,mattpocock/skills,planejamento,B,sim
61,implement,https://github.com/mattpocock/skills/tree/main/skills/engineering/implement,mattpocock/skills,código/refactor,B,sim
62,prototype,https://github.com/mattpocock/skills/tree/main/skills/engineering/prototype,mattpocock/skills,código/refactor,B,sim
63,pr,https://github.com/mattpocock/skills/tree/main/skills/engineering/pr,mattpocock/skills,git/PR,B,sim
64,retro,https://github.com/mattpocock/skills/tree/main/skills/engineering/retro,mattpocock/skills,docs/ADR,B,sim
65,setup-matt-pocock-skills,https://github.com/mattpocock/skills/tree/main/skills/engineering/setup-matt-pocock-skills,mattpocock/skills,meta-skills,B,sim
66,writing-for-agents,https://github.com/mattpocock/skills/tree/main/skills/productivity/writing-for-agents,mattpocock/skills,meta-skills,B,sim
67,using-superpowers,https://github.com/obra/superpowers/tree/main/skills/using-superpowers,obra/superpowers,meta-skills,B,sim
68,using-agent-skills,https://github.com/addyosmani/agent-skills/tree/main/skills/using-agent-skills,addyosmani/agent-skills,meta-skills,B,sim
69,skill-scanner,https://github.com/getsentry/skills/tree/main/skills/skill-scanner,getsentry/skills,segurança,B,parcial
70,fp-check,https://github.com/trailofbits/skills/tree/main/plugins/fp-check,trailofbits/skills,segurança,B,parcial
71,audit-context-building,https://github.com/trailofbits/skills/tree/main/plugins/audit-context-building,trailofbits/skills,segurança,B,parcial
72,semgrep-rule-creator,https://github.com/trailofbits/skills/tree/main/plugins/semgrep-rule-creator,trailofbits/skills,segurança,B,parcial
73,trailmark,https://github.com/trailofbits/skills/tree/main/plugins/trailmark,trailofbits/skills,segurança,B,sim
74,doc-coauthoring,https://github.com/anthropics/skills/tree/main/skills/doc-coauthoring,anthropics/skills,docs/ADR,B,sim
75,claude-api,https://github.com/anthropics/skills/tree/main/skills/claude-api,anthropics/skills,dados,B,sim
76,terraform-test,https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/terraform-test,hashicorp/agent-skills,DevOps/infra,B,parcial
77,refactor-module,https://github.com/hashicorp/agent-skills/tree/main/plugins/terraform/skills/refactor-module,hashicorp/agent-skills,DevOps/infra,B,parcial
78,aws-ami-builder,https://github.com/hashicorp/agent-skills/tree/main/plugins/packer/skills/aws-ami-builder,hashicorp/agent-skills,DevOps/infra,B,parcial
79,find-skills,https://github.com/vercel-labs/skills,vercel-labs/skills,meta-skills,R,não
80,agent-browser,https://github.com/vercel-labs/agent-browser,vercel-labs/agent-browser,testes/TDD,R,não
```

## Parte 2 — Top Agents (84)

| # | Agent | Link direto | Repo/Autor | Papel | Harness/formato | Tier | Para que serve | Verificado |
|---|---|---|---|---|---|---|---|---|
| 1 | code-explorer | https://github.com/anthropics/claude-plugins-official/blob/main/plugins/feature-dev/agents/code-explorer.md | anthropics | researcher | Claude Code subagent | S | Rastreia fluxo de execução e camadas de uma feature | sim |
| 2 | code-architect | https://github.com/anthropics/claude-plugins-official/blob/main/plugins/feature-dev/agents/code-architect.md | anthropics | architect | Claude Code subagent | S | Blueprint de implementação a partir dos padrões do repo | sim |
| 3 | code-reviewer (feature-dev) | https://github.com/anthropics/claude-code/blob/main/plugins/feature-dev/agents/code-reviewer.md | anthropics | reviewer | Claude Code subagent | S | Bugs, convenções e CLAUDE.md com filtro de confiança | sim |
| 4 | pr-test-analyzer | https://github.com/anthropics/claude-code/blob/main/plugins/pr-review-toolkit/agents/pr-test-analyzer.md | anthropics | tests | Claude Code subagent | S | Lacunas de cobertura e qualidade de testes na PR | sim |
| 5 | security-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/security-reviewer.md | affaan-m/ECC | security | Claude Code/OpenCode/Codex | S | OWASP, secrets, SSRF e injeção após mudanças sensíveis | sim |
| 6 | planner | https://github.com/affaan-m/ECC/blob/main/agents/planner.md | affaan-m/ECC | planner | Claude Code/OpenCode/Codex | S | Plano de implementação por fases com riscos | sim |
| 7 | security-auditor | https://github.com/addyosmani/agent-skills/blob/main/agents/security-auditor.md | addyosmani | security | persona Markdown (multi-harness) | S | Auditoria de segurança dentro do /ship | sim |
| 8 | test-engineer | https://github.com/addyosmani/agent-skills/blob/main/agents/test-engineer.md | addyosmani | tests | persona Markdown (multi-harness) | S | Estratégia e escrita de testes em contexto limpo | sim |
| 9 | codebase_investigator | https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/agents/codebase-investigator.ts | google-gemini | researcher | Gemini CLI (built-in, TS) | S | Investigação de codebase; referência de subagente read-only | sim |
| 10 | code-reviewer (template) | https://github.com/obra/superpowers/blob/main/skills/requesting-code-review/code-reviewer.md | obra/superpowers | reviewer | prompt de subagente (qualquer harness) | S | Review plano-vs-código usado pela skill de review | sim |
| 11 | type-design-analyzer | https://github.com/anthropics/claude-code/blob/main/plugins/pr-review-toolkit/agents/type-design-analyzer.md | anthropics | reviewer | Claude Code subagent | A | Invariantes e encapsulamento de tipos | sim |
| 12 | code-simplifier | https://github.com/anthropics/claude-code/blob/main/plugins/pr-review-toolkit/agents/code-simplifier.md | anthropics | refactorer | Claude Code subagent | A | Simplifica sem mudar comportamento | sim |
| 13 | comment-analyzer | https://github.com/anthropics/claude-code/blob/main/plugins/pr-review-toolkit/agents/comment-analyzer.md | anthropics | docs | Claude Code subagent | A | Comentários precisos e não enganosos | sim |
| 14 | silent-failure-hunter | https://github.com/anthropics/claude-plugins-official/blob/main/plugins/pr-review-toolkit/agents/silent-failure-hunter.md | anthropics | reviewer | Claude Code subagent | A | Erros engolidos e fallbacks ruins (frontmatter com bug) | sim |
| 15 | architect | https://github.com/affaan-m/ECC/blob/main/agents/architect.md | affaan-m/ECC | architect | Claude Code/OpenCode/Codex | A | Decisões de design e escalabilidade | sim |
| 16 | debugger | https://github.com/wshobson/agents/blob/main/plugins/error-debugging/agents/debugger.md | wshobson | debugger | Claude Code + geradores multi-harness | A | Erros, testes falhando e comportamento inesperado | parcial |
| 17 | code-reviewer (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/code-reviewer.md | VoltAgent | reviewer | Claude Code subagent | A | Review amplo de qualidade e segurança | sim |
| 18 | security-auditor (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/security-auditor.md | VoltAgent | security | Claude Code subagent | A | Auditoria de segurança e compliance | sim |
| 19 | architect-review | https://github.com/wshobson/agents/blob/main/plugins/comprehensive-review/agents/architect-review.md | wshobson | architect | Claude Code + multi-harness | A | Consistência arquitetural e padrões | parcial |
| 20 | security-auditor (wshobson) | https://github.com/wshobson/agents/blob/main/plugins/comprehensive-review/agents/security-auditor.md | wshobson | security | Claude Code + multi-harness | A | DevSecOps, OWASP e auth | parcial |
| 21 | code-reviewer (wshobson) | https://github.com/wshobson/agents/blob/main/plugins/comprehensive-review/agents/code-reviewer.md | wshobson | reviewer | Claude Code + multi-harness | A | Review com foco em produção (cópia canônica) | parcial |
| 22 | incident-responder | https://github.com/wshobson/agents/blob/main/plugins/incident-response/agents/incident-responder.md | wshobson | SRE/DevOps | Claude Code + multi-harness | A | Resposta a incidente e postmortem | parcial |
| 23 | devops-troubleshooter | https://github.com/wshobson/agents/blob/main/plugins/incident-response/agents/devops-troubleshooter.md | wshobson | SRE/DevOps | Claude Code + multi-harness | A | Debug de produção: logs, rede, deploy | parcial |
| 24 | terraform-specialist | https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/terraform-specialist.md | wshobson | SRE/DevOps | Claude Code + multi-harness | A | IaC Terraform/OpenTofu, state e módulos | parcial |
| 25 | kubernetes-architect | https://github.com/wshobson/agents/blob/main/plugins/kubernetes-operations/agents/kubernetes-architect.md | wshobson | SRE/DevOps | Claude Code + multi-harness | A | K8s, GitOps e plataforma | parcial |
| 26 | cloud-architect | https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/cloud-architect.md | wshobson | architect | Claude Code + multi-harness | A | AWS/GCP/Azure, custo e escala | parcial |
| 27 | observability-engineer | https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/observability-engineer.md | wshobson | SRE/DevOps | Claude Code + multi-harness | A | Métricas, traces, SLOs e alertas | parcial |
| 28 | performance-engineer (wshobson) | https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/performance-engineer.md | wshobson | performance | Claude Code + multi-harness | A | Profiling, gargalos e carga | parcial |
| 29 | database-architect | https://github.com/wshobson/agents/blob/main/plugins/database-design/agents/database-architect.md | wshobson | database | Claude Code + multi-harness | A | Modelagem e escolha de banco | parcial |
| 30 | database-optimizer | https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/database-optimizer.md | wshobson | database | Claude Code + multi-harness | A | Queries lentas, índices e cache | parcial |
| 31 | golang-pro | https://github.com/wshobson/agents/blob/main/plugins/systems-programming/agents/golang-pro.md | wshobson | linguagem (Go) | Claude Code + multi-harness | A | Go idiomático e concorrência (útil no seu gateway) | parcial |
| 32 | typescript-pro | https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/agents/typescript-pro.md | wshobson | linguagem (TS) | Claude Code + multi-harness | A | Tipos avançados e TS estrito | parcial |
| 33 | python-pro | https://github.com/wshobson/agents/blob/main/plugins/python-development/agents/python-pro.md | wshobson | linguagem (Python) | Claude Code + multi-harness | A | Python moderno, async e tooling | parcial |
| 34 | rust-pro | https://github.com/wshobson/agents/blob/main/plugins/systems-programming/agents/rust-pro.md | wshobson | linguagem (Rust) | Claude Code + multi-harness | B | Rust seguro, async e ownership | parcial |
| 35 | backend-architect | https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/backend-architect.md | wshobson | architect | Claude Code + multi-harness | A | APIs, fronteiras de serviço e schemas | parcial |
| 36 | tdd-orchestrator | https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/tdd-orchestrator.md | wshobson | tests | Claude Code + multi-harness | B | Orquestra o ciclo TDD | parcial |
| 37 | test-automator (wshobson) | https://github.com/wshobson/agents/blob/main/plugins/codebase-cleanup/agents/test-automator.md | wshobson | tests | Claude Code + multi-harness | B | Suítes de teste automatizadas | parcial |
| 38 | error-detective | https://github.com/wshobson/agents/blob/main/plugins/error-debugging/agents/error-detective.md | wshobson | debugger | Claude Code + multi-harness | B | Padrões em logs e stack traces | parcial |
| 39 | deployment-engineer (wshobson) | https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/deployment-engineer.md | wshobson | SRE/DevOps | Claude Code + multi-harness | B | Pipelines CI/CD e estratégias de deploy | parcial |
| 40 | backend-security-coder | https://github.com/wshobson/agents/blob/main/plugins/data-validation-suite/agents/backend-security-coder.md | wshobson | security | Claude Code + multi-harness | B | Código backend seguro na escrita | parcial |
| 41 | ai-engineer | https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/agents/ai-engineer.md | wshobson | IA/LLM | Claude Code + multi-harness | A | Apps LLM, RAG e integrações | sim |
| 42 | prompt-engineer | https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/agents/prompt-engineer.md | wshobson | IA/LLM | Claude Code + multi-harness | B | Otimiza prompts de produção | parcial |
| 43 | debug | https://github.com/github/awesome-copilot/blob/main/agents/debug.agent.md | github/awesome-copilot | debugger | Copilot custom agent | A | Modo de depuração guiada no Copilot | sim |
| 44 | adr-generator | https://github.com/github/awesome-copilot/blob/main/agents/adr-generator.agent.md | github/awesome-copilot | docs | Copilot custom agent | A | Gera ADRs estruturados | sim |
| 45 | api-architect | https://github.com/github/awesome-copilot/blob/main/agents/api-architect.agent.md | github/awesome-copilot | architect | Copilot custom agent | B | Design de API e cliente | sim |
| 46 | arch | https://github.com/github/awesome-copilot/blob/main/agents/arch.agent.md | github/awesome-copilot | architect | Copilot custom agent | B | Arquitetura e diagramas no Copilot | sim |
| 47 | hlbpa | https://github.com/github/awesome-copilot/blob/main/agents/hlbpa.agent.md | github/awesome-copilot | architect | Copilot custom agent | B | Visão arquitetural de alto nível do repo | sim |
| 48 | doublecheck | https://github.com/github/awesome-copilot/blob/main/agents/doublecheck.agent.md | github/awesome-copilot | reviewer | Copilot custom agent | B | Segunda verificação de respostas e afirmações | sim |
| 49 | github-actions-expert | https://github.com/github/awesome-copilot/blob/main/agents/github-actions-expert.agent.md | github/awesome-copilot | SRE/DevOps | Copilot custom agent | B | Workflows Actions seguros e corretos | sim |
| 50 | context7 | https://github.com/github/awesome-copilot/blob/main/agents/context7.agent.md | github/awesome-copilot | researcher | Copilot custom agent (MCP) | B | Docs atualizadas de libs via Context7 | sim |
| 51 | custom-agent-foundry | https://github.com/github/awesome-copilot/blob/main/agents/custom-agent-foundry.agent.md | github/awesome-copilot | meta | Copilot custom agent | B | Cria outros .agent.md | sim |
| 52 | blueprint-mode | https://github.com/github/awesome-copilot/blob/main/agents/blueprint-mode.agent.md | github/awesome-copilot | planner | Copilot custom agent | B | Execução guiada por spec/plano | sim |
| 53 | code-tour | https://github.com/github/awesome-copilot/blob/main/agents/code-tour.agent.md | github/awesome-copilot | docs | Copilot custom agent | R | Tours guiados de código para onboarding | sim |
| 54 | address-comments | https://github.com/github/awesome-copilot/blob/main/agents/address-comments.agent.md | github/awesome-copilot | reviewer | Copilot custom agent | B | Resolve comentários de review da PR | sim |
| 55 | tdd-guide | https://github.com/affaan-m/ECC/blob/main/agents/tdd-guide.md | affaan-m/ECC | tests | Claude Code/OpenCode/Codex | A | Força teste primeiro em fix e feature | parcial |
| 56 | build-error-resolver | https://github.com/affaan-m/ECC/blob/main/agents/build-error-resolver.md | affaan-m/ECC | debugger | Claude Code/OpenCode/Codex | A | Conserta build e tipos com diff mínimo | parcial |
| 57 | refactor-cleaner | https://github.com/affaan-m/ECC/blob/main/agents/refactor-cleaner.md | affaan-m/ECC | refactorer | Claude Code/OpenCode/Codex | B | Remove código morto e duplicação | parcial |
| 58 | code-reviewer (ECC) | https://github.com/affaan-m/ECC/blob/main/agents/code-reviewer.md | affaan-m/ECC | reviewer | Claude Code/OpenCode/Codex | B | Qualidade e segurança logo após editar | parcial |
| 59 | e2e-runner | https://github.com/affaan-m/ECC/blob/main/agents/e2e-runner.md | affaan-m/ECC | tests | Claude Code/OpenCode/Codex | B | Fluxos críticos E2E com Playwright | parcial |
| 60 | doc-updater | https://github.com/affaan-m/ECC/blob/main/agents/doc-updater.md | affaan-m/ECC | docs | Claude Code/OpenCode/Codex | B | Mantém docs em sincronia com o código | parcial |
| 61 | go-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/go-reviewer.md | affaan-m/ECC | reviewer (Go) | Claude Code/OpenCode/Codex | A | Review de Go idiomático | parcial |
| 62 | typescript-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/typescript-reviewer.md | affaan-m/ECC | reviewer (TS) | Claude Code/OpenCode/Codex | B | Review TS/JS | parcial |
| 63 | python-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/python-reviewer.md | affaan-m/ECC | reviewer (Python) | Claude Code/OpenCode/Codex | B | Review Python | parcial |
| 64 | database-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/database-reviewer.md | affaan-m/ECC | database | Claude Code/OpenCode/Codex | B | Review de schema e queries (Postgres/Supabase) | parcial |
| 65 | rust-reviewer | https://github.com/affaan-m/ECC/blob/main/agents/rust-reviewer.md | affaan-m/ECC | reviewer (Rust) | Claude Code/OpenCode/Codex | B | Review de Rust | parcial |
| 66 | code-reviewer (addyosmani) | https://github.com/addyosmani/agent-skills/blob/main/agents/code-reviewer.md | addyosmani | reviewer | persona Markdown (multi-harness) | A | Review em 5 eixos, padrão staff engineer | parcial |
| 67 | web-performance-auditor | https://github.com/addyosmani/agent-skills/blob/main/agents/web-performance-auditor.md | addyosmani | performance | persona Markdown (multi-harness) | B | Auditoria de Core Web Vitals | parcial |
| 68 | debugger (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/debugger.md | VoltAgent | debugger | Claude Code subagent | B | Diagnóstico de bugs complexos | parcial |
| 69 | devops-engineer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/devops-engineer.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | CI/CD, containers e automação | parcial |
| 70 | sre-engineer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/sre-engineer.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | SLOs, error budgets e confiabilidade | parcial |
| 71 | kubernetes-specialist | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/kubernetes-specialist.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | Operação de clusters K8s | parcial |
| 72 | terraform-engineer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/terraform-engineer.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | Módulos e state Terraform | parcial |
| 73 | platform-engineer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/platform-engineer.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | Plataforma interna e golden paths | parcial |
| 74 | docker-expert | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/docker-expert.md | VoltAgent | SRE/DevOps | Claude Code subagent | B | Imagens enxutas e seguras | parcial |
| 75 | refactoring-specialist | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/refactoring-specialist.md | VoltAgent | refactorer | Claude Code subagent | B | Refactors seguros e incrementais | parcial |
| 76 | documentation-engineer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/documentation-engineer.md | VoltAgent | docs | Claude Code subagent | B | Sistemas de documentação técnica | parcial |
| 77 | architect-reviewer (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/architect-reviewer.md | VoltAgent | architect | Claude Code subagent | B | Review de decisões arquiteturais | parcial |
| 78 | test-automator (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/test-automator.md | VoltAgent | tests | Claude Code subagent | B | Frameworks de automação de testes | parcial |
| 79 | penetration-tester | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/penetration-tester.md | VoltAgent | security | Claude Code subagent | B | Pentest autorizado e validação de vulnerabilidades | parcial |
| 80 | mcp-developer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/mcp-developer.md | VoltAgent | IA/LLM | Claude Code subagent | B | Constrói MCP servers e clients | parcial |
| 81 | git-workflow-manager | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/git-workflow-manager.md | VoltAgent | git/PR | Claude Code subagent | B | Branching, merges e convenções de git | parcial |
| 82 | api-designer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/api-designer.md | VoltAgent | architect | Claude Code subagent | B | REST/GraphQL com OpenAPI 3.1 | sim |
| 83 | backend-developer | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/backend-developer.md | VoltAgent | backend | Claude Code subagent | B | APIs e serviços em Node/Python/Go | sim |
| 84 | frontend-developer (VoltAgent) | https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/frontend-developer.md | VoltAgent | frontend | Claude Code subagent | B | React/Vue/Angular | sim |

## Notas finais
- **Contagem: 80 skills e 84 agents.** Ficou abaixo de 100 porque não completei com item sem caminho conferido. Também ficaram de fora clones, forks, repos gerados em massa e o ClawHub. Cloudflare, Supabase, Microsoft/Azure, ui-ux-pro-max, taste-skill, caveman, as skills do wshobson e pdf/docx/xlsx ficaram para o lote 2.
- **Sobreposições: escolha um por papel.** TDD: tdd (mattpocock) **ou** test-driven-development. Debug: systematic-debugging **ou** diagnosing-bugs. Code review: code-reviewer existe em feature-dev, ECC, VoltAgent, wshobson e addyosmani, e o wshobson tem 4 cópias idênticas. Fique com feature-dev e mais um especialista por linguagem (go-reviewer). Planner: ECC planner **ou** writing-plans.
- **Segurança:**
  - using-superpowers e ECC instalam hooks e regras de sessão sempre ativos.
  - O README do VoltAgent sugere baixar e rodar install-agents.sh via curl, além de um agent-installer. Copie os arquivos à mão.
  - trailofbits gh-cli intercepta WebFetch e curl (excluído). skill-creator e webapp-testing executam scripts Python.
  - silent-failure-hunter tem frontmatter YAML inválido (issue #86748) e convenções de logging de outro codebase fixas no prompt (issue #7178).
- **Dependências:**
  - grill-with-docs e grill-me exigem grilling e domain-modeling.
  - Segundo o RELEASE-NOTES.md do obra/superpowers (v5.1.0, 30/04/2026), o agent nomeado code-reviewer foi removido e virou um template de dispatch em requesting-code-review/code-reviewer.md. A mesma versão removeu os slash commands /brainstorm, /execute-plan e /write-plan.
  - O catálogo do wshobson lista o legacy-modernizer com modelo "fable".
- **Sem verificação:**
  - find-skills e agent-browser: só o repo.
  - Agents do OpenCode: sem confirmar se a org atual é sst ou anomalyco.
  - langchain-ai/deepagents, 0xfurai, iannuttall e contains-studio: não verificados. Na página da org contains-studio no GitHub, o repo agents (12.4k stars, 2.5k forks) aparece como "Updated Jul 28, 2025" e sem releases publicadas, ou seja, parado há mais de 12 meses.
  - lst97: derivado do wshobson e possivelmente desatualizado.
- **Data de verificação:** 02/12/2026.

Pendente (lote 2): CSV da Parte 2 e fontes Cloudflare, Supabase, Microsoft, OpenAI/Codex e skills do wshobson.
