<!-- markdownlint-disable -->

# Curadoria CORE — Agent Skills e Agents/Subagents
**02/12/2026 · 400 candidatos · ranking editorial provisório**

**Limite:** 8 arquivos abertos na web, 8 cabeçalhos individuais recuperados pelo GitHub, e os 384 restantes são candidatos dos catálogos consultados; alguns caminhos foram derivados da estrutura documentada. Não é uma auditoria de segurança nem uma validação integral dos 400 links. Datas de último commit/release, crescimento histórico e licença individual não foram verificadas. Tiers são estimativas de prioridade, não resultado de benchmark. Alguns arquivos podem se sobrepor funcionalmente. Não instalar tudo.

## Fontes primárias
| Repositório | Stars (02/12/2026) | Licença geral |
|---|---:|---|
| [obra/superpowers](https://github.com/obra/superpowers) | 331,5 mil | MIT |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) | 122,1 mil | MIT |
| [mattpocock/skills](https://github.com/mattpocock/skills) | 337,9 mil | MIT |
| [github/awesome-copilot](https://github.com/github/awesome-copilot) | 41,8 mil | MIT |
| [wshobson/agents](https://github.com/wshobson/agents) | 43,2 mil | MIT |
| [VoltAgent/awesome-claude-code-subagents](https://github.com/VoltAgent/awesome-claude-code-subagents) | 26,9 mil | MIT |

## Como interpretar a verificação
- **Web:** página do arquivo aberta individualmente.
- **Cabeçalho:** início do arquivo recuperado, com SHA parcial no CSV.
- **Catálogo:** link publicado no índice; não aberto individualmente.
- **Derivado:** caminho montado segundo a estrutura documentada do projeto; exige confirmação.

## 200 Agent Skills
1. [verification-before-completion](https://github.com/obra/superpowers/blob/main/skills/verification-before-completion/SKILL.md) — **S** · obra/superpowers · Web — Exigir evidência de testes antes de declarar conclusão
2. [systematic-debugging](https://github.com/obra/superpowers/blob/main/skills/systematic-debugging/SKILL.md) — **S** · obra/superpowers · Web — Diagnosticar causa raiz antes de alterar código
3. [code-review-and-quality](https://github.com/addyosmani/agent-skills/blob/main/skills/code-review-and-quality/SKILL.md) — **S** · addyosmani/agent-skills · Web — Revisar mudanças e critérios de qualidade
4. [test-driven-development](https://github.com/addyosmani/agent-skills/blob/main/skills/test-driven-development/SKILL.md) — **S** · addyosmani/agent-skills · Web — Implementar com ciclo red-green-refactor
5. [planning-and-task-breakdown](https://github.com/addyosmani/agent-skills/blob/main/skills/planning-and-task-breakdown/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Dividir tarefas em unidades verificáveis
6. [context-engineering](https://github.com/addyosmani/agent-skills/blob/main/skills/context-engineering/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Carregar somente contexto relevante
7. [spec-driven-development](https://github.com/addyosmani/agent-skills/blob/main/skills/spec-driven-development/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Definir especificação antes de codificar
8. [incremental-implementation](https://github.com/addyosmani/agent-skills/blob/main/skills/incremental-implementation/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Entregar slices pequenos e verificáveis
9. [source-driven-development](https://github.com/addyosmani/agent-skills/blob/main/skills/source-driven-development/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Conferir documentação primária de APIs
10. [security-and-hardening](https://github.com/addyosmani/agent-skills/blob/main/skills/security-and-hardening/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Aplicar práticas de segurança e hardening
11. [api-and-interface-design](https://github.com/addyosmani/agent-skills/blob/main/skills/api-and-interface-design/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Projetar contratos e fronteiras de interfaces
12. [documentation-and-adrs](https://github.com/addyosmani/agent-skills/blob/main/skills/documentation-and-adrs/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Registrar decisões técnicas e documentação
13. [git-workflow-and-versioning](https://github.com/addyosmani/agent-skills/blob/main/skills/git-workflow-and-versioning/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Padronizar commits e fluxo Git
14. [ci-cd-and-automation](https://github.com/addyosmani/agent-skills/blob/main/skills/ci-cd-and-automation/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Definir gates de CI/CD
15. [observability-and-instrumentation](https://github.com/addyosmani/agent-skills/blob/main/skills/observability-and-instrumentation/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Instrumentar logs, métricas e traces
16. [improve-codebase-architecture](https://github.com/mattpocock/skills/blob/main/skills/engineering/improve-codebase-architecture/SKILL.md) — **S** · mattpocock/skills · Cabeçalho — Identificar melhorias na arquitetura existente
17. [grill-with-docs](https://github.com/mattpocock/skills/blob/main/skills/engineering/grill-with-docs/SKILL.md) — **S** · mattpocock/skills · Catálogo — Resolver ambiguidades e registrar decisões
18. [writing-skills](https://github.com/obra/superpowers/blob/main/skills/writing-skills/SKILL.md) — **S** · obra/superpowers · Derivado — Criar e manter skills reutilizáveis
19. [using-git-worktrees](https://github.com/obra/superpowers/blob/main/skills/using-git-worktrees/SKILL.md) — **S** · obra/superpowers · Derivado — Isolar trabalho paralelo em worktrees
20. [subagent-driven-development](https://github.com/obra/superpowers/blob/main/skills/subagent-driven-development/SKILL.md) — **S** · obra/superpowers · Derivado — Executar tarefas por subagents com revisão
21. [doubt-driven-development](https://github.com/addyosmani/agent-skills/blob/main/skills/doubt-driven-development/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Revisar decisões sob contexto independente
22. [handoff](https://github.com/mattpocock/skills/blob/main/skills/productivity/handoff/SKILL.md) — **S** · mattpocock/skills · Catálogo — Transferir contexto entre sessões
23. [acquire-codebase-knowledge](https://github.com/github/awesome-copilot/blob/main/skills/acquire-codebase-knowledge/SKILL.md) — **S** · github/awesome-copilot · Catálogo — Mapear e documentar uma codebase
24. [code-simplification](https://github.com/addyosmani/agent-skills/blob/main/skills/code-simplification/SKILL.md) — **S** · addyosmani/agent-skills · Catálogo — Simplificar código preservando comportamento
25. [llm-evaluation](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/llm-evaluation/SKILL.md) — **S** · wshobson/agents · Cabeçalho — Avaliar qualidade de aplicações LLM
26. [auth-implementation-patterns](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/skills/auth-implementation-patterns/SKILL.md) — **A** · wshobson/agents · Cabeçalho
27. [error-handling-patterns](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/skills/error-handling-patterns/SKILL.md) — **A** · wshobson/agents · Derivado
28. [performance-optimization](https://github.com/addyosmani/agent-skills/blob/main/skills/performance-optimization/SKILL.md) — **A** · addyosmani/agent-skills · Catálogo
29. [deprecation-and-migration](https://github.com/addyosmani/agent-skills/blob/main/skills/deprecation-and-migration/SKILL.md) — **A** · addyosmani/agent-skills · Catálogo
30. [research](https://github.com/mattpocock/skills/blob/main/skills/engineering/research/SKILL.md) — **A** · mattpocock/skills · Catálogo
31. [domain-modeling](https://github.com/mattpocock/skills/blob/main/skills/engineering/domain-modeling/SKILL.md) — **A** · mattpocock/skills · Catálogo
32. [secrets-management](https://github.com/wshobson/agents/blob/main/plugins/cicd-automation/skills/secrets-management/SKILL.md) — **A** · wshobson/agents · Cabeçalho
33. [shipping-and-launch](https://github.com/addyosmani/agent-skills/blob/main/skills/shipping-and-launch/SKILL.md) — **A** · addyosmani/agent-skills · Catálogo
34. [to-tickets](https://github.com/mattpocock/skills/blob/main/skills/engineering/to-tickets/SKILL.md) — **A** · mattpocock/skills · Catálogo
35. [agent-supply-chain](https://github.com/github/awesome-copilot/blob/main/skills/agent-supply-chain/SKILL.md) — **A** · github/awesome-copilot · Cabeçalho
36. [mcp-implementation-security-review](https://github.com/github/awesome-copilot/blob/main/skills/mcp-implementation-security-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
37. [threat-model-analyst](https://github.com/github/awesome-copilot/blob/main/skills/threat-model-analyst/SKILL.md) — **A** · github/awesome-copilot · Catálogo
38. [agentic-eval](https://github.com/github/awesome-copilot/blob/main/skills/agentic-eval/SKILL.md) — **A** · github/awesome-copilot · Catálogo
39. [architecture-patterns](https://github.com/wshobson/agents/blob/main/plugins/backend-development/skills/architecture-patterns/SKILL.md) — **A** · wshobson/agents · Derivado
40. [eval-driven-dev](https://github.com/github/awesome-copilot/blob/main/skills/eval-driven-dev/SKILL.md) — **A** · github/awesome-copilot · Catálogo
41. [mcp-security-audit](https://github.com/github/awesome-copilot/blob/main/skills/mcp-security-audit/SKILL.md) — **A** · github/awesome-copilot · Catálogo
42. [openapi-spec-generation](https://github.com/wshobson/agents/blob/main/plugins/documentation-generation/skills/openapi-spec-generation/SKILL.md) — **A** · wshobson/agents · Derivado
43. [k8s-security-policies](https://github.com/wshobson/agents/blob/main/plugins/kubernetes-operations/skills/k8s-security-policies/SKILL.md) — **A** · wshobson/agents · Cabeçalho
44. [multi-cloud-architecture](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/skills/multi-cloud-architecture/SKILL.md) — **A** · wshobson/agents · Derivado
45. [javascript-testing-patterns](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/skills/javascript-testing-patterns/SKILL.md) — **A** · wshobson/agents · Derivado
46. [python-testing-patterns](https://github.com/wshobson/agents/blob/main/plugins/python-development/skills/python-testing-patterns/SKILL.md) — **A** · wshobson/agents · Derivado
47. [temporal-python-testing](https://github.com/wshobson/agents/blob/main/plugins/backend-development/skills/temporal-python-testing/SKILL.md) — **A** · wshobson/agents · Derivado
48. [browser-testing-with-devtools](https://github.com/addyosmani/agent-skills/blob/main/skills/browser-testing-with-devtools/SKILL.md) — **A** · addyosmani/agent-skills · Catálogo
49. [security-review](https://github.com/github/awesome-copilot/blob/main/skills/security-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
50. [agent-architecture](https://github.com/github/awesome-copilot/blob/main/skills/agent-architecture/SKILL.md) — **A** · github/awesome-copilot · Catálogo
51. [ai-prompt-engineering-safety-review](https://github.com/github/awesome-copilot/blob/main/skills/ai-prompt-engineering-safety-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
52. [codebase-memory-mcp](https://github.com/github/awesome-copilot/blob/main/skills/codebase-memory-mcp/SKILL.md) — **A** · github/awesome-copilot · Catálogo
53. [verify-agent-action](https://github.com/github/awesome-copilot/blob/main/skills/verify-agent-action/SKILL.md) — **A** · github/awesome-copilot · Catálogo
54. [react-native-architecture](https://github.com/wshobson/agents/blob/main/plugins/frontend-mobile-development/skills/react-native-architecture/SKILL.md) — **A** · wshobson/agents · Derivado
55. [mcp-deploy-manage-agents](https://github.com/github/awesome-copilot/blob/main/skills/mcp-deploy-manage-agents/SKILL.md) — **A** · github/awesome-copilot · Catálogo
56. [go-mcp-server-generator](https://github.com/github/awesome-copilot/blob/main/skills/go-mcp-server-generator/SKILL.md) — **A** · github/awesome-copilot · Catálogo
57. [python-mcp-server-generator](https://github.com/github/awesome-copilot/blob/main/skills/python-mcp-server-generator/SKILL.md) — **A** · github/awesome-copilot · Catálogo
58. [rust-mcp-server-generator](https://github.com/github/awesome-copilot/blob/main/skills/rust-mcp-server-generator/SKILL.md) — **A** · github/awesome-copilot · Catálogo
59. [typescript-mcp-server-generator](https://github.com/github/awesome-copilot/blob/main/skills/typescript-mcp-server-generator/SKILL.md) — **A** · github/awesome-copilot · Catálogo
60. [bigquery-pipeline-audit](https://github.com/github/awesome-copilot/blob/main/skills/bigquery-pipeline-audit/SKILL.md) — **A** · github/awesome-copilot · Catálogo
61. [create-github-action-workflow-specification](https://github.com/github/awesome-copilot/blob/main/skills/create-github-action-workflow-specification/SKILL.md) — **A** · github/awesome-copilot · Catálogo
62. [create-github-issue-feature-from-specification](https://github.com/github/awesome-copilot/blob/main/skills/create-github-issue-feature-from-specification/SKILL.md) — **A** · github/awesome-copilot · Catálogo
63. [create-github-issues-feature-from-implementation-plan](https://github.com/github/awesome-copilot/blob/main/skills/create-github-issues-feature-from-implementation-plan/SKILL.md) — **A** · github/awesome-copilot · Catálogo
64. [create-github-issues-for-unmet-specification-requirements](https://github.com/github/awesome-copilot/blob/main/skills/create-github-issues-for-unmet-specification-requirements/SKILL.md) — **A** · github/awesome-copilot · Catálogo
65. [devops-rollout-plan](https://github.com/github/awesome-copilot/blob/main/skills/devops-rollout-plan/SKILL.md) — **A** · github/awesome-copilot · Catálogo
66. [postgresql-code-review](https://github.com/github/awesome-copilot/blob/main/skills/postgresql-code-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
67. [protobuf-grpc-api-review](https://github.com/github/awesome-copilot/blob/main/skills/protobuf-grpc-api-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
68. [sql-code-review](https://github.com/github/awesome-copilot/blob/main/skills/sql-code-review/SKILL.md) — **A** · github/awesome-copilot · Catálogo
69. [dispatching-parallel-agents](https://github.com/obra/superpowers/blob/main/skills/dispatching-parallel-agents/SKILL.md) — **A** · obra/superpowers · Derivado
70. [sast-configuration](https://github.com/wshobson/agents/blob/main/plugins/security-scanning/skills/sast-configuration/SKILL.md) — **A** · wshobson/agents · Derivado
71. [security-requirement-extraction](https://github.com/wshobson/agents/blob/main/plugins/security-scanning/skills/security-requirement-extraction/SKILL.md) — **A** · wshobson/agents · Derivado
72. [hybrid-search-implementation](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/hybrid-search-implementation/SKILL.md) — **A** · wshobson/agents · Derivado
73. [threat-mitigation-mapping](https://github.com/wshobson/agents/blob/main/plugins/security-scanning/skills/threat-mitigation-mapping/SKILL.md) — **A** · wshobson/agents · Derivado
74. [writing-for-agents](https://github.com/mattpocock/skills/blob/main/skills/productivity/writing-for-agents/SKILL.md) — **A** · mattpocock/skills · Catálogo
75. [context-driven-development](https://github.com/wshobson/agents/blob/main/plugins/conductor/skills/context-driven-development/SKILL.md) — **A** · wshobson/agents · Derivado
76. [embedding-strategies](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/embedding-strategies/SKILL.md) — **B** · wshobson/agents · Derivado
77. [evaluation-methodology](https://github.com/wshobson/agents/blob/main/plugins/plugin-eval/skills/evaluation-methodology/SKILL.md) — **B** · wshobson/agents · Derivado
78. [prompt-engineering-patterns](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/prompt-engineering-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
79. [protect-mcp-setup](https://github.com/wshobson/agents/blob/main/plugins/protect-mcp/skills/protect-mcp-setup/SKILL.md) — **B** · wshobson/agents · Derivado
80. [rag-implementation](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/rag-implementation/SKILL.md) — **B** · wshobson/agents · Derivado
81. [receiving-code-review](https://github.com/obra/superpowers/blob/main/skills/receiving-code-review/SKILL.md) — **B** · obra/superpowers · Derivado
82. [codebase-design](https://github.com/mattpocock/skills/blob/main/skills/engineering/codebase-design/SKILL.md) — **B** · mattpocock/skills · Catálogo
83. [implement-spec](https://github.com/mattpocock/skills/blob/main/skills/engineering/implement-spec/SKILL.md) — **B** · mattpocock/skills · Catálogo
84. [to-spec](https://github.com/mattpocock/skills/blob/main/skills/engineering/to-spec/SKILL.md) — **B** · mattpocock/skills · Catálogo
85. [architecture-decision-records](https://github.com/wshobson/agents/blob/main/plugins/documentation-generation/skills/architecture-decision-records/SKILL.md) — **B** · wshobson/agents · Derivado
86. [vector-index-tuning](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/vector-index-tuning/SKILL.md) — **B** · wshobson/agents · Derivado
87. [bats-testing-patterns](https://github.com/wshobson/agents/blob/main/plugins/shell-scripting/skills/bats-testing-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
88. [data-quality-frameworks](https://github.com/wshobson/agents/blob/main/plugins/data-engineering/skills/data-quality-frameworks/SKILL.md) — **B** · wshobson/agents · Derivado
89. [docs-sync-audit](https://github.com/github/awesome-copilot/blob/main/skills/docs-sync-audit/SKILL.md) — **B** · github/awesome-copilot · Catálogo
90. [e2e-testing-patterns](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/skills/e2e-testing-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
91. [langchain-architecture](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/langchain-architecture/SKILL.md) — **B** · wshobson/agents · Derivado
92. [multi-reviewer-patterns](https://github.com/wshobson/agents/blob/main/plugins/agent-teams/skills/multi-reviewer-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
93. [parallel-debugging](https://github.com/wshobson/agents/blob/main/plugins/agent-teams/skills/parallel-debugging/SKILL.md) — **B** · wshobson/agents · Derivado
94. [playwright-generate-test](https://github.com/github/awesome-copilot/blob/main/skills/playwright-generate-test/SKILL.md) — **B** · github/awesome-copilot · Catálogo
95. [react-audit-grep-patterns](https://github.com/github/awesome-copilot/blob/main/skills/react-audit-grep-patterns/SKILL.md) — **B** · github/awesome-copilot · Catálogo
96. [react19-test-patterns](https://github.com/github/awesome-copilot/blob/main/skills/react19-test-patterns/SKILL.md) — **B** · github/awesome-copilot · Catálogo
97. [screen-reader-testing](https://github.com/wshobson/agents/blob/main/plugins/accessibility-compliance/skills/screen-reader-testing/SKILL.md) — **B** · wshobson/agents · Derivado
98. [wcag-audit-patterns](https://github.com/wshobson/agents/blob/main/plugins/accessibility-compliance/skills/wcag-audit-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
99. [deployment-pipeline-design](https://github.com/wshobson/agents/blob/main/plugins/cicd-automation/skills/deployment-pipeline-design/SKILL.md) — **B** · wshobson/agents · Derivado
100. [distributed-tracing](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/skills/distributed-tracing/SKILL.md) — **B** · wshobson/agents · Derivado
101. [git-advanced-workflows](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/skills/git-advanced-workflows/SKILL.md) — **B** · wshobson/agents · Derivado
102. [github-actions-templates](https://github.com/wshobson/agents/blob/main/plugins/cicd-automation/skills/github-actions-templates/SKILL.md) — **B** · wshobson/agents · Derivado
103. [gitlab-ci-patterns](https://github.com/wshobson/agents/blob/main/plugins/cicd-automation/skills/gitlab-ci-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
104. [gitops-workflow](https://github.com/wshobson/agents/blob/main/plugins/kubernetes-operations/skills/gitops-workflow/SKILL.md) — **B** · wshobson/agents · Derivado
105. [grafana-dashboards](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/skills/grafana-dashboards/SKILL.md) — **B** · wshobson/agents · Derivado
106. [hybrid-cloud-networking](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/skills/hybrid-cloud-networking/SKILL.md) — **B** · wshobson/agents · Derivado
107. [k8s-manifest-generator](https://github.com/wshobson/agents/blob/main/plugins/kubernetes-operations/skills/k8s-manifest-generator/SKILL.md) — **B** · wshobson/agents · Derivado
108. [ml-pipeline-workflow](https://github.com/wshobson/agents/blob/main/plugins/machine-learning-ops/skills/ml-pipeline-workflow/SKILL.md) — **B** · wshobson/agents · Derivado
109. [prometheus-configuration](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/skills/prometheus-configuration/SKILL.md) — **B** · wshobson/agents · Derivado
110. [service-mesh-observability](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/skills/service-mesh-observability/SKILL.md) — **B** · wshobson/agents · Derivado
111. [terraform-module-library](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/skills/terraform-module-library/SKILL.md) — **B** · wshobson/agents · Derivado
112. [angular-migration](https://github.com/wshobson/agents/blob/main/plugins/framework-migration/skills/angular-migration/SKILL.md) — **B** · wshobson/agents · Derivado
113. [aspnet-minimal-api-openapi](https://github.com/github/awesome-copilot/blob/main/skills/aspnet-minimal-api-openapi/SKILL.md) — **B** · github/awesome-copilot · Catálogo
114. [async-python-patterns](https://github.com/wshobson/agents/blob/main/plugins/python-development/skills/async-python-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
115. [bash-defensive-patterns](https://github.com/wshobson/agents/blob/main/plugins/shell-scripting/skills/bash-defensive-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
116. [database-migration](https://github.com/wshobson/agents/blob/main/plugins/framework-migration/skills/database-migration/SKILL.md) — **B** · wshobson/agents · Derivado
117. [fastapi-templates](https://github.com/wshobson/agents/blob/main/plugins/api-scaffolding/skills/fastapi-templates/SKILL.md) — **B** · wshobson/agents · Derivado
118. [go-concurrency-patterns](https://github.com/wshobson/agents/blob/main/plugins/systems-programming/skills/go-concurrency-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
119. [modern-javascript-patterns](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/skills/modern-javascript-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
120. [nodejs-backend-patterns](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/skills/nodejs-backend-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
121. [openapi-to-application-code](https://github.com/github/awesome-copilot/blob/main/skills/openapi-to-application-code/SKILL.md) — **B** · github/awesome-copilot · Catálogo
122. [openapi-to-application-java-spring-boot](https://github.com/github/awesome-copilot/blob/main/skills/openapi-to-application-java-spring-boot/SKILL.md) — **B** · github/awesome-copilot · Catálogo
123. [postgresql-table-design](https://github.com/wshobson/agents/blob/main/plugins/database-design/skills/postgresql-table-design/SKILL.md) — **B** · wshobson/agents · Derivado
124. [python-packaging](https://github.com/wshobson/agents/blob/main/plugins/python-development/skills/python-packaging/SKILL.md) — **B** · wshobson/agents · Derivado
125. [python-performance-optimization](https://github.com/wshobson/agents/blob/main/plugins/python-development/skills/python-performance-optimization/SKILL.md) — **B** · wshobson/agents · Derivado
126. [rust-async-patterns](https://github.com/wshobson/agents/blob/main/plugins/systems-programming/skills/rust-async-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
127. [shellcheck-configuration](https://github.com/wshobson/agents/blob/main/plugins/shell-scripting/skills/shellcheck-configuration/SKILL.md) — **B** · wshobson/agents · Derivado
128. [sql-optimization-patterns](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/skills/sql-optimization-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
129. [typescript-advanced-types](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/skills/typescript-advanced-types/SKILL.md) — **B** · wshobson/agents · Derivado
130. [accessibility-engineering](https://github.com/addyosmani/agent-skills/blob/main/skills/accessibility-engineering/SKILL.md) — **B** · addyosmani/agent-skills · Catálogo
131. [frontend-ui-engineering](https://github.com/addyosmani/agent-skills/blob/main/skills/frontend-ui-engineering/SKILL.md) — **B** · addyosmani/agent-skills · Catálogo
132. [ingress-nginx-security-backport](https://github.com/github/awesome-copilot/blob/main/skills/ingress-nginx-security-backport/SKILL.md) — **B** · github/awesome-copilot · Catálogo
133. [sandbox-npm-install](https://github.com/github/awesome-copilot/blob/main/skills/sandbox-npm-install/SKILL.md) — **B** · github/awesome-copilot · Catálogo
134. [secret-scanning](https://github.com/github/awesome-copilot/blob/main/skills/secret-scanning/SKILL.md) — **B** · github/awesome-copilot · Catálogo
135. [spring-security](https://github.com/github/awesome-copilot/blob/main/skills/spring-security/SKILL.md) — **B** · github/awesome-copilot · Catálogo
136. [tm7-threat-model](https://github.com/github/awesome-copilot/blob/main/skills/tm7-threat-model/SKILL.md) — **B** · github/awesome-copilot · Catálogo
137. [agent-governance](https://github.com/github/awesome-copilot/blob/main/skills/agent-governance/SKILL.md) — **B** · github/awesome-copilot · Catálogo
138. [agent-owasp-compliance](https://github.com/github/awesome-copilot/blob/main/skills/agent-owasp-compliance/SKILL.md) — **B** · github/awesome-copilot · Catálogo
139. [agent-skill-stack](https://github.com/github/awesome-copilot/blob/main/skills/agent-skill-stack/SKILL.md) — **B** · github/awesome-copilot · Catálogo
140. [arize-evaluator](https://github.com/github/awesome-copilot/blob/main/skills/arize-evaluator/SKILL.md) — **B** · github/awesome-copilot · Catálogo
141. [arize-prompt-optimization](https://github.com/github/awesome-copilot/blob/main/skills/arize-prompt-optimization/SKILL.md) — **B** · github/awesome-copilot · Catálogo
142. [similarity-search-patterns](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/skills/similarity-search-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
143. [context-map](https://github.com/github/awesome-copilot/blob/main/skills/context-map/SKILL.md) — **B** · github/awesome-copilot · Catálogo
144. [create-agentsmd](https://github.com/github/awesome-copilot/blob/main/skills/create-agentsmd/SKILL.md) — **B** · github/awesome-copilot · Catálogo
145. [create-llms](https://github.com/github/awesome-copilot/blob/main/skills/create-llms/SKILL.md) — **B** · github/awesome-copilot · Catálogo
146. [embedding-anisotropy-check](https://github.com/github/awesome-copilot/blob/main/skills/embedding-anisotropy-check/SKILL.md) — **B** · github/awesome-copilot · Catálogo
147. [finalize-agent-prompt](https://github.com/github/awesome-copilot/blob/main/skills/finalize-agent-prompt/SKILL.md) — **B** · github/awesome-copilot · Catálogo
148. [mcp-cli](https://github.com/github/awesome-copilot/blob/main/skills/mcp-cli/SKILL.md) — **B** · github/awesome-copilot · Catálogo
149. [mcp-release-qa](https://github.com/github/awesome-copilot/blob/main/skills/mcp-release-qa/SKILL.md) — **B** · github/awesome-copilot · Catálogo
150. [microsoft-agent-framework](https://github.com/github/awesome-copilot/blob/main/skills/microsoft-agent-framework/SKILL.md) — **B** · github/awesome-copilot · Catálogo
151. [mini-context-graph](https://github.com/github/awesome-copilot/blob/main/skills/mini-context-graph/SKILL.md) — **B** · github/awesome-copilot · Catálogo
152. [phoenix-evals](https://github.com/github/awesome-copilot/blob/main/skills/phoenix-evals/SKILL.md) — **B** · github/awesome-copilot · Catálogo
153. [prompt-optimizer](https://github.com/github/awesome-copilot/blob/main/skills/prompt-optimizer/SKILL.md) — **B** · github/awesome-copilot · Catálogo
154. [tldr-prompt](https://github.com/github/awesome-copilot/blob/main/skills/tldr-prompt/SKILL.md) — **B** · github/awesome-copilot · Catálogo
155. [update-llms](https://github.com/github/awesome-copilot/blob/main/skills/update-llms/SKILL.md) — **B** · github/awesome-copilot · Catálogo
156. [what-context-needed](https://github.com/github/awesome-copilot/blob/main/skills/what-context-needed/SKILL.md) — **B** · github/awesome-copilot · Catálogo
157. [accessibility-compliance](https://github.com/wshobson/agents/blob/main/plugins/ui-design/skills/accessibility-compliance/SKILL.md) — **B** · wshobson/agents · Derivado
158. [changelog-automation](https://github.com/wshobson/agents/blob/main/plugins/documentation-generation/skills/changelog-automation/SKILL.md) — **B** · wshobson/agents · Derivado
159. [design-system-patterns](https://github.com/wshobson/agents/blob/main/plugins/ui-design/skills/design-system-patterns/SKILL.md) — **B** · wshobson/agents · Derivado
160. [react-modernization](https://github.com/wshobson/agents/blob/main/plugins/framework-migration/skills/react-modernization/SKILL.md) — **B** · wshobson/agents · Derivado
161. [react-native-design](https://github.com/wshobson/agents/blob/main/plugins/ui-design/skills/react-native-design/SKILL.md) — **B** · wshobson/agents · Derivado
162. [react-state-management](https://github.com/wshobson/agents/blob/main/plugins/frontend-mobile-development/skills/react-state-management/SKILL.md) — **B** · wshobson/agents · Derivado
163. [tailwind-design-system](https://github.com/wshobson/agents/blob/main/plugins/frontend-mobile-development/skills/tailwind-design-system/SKILL.md) — **B** · wshobson/agents · Derivado
164. [architecture-blueprint-generator](https://github.com/github/awesome-copilot/blob/main/skills/architecture-blueprint-generator/SKILL.md) — **B** · github/awesome-copilot · Catálogo
165. [audit-integrity](https://github.com/github/awesome-copilot/blob/main/skills/audit-integrity/SKILL.md) — **B** · github/awesome-copilot · Catálogo
166. [aws-well-architected-review](https://github.com/github/awesome-copilot/blob/main/skills/aws-well-architected-review/SKILL.md) — **B** · github/awesome-copilot · Catálogo
167. [azure-architecture-autopilot](https://github.com/github/awesome-copilot/blob/main/skills/azure-architecture-autopilot/SKILL.md) — **B** · github/awesome-copilot · Catálogo
168. [azure-well-architected-review](https://github.com/github/awesome-copilot/blob/main/skills/azure-well-architected-review/SKILL.md) — **B** · github/awesome-copilot · Catálogo
169. [breakdown-plan](https://github.com/github/awesome-copilot/blob/main/skills/breakdown-plan/SKILL.md) — **B** · github/awesome-copilot · Catálogo
170. [breakdown-test](https://github.com/github/awesome-copilot/blob/main/skills/breakdown-test/SKILL.md) — **B** · github/awesome-copilot · Catálogo
171. [create-implementation-plan](https://github.com/github/awesome-copilot/blob/main/skills/create-implementation-plan/SKILL.md) — **B** · github/awesome-copilot · Catálogo
172. [create-specification](https://github.com/github/awesome-copilot/blob/main/skills/create-specification/SKILL.md) — **B** · github/awesome-copilot · Catálogo
173. [csharp-mstest](https://github.com/github/awesome-copilot/blob/main/skills/csharp-mstest/SKILL.md) — **B** · github/awesome-copilot · Catálogo
174. [dotnet-design-pattern-review](https://github.com/github/awesome-copilot/blob/main/skills/dotnet-design-pattern-review/SKILL.md) — **B** · github/awesome-copilot · Catálogo
175. [gen-specs-as-issues](https://github.com/github/awesome-copilot/blob/main/skills/gen-specs-as-issues/SKILL.md) — **B** · github/awesome-copilot · Catálogo
176. [generate-custom-instructions-from-codebase](https://github.com/github/awesome-copilot/blob/main/skills/generate-custom-instructions-from-codebase/SKILL.md) — **B** · github/awesome-copilot · Catálogo
177. [java-debugging](https://github.com/github/awesome-copilot/blob/main/skills/java-debugging/SKILL.md) — **B** · github/awesome-copilot · Catálogo
178. [java-refactoring-extract-method](https://github.com/github/awesome-copilot/blob/main/skills/java-refactoring-extract-method/SKILL.md) — **B** · github/awesome-copilot · Catálogo
179. [java-refactoring-remove-parameter](https://github.com/github/awesome-copilot/blob/main/skills/java-refactoring-remove-parameter/SKILL.md) — **B** · github/awesome-copilot · Catálogo
180. [java-testcontainers](https://github.com/github/awesome-copilot/blob/main/skills/java-testcontainers/SKILL.md) — **B** · github/awesome-copilot · Catálogo
181. [plantuml-ascii](https://github.com/github/awesome-copilot/blob/main/skills/plantuml-ascii/SKILL.md) — **B** · github/awesome-copilot · Catálogo
182. [pytest-coverage](https://github.com/github/awesome-copilot/blob/main/skills/pytest-coverage/SKILL.md) — **B** · github/awesome-copilot · Catálogo
183. [quarkus-dev-services-and-testing](https://github.com/github/awesome-copilot/blob/main/skills/quarkus-dev-services-and-testing/SKILL.md) — **B** · github/awesome-copilot · Catálogo
184. [refactor](https://github.com/github/awesome-copilot/blob/main/skills/refactor/SKILL.md) — **B** · github/awesome-copilot · Catálogo
185. [refactor-method-complexity-reduce](https://github.com/github/awesome-copilot/blob/main/skills/refactor-method-complexity-reduce/SKILL.md) — **B** · github/awesome-copilot · Catálogo
186. [refactor-plan](https://github.com/github/awesome-copilot/blob/main/skills/refactor-plan/SKILL.md) — **B** · github/awesome-copilot · Catálogo
187. [review-and-refactor](https://github.com/github/awesome-copilot/blob/main/skills/review-and-refactor/SKILL.md) — **B** · github/awesome-copilot · Catálogo
188. [scoutqa-test](https://github.com/github/awesome-copilot/blob/main/skills/scoutqa-test/SKILL.md) — **B** · github/awesome-copilot · Catálogo
189. [skill-distribution-audit](https://github.com/github/awesome-copilot/blob/main/skills/skill-distribution-audit/SKILL.md) — **B** · github/awesome-copilot · Catálogo
190. [spring-boot-testing](https://github.com/github/awesome-copilot/blob/main/skills/spring-boot-testing/SKILL.md) — **B** · github/awesome-copilot · Catálogo
191. [structured-autonomy-plan](https://github.com/github/awesome-copilot/blob/main/skills/structured-autonomy-plan/SKILL.md) — **B** · github/awesome-copilot · Catálogo
192. [test-gap-audit](https://github.com/github/awesome-copilot/blob/main/skills/test-gap-audit/SKILL.md) — **B** · github/awesome-copilot · Catálogo
193. [unit-test-vue-pinia](https://github.com/github/awesome-copilot/blob/main/skills/unit-test-vue-pinia/SKILL.md) — **B** · github/awesome-copilot · Catálogo
194. [update-implementation-plan](https://github.com/github/awesome-copilot/blob/main/skills/update-implementation-plan/SKILL.md) — **B** · github/awesome-copilot · Catálogo
195. [update-specification](https://github.com/github/awesome-copilot/blob/main/skills/update-specification/SKILL.md) — **B** · github/awesome-copilot · Catálogo
196. [web-design-reviewer](https://github.com/github/awesome-copilot/blob/main/skills/web-design-reviewer/SKILL.md) — **B** · github/awesome-copilot · Catálogo
197. [webapp-testing](https://github.com/github/awesome-copilot/blob/main/skills/webapp-testing/SKILL.md) — **B** · github/awesome-copilot · Catálogo
198. [aws-cloudwatch-investigation](https://github.com/github/awesome-copilot/blob/main/skills/aws-cloudwatch-investigation/SKILL.md) — **B** · github/awesome-copilot · Catálogo
199. [azure-deployment-preflight](https://github.com/github/awesome-copilot/blob/main/skills/azure-deployment-preflight/SKILL.md) — **B** · github/awesome-copilot · Catálogo
200. [azure-devops-cli](https://github.com/github/awesome-copilot/blob/main/skills/azure-devops-cli/SKILL.md) — **B** · github/awesome-copilot · Catálogo

## 200 Agents / Subagents
1. [code-reviewer](https://github.com/wshobson/agents/blob/main/plugins/comprehensive-review/agents/code-reviewer.md) — **S** · wshobson/agents · Web — Revisar diffs com evidências e severidade
2. [security-auditor](https://github.com/wshobson/agents/blob/main/plugins/comprehensive-review/agents/security-auditor.md) — **S** · wshobson/agents · Web — Auditar vulnerabilidades e fronteiras de confiança
3. [architect-reviewer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/architect-reviewer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Web — Revisar decisões e coerência arquitetural
4. [planner](https://github.com/github/awesome-copilot/blob/main/agents/planner.agent.md) — **S** · github/awesome-copilot · Cabeçalho — Transformar objetivo em plano de implementação
5. [debugger](https://github.com/wshobson/agents/blob/main/plugins/error-debugging/agents/debugger.md) — **S** · wshobson/agents · Web — Diagnosticar e reproduzir falhas
6. [test-automator](https://github.com/wshobson/agents/blob/main/plugins/codebase-cleanup/agents/test-automator.md) — **S** · wshobson/agents · Catálogo — Criar e manter testes automatizados
7. [backend-architect](https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/backend-architect.md) — **S** · wshobson/agents · Catálogo — Projetar serviços e fronteiras de backend
8. [api-designer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/api-designer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Projetar APIs e contratos
9. [cloud-architect](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/cloud-architect.md) — **S** · wshobson/agents · Catálogo — Projetar infraestrutura cloud
10. [devops-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/devops-engineer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Planejar automação de infraestrutura e entregas
11. [sre-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/sre-engineer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Tratar confiabilidade, SLOs e operação
12. [performance-engineer](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/performance-engineer.md) — **S** · wshobson/agents · Catálogo — Investigar gargalos e regressões
13. [incident-responder](https://github.com/wshobson/agents/blob/main/plugins/incident-response/agents/incident-responder.md) — **S** · wshobson/agents · Catálogo — Coordenar triagem e recuperação de incidentes
14. [database-architect](https://github.com/wshobson/agents/blob/main/plugins/database-design/agents/database-architect.md) — **S** · wshobson/agents · Catálogo — Projetar dados e esquemas
15. [documentation-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/documentation-engineer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Produzir documentação técnica
16. [prompt-engineer](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/agents/prompt-engineer.md) — **S** · wshobson/agents · Catálogo — Projetar e melhorar prompts
17. [ai-engineer](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/agents/ai-engineer.md) — **S** · wshobson/agents · Catálogo — Implementar aplicações de IA
18. [llm-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/05-data-ai/llm-architect.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Projetar sistemas com LLMs
19. [agent-organizer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/agent-organizer.md) — **S** · VoltAgent/awesome-claude-code-subagents · Cabeçalho — Organizar a delegação de tarefas
20. [context-manager](https://github.com/wshobson/agents/blob/main/plugins/agent-orchestration/agents/context-manager.md) — **S** · wshobson/agents · Catálogo — Gerenciar contexto de agentes
21. [task-distributor](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/task-distributor.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Distribuir trabalho entre agentes
22. [workflow-orchestrator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/workflow-orchestrator.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Coordenar workflows e dependências
23. [research-analyst](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/10-research-analysis/research-analyst.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Pesquisar e sintetizar fontes
24. [dependency-manager](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/dependency-manager.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Gerenciar dependências e upgrades
25. [refactoring-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/refactoring-specialist.md) — **S** · VoltAgent/awesome-claude-code-subagents · Catálogo — Refatorar preservando comportamento
26. [fullstack-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/fullstack-developer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
27. [threat-modeling-expert](https://github.com/wshobson/agents/blob/main/plugins/security-scanning/agents/threat-modeling-expert.md) — **A** · wshobson/agents · Catálogo
28. [qa-expert](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/qa-expert.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
29. [build-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/build-engineer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
30. [tdd-orchestrator](https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/tdd-orchestrator.md) — **A** · wshobson/agents · Catálogo
31. [platform-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/platform-engineer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
32. [deployment-engineer](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/deployment-engineer.md) — **A** · wshobson/agents · Catálogo
33. [kubernetes-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/kubernetes-specialist.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
34. [terraform-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/terraform-engineer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
35. [penetration-tester](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/penetration-tester.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
36. [frontend-security-coder](https://github.com/wshobson/agents/blob/main/plugins/frontend-mobile-security/agents/frontend-security-coder.md) — **A** · wshobson/agents · Catálogo
37. [backend-security-coder](https://github.com/wshobson/agents/blob/main/plugins/data-validation-suite/agents/backend-security-coder.md) — **A** · wshobson/agents · Catálogo
38. [mobile-security-coder](https://github.com/wshobson/agents/blob/main/plugins/frontend-mobile-security/agents/mobile-security-coder.md) — **A** · wshobson/agents · Catálogo
39. [ad-security-reviewer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/ad-security-reviewer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
40. [compliance-auditor](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/compliance-auditor.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
41. [llm-finetuning-architect](https://github.com/wshobson/agents/blob/main/plugins/llm-finetuning/agents/llm-finetuning-architect.md) — **A** · wshobson/agents · Catálogo
42. [ai-writing-auditor](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/ai-writing-auditor.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
43. [mcp-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/mcp-developer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
44. [se-security-reviewer](https://github.com/github/awesome-copilot/blob/main/agents/se-security-reviewer.agent.md) — **A** · github/awesome-copilot · Catálogo
45. [agent-governance-reviewer](https://github.com/github/awesome-copilot/blob/main/agents/agent-governance-reviewer.agent.md) — **A** · github/awesome-copilot · Catálogo
46. [context-architect](https://github.com/github/awesome-copilot/blob/main/agents/context-architect.agent.md) — **A** · github/awesome-copilot · Catálogo
47. [rust-pro](https://github.com/wshobson/agents/blob/main/plugins/systems-programming/agents/rust-pro.md) — **A** · wshobson/agents · Catálogo
48. [powershell-security-hardening](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/powershell-security-hardening.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
49. [se-responsible-ai-code](https://github.com/github/awesome-copilot/blob/main/agents/se-responsible-ai-code.agent.md) — **A** · github/awesome-copilot · Catálogo
50. [event-sourcing-architect](https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/event-sourcing-architect.md) — **A** · wshobson/agents · Catálogo
51. [hybrid-cloud-architect](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/hybrid-cloud-architect.md) — **A** · wshobson/agents · Catálogo
52. [kubernetes-architect](https://github.com/wshobson/agents/blob/main/plugins/kubernetes-operations/agents/kubernetes-architect.md) — **A** · wshobson/agents · Catálogo
53. [go-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/go-mcp-expert.agent.md) — **A** · github/awesome-copilot · Catálogo
54. [python-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/python-mcp-expert.agent.md) — **A** · github/awesome-copilot · Catálogo
55. [rust-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/rust-mcp-expert.agent.md) — **A** · github/awesome-copilot · Catálogo
56. [typescript-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/typescript-mcp-expert.agent.md) — **A** · github/awesome-copilot · Catálogo
57. [aws-principal-architect](https://github.com/github/awesome-copilot/blob/main/agents/aws-principal-architect.agent.md) — **A** · github/awesome-copilot · Catálogo
58. [azure-principal-architect](https://github.com/github/awesome-copilot/blob/main/agents/azure-principal-architect.agent.md) — **A** · github/awesome-copilot · Catálogo
59. [golang-pro](https://github.com/wshobson/agents/blob/main/plugins/systems-programming/agents/golang-pro.md) — **A** · wshobson/agents · Catálogo
60. [terraform-aws-planning](https://github.com/github/awesome-copilot/blob/main/agents/terraform-aws-planning.agent.md) — **A** · github/awesome-copilot · Catálogo
61. [terraform-azure-planning](https://github.com/github/awesome-copilot/blob/main/agents/terraform-azure-planning.agent.md) — **A** · github/awesome-copilot · Catálogo
62. [terraform-iac-reviewer](https://github.com/github/awesome-copilot/blob/main/agents/terraform-iac-reviewer.agent.md) — **A** · github/awesome-copilot · Catálogo
63. [django-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/django-developer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
64. [fastapi-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/fastapi-developer.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
65. [powershell-module-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/powershell-module-architect.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
66. [powershell-ui-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/powershell-ui-architect.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
67. [design-system-architect](https://github.com/wshobson/agents/blob/main/plugins/ui-design/agents/design-system-architect.md) — **A** · wshobson/agents · Catálogo
68. [docs-architect](https://github.com/wshobson/agents/blob/main/plugins/code-documentation/agents/docs-architect.md) — **A** · wshobson/agents · Catálogo
69. [frontend-developer](https://github.com/wshobson/agents/blob/main/plugins/multi-platform-apps/agents/frontend-developer.md) — **A** · wshobson/agents · Catálogo
70. [node-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/node-specialist.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
71. [performance-monitor](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/performance-monitor.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
72. [api-architect](https://github.com/github/awesome-copilot/blob/main/agents/api-architect.agent.md) — **A** · github/awesome-copilot · Catálogo
73. [github-actions-node-upgrade](https://github.com/github/awesome-copilot/blob/main/agents/github-actions-node-upgrade.agent.md) — **A** · github/awesome-copilot · Catálogo
74. [neon-migration-specialist](https://github.com/github/awesome-copilot/blob/main/agents/neon-migration-specialist.agent.md) — **A** · github/awesome-copilot · Catálogo
75. [react-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/react-specialist.md) — **A** · VoltAgent/awesome-claude-code-subagents · Catálogo
76. [typescript-pro](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/agents/typescript-pro.md) — **B** · wshobson/agents · Catálogo
77. [accessibility-runtime-tester](https://github.com/github/awesome-copilot/blob/main/agents/accessibility-runtime-tester.agent.md) — **B** · github/awesome-copilot · Catálogo
78. [auth-integration-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/auth-integration-engineer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
79. [gdpr-ccpa-compliance](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/gdpr-ccpa-compliance.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
80. [gem-browser-tester](https://github.com/github/awesome-copilot/blob/main/agents/gem-browser-tester.agent.md) — **B** · github/awesome-copilot · Catálogo
81. [python-pro](https://github.com/wshobson/agents/blob/main/plugins/python-development/agents/python-pro.md) — **B** · wshobson/agents · Catálogo
82. [playwright-tester](https://github.com/github/awesome-copilot/blob/main/agents/playwright-tester.agent.md) — **B** · github/awesome-copilot · Catálogo
83. [temporal-python-pro](https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/temporal-python-pro.md) — **B** · wshobson/agents · Catálogo
84. [sql-pro](https://github.com/wshobson/agents/blob/main/plugins/database-design/agents/sql-pro.md) — **B** · wshobson/agents · Catálogo
85. [dx-optimizer](https://github.com/wshobson/agents/blob/main/plugins/team-collaboration/agents/dx-optimizer.md) — **B** · wshobson/agents · Catálogo
86. [security-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/security-engineer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
87. [network-engineer](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/network-engineer.md) — **B** · wshobson/agents · Catálogo
88. [c4-context](https://github.com/wshobson/agents/blob/main/plugins/c4-architecture/agents/c4-context.md) — **B** · wshobson/agents · Catálogo
89. [llm-finetuning-eval-engineer](https://github.com/wshobson/agents/blob/main/plugins/llm-finetuning/agents/llm-finetuning-eval-engineer.md) — **B** · wshobson/agents · Catálogo
90. [llm-finetuning-training-engineer](https://github.com/wshobson/agents/blob/main/plugins/llm-finetuning/agents/llm-finetuning-training-engineer.md) — **B** · wshobson/agents · Catálogo
91. [agent-installer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/agent-installer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
92. [data-researcher](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/10-research-analysis/data-researcher.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
93. [error-detective](https://github.com/wshobson/agents/blob/main/plugins/error-debugging/agents/error-detective.md) — **B** · wshobson/agents · Catálogo
94. [multi-agent-coordinator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/multi-agent-coordinator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
95. [sast-sca-security-analyzer](https://github.com/github/awesome-copilot/blob/main/agents/sast-sca-security-analyzer.agent.md) — **B** · github/awesome-copilot · Catálogo
96. [stackhawk-security-onboarding](https://github.com/github/awesome-copilot/blob/main/agents/stackhawk-security-onboarding.agent.md) — **B** · github/awesome-copilot · Catálogo
97. [terragrunt-expert](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/terragrunt-expert.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
98. [ux-researcher](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/08-business-product/ux-researcher.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
99. [ai-readiness-reporter](https://github.com/github/awesome-copilot/blob/main/agents/ai-readiness-reporter.agent.md) — **B** · github/awesome-copilot · Catálogo
100. [context7](https://github.com/github/awesome-copilot/blob/main/agents/context7.agent.md) — **B** · github/awesome-copilot · Catálogo
101. [csharp-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/csharp-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
102. [frontend-performance-investigator](https://github.com/github/awesome-copilot/blob/main/agents/frontend-performance-investigator.agent.md) — **B** · github/awesome-copilot · Catálogo
103. [data-engineer](https://github.com/wshobson/agents/blob/main/plugins/data-engineering/agents/data-engineer.md) — **B** · wshobson/agents · Catálogo
104. [java-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/java-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
105. [kotlin-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/kotlin-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
106. [laravel-expert-agent](https://github.com/github/awesome-copilot/blob/main/agents/laravel-expert-agent.agent.md) — **B** · github/awesome-copilot · Catálogo
107. [meta-agentic-project-scaffold](https://github.com/github/awesome-copilot/blob/main/agents/meta-agentic-project-scaffold.agent.md) — **B** · github/awesome-copilot · Catálogo
108. [openapi-to-application](https://github.com/github/awesome-copilot/blob/main/agents/openapi-to-application.agent.md) — **B** · github/awesome-copilot · Catálogo
109. [openapi-to-application-java-spring-boot](https://github.com/github/awesome-copilot/blob/main/agents/openapi-to-application-java-spring-boot.agent.md) — **B** · github/awesome-copilot · Catálogo
110. [php-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/php-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
111. [prompt-builder](https://github.com/github/awesome-copilot/blob/main/agents/prompt-builder.agent.md) — **B** · github/awesome-copilot · Catálogo
112. [qa-subagent](https://github.com/github/awesome-copilot/blob/main/agents/qa-subagent.agent.md) — **B** · github/awesome-copilot · Catálogo
113. [research-harness-engineer](https://github.com/github/awesome-copilot/blob/main/agents/research-harness-engineer.agent.md) — **B** · github/awesome-copilot · Catálogo
114. [research-technical-spike](https://github.com/github/awesome-copilot/blob/main/agents/research-technical-spike.agent.md) — **B** · github/awesome-copilot · Catálogo
115. [ruby-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/ruby-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
116. [ml-engineer](https://github.com/wshobson/agents/blob/main/plugins/machine-learning-ops/agents/ml-engineer.md) — **B** · wshobson/agents · Catálogo
117. [software-engineer-agent-v1](https://github.com/github/awesome-copilot/blob/main/agents/software-engineer-agent-v1.agent.md) — **B** · github/awesome-copilot · Catálogo
118. [mlops-engineer](https://github.com/wshobson/agents/blob/main/plugins/machine-learning-ops/agents/mlops-engineer.md) — **B** · wshobson/agents · Catálogo
119. [swift-mcp-expert](https://github.com/github/awesome-copilot/blob/main/agents/swift-mcp-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
120. [task-researcher](https://github.com/github/awesome-copilot/blob/main/agents/task-researcher.agent.md) — **B** · github/awesome-copilot · Catálogo
121. [technical-content-evaluator](https://github.com/github/awesome-copilot/blob/main/agents/technical-content-evaluator.agent.md) — **B** · github/awesome-copilot · Catálogo
122. [c4-code](https://github.com/wshobson/agents/blob/main/plugins/c4-architecture/agents/c4-code.md) — **B** · wshobson/agents · Catálogo
123. [graphql-architect](https://github.com/wshobson/agents/blob/main/plugins/backend-development/agents/graphql-architect.md) — **B** · wshobson/agents · Catálogo
124. [ios-developer](https://github.com/wshobson/agents/blob/main/plugins/multi-platform-apps/agents/ios-developer.md) — **B** · wshobson/agents · Catálogo
125. [mobile-developer](https://github.com/wshobson/agents/blob/main/plugins/multi-platform-apps/agents/mobile-developer.md) — **B** · wshobson/agents · Catálogo
126. [monorepo-architect](https://github.com/wshobson/agents/blob/main/plugins/developer-essentials/agents/monorepo-architect.md) — **B** · wshobson/agents · Catálogo
127. [vector-database-engineer](https://github.com/wshobson/agents/blob/main/plugins/llm-application-dev/agents/vector-database-engineer.md) — **B** · wshobson/agents · Catálogo
128. [ab-test-analysis](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/10-research-analysis/ab-test-analysis.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
129. [angular-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/angular-architect.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
130. [backend-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/backend-developer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
131. [cli-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/cli-developer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
132. [codebase-orchestrator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/codebase-orchestrator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
133. [legacy-modernizer](https://github.com/wshobson/agents/blob/main/plugins/framework-migration/agents/legacy-modernizer.md) — **B** · wshobson/agents · Catálogo
134. [csharp-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/csharp-developer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
135. [java-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/java-architect.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
136. [microservices-architect](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/01-core-development/microservices-architect.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
137. [chaos-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/chaos-engineer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
138. [nextjs-developer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/nextjs-developer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
139. [ponder-auditor](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/ponder-auditor.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
140. [surgeon-reviewer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/surgeon-reviewer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
141. [ui-ux-tester](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/ui-ux-tester.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
142. [tooling-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/tooling-engineer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
143. [data-scientist](https://github.com/wshobson/agents/blob/main/plugins/machine-learning-ops/agents/data-scientist.md) — **B** · wshobson/agents · Catálogo
144. [devops-troubleshooter](https://github.com/wshobson/agents/blob/main/plugins/incident-response/agents/devops-troubleshooter.md) — **B** · wshobson/agents · Catálogo
145. [observability-engineer](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/observability-engineer.md) — **B** · wshobson/agents · Catálogo
146. [error-coordinator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/error-coordinator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
147. [terraform-specialist](https://github.com/wshobson/agents/blob/main/plugins/cloud-infrastructure/agents/terraform-specialist.md) — **B** · wshobson/agents · Catálogo
148. [devops-incident-responder](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/devops-incident-responder.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
149. [docker-expert](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/docker-expert.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
150. [first-principles-thinking](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/10-research-analysis/first-principles-thinking.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
151. [git-workflow-manager](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/git-workflow-manager.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
152. [kotlin-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/kotlin-specialist.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
153. [laravel-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/laravel-specialist.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
154. [symfony-specialist](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/symfony-specialist.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
155. [aws-serverless-architect](https://github.com/github/awesome-copilot/blob/main/agents/aws-serverless-architect.agent.md) — **B** · github/awesome-copilot · Catálogo
156. [azure-saas-architect](https://github.com/github/awesome-copilot/blob/main/agents/azure-saas-architect.agent.md) — **B** · github/awesome-copilot · Catálogo
157. [bicep-plan](https://github.com/github/awesome-copilot/blob/main/agents/bicep-plan.agent.md) — **B** · github/awesome-copilot · Catálogo
158. [cast-imaging-structural-quality-advisor](https://github.com/github/awesome-copilot/blob/main/agents/cast-imaging-structural-quality-advisor.agent.md) — **B** · github/awesome-copilot · Catálogo
159. [code-tour](https://github.com/github/awesome-copilot/blob/main/agents/code-tour.agent.md) — **B** · github/awesome-copilot · Catálogo
160. [it-ops-orchestrator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/it-ops-orchestrator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
161. [dotnet-self-learning-architect](https://github.com/github/awesome-copilot/blob/main/agents/dotnet-self-learning-architect.agent.md) — **B** · github/awesome-copilot · Catálogo
162. [expert-nextjs-developer](https://github.com/github/awesome-copilot/blob/main/agents/expert-nextjs-developer.agent.md) — **B** · github/awesome-copilot · Catálogo
163. [gem-code-simplifier](https://github.com/github/awesome-copilot/blob/main/agents/gem-code-simplifier.agent.md) — **B** · github/awesome-copilot · Catálogo
164. [knowledge-synthesizer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/knowledge-synthesizer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
165. [gem-mobile-tester](https://github.com/github/awesome-copilot/blob/main/agents/gem-mobile-tester.agent.md) — **B** · github/awesome-copilot · Catálogo
166. [memory-curator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/09-meta-orchestration/memory-curator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
167. [gem-reviewer](https://github.com/github/awesome-copilot/blob/main/agents/gem-reviewer.agent.md) — **B** · github/awesome-copilot · Catálogo
168. [scientific-literature-researcher](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/10-research-analysis/scientific-literature-researcher.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
169. [one-shot-feature-issue-planner](https://github.com/github/awesome-copilot/blob/main/agents/one-shot-feature-issue-planner.agent.md) — **B** · github/awesome-copilot · Catálogo
170. [postgres-pro](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/05-data-ai/postgres-pro.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
171. [project-architecture-planner](https://github.com/github/awesome-copilot/blob/main/agents/project-architecture-planner.agent.md) — **B** · github/awesome-copilot · Catálogo
172. [quality-playbook](https://github.com/github/awesome-copilot/blob/main/agents/quality-playbook.agent.md) — **B** · github/awesome-copilot · Catálogo
173. [repo-architect](https://github.com/github/awesome-copilot/blob/main/agents/repo-architect.agent.md) — **B** · github/awesome-copilot · Catálogo
174. [se-system-architecture-reviewer](https://github.com/github/awesome-copilot/blob/main/agents/se-system-architecture-reviewer.agent.md) — **B** · github/awesome-copilot · Catálogo
175. [powershell-7-expert](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/powershell-7-expert.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
176. [tdd-refactor](https://github.com/github/awesome-copilot/blob/main/agents/tdd-refactor.agent.md) — **B** · github/awesome-copilot · Catálogo
177. [tech-debt-remediation-plan](https://github.com/github/awesome-copilot/blob/main/agents/tech-debt-remediation-plan.agent.md) — **B** · github/awesome-copilot · Catálogo
178. [terratest-module-testing](https://github.com/github/awesome-copilot/blob/main/agents/terratest-module-testing.agent.md) — **B** · github/awesome-copilot · Catálogo
179. [wg-code-alchemist](https://github.com/github/awesome-copilot/blob/main/agents/wg-code-alchemist.agent.md) — **B** · github/awesome-copilot · Catálogo
180. [wg-code-sentinel](https://github.com/github/awesome-copilot/blob/main/agents/wg-code-sentinel.agent.md) — **B** · github/awesome-copilot · Catálogo
181. [accessibility-expert](https://github.com/wshobson/agents/blob/main/plugins/ui-design/agents/accessibility-expert.md) — **B** · wshobson/agents · Catálogo
182. [api-documenter](https://github.com/wshobson/agents/blob/main/plugins/api-testing-observability/agents/api-documenter.md) — **B** · wshobson/agents · Catálogo
183. [aws-cloud-expert](https://github.com/github/awesome-copilot/blob/main/agents/aws-cloud-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
184. [aws-incident-triage](https://github.com/github/awesome-copilot/blob/main/agents/aws-incident-triage.agent.md) — **B** · github/awesome-copilot · Catálogo
185. [azure-verified-modules-terraform](https://github.com/github/awesome-copilot/blob/main/agents/azure-verified-modules-terraform.agent.md) — **B** · github/awesome-copilot · Catálogo
186. [cloud-saas-outage-triage](https://github.com/github/awesome-copilot/blob/main/agents/cloud-saas-outage-triage.agent.md) — **B** · github/awesome-copilot · Catálogo
187. [database-admin](https://github.com/wshobson/agents/blob/main/plugins/database-migrations/agents/database-admin.md) — **B** · wshobson/agents · Catálogo
188. [database-optimizer](https://github.com/wshobson/agents/blob/main/plugins/observability-monitoring/agents/database-optimizer.md) — **B** · wshobson/agents · Catálogo
189. [devops-expert](https://github.com/github/awesome-copilot/blob/main/agents/devops-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
190. [django-pro](https://github.com/wshobson/agents/blob/main/plugins/api-scaffolding/agents/django-pro.md) — **B** · wshobson/agents · Catálogo
191. [elasticsearch-observability](https://github.com/github/awesome-copilot/blob/main/agents/elasticsearch-observability.agent.md) — **B** · github/awesome-copilot · Catálogo
192. [fastapi-pro](https://github.com/wshobson/agents/blob/main/plugins/api-scaffolding/agents/fastapi-pro.md) — **B** · wshobson/agents · Catálogo
193. [gem-devops](https://github.com/github/awesome-copilot/blob/main/agents/gem-devops.agent.md) — **B** · github/awesome-copilot · Catálogo
194. [github-actions-expert](https://github.com/github/awesome-copilot/blob/main/agents/github-actions-expert.agent.md) — **B** · github/awesome-copilot · Catálogo
195. [accessibility-tester](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/04-quality-security/accessibility-tester.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
196. [javascript-pro](https://github.com/wshobson/agents/blob/main/plugins/javascript-typescript/agents/javascript-pro.md) — **B** · wshobson/agents · Catálogo
197. [rust-engineer](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/02-language-specialists/rust-engineer.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
198. [database-administrator](https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/03-infrastructure/database-administrator.md) — **B** · VoltAgent/awesome-claude-code-subagents · Catálogo
199. [swe-subagent](https://github.com/github/awesome-copilot/blob/main/agents/swe-subagent.agent.md) — **B** · github/awesome-copilot · Catálogo
200. [octopus-deploy-release-notes-mcp](https://github.com/github/awesome-copilot/blob/main/agents/octopus-deploy-release-notes-mcp.agent.md) — **B** · github/awesome-copilot · Catálogo
