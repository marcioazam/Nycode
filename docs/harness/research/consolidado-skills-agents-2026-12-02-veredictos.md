<!-- markdownlint-disable -->

# Anexo: veredicto por item (520 linhas, 490 itens únicos)

Gerado por `/tmp/skills-intake/judge.py` em 2026-12-02. Os 490 itens únicos foram lidos na íntegra: o arquivo principal de cada um, em 96 blocos (`/tmp/skills-intake/full/c001..c096.md`), com notas por bloco em `fullread-notes.md`. Onde a leitura contrariou a regra automática, vale uma substituição manual em `judge.py` (seção 1.1 do relatório principal). Os demais veredictos seguem, nesta ordem: filtro de stack pelo nome, orquestradores e personas, e mapa de dono por papel. A coluna de evidência traz as linhas do arquivo principal, as flags do scanner e uma nota ou a descrição. Relatório principal: [consolidado-skills-agents-2026-12-02.md](consolidado-skills-agents-2026-12-02.md).

## Lote L1 (106 itens, 1 linha por linha do TSV)

| # | repo | name | veredicto | destino | evidência |
|---|---|---|---|---|---|
| 1 | obra/superpowers | verification-before-completion | COVERED | contrato Verification + quality-gates + doces-ou-travessuras | 120L; Use when about to claim work is complete, fixed, or passing, before committing or creating PRs - requires runn |
| 2 | obra/superpowers | systematic-debugging | COVERED | Core diagnose | 283L; Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes |
| 3 | mattpocock/skills | grill-with-docs | COVERED | grill-me + sdd-workflow | 7L; só chama grilling+domain-modeling |
| 4 | mattpocock/skills | tdd | COVERED | test-author / tdd / e2e / test-reviewer | 38L, flags net; persona/padrão já com dono |
| 5 | obra/superpowers | writing-plans | COVERED | plan-workflow / sdd-workflow / to-issues | 204L; persona/padrão já com dono |
| 6 | addyosmani/agent-skills | code-review-and-quality | COVERED | Core code-reviewer / pr-review | 402L, flags install; persona/padrão já com dono |
| 7 | anthropics/skills | skill-creator | IDEA | agent-systems | 485L; loop de eval de skill (casos de disparo should/shouldn't trigger, A/B com e sem skill) |
| 8 | obra/superpowers | subagent-driven-development | COVERED | agent-systems / context-economy | 339L, flags rm_rf; persona/padrão já com dono |
| 9 | obra/superpowers | using-git-worktrees | COVERED | git-workflow + lane-integration | 167L, flags install; Use when starting feature work that needs isolation from current workspace or before executing implementation  |
| 10 | obra/superpowers | brainstorming | COVERED | plan-workflow / sdd-workflow / to-issues | 316L, flags rm_rf,secrets; persona/padrão já com dono |
| 11 | mattpocock/skills | grilling | COVERED | test-author / tdd / e2e / test-reviewer | 30L; persona/padrão já com dono |
| 12 | mattpocock/skills | improve-codebase-architecture | IDEA | architecture-decision | 71L; escopo por hotspots do git log antes de varrer (YAGNI) |
| 13 | obra/superpowers | executing-plans | COVERED | plan-workflow / sdd-workflow / to-issues | 323L; persona/padrão já com dono |
| 14 | anthropics/skills | mcp-builder | COVERED | mcp-builder (já instalada) | 252L, flags install,net,rm_rf,secrets; Guide for creating high-quality MCP (Model Context Protocol) servers that enable LLMs to interact with externa |
| 15 | mattpocock/skills | diagnosing-bugs | COVERED | Core diagnose (já adaptada de mattpocock 3cca18b) | 138L, flags net; Diagnosis loop for hard bugs and performance regressions. Use when the user says "diagnose"/"debug this", or r |
| 16 | mattpocock/skills | domain-modeling | IDEA | sdd-workflow | 74L; GLOSSARY.md + ADR gravados durante a entrevista |
| 17 | addyosmani/agent-skills | planning-and-task-breakdown | COVERED | plan-workflow / sdd-workflow / to-issues | 259L; persona/padrão já com dono |
| 18 | obra/superpowers | test-driven-development | COVERED | test-author / tdd / e2e / test-reviewer | 330L; persona/padrão já com dono |
| 19 | obra/superpowers | requesting-code-review | COVERED | Core code-reviewer / pr-review | 95L; persona/padrão já com dono |
| 20 | obra/superpowers | receiving-code-review | COVERED | Core pr-review references/review-feedback.md | 205L; Use when receiving code review feedback, before implementing suggestions, especially if feedback seems unclear |
| 21 | addyosmani/agent-skills | security-and-hardening | COVERED | security-reviewer / security-audit / threat-modeling | 216L, flags install,net,secrets; persona/padrão já com dono |
| 22 | obra/superpowers | writing-skills | IDEA | agent-systems (skill authoring) | 399L, flags install; I12: Match the Form to the Failure (proibição+racionalização / receita positiva / campo REQUIRED / predicado observável); micro-teste de redação com controle |
| 23 | obra/superpowers | dispatching-parallel-agents | COVERED | swarm-orchestration | 167L; Use when facing 2+ independent tasks that can be worked on without shared state or sequential dependencies |
| 24 | obra/superpowers | finishing-a-development-branch | COVERED | atualizador | 225L; Use when implementation is complete, all tests pass, and you need to decide how to integrate the work |
| 25 | addyosmani/agent-skills | context-engineering | COVERED | agent-systems / context-economy | 353L, flags install; persona/padrão já com dono |
| 26 | addyosmani/agent-skills | incremental-implementation | COVERED | plan-workflow / sdd-workflow / to-issues | 249L, flags install; persona/padrão já com dono |
| 27 | addyosmani/agent-skills | debugging-and-error-recovery | COVERED | Core diagnose / reliability-reviewer | 300L, flags install; persona/padrão já com dono |
| 28 | addyosmani/agent-skills | code-simplification | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 331L; persona/padrão já com dono |
| 29 | addyosmani/agent-skills | documentation-and-adrs | COVERED | architecture-decision / Core Plan | 320L, flags install; persona/padrão já com dono |
| 30 | addyosmani/agent-skills | git-workflow-and-versioning | COVERED | git-workflow / atualizador | 355L, flags install; persona/padrão já com dono |
| 31 | addyosmani/agent-skills | interview-me | COVERED | grill-me | 235L; Extracts what the user actually wants instead of what they think they should want. Achieves this through one-q |
| 32 | addyosmani/agent-skills | constraint-driven-development | COVERED | quality-gates + ci-pipeline-design | 319L, flags bypass,install; flag bypass = falso positivo (cita --no-verify como sintoma) |
| 33 | addyosmani/agent-skills | doubt-driven-development | REJECT | - | 245L; revisão em contexto novo a cada decisão: custo alto; plan-reviewer/code-reviewer já fazem no fim |
| 34 | anthropics/skills | webapp-testing | COVERED | browser-testing-with-devtools / e2e | 95L; Toolkit for interacting with and testing local web applications using Playwright. Supports verifying frontend  |
| 35 | mattpocock/skills | code-review | COVERED | Core code-reviewer / pr-review | 89L; persona/padrão já com dono |
| 36 | mattpocock/skills | research | COVERED | deep-search / evidence-research | 12L; Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the r |
| 37 | mattpocock/skills | to-spec | COVERED | plan-workflow / sdd-workflow / to-issues | 75L; persona/padrão já com dono |
| 38 | mattpocock/skills | codebase-design | IDEA | architecture-decision | 114L; vocabulário deep module/seam/adapter e 'deletion test' |
| 39 | mattpocock/skills | handoff | COVERED | context-economy (briefs/handbacks) + compaction | 16L; Compact the current conversation into a handoff document for another agent to pick up. |
| 40 | hashicorp/agent-skills | terraform-style-guide | IDEA | engineering-standards/references/cloud-and-iac.md | 316L; convenções HashiCorp oficiais de estilo/arquivos |
| 41 | addyosmani/agent-skills | observability-and-instrumentation | COVERED | observability-and-instrumentation | 238L; persona/padrão já com dono |
| 42 | addyosmani/agent-skills | ci-cd-and-automation | COVERED | ci-pipeline-design / ci-triage | 395L, flags install; persona/padrão já com dono |
| 43 | addyosmani/agent-skills | performance-optimization | COVERED | performance-audit / web-performance-audit | 267L, flags install; persona/padrão já com dono |
| 44 | addyosmani/agent-skills | deprecation-and-migration | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 252L, flags install; persona/padrão já com dono |
| 45 | addyosmani/agent-skills | shipping-and-launch | COVERED | plan-workflow / sdd-workflow / to-issues | 336L, flags install; persona/padrão já com dono |
| 46 | addyosmani/agent-skills | frontend-ui-engineering | COVERED | web-platform-engineer / impeccable / frontend-design | 346L, flags install; persona/padrão já com dono |
| 47 | anthropics/skills | frontend-design | COVERED | frontend-design (já instalada) | 71L; Guidance for distinctive, intentional visual design when building new UI or reshaping an existing one. Helps w |
| 48 | vercel-labs/agent-skills | vercel-react-best-practices | IDEA | engineering-standards/references/react-next.md | 149L, flags install; regras de performance React ordenadas por impacto (waterfalls, bundle); usar só a parte não-Vercel |
| 49 | vercel-labs/agent-skills | vercel-composition-patterns | IDEA | engineering-standards/references/react-next.md | 89L; composição sobre props booleanas |
| 50 | mattpocock/skills | grill-me | COVERED | plan-workflow / sdd-workflow / to-issues | 7L; persona/padrão já com dono |
| 51 | mattpocock/skills | implement | COVERED | plan-workflow / sdd-workflow / to-issues | 17L; persona/padrão já com dono |
| 52 | mattpocock/skills | prototype | IDEA | sdd-workflow | 26L; protótipo descartável para responder uma pergunta de design antes da spec |
| 53 | mattpocock/skills | pr | IDEA | atualizador (corpo do PR) | 170L; seção 'Merge Danger' no corpo do PR: o que pode quebrar ao mergear |
| 54 | mattpocock/skills | retro | COVERED | obsidian-cli capture + docs/MEMORY.md | 44L; Conduct a retrospective on a coding session. |
| 55 | mattpocock/skills | setup-matt-pocock-skills | REJECT | - | 120L; instalador/configurador do pacote do autor |
| 56 | mattpocock/skills | writing-for-agents | IDEA | agent-systems (+ Core context-economy) | 81L; context pointers: 1 gatilho por ramo; 'context load' vs 'cognitive load' |
| 57 | obra/superpowers | using-superpowers | REJECT | - | 65L, flags hooks; injeção sempre-ativa via hook SessionStart; superpowers já rejeitado (+27% custo) |
| 58 | addyosmani/agent-skills | using-agent-skills | REJECT | - | 194L; meta-skill roteadora do pacote; agent-routing já existe |
| 59 | anthropics/skills | doc-coauthoring | COVERED | docs-architect | 375L; Guide users through a structured workflow for co-authoring documentation. Use when user wants to write documen |
| 60 | anthropics/skills | claude-api | IDEA | skill do repo add-llm-provider (Nycode packages/ai) | 635L, flags install,net,pipe_sh,rm_rf; referência do SDK Anthropic; pipe_sh é texto 'page is data'; útil só ao mexer no provider |
| 61 | hashicorp/agent-skills | terraform-test | HARNESS | reference de terraform-specialist | 451L; sintaxe/estratégia de `terraform test` (run, mock_provider); dono oficial |
| 62 | hashicorp/agent-skills | refactor-module | IDEA | terraform-specialist | 560L; refatorar módulo com blocos moved{} sem recriar recursos |
| 63 | hashicorp/agent-skills | aws-ami-builder | REJECT | - | 172L; Packer/AWS AMI fora da stack |
| 64 | addyosmani/agent-skills | security-auditor | COVERED | security-reviewer / security-audit / threat-modeling | 112L; persona/padrão já com dono |
| 65 | addyosmani/agent-skills | test-engineer | COVERED | test-author / tdd / e2e / test-reviewer | 95L; persona/padrão já com dono |
| 66 | obra/superpowers | code-reviewer.md | COVERED | Core code-reviewer / pr-review | 198L; persona/padrão já com dono |
| 67 | addyosmani/agent-skills | code-reviewer | COVERED | Core code-reviewer / pr-review | 102L; persona/padrão já com dono |
| 68 | addyosmani/agent-skills | web-performance-auditor | COVERED | performance-audit / web-performance-audit | 184L, flags install; persona/padrão já com dono |
| 69 | obra/superpowers | verification-before-completion | COVERED | contrato Verification + quality-gates + doces-ou-travessuras | 120L; Use when about to claim work is complete, fixed, or passing, before committing or creating PRs - requires runn |
| 70 | obra/superpowers | systematic-debugging | COVERED | Core diagnose | 283L; Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes |
| 71 | addyosmani/agent-skills | code-review-and-quality | COVERED | Core code-reviewer / pr-review | 402L; persona/padrão já com dono |
| 72 | addyosmani/agent-skills | test-driven-development | COVERED | test-author / tdd / e2e / test-reviewer | 400L; persona/padrão já com dono |
| 73 | addyosmani/agent-skills | planning-and-task-breakdown | COVERED | plan-workflow / sdd-workflow / to-issues | 259L; persona/padrão já com dono |
| 74 | addyosmani/agent-skills | context-engineering | COVERED | agent-systems / context-economy | 353L, flags install; persona/padrão já com dono |
| 75 | addyosmani/agent-skills | spec-driven-development | COVERED | plan-workflow / sdd-workflow / to-issues | 307L; persona/padrão já com dono |
| 76 | addyosmani/agent-skills | incremental-implementation | COVERED | plan-workflow / sdd-workflow / to-issues | 249L, flags install; persona/padrão já com dono |
| 77 | addyosmani/agent-skills | source-driven-development | COVERED | security-reviewer / security-audit / threat-modeling | 217L; persona/padrão já com dono |
| 78 | addyosmani/agent-skills | security-and-hardening | COVERED | security-reviewer / security-audit / threat-modeling | 216L; persona/padrão já com dono |
| 79 | addyosmani/agent-skills | api-and-interface-design | COVERED | api-contract-design / contract-engineer | 369L; persona/padrão já com dono |
| 80 | addyosmani/agent-skills | documentation-and-adrs | COVERED | architecture-decision / Core Plan | 320L, flags install; persona/padrão já com dono |
| 81 | addyosmani/agent-skills | git-workflow-and-versioning | COVERED | git-workflow / atualizador | 355L, flags install; persona/padrão já com dono |
| 82 | addyosmani/agent-skills | ci-cd-and-automation | COVERED | ci-pipeline-design / ci-triage | 395L, flags install; persona/padrão já com dono |
| 83 | addyosmani/agent-skills | observability-and-instrumentation | COVERED | observability-and-instrumentation | 238L; persona/padrão já com dono |
| 84 | mattpocock/skills | improve-codebase-architecture | IDEA | architecture-decision | 71L; escopo por hotspots do git log antes de varrer (YAGNI) |
| 85 | mattpocock/skills | grill-with-docs | COVERED | grill-me + sdd-workflow | 7L; só chama grilling+domain-modeling |
| 86 | obra/superpowers | writing-skills | IDEA | agent-systems (skill authoring) | 399L; I12: Match the Form to the Failure (proibição+racionalização / receita positiva / campo REQUIRED / predicado observável); micro-teste de redação com controle |
| 87 | obra/superpowers | using-git-worktrees | COVERED | git-workflow + lane-integration | 167L, flags install; Use when starting feature work that needs isolation from current workspace or before executing implementation  |
| 88 | obra/superpowers | subagent-driven-development | COVERED | agent-systems / context-economy | 339L; persona/padrão já com dono |
| 89 | addyosmani/agent-skills | doubt-driven-development | REJECT | - | 245L; revisão em contexto novo a cada decisão: custo alto; plan-reviewer/code-reviewer já fazem no fim |
| 90 | mattpocock/skills | handoff | COVERED | context-economy (briefs/handbacks) + compaction | 16L; Compact the current conversation into a handoff document for another agent to pick up. |
| 91 | addyosmani/agent-skills | code-simplification | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 331L; persona/padrão já com dono |
| 92 | addyosmani/agent-skills | performance-optimization | COVERED | performance-audit / web-performance-audit | 267L, flags install; persona/padrão já com dono |
| 93 | addyosmani/agent-skills | deprecation-and-migration | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 252L, flags install; persona/padrão já com dono |
| 94 | mattpocock/skills | research | COVERED | deep-search / evidence-research | 12L; Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the r |
| 95 | mattpocock/skills | domain-modeling | IDEA | sdd-workflow | 74L; GLOSSARY.md + ADR gravados durante a entrevista |
| 96 | addyosmani/agent-skills | shipping-and-launch | COVERED | plan-workflow / sdd-workflow / to-issues | 336L; persona/padrão já com dono |
| 97 | mattpocock/skills | to-tickets | COVERED | plan-workflow / sdd-workflow / to-issues | 105L; persona/padrão já com dono |
| 98 | addyosmani/agent-skills | browser-testing-with-devtools | COVERED | test-author / tdd / e2e / test-reviewer | 319L, flags install; persona/padrão já com dono |
| 99 | obra/superpowers | dispatching-parallel-agents | COVERED | swarm-orchestration | 167L; Use when facing 2+ independent tasks that can be worked on without shared state or sequential dependencies |
| 100 | mattpocock/skills | writing-for-agents | IDEA | agent-systems (+ Core context-economy) | 81L; context pointers: 1 gatilho por ramo; 'context load' vs 'cognitive load' |
| 101 | obra/superpowers | receiving-code-review | COVERED | Core pr-review references/review-feedback.md | 205L; Use when receiving code review feedback, before implementing suggestions, especially if feedback seems unclear |
| 102 | mattpocock/skills | codebase-design | IDEA | architecture-decision | 114L; vocabulário deep module/seam/adapter e 'deletion test' |
| 103 | mattpocock/skills | implement-spec | COVERED | plan-workflow / sdd-workflow / to-issues | 42L; persona/padrão já com dono |
| 104 | mattpocock/skills | to-spec | COVERED | plan-workflow / sdd-workflow / to-issues | 75L; persona/padrão já com dono |
| 105 | addyosmani/agent-skills | accessibility-engineering | COVERED | accessibility-audit | 133L, flags install; persona/padrão já com dono |
| 106 | addyosmani/agent-skills | frontend-ui-engineering | COVERED | web-platform-engineer / impeccable / frontend-design | 346L; persona/padrão já com dono |

## Lote L2 (113 itens, 1 linha por linha do TSV)

| # | repo | name | veredicto | destino | evidência |
|---|---|---|---|---|---|
| 1 | trailofbits/skills | differential-review | COVERED | differential-review (já instalada) | 225L; Performs security-focused differential review of code changes. Adapts analysis depth to codebase size, uses gi |
| 2 | trailofbits/skills | insecure-defaults | COVERED | Core insecure-defaults | 10L, flags secrets; hoje é commands/audit.md + referências JSON, sem SKILL.md |
| 3 | trailofbits/skills | sharp-edges | COVERED | sharp-edges (já instalada) | 293L, flags bypass,rm_rf,secrets; flag bypass = falso positivo (--no-verify-ssl citado como padrão ruim) |
| 4 | getsentry/skills | code-review | COVERED | Core pr-review/code-reviewer | 102L; Perform code reviews following Sentry engineering practices. Use when reviewing pull requests, examining code  |
| 5 | getsentry/skills | commit | COVERED | git-workflow/atualizador | 62L; convenção de commit da Sentry |
| 6 | getsentry/skills | security-review | COVERED | Core security-audit | 304L, flags install,net,pipe_sh,rm_rf,secrets; regras 'Do Not Flag / Server-Controlled Values' = 2ª fonte para C1 |
| 7 | getsentry/skills | gha-security-review | COVERED | Core security-audit SUPPLY-CHAIN-AND-RELEASE.md | 192L, flags install,net,pipe_sh,secrets; pwn-request/injeção em workflows já cobertos |
| 8 | trailofbits/skills | agentic-actions-auditor | IDEA | presente-de-grego + security-audit SUPPLY-CHAIN | 325L, flags net,pipe_sh,secrets; auditar GH Actions que rodam agentes IA (injeção via issue/PR); pipe_sh é padrão de detecção |
| 9 | trailofbits/skills | supply-chain-risk-auditor | COVERED | supply-chain-risk-auditor (já instalada) | 122L, flags install,net; Audits a project's dependencies for supply-chain risk: version-matched advisories for direct dependencies and  |
| 10 | trailofbits/skills | semgrep | COVERED | semgrep (já instalada) | 273L, flags install,net,rm_rf; >- |
| 11 | getsentry/skills | skill-scanner | COVERED | presente-de-grego (scanner próprio grego.py) | 209L, flags hooks,install,net,secrets; flag hooks = falso positivo (detecta hooks em frontmatter); exige uv |
| 12 | trailofbits/skills | fp-check | IDEA | Core security-audit references/full-audit/VALIDATION-AND-REPORTING.md | 112L; Step 0 restate claim + 13-item false-positive checklist + 'LLMs overrate severity' |
| 13 | trailofbits/skills | audit-context-building | COVERED | Core security-audit RECONNAISSANCE.md | 72L; Understand a codebase before looking for bugs in it - what each function assumes, what it guarantees, and what |
| 14 | trailofbits/skills | semgrep-rule-creator | HARNESS | nova skill semgrep-rule-creator (ou reference de semgrep) | 165L, flags install; criar regra Semgrep custom com testes; falta no inventário (semgrep só roda) |
| 15 | trailofbits/skills | vector-forge | REJECT | - | 478L, flags install,net; lido: é o plugin trailmark (6 skills: trailmark, vector-forge, variant-neighborhood, summary, structural, review-gate) e exige o pacote trailmark via uv; codegraph + variant-analysis já cobrem |
| 16 | anthropics/claude-plugins-official | code-explorer | COVERED | Core Explore | 51L; Deeply analyzes existing codebase features by tracing execution paths, mapping architecture layers, understand |
| 17 | anthropics/claude-plugins-official | code-architect | COVERED | Core Plan | 34L; Designs feature architectures by analyzing existing codebase patterns and conventions, then providing comprehe |
| 18 | anthropics/claude-plugins-official | code-reviewer | COVERED | Core code-reviewer | 46L; Reviews code for bugs, logic errors, security vulnerabilities, code quality issues, and adherence to project c |
| 19 | anthropics/claude-plugins-official | pr-test-analyzer | COVERED | test-reviewer | 78L; Use this agent when you need to review a pull request for test coverage quality and completeness. This agent s |
| 20 | affaan-m/ECC | security-reviewer | COVERED | security-reviewer / security-audit / threat-modeling | 117L, flags install,net; persona/padrão já com dono |
| 21 | affaan-m/ECC | planner | COVERED | plan-workflow / sdd-workflow / to-issues | 221L; persona/padrão já com dono |
| 22 | google-gemini/gemini-cli | codebase-investigator.ts | COVERED | Core Explore / code-mapper | 193L;  |
| 23 | anthropics/claude-plugins-official | type-design-analyzer | COVERED | engineering-standards/typescript.md (estados com uniões discriminadas) | 118L; Use this agent when you need expert analysis of type design in your codebase. Specifically use it (1) when int |
| 24 | anthropics/claude-plugins-official | code-simplifier | COVERED | Core code-simplification | 88L; / |
| 25 | anthropics/claude-plugins-official | comment-analyzer | COVERED | contrato (comentários só invariantes) + code-reviewer | 79L; Use this agent when you need to analyze code comments for accuracy, completeness, and long-term maintainabilit |
| 26 | anthropics/claude-plugins-official | silent-failure-hunter | IDEA | Core pr-review references (lente reliability) | 130L; checklist 'hidden failures' (catch vazio, ?. que pula, fallback p/ mock, retry esgotado mudo); prompt cita errorIds.ts/Statsig internos |
| 27 | affaan-m/ECC | architect | COVERED | architecture-decision / Core Plan | 220L; persona/padrão já com dono |
| 28 | VoltAgent/awesome-claude-code-subagents | code-reviewer | COVERED | Core code-reviewer / pr-review | 286L; persona/padrão já com dono |
| 29 | VoltAgent/awesome-claude-code-subagents | security-auditor | COVERED | security-reviewer / security-audit / threat-modeling | 286L; persona/padrão já com dono |
| 30 | affaan-m/ECC | tdd-guide | COVERED | test-author / tdd / e2e / test-reviewer | 100L; persona/padrão já com dono |
| 31 | affaan-m/ECC | build-error-resolver | REJECT | - | 123L, flags install,rm_rf; persona; diagnose + ci-triage cobrem |
| 32 | affaan-m/ECC | refactor-cleaner | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 94L, flags install; persona/padrão já com dono |
| 33 | affaan-m/ECC | code-reviewer | IDEA | Core code-reviewer / pr-review review-feedback.md (C2) | 323L, flags secrets; Pre-Report Gate de 4 perguntas + lista de falsos positivos comuns; A/B obrigatório |
| 34 | affaan-m/ECC | e2e-runner | REJECT | - | 141L, flags install; persona Playwright; e2e + browser-testing cobrem |
| 35 | affaan-m/ECC | doc-updater | COVERED | docs-architect | 116L, flags install; persona/padrão já com dono |
| 36 | affaan-m/ECC | go-reviewer | COVERED | Core code-reviewer / pr-review | 85L; persona/padrão já com dono |
| 37 | affaan-m/ECC | typescript-reviewer | COVERED | Core code-reviewer / pr-review | 124L; persona/padrão já com dono |
| 38 | affaan-m/ECC | python-reviewer | COVERED | Core code-reviewer / pr-review | 107L; persona/padrão já com dono |
| 39 | affaan-m/ECC | database-reviewer | COVERED | Core code-reviewer / pr-review | 100L; persona/padrão já com dono |
| 40 | affaan-m/ECC | rust-reviewer | COVERED | Core code-reviewer / pr-review | 103L; persona/padrão já com dono |
| 41 | VoltAgent/awesome-claude-code-subagents | debugger | COVERED | Core diagnose / reliability-reviewer | 286L; persona/padrão já com dono |
| 42 | VoltAgent/awesome-claude-code-subagents | devops-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 286L; persona/padrão já com dono |
| 43 | VoltAgent/awesome-claude-code-subagents | sre-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 286L; persona/padrão já com dono |
| 44 | VoltAgent/awesome-claude-code-subagents | kubernetes-specialist | COVERED | terraform-specialist / containerization / reliability-operations | 286L; persona/padrão já com dono |
| 45 | VoltAgent/awesome-claude-code-subagents | terraform-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 286L; persona/padrão já com dono |
| 46 | VoltAgent/awesome-claude-code-subagents | platform-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 286L; persona/padrão já com dono |
| 47 | VoltAgent/awesome-claude-code-subagents | docker-expert | COVERED | terraform-specialist / containerization / reliability-operations | 278L; persona/padrão já com dono |
| 48 | VoltAgent/awesome-claude-code-subagents | refactoring-specialist | COVERED | plan-workflow / sdd-workflow / to-issues | 285L; persona/padrão já com dono |
| 49 | VoltAgent/awesome-claude-code-subagents | documentation-engineer | COVERED | docs-architect | 275L; persona/padrão já com dono |
| 50 | VoltAgent/awesome-claude-code-subagents | architect-reviewer | COVERED | Core code-reviewer / pr-review | 286L; persona/padrão já com dono |
| 51 | VoltAgent/awesome-claude-code-subagents | test-automator | COVERED | test-author / tdd / e2e / test-reviewer | 286L; persona/padrão já com dono |
| 52 | VoltAgent/awesome-claude-code-subagents | penetration-tester | COVERED | security-reviewer / security-audit / threat-modeling | 286L; persona/padrão já com dono |
| 53 | VoltAgent/awesome-claude-code-subagents | mcp-developer | COVERED | mcp-builder | 274L; persona/padrão já com dono |
| 54 | VoltAgent/awesome-claude-code-subagents | git-workflow-manager | COVERED | git-workflow / atualizador | 285L; persona/padrão já com dono |
| 55 | VoltAgent/awesome-claude-code-subagents | api-designer | COVERED | api-contract-design / contract-engineer | 236L; persona/padrão já com dono |
| 56 | VoltAgent/awesome-claude-code-subagents | backend-developer | COVERED | architecture-decision / Core Plan | 221L; persona/padrão já com dono |
| 57 | VoltAgent/awesome-claude-code-subagents | frontend-developer | COVERED | web-platform-engineer / impeccable / frontend-design | 133L; persona/padrão já com dono |
| 58 | VoltAgent/awesome-claude-code-subagents | llm-architect | COVERED | architecture-decision / Core Plan | 286L; persona/padrão já com dono |
| 59 | VoltAgent/awesome-claude-code-subagents | agent-organizer | REJECT | - | 82L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 60 | VoltAgent/awesome-claude-code-subagents | task-distributor | REJECT | - | 85L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 61 | VoltAgent/awesome-claude-code-subagents | workflow-orchestrator | REJECT | - | 86L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 62 | VoltAgent/awesome-claude-code-subagents | research-analyst | COVERED | agent-systems / context-economy | 286L; persona/padrão já com dono |
| 63 | VoltAgent/awesome-claude-code-subagents | dependency-manager | COVERED | supply-chain-risk-auditor / dependency-remediator / ci-pipeline-design | 285L; persona/padrão já com dono |
| 64 | VoltAgent/awesome-claude-code-subagents | fullstack-developer | COVERED | api-contract-design / contract-engineer | 234L; persona/padrão já com dono |
| 65 | VoltAgent/awesome-claude-code-subagents | qa-expert | COVERED | test-author / tdd / e2e / test-reviewer | 286L; persona/padrão já com dono |
| 66 | VoltAgent/awesome-claude-code-subagents | build-engineer | COVERED | web-platform-engineer / impeccable / frontend-design | 285L; persona/padrão já com dono |
| 67 | VoltAgent/awesome-claude-code-subagents | ad-security-reviewer | REJECT | - | 56L; fora da stack do dono |
| 68 | VoltAgent/awesome-claude-code-subagents | compliance-auditor | REJECT | - | 276L; fora da stack do dono |
| 69 | VoltAgent/awesome-claude-code-subagents | ai-writing-auditor | COVERED | agent-systems / context-economy | 77L; persona/padrão já com dono |
| 70 | VoltAgent/awesome-claude-code-subagents | powershell-security-hardening | REJECT | - | 54L; fora da stack do dono |
| 71 | VoltAgent/awesome-claude-code-subagents | django-developer | REJECT | - | 286L; fora da stack do dono |
| 72 | VoltAgent/awesome-claude-code-subagents | fastapi-developer | COVERED | api-contract-design / contract-engineer | 287L; persona/padrão já com dono |
| 73 | VoltAgent/awesome-claude-code-subagents | powershell-module-architect | REJECT | - | 58L; fora da stack do dono |
| 74 | VoltAgent/awesome-claude-code-subagents | powershell-ui-architect | REJECT | - | 135L; fora da stack do dono |
| 75 | VoltAgent/awesome-claude-code-subagents | node-specialist | COVERED | plan-workflow / sdd-workflow / to-issues | 123L; persona/padrão já com dono |
| 76 | VoltAgent/awesome-claude-code-subagents | performance-monitor | COVERED | performance-audit / web-performance-audit | 94L; persona/padrão já com dono |
| 77 | VoltAgent/awesome-claude-code-subagents | react-specialist | COVERED | plan-workflow / sdd-workflow / to-issues | 286L; persona/padrão já com dono |
| 78 | VoltAgent/awesome-claude-code-subagents | auth-integration-engineer | COVERED | Core security-audit ATTACK-CLASSES (OAuth/OIDC/SAML/JWT) | 217L; CHECK18 |
| 79 | VoltAgent/awesome-claude-code-subagents | gdpr-ccpa-compliance | REJECT | - | 98L; fora da stack do dono |
| 80 | VoltAgent/awesome-claude-code-subagents | security-engineer | COVERED | security-reviewer / security-audit / threat-modeling | 276L; persona/padrão já com dono |
| 81 | VoltAgent/awesome-claude-code-subagents | agent-installer | REJECT | - | 97L, flags net; instalador de rede (curl de agentes) sem vetting |
| 82 | VoltAgent/awesome-claude-code-subagents | data-researcher | COVERED | agent-systems / context-economy | 286L; persona/padrão já com dono |
| 83 | VoltAgent/awesome-claude-code-subagents | multi-agent-coordinator | REJECT | - | 66L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 84 | VoltAgent/awesome-claude-code-subagents | terragrunt-expert | REJECT | - | 307L; fora da stack do dono |
| 85 | VoltAgent/awesome-claude-code-subagents | ux-researcher | COVERED | agent-systems / context-economy | 286L; persona/padrão já com dono |
| 86 | VoltAgent/awesome-claude-code-subagents | ab-test-analysis | IDEA | I16 (RUNBOOK) | 101L; CHECK19: não espiar/parar cedo; métrica primária pré-registrada |
| 87 | VoltAgent/awesome-claude-code-subagents | angular-architect | REJECT | - | 286L; fora da stack do dono |
| 88 | VoltAgent/awesome-claude-code-subagents | cli-developer | COVERED | engineering-standards (referência da linguagem) | 285L; persona/padrão já com dono |
| 89 | VoltAgent/awesome-claude-code-subagents | codebase-orchestrator | REJECT | - | 249L; orquestrador; swarm-orchestration é dono |
| 90 | VoltAgent/awesome-claude-code-subagents | csharp-developer | REJECT | - | 286L; fora da stack do dono |
| 91 | VoltAgent/awesome-claude-code-subagents | java-architect | REJECT | - | 286L; fora da stack do dono |
| 92 | VoltAgent/awesome-claude-code-subagents | microservices-architect | COVERED | architecture-decision / Core Plan | 238L; persona/padrão já com dono |
| 93 | VoltAgent/awesome-claude-code-subagents | chaos-engineer | COVERED | Core diagnose / reliability-reviewer | 276L; persona/padrão já com dono |
| 94 | VoltAgent/awesome-claude-code-subagents | nextjs-developer | COVERED | web-platform-engineer / impeccable / frontend-design | 286L; persona/padrão já com dono |
| 95 | VoltAgent/awesome-claude-code-subagents | ponder-auditor | IDEA | Core pr-review (C2) | 51L; lente adversarial: rever descartes anteriores; mesmo A/B |
| 96 | VoltAgent/awesome-claude-code-subagents | surgeon-reviewer | IDEA | Core pr-review (C2) | 71L; só achados com linha+falha concreta; mesmo A/B do review gate |
| 97 | VoltAgent/awesome-claude-code-subagents | ui-ux-tester | COVERED | test-author / tdd / e2e / test-reviewer | 234L; persona/padrão já com dono |
| 98 | VoltAgent/awesome-claude-code-subagents | tooling-engineer | COVERED | agent-systems / context-economy | 285L; persona/padrão já com dono |
| 99 | VoltAgent/awesome-claude-code-subagents | error-coordinator | REJECT | - | 101L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 100 | VoltAgent/awesome-claude-code-subagents | devops-incident-responder | COVERED | Core diagnose / reliability-reviewer | 286L; persona/padrão já com dono |
| 101 | VoltAgent/awesome-claude-code-subagents | first-principles-thinking | COVERED | ci-pipeline-design / ci-triage | 100L; persona/padrão já com dono |
| 102 | VoltAgent/awesome-claude-code-subagents | kotlin-specialist | REJECT | - | 286L; fora da stack do dono |
| 103 | VoltAgent/awesome-claude-code-subagents | laravel-specialist | REJECT | - | 286L; fora da stack do dono |
| 104 | VoltAgent/awesome-claude-code-subagents | symfony-specialist | REJECT | - | 354L; fora da stack do dono |
| 105 | VoltAgent/awesome-claude-code-subagents | it-ops-orchestrator | REJECT | - | 60L; fora da stack do dono |
| 106 | VoltAgent/awesome-claude-code-subagents | knowledge-synthesizer | COVERED | agent-systems / context-economy | 86L; persona/padrão já com dono |
| 107 | VoltAgent/awesome-claude-code-subagents | memory-curator | COVERED | agent-systems / context-economy | 75L; persona/padrão já com dono |
| 108 | VoltAgent/awesome-claude-code-subagents | scientific-literature-researcher | REJECT | - | 151L; scholar-scout cobre |
| 109 | VoltAgent/awesome-claude-code-subagents | postgres-pro | COVERED | db-migration-safety / performance-audit | 286L; persona/padrão já com dono |
| 110 | VoltAgent/awesome-claude-code-subagents | powershell-7-expert | REJECT | - | 57L; fora da stack do dono |
| 111 | VoltAgent/awesome-claude-code-subagents | accessibility-tester | COVERED | test-author / tdd / e2e / test-reviewer | 276L; persona/padrão já com dono |
| 112 | VoltAgent/awesome-claude-code-subagents | rust-engineer | COVERED | engineering-standards (referência da linguagem) | 286L; persona/padrão já com dono |
| 113 | VoltAgent/awesome-claude-code-subagents | database-administrator | COVERED | db-migration-safety / performance-audit | 286L; persona/padrão já com dono |

## Lote L3 (127 itens, 1 linha por linha do TSV)

| # | repo | name | veredicto | destino | evidência |
|---|---|---|---|---|---|
| 1 | wshobson/agents | error-debugging-debugger | COVERED | Core diagnose / reliability-reviewer | 33L; persona/padrão já com dono |
| 2 | wshobson/agents | comprehensive-review-architect-review | COVERED | Core code-reviewer / pr-review | 162L; persona/padrão já com dono |
| 3 | wshobson/agents | comprehensive-review-security-auditor | COVERED | security-reviewer / security-audit / threat-modeling | 156L; persona/padrão já com dono |
| 4 | wshobson/agents | comprehensive-review-code-reviewer | COVERED | Core code-reviewer / pr-review | 171L; persona/padrão já com dono |
| 5 | wshobson/agents | incident-responder | COVERED | Core diagnose / reliability-reviewer | 216L; persona/padrão já com dono |
| 6 | wshobson/agents | incident-response-devops-troubleshooter | COVERED | Core diagnose / reliability-reviewer | 155L; persona/padrão já com dono |
| 7 | wshobson/agents | cloud-infrastructure-terraform-specialist | COVERED | terraform-specialist / containerization / reliability-operations | 154L; persona/padrão já com dono |
| 8 | wshobson/agents | kubernetes-operations-kubernetes-architect | COVERED | terraform-specialist / containerization / reliability-operations | 156L; persona/padrão já com dono |
| 9 | wshobson/agents | cloud-infrastructure-cloud-architect | COVERED | terraform-specialist / containerization / reliability-operations | 128L; persona/padrão já com dono |
| 10 | wshobson/agents | observability-monitoring-observability-engineer | COVERED | observability-and-instrumentation | 230L; persona/padrão já com dono |
| 11 | wshobson/agents | observability-monitoring-performance-engineer | COVERED | performance-audit / web-performance-audit | 167L; persona/padrão já com dono |
| 12 | wshobson/agents | database-design-database-architect | COVERED | architecture-decision / Core Plan | 263L; persona/padrão já com dono |
| 13 | wshobson/agents | observability-monitoring-database-optimizer | COVERED | performance-audit / web-performance-audit | 162L; persona/padrão já com dono |
| 14 | wshobson/agents | golang-pro | COVERED | go-service-engineer + engineering-standards/go.md | 171L; persona/padrão já com dono |
| 15 | wshobson/agents | typescript-pro | COVERED | engineering-standards (referência da linguagem) | 36L; persona/padrão já com dono |
| 16 | wshobson/agents | python-pro | COVERED | engineering-standards (referência da linguagem) | 149L; persona/padrão já com dono |
| 17 | wshobson/agents | rust-pro | COVERED | engineering-standards (referência da linguagem) | 171L; persona/padrão já com dono |
| 18 | wshobson/agents | backend-development-backend-architect | COVERED | architecture-decision / Core Plan | 309L; persona/padrão já com dono |
| 19 | wshobson/agents | backend-development-tdd-orchestrator | REJECT | - | 183L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 20 | wshobson/agents | codebase-cleanup-test-automator | COVERED | test-author / tdd / e2e / test-reviewer | 220L; persona/padrão já com dono |
| 21 | wshobson/agents | error-debugging-error-detective | COVERED | Core diagnose / reliability-reviewer | 35L; persona/padrão já com dono |
| 22 | wshobson/agents | cloud-infrastructure-deployment-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 158L; persona/padrão já com dono |
| 23 | wshobson/agents | data-validation-suite-backend-security-coder | COVERED | security-reviewer / security-audit / threat-modeling | 153L; persona/padrão já com dono |
| 24 | wshobson/agents | ai-engineer | COVERED | agent-systems / context-economy | 158L; persona/padrão já com dono |
| 25 | wshobson/agents | prompt-engineer | COVERED | agent-systems / context-economy | 276L; persona/padrão já com dono |
| 26 | wshobson/agents | llm-evaluation | COVERED | agent-systems | 145L; Implement comprehensive evaluation strategies for LLM applications using automated metrics, human feedback, an |
| 27 | wshobson/agents | auth-implementation-patterns | COVERED | security-reviewer / security-audit / threat-modeling | 83L; persona/padrão já com dono |
| 28 | wshobson/agents | error-handling-patterns | COVERED | Core diagnose / reliability-reviewer | 121L; persona/padrão já com dono |
| 29 | wshobson/agents | secrets-management | COVERED | security-reviewer / security-audit / threat-modeling | 350L, flags net,secrets; persona/padrão já com dono |
| 30 | wshobson/agents | architecture-patterns | COVERED | architecture-decision / Core Plan | 164L; persona/padrão já com dono |
| 31 | wshobson/agents | openapi-spec-generation | COVERED | plan-workflow / sdd-workflow / to-issues | 66L; persona/padrão já com dono |
| 32 | wshobson/agents | k8s-security-policies | COVERED | security-reviewer / security-audit / threat-modeling | 347L; persona/padrão já com dono |
| 33 | wshobson/agents | multi-cloud-architecture | REJECT | - | 179L; fora da stack do dono |
| 34 | wshobson/agents | javascript-testing-patterns | COVERED | test-author / tdd / e2e / test-reviewer | 537L; persona/padrão já com dono |
| 35 | wshobson/agents | python-testing-patterns | COVERED | test-author / tdd / e2e / test-reviewer | 278L, flags install; persona/padrão já com dono |
| 36 | wshobson/agents | temporal-python-testing | REJECT | - | 158L; fora da stack do dono |
| 37 | wshobson/agents | react-native-architecture | REJECT | - | 102L, flags install; fora da stack do dono |
| 38 | wshobson/agents | sast-configuration | COVERED | security-reviewer / security-audit / threat-modeling | 197L, flags install; persona/padrão já com dono |
| 39 | wshobson/agents | security-requirement-extraction | COVERED | security-reviewer / security-audit / threat-modeling | 67L; persona/padrão já com dono |
| 40 | wshobson/agents | hybrid-search-implementation | COVERED | agent-systems / context-economy | 56L; persona/padrão já com dono |
| 41 | wshobson/agents | threat-mitigation-mapping | COVERED | security-reviewer / security-audit / threat-modeling | 82L; persona/padrão já com dono |
| 42 | wshobson/agents | context-driven-development | COVERED | agent-systems / context-economy | 41L; persona/padrão já com dono |
| 43 | wshobson/agents | embedding-strategies | COVERED | agent-systems / context-economy | 65L; persona/padrão já com dono |
| 44 | wshobson/agents | evaluation-methodology | COVERED | agent-systems | 162L; PluginEval quality methodology, covering dimensions, rubrics, and scoring formulas. Use this skill when unders |
| 45 | wshobson/agents | prompt-engineering-patterns | COVERED | agent-systems / context-economy | 144L; persona/padrão já com dono |
| 46 | wshobson/agents | protect-mcp-setup | REJECT | - | 216L, flags hooks,install,rm_rf; instala hooks de proteção MCP + pacote externo; risco |
| 47 | wshobson/agents | rag-implementation | COVERED | agent-systems / context-economy | 138L; persona/padrão já com dono |
| 48 | wshobson/agents | architecture-decision-records | COVERED | architecture-decision / Core Plan | 166L, flags install; persona/padrão já com dono |
| 49 | wshobson/agents | vector-index-tuning | COVERED | agent-systems / context-economy | 69L; persona/padrão já com dono |
| 50 | wshobson/agents | bats-testing-patterns | COVERED | test-author / tdd / e2e / test-reviewer | 229L, flags install,rm_rf; persona/padrão já com dono |
| 51 | wshobson/agents | data-quality-frameworks | REJECT | - | 138L, flags install; Great Expectations/dbt fora da stack |
| 52 | wshobson/agents | e2e-testing-patterns | COVERED | test-author / tdd / e2e / test-reviewer | 128L, flags install; persona/padrão já com dono |
| 53 | wshobson/agents | langchain-architecture | REJECT | - | 273L; fora da stack do dono |
| 54 | wshobson/agents | multi-reviewer-patterns | COVERED | Core pr-review (máx. 2 lentes) | 127L; Coordinate parallel code reviews across multiple quality dimensions with finding deduplication, severity calib |
| 55 | wshobson/agents | parallel-debugging | COVERED | Core diagnose + swarm-orchestration | 133L; Debug complex issues using competing hypotheses with parallel investigation, evidence collection, and root cau |
| 56 | wshobson/agents | screen-reader-testing | COVERED | test-author / tdd / e2e / test-reviewer | 245L; persona/padrão já com dono |
| 57 | wshobson/agents | wcag-audit-patterns | COVERED | accessibility-audit | 80L; persona/padrão já com dono |
| 58 | wshobson/agents | deployment-pipeline-design | COVERED | terraform-specialist / containerization / reliability-operations | 106L; persona/padrão já com dono |
| 59 | wshobson/agents | distributed-tracing | COVERED | observability-and-instrumentation | 79L; persona/padrão já com dono |
| 60 | wshobson/agents | git-advanced-workflows | COVERED | git-workflow / atualizador | 203L; persona/padrão já com dono |
| 61 | wshobson/agents | github-actions-templates | COVERED | git-workflow / atualizador | 322L, flags install; persona/padrão já com dono |
| 62 | wshobson/agents | gitlab-ci-patterns | REJECT | - | 272L; fora da stack do dono |
| 63 | wshobson/agents | gitops-workflow | COVERED | terraform-specialist / containerization / reliability-operations | 293L, flags install; persona/padrão já com dono |
| 64 | wshobson/agents | grafana-dashboards | COVERED | observability-and-instrumentation | 376L; persona/padrão já com dono |
| 65 | wshobson/agents | hybrid-cloud-networking | REJECT | - | 256L; fora da stack do dono |
| 66 | wshobson/agents | k8s-manifest-generator | COVERED | terraform-specialist / containerization / reliability-operations | 77L; persona/padrão já com dono |
| 67 | wshobson/agents | ml-pipeline-workflow | REJECT | - | 248L; fora da stack do dono |
| 68 | wshobson/agents | prometheus-configuration | COVERED | observability-and-instrumentation | 64L, flags net; persona/padrão já com dono |
| 69 | wshobson/agents | service-mesh-observability | REJECT | - | 64L; fora da stack do dono |
| 70 | wshobson/agents | terraform-module-library | COVERED | terraform-specialist / containerization / reliability-operations | 251L; persona/padrão já com dono |
| 71 | wshobson/agents | angular-migration | REJECT | - | 313L; fora da stack do dono |
| 72 | wshobson/agents | async-python-patterns | COVERED | engineering-standards (referência da linguagem) | 295L; persona/padrão já com dono |
| 73 | wshobson/agents | bash-defensive-patterns | COVERED | engineering-standards/shell.md | 40L; Master defensive Bash programming techniques for production-grade scripts. Use when writing robust shell scrip |
| 74 | wshobson/agents | database-migration | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 333L, flags install; persona/padrão já com dono |
| 75 | wshobson/agents | fastapi-templates | COVERED | api-contract-design / contract-engineer | 156L; persona/padrão já com dono |
| 76 | wshobson/agents | go-concurrency-patterns | COVERED | go-service-engineer + engineering-standards/go.md | 107L; persona/padrão já com dono |
| 77 | wshobson/agents | modern-javascript-patterns | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 43L; persona/padrão já com dono |
| 78 | wshobson/agents | nodejs-backend-patterns | COVERED | engineering-standards (referência da linguagem) | 45L; persona/padrão já com dono |
| 79 | wshobson/agents | postgresql-table-design | HARNESS | reference em db-migration-safety (H4 neutro) | 129L; CHECK20: IDENTITY, índice de FK manual, UNIQUE NULLS NOT DISTINCT, BRIN, tipos a evitar; ausentes no harness; substitui H4 supabase |
| 80 | wshobson/agents | python-packaging | COVERED | engineering-standards (referência da linguagem) | 166L; persona/padrão já com dono |
| 81 | wshobson/agents | python-performance-optimization | COVERED | performance-audit / web-performance-audit | 100L; persona/padrão já com dono |
| 82 | wshobson/agents | rust-async-patterns | COVERED | engineering-standards (referência da linguagem) | 95L; persona/padrão já com dono |
| 83 | wshobson/agents | shellcheck-configuration | COVERED | engineering-standards/shell.md | 34L; Master ShellCheck static analysis configuration and usage for shell script quality. Use when setting up lintin |
| 84 | wshobson/agents | sql-optimization-patterns | COVERED | performance-audit / web-performance-audit | 214L; persona/padrão já com dono |
| 85 | wshobson/agents | typescript-advanced-types | COVERED | engineering-standards (referência da linguagem) | 318L; persona/padrão já com dono |
| 86 | wshobson/agents | similarity-search-patterns | COVERED | agent-systems / context-economy | 64L; persona/padrão já com dono |
| 87 | wshobson/agents | accessibility-compliance | COVERED | accessibility-audit | 51L; persona/padrão já com dono |
| 88 | wshobson/agents | changelog-automation | COVERED | docs-architect | 119L; persona/padrão já com dono |
| 89 | wshobson/agents | design-system-patterns | COVERED | web-platform-engineer / impeccable / frontend-design | 115L; persona/padrão já com dono |
| 90 | wshobson/agents | react-modernization | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 328L; persona/padrão já com dono |
| 91 | wshobson/agents | react-native-design | REJECT | - | 129L; fora da stack do dono |
| 92 | wshobson/agents | react-state-management | COVERED | web-platform-engineer / impeccable / frontend-design | 134L; persona/padrão já com dono |
| 93 | wshobson/agents | tailwind-design-system | COVERED | web-platform-engineer / impeccable / frontend-design | 186L; persona/padrão já com dono |
| 94 | wshobson/agents | agent-orchestration-context-manager | REJECT | - | 163L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 95 | wshobson/agents | threat-modeling-expert | COVERED | security-reviewer / security-audit / threat-modeling | 50L; persona/padrão já com dono |
| 96 | wshobson/agents | frontend-security-coder | COVERED | security-reviewer / security-audit / threat-modeling | 166L; persona/padrão já com dono |
| 97 | wshobson/agents | mobile-security-coder | REJECT | - | 181L; fora da stack do dono |
| 98 | wshobson/agents | llm-finetuning-architect | REJECT | - | 207L; fora da stack do dono |
| 99 | wshobson/agents | event-sourcing-architect | COVERED | architecture-decision / Core Plan | 46L; persona/padrão já com dono |
| 100 | wshobson/agents | hybrid-cloud-architect | REJECT | - | 163L; fora da stack do dono |
| 101 | wshobson/agents | design-system-architect | COVERED | architecture-decision / Core Plan | 149L; persona/padrão já com dono |
| 102 | wshobson/agents | code-documentation-docs-architect | COVERED | architecture-decision / Core Plan | 78L; persona/padrão já com dono |
| 103 | wshobson/agents | multi-platform-apps-frontend-developer | COVERED | terraform-specialist / containerization / reliability-operations | 164L; persona/padrão já com dono |
| 104 | wshobson/agents | temporal-python-pro | REJECT | - | 349L; fora da stack do dono |
| 105 | wshobson/agents | sql-pro | COVERED | db-migration-safety / performance-audit | 161L; persona/padrão já com dono |
| 106 | wshobson/agents | team-collaboration-dx-optimizer | COVERED | performance-audit / web-performance-audit | 63L; persona/padrão já com dono |
| 107 | wshobson/agents | observability-monitoring-network-engineer | COVERED | terraform-specialist / containerization / reliability-operations | 165L, flags net; persona/padrão já com dono |
| 108 | wshobson/agents | c4-context | COVERED | architecture-decision / Core Plan | 235L; persona/padrão já com dono |
| 109 | wshobson/agents | llm-finetuning-eval-engineer | IDEA | agent-systems references/evaluation-design.md | 199L; CHECK21: TPR/TNR do juiz em split selado, binário > Likert, open coding >=100 traces |
| 110 | wshobson/agents | llm-finetuning-training-engineer | REJECT | - | 187L; fora da stack do dono |
| 111 | wshobson/agents | data-engineer | REJECT | - | 227L; fora da stack do dono |
| 112 | wshobson/agents | ml-engineer | REJECT | - | 162L; fora da stack do dono |
| 113 | wshobson/agents | mlops-engineer | REJECT | - | 229L; fora da stack do dono |
| 114 | wshobson/agents | c4-code | COVERED | architecture-decision / Core Plan | 320L; persona/padrão já com dono |
| 115 | wshobson/agents | backend-development-graphql-architect | COVERED | architecture-decision / Core Plan | 161L; persona/padrão já com dono |
| 116 | wshobson/agents | ios-developer | REJECT | - | 217L; fora da stack do dono |
| 117 | wshobson/agents | multi-platform-apps-mobile-developer | REJECT | - | 202L; fora da stack do dono |
| 118 | wshobson/agents | monorepo-architect | COVERED | architecture-decision / Core Plan | 50L; persona/padrão já com dono |
| 119 | wshobson/agents | vector-database-engineer | COVERED | db-migration-safety / performance-audit | 117L; persona/padrão já com dono |
| 120 | wshobson/agents | framework-migration-legacy-modernizer | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 35L; persona/padrão já com dono |
| 121 | wshobson/agents | data-scientist | REJECT | - | 195L; fora da stack do dono |
| 122 | wshobson/agents | accessibility-expert | COVERED | accessibility-audit | 147L; persona/padrão já com dono |
| 123 | wshobson/agents | api-testing-observability-api-documenter | COVERED | test-author / tdd / e2e / test-reviewer | 161L, flags net; persona/padrão já com dono |
| 124 | wshobson/agents | database-admin | COVERED | db-migration-safety / performance-audit | 160L; persona/padrão já com dono |
| 125 | wshobson/agents | api-scaffolding-django-pro | REJECT | - | 159L; fora da stack do dono |
| 126 | wshobson/agents | api-scaffolding-fastapi-pro | COVERED | api-contract-design / contract-engineer | 171L; persona/padrão já com dono |
| 127 | wshobson/agents | javascript-pro | COVERED | engineering-standards (referência da linguagem) | 35L; persona/padrão já com dono |

## Lote L4 (174 itens, 1 linha por linha do TSV)

| # | repo | name | veredicto | destino | evidência |
|---|---|---|---|---|---|
| 1 | github/awesome-copilot | Debug Mode Instructions | COVERED | Core diagnose / reliability-reviewer | 80L; persona/padrão já com dono |
| 2 | github/awesome-copilot | ADR Generator | COVERED | architecture-decision / Core Plan | 224L; persona/padrão já com dono |
| 3 | github/awesome-copilot | API Architect | REJECT | - | 41L; persona; api-contract-design cobre |
| 4 | github/awesome-copilot | Senior Cloud Architect | COVERED | terraform-specialist / containerization / reliability-operations | 206L; persona/padrão já com dono |
| 5 | github/awesome-copilot | High-Level Big Picture Architect (HLBPA) | COVERED | architecture-decision / Core Plan | 233L; persona/padrão já com dono |
| 6 | github/awesome-copilot | Doublecheck | COVERED | claim-verifier | 99L; Interactive verification agent for AI-generated output. Runs a three-layer pipeline (self-audit, source verifi |
| 7 | github/awesome-copilot | GitHub Actions Expert | COVERED | ci-pipeline-design + security-audit SUPPLY-CHAIN | 134L; pinning, OIDC, permissions mínimas |
| 8 | github/awesome-copilot | Context7-Expert | COVERED | linha dev de providers.md (context7 MCP) | 836L, flags install; 836L de 'sempre chame context7' |
| 9 | github/awesome-copilot | Custom Agent Foundry | REJECT | - | 181L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 10 | github/awesome-copilot | Blueprint Mode | REJECT | - | 174L; modo autônomo cerimonial |
| 11 | github/awesome-copilot | VSCode Tour Expert | REJECT | - | 205L; VS Code CodeTour |
| 12 | github/awesome-copilot | Universal PR Comment Addresser | COVERED | Core pr-review references/review-feedback.md | 60L; recusar comentário que não melhora o código |
| 13 | github/awesome-copilot | acquire-codebase-knowledge | COVERED | agent-systems / context-economy | 173L; persona/padrão já com dono |
| 14 | github/awesome-copilot | agent-supply-chain | COVERED | presente-de-grego | 339L; / |
| 15 | github/awesome-copilot | mcp-implementation-security-review | IDEA | Core security-audit AI-AND-LLM.md (reescrita) | 315L, flags net,rm_rf; CHECK22: classificar bind do transporte (0.0.0.0, Express sem host, docker ports) e Host/Origin; resto já no Core |
| 16 | github/awesome-copilot | threat-model-analyst | COVERED | security-reviewer / security-audit / threat-modeling | 75L; persona/padrão já com dono |
| 17 | github/awesome-copilot | agentic-eval | COVERED | agent-systems | 189L; / |
| 18 | github/awesome-copilot | eval-driven-dev | REJECT | - | 210L; agent-systems cobre; instala pacote externo |
| 19 | github/awesome-copilot | mcp-security-audit | COVERED | presente-de-grego + security-reviewer | 378L, flags install,net,secrets; / |
| 20 | github/awesome-copilot | security-review | COVERED | security-reviewer / security-audit / threat-modeling | 168L; persona/padrão já com dono |
| 21 | github/awesome-copilot | agent-architecture | COVERED | architecture-decision / Core Plan | 64L; persona/padrão já com dono |
| 22 | github/awesome-copilot | ai-prompt-engineering-safety-review | REJECT | - | 230L; genérico; 'sanitize_input' contra prompt injection é conselho errado |
| 23 | github/awesome-copilot | codebase-memory-mcp | COVERED | codegraph | 93L; grafo como acelerador, confirmar no fonte |
| 24 | github/awesome-copilot | verify-agent-action | COVERED | presente-de-grego | 229L; Review a proposed AI-agent action or human-approval packet before execution. Use when an agent wants to run a  |
| 25 | github/awesome-copilot | mcp-deploy-manage-agents | COVERED | mcp-builder | 341L; persona/padrão já com dono |
| 26 | github/awesome-copilot | go-mcp-server-generator | COVERED | mcp-builder | 334L; persona/padrão já com dono |
| 27 | github/awesome-copilot | python-mcp-server-generator | COVERED | mcp-builder python_mcp_server.md (já v2) | 151L; CHECK23 |
| 28 | github/awesome-copilot | rust-mcp-server-generator | COVERED | mcp-builder | 577L; persona/padrão já com dono |
| 29 | github/awesome-copilot | typescript-mcp-server-generator | COVERED | mcp-builder (já v2) | 223L, flags install; CHECK23 |
| 30 | github/awesome-copilot | bigquery-pipeline-audit | REJECT | - | 129L; fora da stack do dono |
| 31 | github/awesome-copilot | create-github-action-workflow-specification | COVERED | plan-workflow / sdd-workflow / to-issues | 276L; persona/padrão já com dono |
| 32 | github/awesome-copilot | create-github-issue-feature-from-specification | COVERED | plan-workflow / sdd-workflow / to-issues | 28L; persona/padrão já com dono |
| 33 | github/awesome-copilot | create-github-issues-feature-from-implementation-plan | COVERED | plan-workflow / sdd-workflow / to-issues | 28L; persona/padrão já com dono |
| 34 | github/awesome-copilot | create-github-issues-for-unmet-specification-requirements | COVERED | plan-workflow / sdd-workflow / to-issues | 35L; persona/padrão já com dono |
| 35 | github/awesome-copilot | devops-rollout-plan | COVERED | terraform-specialist / containerization / reliability-operations | 117L; persona/padrão já com dono |
| 36 | github/awesome-copilot | postgresql-code-review | COVERED | Core code-reviewer / pr-review | 212L; persona/padrão já com dono |
| 37 | github/awesome-copilot | protobuf-grpc-api-review | IDEA | wire-contract-change | 118L; CHECK24: matriz mixed-version (old writer->new reader, rollback após novos writes) e 4 dimensões wire/JSON/source/comportamento |
| 38 | github/awesome-copilot | sql-code-review | COVERED | Core code-reviewer / pr-review | 301L; persona/padrão já com dono |
| 39 | github/awesome-copilot | docs-sync-audit | IDEA | ripple-hunt (I13) | 163L, flags net; drift doc x código read-only com evidência por linha |
| 40 | github/awesome-copilot | playwright-generate-test | COVERED | test-author / tdd / e2e / test-reviewer | 17L; persona/padrão já com dono |
| 41 | github/awesome-copilot | react-audit-grep-patterns | COVERED | web-platform-engineer / impeccable / frontend-design | 36L; persona/padrão já com dono |
| 42 | github/awesome-copilot | react19-test-patterns | COVERED | test-author / tdd / e2e / test-reviewer | 101L; persona/padrão já com dono |
| 43 | github/awesome-copilot | aspnet-minimal-api-openapi | REJECT | - | 41L; fora da stack do dono |
| 44 | github/awesome-copilot | openapi-to-application-code | COVERED | api-contract-design / contract-engineer | 112L; persona/padrão já com dono |
| 45 | github/awesome-copilot | openapi-to-application-java-spring-boot | REJECT | - | 120L, flags net; fora da stack do dono |
| 46 | github/awesome-copilot | ingress-nginx-security-backport | REJECT | - | 281L; fora da stack do dono |
| 47 | github/awesome-copilot | sandbox-npm-install | COVERED | regra --ignore-scripts do repo + presente-de-grego | 80L, flags install; Install npm packages in a Docker sandbox environment. Use this skill whenever you need to install, reinstall,  |
| 48 | github/awesome-copilot | secret-scanning | COVERED | gitleaks no contrato + security-audit | 242L; Guide for configuring and managing GitHub secret scanning, push protection, custom patterns, and secret alert  |
| 49 | github/awesome-copilot | spring-security | REJECT | - | 76L; fora da stack do dono |
| 50 | github/awesome-copilot | tm7-threat-model | REJECT | - | 312L; fora da stack do dono |
| 51 | github/awesome-copilot | agent-governance | COVERED | agent-systems / context-economy | 569L, flags net; persona/padrão já com dono |
| 52 | github/awesome-copilot | agent-owasp-compliance | COVERED | Core security-audit (ASI01-ASI10 já citado) | 338L, flags install; CHECK25 |
| 53 | github/awesome-copilot | agent-skill-stack | COVERED | agent-routing | 188L, flags install; Find, evaluate, and assemble the smallest compatible set of AI Agent Skills for an end-to-end natural-language |
| 54 | github/awesome-copilot | arize-evaluator | REJECT | - | 673L; fora da stack do dono |
| 55 | github/awesome-copilot | arize-prompt-optimization | REJECT | - | 457L; fora da stack do dono |
| 56 | github/awesome-copilot | context-map | COVERED | agent-systems / context-economy | 52L; persona/padrão já com dono |
| 57 | github/awesome-copilot | create-agentsmd | COVERED | agent-systems / harness-economy | 249L; Prompt for generating an AGENTS.md file for a repository |
| 58 | github/awesome-copilot | create-llms | COVERED | docs-architect | 210L; persona/padrão já com dono |
| 59 | github/awesome-copilot | embedding-anisotropy-check | COVERED | agent-systems / context-economy | 105L; persona/padrão já com dono |
| 60 | github/awesome-copilot | finalize-agent-prompt | COVERED | agent-systems / context-economy | 26L; persona/padrão já com dono |
| 61 | github/awesome-copilot | mcp-cli | COVERED | tool_search nativo do Nycode | 78L; Interface for MCP (Model Context Protocol) servers via CLI. Use when you need to interact with external tools, |
| 62 | github/awesome-copilot | mcp-release-qa | IDEA | mcp-builder (checklist de release QA) | 198L; sessão real, paridade de 4 inventários, falhas de protocolo |
| 63 | github/awesome-copilot | microsoft-agent-framework | REJECT | - | 65L; fora da stack do dono |
| 64 | github/awesome-copilot | mini-context-graph | COVERED | agent-systems / context-economy | 196L; persona/padrão já com dono |
| 65 | github/awesome-copilot | phoenix-evals | REJECT | - | 73L; fora da stack do dono |
| 66 | github/awesome-copilot | prompt-optimizer | COVERED | performance-audit / web-performance-audit | 292L; persona/padrão já com dono |
| 67 | github/awesome-copilot | tldr-prompt | COVERED | agent-systems / context-economy | 304L; persona/padrão já com dono |
| 68 | github/awesome-copilot | update-llms | COVERED | docs-architect | 216L; persona/padrão já com dono |
| 69 | github/awesome-copilot | what-context-needed | COVERED | agent-systems / context-economy | 39L; persona/padrão já com dono |
| 70 | github/awesome-copilot | architecture-blueprint-generator | COVERED | architecture-decision / Core Plan | 322L; persona/padrão já com dono |
| 71 | github/awesome-copilot | audit-integrity | COVERED | doces-ou-travessuras | 44L; Enforce output quality, evidence verification, and quality gates across security audits. Use this skill when y |
| 72 | github/awesome-copilot | aws-well-architected-review | REJECT | - | 184L; fora da stack do dono |
| 73 | github/awesome-copilot | azure-architecture-autopilot | REJECT | - | 173L, flags install; fora da stack do dono |
| 74 | github/awesome-copilot | azure-well-architected-review | REJECT | - | 194L; fora da stack do dono |
| 75 | github/awesome-copilot | breakdown-plan | COVERED | plan-workflow / sdd-workflow / to-issues | 509L; persona/padrão já com dono |
| 76 | github/awesome-copilot | breakdown-test | COVERED | test-author / tdd / e2e / test-reviewer | 365L; persona/padrão já com dono |
| 77 | github/awesome-copilot | create-implementation-plan | COVERED | plan-workflow / sdd-workflow / to-issues | 185L; persona/padrão já com dono |
| 78 | github/awesome-copilot | create-specification | COVERED | plan-workflow / sdd-workflow / to-issues | 127L; persona/padrão já com dono |
| 79 | github/awesome-copilot | csharp-mstest | REJECT | - | 478L; fora da stack do dono |
| 80 | github/awesome-copilot | dotnet-design-pattern-review | REJECT | - | 42L; fora da stack do dono |
| 81 | github/awesome-copilot | gen-specs-as-issues | COVERED | plan-workflow / sdd-workflow / to-issues | 165L; persona/padrão já com dono |
| 82 | github/awesome-copilot | generate-custom-instructions-from-codebase | COVERED | Core Explore / code-mapper | 240L; persona/padrão já com dono |
| 83 | github/awesome-copilot | java-debugging | REJECT | - | 126L; fora da stack do dono |
| 84 | github/awesome-copilot | java-refactoring-extract-method | REJECT | - | 108L; fora da stack do dono |
| 85 | github/awesome-copilot | java-refactoring-remove-parameter | REJECT | - | 94L; fora da stack do dono |
| 86 | github/awesome-copilot | java-testcontainers | REJECT | - | 114L; fora da stack do dono |
| 87 | github/awesome-copilot | plantuml-ascii | REJECT | - | 305L, flags install,net; fora da stack do dono |
| 88 | github/awesome-copilot | pytest-coverage | COVERED | test-author / tdd / e2e / test-reviewer | 28L; persona/padrão já com dono |
| 89 | github/awesome-copilot | quarkus-dev-services-and-testing | REJECT | - | 82L; fora da stack do dono |
| 90 | github/awesome-copilot | refactor | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 645L; persona/padrão já com dono |
| 91 | github/awesome-copilot | refactor-method-complexity-reduce | COVERED | Core code-simplification / legacy-modernizer / zero-legado | 98L; persona/padrão já com dono |
| 92 | github/awesome-copilot | refactor-plan | COVERED | plan-workflow / sdd-workflow / to-issues | 66L; persona/padrão já com dono |
| 93 | github/awesome-copilot | review-and-refactor | COVERED | Core code-reviewer / pr-review | 15L; persona/padrão já com dono |
| 94 | github/awesome-copilot | scoutqa-test | REJECT | - | 375L, flags install; fora da stack do dono |
| 95 | github/awesome-copilot | skill-distribution-audit | IDEA | skill do repo release.md (I14) | 55L; comparar skills esperadas x descobertas por identidade, não por total |
| 96 | github/awesome-copilot | spring-boot-testing | REJECT | - | 208L; fora da stack do dono |
| 97 | github/awesome-copilot | structured-autonomy-plan | REJECT | - | 81L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 98 | github/awesome-copilot | test-gap-audit | IDEA | quality-gates (I13) | 175L; lacuna de teste por requisito |
| 99 | github/awesome-copilot | unit-test-vue-pinia | REJECT | - | 198L; fora da stack do dono |
| 100 | github/awesome-copilot | update-implementation-plan | COVERED | plan-workflow / sdd-workflow / to-issues | 157L; persona/padrão já com dono |
| 101 | github/awesome-copilot | update-specification | COVERED | plan-workflow / sdd-workflow / to-issues | 127L; persona/padrão já com dono |
| 102 | github/awesome-copilot | web-design-reviewer | COVERED | Core code-reviewer / pr-review | 370L, flags install; persona/padrão já com dono |
| 103 | github/awesome-copilot | webapp-testing | COVERED | test-author / tdd / e2e / test-reviewer | 133L; persona/padrão já com dono |
| 104 | github/awesome-copilot | aws-cloudwatch-investigation | REJECT | - | 333L; fora da stack do dono |
| 105 | github/awesome-copilot | azure-deployment-preflight | REJECT | - | 216L; fora da stack do dono |
| 106 | github/awesome-copilot | azure-devops-cli | REJECT | - | 95L, flags install,net; fora da stack do dono |
| 107 | github/awesome-copilot | Planning mode instructions | COVERED | plan-workflow / sdd-workflow / to-issues | 17L; persona/padrão já com dono |
| 108 | github/awesome-copilot | SE: Security | REJECT | - | 161L, flags net; persona; security-reviewer cobre |
| 109 | github/awesome-copilot | Agent Governance Reviewer | COVERED | Core code-reviewer / pr-review | 50L; persona/padrão já com dono |
| 110 | github/awesome-copilot | Context Architect | COVERED | architecture-decision / Core Plan | 60L; persona/padrão já com dono |
| 111 | github/awesome-copilot | SE: Responsible AI | COVERED | plan-workflow / sdd-workflow / to-issues | 199L; persona/padrão já com dono |
| 112 | github/awesome-copilot | Go MCP Server Development Expert | COVERED | mcp-builder | 136L; persona/padrão já com dono |
| 113 | github/awesome-copilot | Python MCP Server Expert | COVERED | mcp-builder python_mcp_server.md (já v2 / 2026-07-28) | 104L; CHECK23 |
| 114 | github/awesome-copilot | Rust MCP Expert | COVERED | mcp-builder | 472L, flags install,rm_rf; persona/padrão já com dono |
| 115 | github/awesome-copilot | TypeScript MCP Expert | COVERED | mcp-builder node_mcp_server.md (já v2 2.4.0 / 2026-07-28) | 91L, flags install; CHECK23 |
| 116 | github/awesome-copilot | aws-principal-architect | REJECT | - | 39L; fora da stack do dono |
| 117 | github/awesome-copilot | Azure Principal Architect mode instructions | REJECT | - | 60L; fora da stack do dono |
| 118 | github/awesome-copilot | terraform-aws-planning | REJECT | - | 36L; fora da stack do dono |
| 119 | github/awesome-copilot | Azure Terraform Infrastructure Planning | REJECT | - | 162L; fora da stack do dono |
| 120 | github/awesome-copilot | Terraform IaC Reviewer | COVERED | terraform-specialist / containerization / reliability-operations | 137L; persona/padrão já com dono |
| 121 | github/awesome-copilot | GitHub Actions Node Runtime Upgrade | COVERED | ci-pipeline-design / dependency-remediator | 44L; Upgrade a GitHub Actions JavaScript/TypeScript action to a newer Node runtime version (e.g., node20 to node24) |
| 122 | github/awesome-copilot | Neon Migration Specialist | REJECT | - | 49L; fora da stack do dono |
| 123 | github/awesome-copilot | Accessibility Runtime Tester | COVERED | accessibility-audit + browser-testing-with-devtools | 132L; Runtime accessibility specialist for keyboard flows, focus management, dialog behavior, form errors, and evide |
| 124 | github/awesome-copilot | gem-browser-tester | REJECT | - | 74L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 125 | github/awesome-copilot | Playwright Tester Mode | COVERED | test-author / tdd / e2e / test-reviewer | 14L; persona/padrão já com dono |
| 126 | github/awesome-copilot | sast-sca-security-analyzer | COVERED | security-reviewer / security-audit / threat-modeling | 257L; persona/padrão já com dono |
| 127 | github/awesome-copilot | stackhawk-security-onboarding | REJECT | - | 247L, flags install; fora da stack do dono |
| 128 | github/awesome-copilot | ai-readiness-reporter | REJECT | - | 219L, flags install; npx -y github:microsoft/agentrc sem pin |
| 129 | github/awesome-copilot | C# MCP Server Expert | REJECT | - | 106L; fora da stack do dono |
| 130 | github/awesome-copilot | Frontend Performance Investigator | COVERED | performance-audit / web-performance-audit | 143L; persona/padrão já com dono |
| 131 | github/awesome-copilot | Java MCP Expert | REJECT | - | 97L; Java; fatos cruzados usados no CHECK23 |
| 132 | github/awesome-copilot | Kotlin MCP Server Development Expert | REJECT | - | 208L; fora da stack do dono |
| 133 | github/awesome-copilot | Laravel Expert Agent | REJECT | - | 629L; fora da stack do dono |
| 134 | github/awesome-copilot | Meta Agentic Project Scaffold | REJECT | - | 16L; copia arquivos do awesome-copilot sem revisão |
| 135 | github/awesome-copilot | OpenAPI to Application Generator | REJECT | - | 38L; Spring Boot; ideia I15 (testar server URL com /v1) vai para contract-engineer |
| 136 | github/awesome-copilot | OpenAPI to Application Generator (Spring Boot) | REJECT | - | 31L, flags net; fora da stack do dono |
| 137 | github/awesome-copilot | PHP MCP Expert | REJECT | - | 502L; fora da stack do dono |
| 138 | github/awesome-copilot | Prompt Builder | REJECT | - | 353L; estilo imperativo em CAPS, teste simulado |
| 139 | github/awesome-copilot | QA | COVERED | test-author / tdd / e2e / test-reviewer | 93L; persona/padrão já com dono |
| 140 | github/awesome-copilot | Research Harness Engineer | IDEA | docs/bench/RUNBOOK.md + agent-systems (I16) | 59L; null models + controle positivo; reproduzir baseline; ganho pareado com IC; guard novo provado em entrada quebrada |
| 141 | github/awesome-copilot | Technical spike research mode | COVERED | plan-workflow / sdd-workflow / to-issues | 204L; persona/padrão já com dono |
| 142 | github/awesome-copilot | Ruby MCP Expert | REJECT | - | 377L; fora da stack do dono |
| 143 | github/awesome-copilot | Software Engineer Agent | REJECT | - | 165L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 144 | github/awesome-copilot | Swift MCP Expert | REJECT | - | 266L; fora da stack do dono |
| 145 | github/awesome-copilot | Task Researcher Instructions | COVERED | plan-workflow / sdd-workflow / to-issues | 292L; persona/padrão já com dono |
| 146 | github/awesome-copilot | technical-content-evaluator | COVERED | docs-architect | 585L; persona/padrão já com dono |
| 147 | github/awesome-copilot | aws-serverless-architect | REJECT | - | 63L; fora da stack do dono |
| 148 | github/awesome-copilot | Azure SaaS Architect mode instructions | REJECT | - | 124L; fora da stack do dono |
| 149 | github/awesome-copilot | Bicep Planning | REJECT | - | 113L; fora da stack do dono |
| 150 | github/awesome-copilot | CAST Imaging Structural Quality Advisor Agent | REJECT | - | 85L; fora da stack do dono |
| 151 | github/awesome-copilot | .NET Self-Learning Architect | REJECT | - | 279L; fora da stack do dono |
| 152 | github/awesome-copilot | Next.js Expert | COVERED | web-platform-engineer / impeccable / frontend-design | 478L; persona/padrão já com dono |
| 153 | github/awesome-copilot | gem-code-simplifier | REJECT | - | 77L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 154 | github/awesome-copilot | gem-mobile-tester | REJECT | - | 79L; fora da stack do dono |
| 155 | github/awesome-copilot | gem-reviewer | IDEA | Core plan-reviewer (I17, A/B) | 98L; hollow criteria: critério cumprido, intenção violada; coletar todos os achados num passe |
| 156 | github/awesome-copilot | one-shot-feature-issue-planner | COVERED | plan-workflow / sdd-workflow / to-issues | 361L; persona/padrão já com dono |
| 157 | github/awesome-copilot | Project Architecture Planner | REJECT | - | 502L; cerimonial (3 formatos de diagrama), pin GPT-5 |
| 158 | github/awesome-copilot | quality-playbook | REJECT | - | 161L; git clone+cp sem vetting, 6 fases, '35%' sem fonte; lentes parity/adversarial vão para C2 |
| 159 | github/awesome-copilot | Repo Architect Agent | REJECT | - | 434L; instala coleções via MCP sem vetting |
| 160 | github/awesome-copilot | SE: Architect | COVERED | architecture-decision / Core Plan | 165L; persona/padrão já com dono |
| 161 | github/awesome-copilot | TDD Refactor Phase - Improve Quality & Security | COVERED | security-reviewer / security-audit / threat-modeling | 94L; persona/padrão já com dono |
| 162 | github/awesome-copilot | Technical Debt Remediation Plan | COVERED | plan-workflow / sdd-workflow / to-issues | 50L; persona/padrão já com dono |
| 163 | github/awesome-copilot | Terratest Module Testing | COVERED | terraform-specialist (+ H2 terraform-test) | 68L; Terratest em Go p/ módulos; H2 cobre o teste nativo |
| 164 | github/awesome-copilot | WG Code Alchemist | REJECT | - | 62L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 165 | github/awesome-copilot | WG Code Sentinel | REJECT | - | 56L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 166 | github/awesome-copilot | aws-cloud-expert | REJECT | - | 89L; fora da stack do dono |
| 167 | github/awesome-copilot | AWS Incident Triage | REJECT | - | 118L; AWS; 'o que isto NÃO explica' vira nota do diagnose |
| 168 | github/awesome-copilot | Azure AVM Terraform mode | REJECT | - | 59L; fora da stack do dono |
| 169 | github/awesome-copilot | Cloud and SaaS Outage Triage | COVERED | Core diagnose / ci-triage | 124L; gate 'upstream caiu?' antes de mexer no código; depende do OutageDeck |
| 170 | github/awesome-copilot | DevOps Expert | COVERED | terraform-specialist / containerization / reliability-operations | 276L; persona/padrão já com dono |
| 171 | github/awesome-copilot | elasticsearch-agent | REJECT | - | 84L, flags install; vendor Elastic; npx mcp-remote + API key |
| 172 | github/awesome-copilot | gem-devops | REJECT | - | 73L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 173 | github/awesome-copilot | SWE | REJECT | - | 62L; orquestrador/persona genérica; Anthropic 2026-10-22 recomenda dobrar em loop único; swarm-orchestration já é dono |
| 174 | github/awesome-copilot | octopus-release-notes-with-mcp | REJECT | - | 51L, flags install; vendor Octopus; npx -y sem pin + API key |

