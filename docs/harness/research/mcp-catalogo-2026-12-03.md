# Catálogo de MCPs: triagem para o harness pessoal e o núcleo (2026-12-03)

Três listas "Top 100 MCP" enviadas pelo dono, geradas por LLM. Elas somam cerca de 150 servidores únicos. Pergunta: o que entra no harness pessoal (`~/.nycode/agent/mcp.json`, skills) ou no núcleo do Nycode (`packages/mcp`, `packages/codemode`)?

Critério (dono, 2026-11-19): custo x benefício acima de tudo. Um servidor só entra se fizer algo que o harness atual (ferramentas nativas, CLIs instalados, 15 MCPs, skills) não faz, e se custar menos tokens que a alternativa.

## Estado de partida (observado)

- `mcp.json` global tem 15 servidores: exa, firecrawl, youcom, nimble, octen, context7, paper-search, brave-search, computer-use-linux, playwright, perplexity, package-version-check, keenable, parallel e linear. Os schemas ficam fora do prompt até um `tool_search`. MCP sem `exposure` declarado usa codemode (`decisoes-nucleo-harness-pessoal-2026-11-24.md`).
- Uso nos últimos 30 dias (638 sessões, ocorrências de `mcp__<server>` no JSONL; aproximação, porque inclui menções):

  | Servidor | Ocorrências |
  |---|---|
  | perplexity | 2.025 |
  | keenable | 1.897 |
  | exa | 1.207 |
  | firecrawl | 878 |
  | computer_use_linux | 826 |
  | parallel | 785 |
  | linear | 305 |
  | playwright | 203 |
  | context7 | 81 |
  | microsoft_learn | 62 (só no projeto `bedrock-server`) |

- CLIs instalados: `gh`, `semgrep`, `gitleaks`, `trivy`, `terraform`, `docker`, `psql`. Não instalados: `kubectl`, `sonar-scanner`, `repomix`, `serena`.
- Núcleo: `@nycode/mcp` negocia só até `2025-11-25` (`packages/mcp/src/protocol/types.ts:4`). O job `mcp-conformance` roda a suíte oficial (`@modelcontextprotocol/conformance@0.2.0-alpha.11`) nos modos 2025-03-26, 2025-06-18 e 2025-11-25. O README do teste declara: "2026-07-28 is not covered".

## Fontes verificadas (2 perplexity-scouts, Perplexity + Parallel, 2026-12-03)

| Fato | Fonte |
|---|---|
| A spec atual é 2026-07-28. Ela remove o handshake `initialize`, remove sessões e `Mcp-Session-Id`, torna `server/discover` obrigatório no servidor, troca o GET e o `resources/subscribe` por `subscriptions/listen`, remove `ping` e exige `resultType` em todo resultado. | <https://modelcontextprotocol.io/specification/2026-07-28/changelog> |
| A matriz de compatibilidade dá "dual-era + cliente legado = funciona". A célula "servidor só moderno + cliente legado = falha" não foi lida literalmente. | <https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning> |
| ClickHouse e Cloudflare são dual-era. Nenhum servidor grande exige só 2026-07-28 (ausência não provada). | <https://github.com/ClickHouse/mcp-clickhouse>, <https://developers.cloudflare.com/agents/model-context-protocol/mcp-servers-for-cloudflare> |
| A suíte de conformance tem `--spec-version 2026-07-28` e `requirements/2026-07-28.yaml` com a seção client. | <https://github.com/modelcontextprotocol/conformance> |
| Cloudflare Code Mode: 2.594 endpoints, de 1.170.523 tokens para cerca de 1.100, com `search`, `execute` e `docs`. | <https://github.com/cloudflare/mcp> |
| GitHub MCP v1.13.0: 46 tools e 11.114 tokens no padrão; 22 tools e 5.878 tokens com 3 toolsets em read-only (o200k_base). OpenRouter mediu 19.436 tokens para os mesmos 46 tools no Haiku 5.5. | <https://octomind.run/blog/best-mcp-servers>, <https://openrouter.ai/blog/insights/mcp-vs-cli-vs-skills/> |
| Linear tem um endpoint oficial só de leitura, `https://mcp.linear.app/mcp/readonly`. | <https://linear.app/docs/mcp> |
| Cisco mcp-scanner (Apache-2.0): os analisadores YARA, `readiness` e `prompt_defense` rodam sem chave; o modo `static` funciona sem rede. O scan ao vivo conecta ao servidor e, em stdio, executa o comando. Os analisadores API, LLM, behavioral e VirusTotal pedem chave. | <https://github.com/cisco-ai-defense/mcp-scanner> |
| Snyk agent-scan envia "tool names and descriptions, and skill content" à Snyk, exige `SNYK_TOKEN` e não documenta modo offline. | <https://github.com/snyk/agent-scan> |
| Chrome DevTools MCP v1.15.0 (2026-12-02): 63 tools, cerca de 33 no padrão, `--slim` com 3. `--browser-url` anexa a um Chrome já aberto. Tem traces de performance e o CLI `chrome-devtools`. | <https://github.com/ChromeDevTools/chrome-devtools-mcp>, <https://developer.chrome.com/docs/devtools/agents/get-started/configuration> (snippet) |
| safedep: o MCP é SaaS com API key e tenant. O `vet --malware-query` consulta a nuvem da SafeDep, que só conhece pacotes já analisados. | <https://docs.safedep.io/apps/mcp/overview> |
| codebase-memory-mcp: 83% de qualidade contra 92% do agente que explora arquivos, com 10x menos tokens. Um teste de terceiro achou que o grafo nunca venceu Read e Grep em tokens. Outro mediu +12% de custo no SWE-bench Pro. | <https://arxiv.org/abs/2603.27277>, <https://github.com/nefayran/code-graph-vs-grep> (snippet) |
| Headroom: a economia publicada é autodeclarada. Um teste independente mediu +20% de custo e +41% de tempo (4 tarefas, só snippet). | <https://github.com/headroomlabs-ai/headroom> |
| DeepWiki é grátis, sem autenticação, só para repos públicos; teve HTTP 410 relatado em 23/11. Microsoft Learn MCP é grátis e sem autenticação. | <https://docs.devin.ai/work-with-devin/deepwiki-mcp>, <https://learn.microsoft.com/en-us/training/support/mcp> |

## Veredictos

### Candidatos (aguardam aprovação do dono, item a item)

| # | Item | Destino | Benefício | Custo e risco | Veredito |
|---|---|---|---|---|---|
| N1 | Suporte a MCP 2026-07-28 em `@nycode/mcp` (dual-era no cliente) | Núcleo | Evita falha contra servidores só modernos. A suíte já tem os requisitos da revisão. | Alto: `_meta` por request, `server/discover`, `subscriptions/listen`, `resultType`, OAuth. Precisa de spec (`sdd-workflow`) e de ADR. | **Recomendado, prioridade média.** Hoje os servidores grandes ainda são dual-era. |
| H1 | Cisco mcp-scanner, scan único dos 15 servidores | Pessoal | É a única auditoria de supply chain dos MCPs já configurados. Roda local, Apache-2.0. | Baixo. Usar só YARA, `readiness` e `prompt_defense`. Atenção: o scan de `computer-use-linux` executa o comando dele. Vetar antes com `presente-de-grego`. | **Recomendado.** |
| H2 | Chrome DevTools, preferindo o CLI `chrome-devtools` com `--browser-url` 127.0.0.1:19222 | Pessoal (skill `browser-testing-with-devtools`) | Traces de performance, Lighthouse e memória, que `agent-browser` e Playwright não cobrem. | O CLI não carrega schema. Como MCP, mesmo em `--slim`, duplica o Playwright. Fazer A/B numa tarefa de frontend. | **Testar como CLI**, não como MCP global. |
| H3 | Endpoint `linear /mcp/readonly` para scouts e revisores | Pessoal | Só leitura imposto pelo servidor, não por convenção. | Baixo, mas o `readOnlyHint` no plan-mode (A5) já cobre parte. | Opcional, ganho pequeno. |

### Já coberto (rejeitados)

| Itens | Já existe | Evidência |
|---|---|---|
| GitHub MCP, Git MCP, GitKraken, GitLab e Azure DevOps (sem uso) | `gh` e `git` pelo bash | 5.878 a 19.436 tokens de schema contra 0 do CLI |
| Filesystem, Fetch, Desktop Commander, ssh-mcp, Time, Everything, Sequential Thinking, Memory (referência) | Ferramentas nativas, `web_fetch`, raciocínio nativo | Repetem as ferramentas do agente |
| Serena, codebase-memory, GitNexus, Octocode, jCodeMunch, Repomix, CodeGraphContext, cocoindex-code, repowise | codegraph + `lsp_*` (decisão A1) | arXiv 2603.27277: −9 pp de qualidade; testes de terceiros sem ganho |
| Context Mode, Headroom | Compactação própria e `context-economy` | Decisão registrada no contrato; Headroom +20% de custo em teste independente |
| Basic Memory, Mem0, Graphiti, Cognee, Hindsight, MemPalace, AgentCairn, mcp-memory-service, mcp-obsidian | Ferramenta `memory`, IA-Brain (kb.py, mcpvault) | Memória extra não provou economia (lista 1 admite) |
| Exa, Brave, Firecrawl, Tavily, mcp-searxng, Apify, Bright Data, Scrapling | 8 provedores de busca já configurados | `providers.md` |
| Ref Tools, DeepWiki, OpenAI Docs, arxiv-mcp | Context7, `paper_search`, leitura do clone | DeepWiki resume o repo com LLM; a auditoria lê o código real |
| Playwright (duplicatas), Browser Use, Browser MCP, Browserbase, Lightpanda, Vercel Agent Browser | Playwright MCP local + skill `agent-browser` | `agent-browser` já é o CLI da Vercel |
| Semgrep, Snyk CLI, Checkmarx, Cycode, SonarQube | CLIs `semgrep`, `gitleaks`, `trivy`; skills `security-audit` e `supply-chain-risk-auditor` | Semgrep já roda como CLI |
| Snyk agent-scan | Cisco mcp-scanner (H1) | Manda descrições e skills para a Snyk |
| safedep vet (MCP) | `trivy`, install-lock, `--ignore-scripts` | MCP é SaaS com chave; o malware depende da nuvem |
| Spec Workflow, Task Master | `sdd-workflow`, `todo`, plan-gate | Mesma função |
| Docker MCP Gateway, agentgateway, ContextForge, MetaMCP, MS MCP Gateway, MCPJungle, Pipedream, Zapier | `tool_search` + codemode | Gateway abre porta, e há gateway sem token |
| FastMCP (Py/TS), mcp-go, SDKs | Cliente próprio `@nycode/mcp` | O núcleo é cliente, não servidor |
| Code Mode (Cloudflare) | `packages/codemode` | Confirma a direção já adotada |
| GhidraMCP, Burp | Skill `reverse-engineer-anything` | Burp só se houver pentest |
| Microsoft Learn | Já no projeto `bedrock-server` (62 usos) | Manter só nesse projeto |

### Sob demanda, por projeto (sem uso atual pelo dono)

Só entram no `.nycode/mcp.json` do projeto que use o serviço, e só depois do `presente-de-grego`. Preferir o CLI do fornecedor quando houver um, e o endpoint read-only quando existir.

- **Cloud e IaC:** AWS, Azure, GCP e gcloud, Cloud Run, Cloudflare, Vercel, Netlify, Railway, Render, Firebase, DigitalOcean, Aiven, Pulumi, Terraform MCP (o CLI `terraform` já existe), Argo CD, Kubernetes (3 variantes), Portainer, container-use, Microsandbox, E2B, Pydantic sandbox, Control Plane, EnterpriseMCP.
- **Dados:** MCP Toolbox, Postgres MCP Pro (não usar `server-postgres`, arquivado), DBHub, Supabase, Neon, MongoDB, Redis, ClickHouse, MotherDuck, Snowflake, Databricks, dbt, Neo4j, Qdrant, Chroma, Milvus, Pinecone, MySQL, CentralMind, Prisma, Jupyter, OpenMetadata.
- **Observabilidade:** Grafana, Sentry, Datadog, Prometheus, New Relic, Honeycomb, Elastic Agent Builder, Logfire, Axiom, VictoriaMetrics, Netdata, Zabbix, Instana, Langfuse, Phoenix, Opik, PostHog, PagerDuty, incident.io, Kubeshark, Wazuh, CrowdStrike.
- **Colaboração e SaaS:** Atlassian (`/v2/mcp`), Notion, Slack, Figma, Framelink, Postman, Stripe, n8n, Google Workspace, MS 365, Hugging Face, mobile-mcp, Next.js DevTools, Svelte, Firefox DevTools, BrowserStack, mcp-mermaid, draw.io, Blender, Vault, Auth0, RungLab, FastQA, MarkItDown, JetBrains.

### Registries (só para descoberta, nunca como prova de segurança)

Official MCP Registry, Glama, Smithery, mcp.so, awesome-mcp-servers, best-of-mcp-servers, VoltAgent official list e MCPfinder. O registry oficial valida quem publica, não o código. Houve clones de nomes (figma, stripe, sentry) e um servidor malicioso no npm (postmark-mcp). Essas três afirmações vêm das listas e não foram verificadas.

## Lacunas

- Não verificado: a célula "cliente legado com servidor só moderno" da matriz, as flags `--category*` do Chrome, a versão 4.8.8 do Cisco scanner, todas as contagens de stars e as afirmações das listas sobre Glama, Smithery e clones.
- Os servidores em "sob demanda" não foram abertos um a um. A triagem deles se apoia no perfil de uso, não no código.
- Nada foi instalado nem executado. Os números de uso medem ocorrências no JSONL das sessões, não chamadas exatas.

## Execução (2026-12-03, após o "Adicionar" do dono)

Decisão autônoma (regra do dono de 2026-11-15): "Adicionar" foi lido como aprovação dos itens recomendados. H1, H2 e H3 foram aplicados no harness pessoal. N1 é uma mudança de protocolo no núcleo, com spec, ADR, gate e bench-pr: fica para uma tarefa própria e não foi iniciado.

- **H3, aplicado.** Entrada `linear-readonly` (`https://mcp.linear.app/mcp/readonly`, `exposure: deferred`) em `~/.nycode/agent/mcp.json`. O backup ficou em `/tmp/mcp.json.bak`. Precisa de OAuth próprio: `/mcp login linear-readonly`. Os agentes que bloqueiam `mcp__linear__*` não bloqueiam `mcp__linear_readonly__*`; isso é intencional, porque o endpoint só tem leitura.
- **H1, executado.** Cisco `mcp-scanner` 4.8.7, já instalado com `uv tool`. Comando: `mcp-scanner --analyzers yara config --config-path ~/.nycode/agent/mcp.json`, só YARA, local e sem chave.
  - **Escaneados (7):** exa, firecrawl, context7, computer-use-linux, perplexity, keenable e parallel.
  - **7 HIGH, todos falsos positivos ou direcionamento de uso:**
    - context7 `resolve-library-id` e `query-docs`: "You MUST call … first", que é ordem de chamada, não injeção.
    - computer-use-linux `click`, `perform_action`, `press_key` e `set_value`: palavras como "command" e "refuse" na descrição das teclas e da UI.
    - keenable `search_web_pages`: "Use it instead of a built-in web search". É direcionamento comercial e coincide com a política (keenable lidera a linha `fact`).
  - **Não escaneados (8):** youcom, nimble, octen e linear, porque o scanner não usa os headers e o OAuth do Nycode. paper-search e package-version-check, porque o gateway local recusa a versão 2026-07-28 que o scanner propõe e o scanner não tenta a versão anterior. brave-search e playwright, com "Server not initialized" pelo mesmo motivo.
  - Bug do 4.8.7: `--stdio-timeout` quebra com `UnboundLocalError`.
  - Veredito: nenhum achado real nos 7. A cobertura é parcial.
- **H2, aplicado.** `presente-de-grego` sobre o `npm pack` de `chrome-devtools-mcp@1.15.0` (Apache-2.0, sem dependências em runtime). Três achados:
  - `prepare` roda só em instalação a partir do git; `scripts/prepare.ts` não vem no tarball.
  - "concealment" em `skills/inspect-in-devtools`: a instrução é não dizer ao usuário que a página está pronta quando o Chrome é antigo demais. É legítimo.
  - `credential-path` em `skills/troubleshooting`: a skill lê a config MCP do usuário. As skills do pacote não foram instaladas.
  - **Telemetria Google ligada por padrão; envio de URLs de trace para o CrUX.** Os dois estão desligados na skill.
  - Instalado com `npm i -g --ignore-scripts chrome-devtools-mcp@1.15.0` (CLI `chrome-devtools`).
  - Smoke test com Chrome headless isolado: o trace de example.com devolveu LCP 32 ms, decomposição do LCP e CLS 0.
  - Rota 2 adicionada em `~/.nycode/agent/skills/browser-testing-with-devtools/SKILL.md`.
  - O A/B contra a rota via Playwright e CDP não foi rodado (custaria tokens). Fica para a próxima tarefa de frontend.
- Evidência para N1: o scanner já fala 2026-07-28, e os servidores locais de 2025 o recusam. A incompatibilidade entre versões existe na prática, nas duas direções.
- **N1, revisto no mesmo dia.** O upstream `earendil-works/pi` lançou o suporte dual-era a 2026-07-28 no `v1.8.0`
  (2026-12-03, commits `981a5ee961` e `57310f8ce8`). N1 passa a ser um port fiel desses commits, não uma implementação
  própria: `specs/0010-mcp-cliente-dual-era.md` e ADR-0032. Correção do "Estado de partida": em `origin/main` o
  `LATEST_PROTOCOL_VERSION` já é `2026-07-28` desde o PR #465, mas o `initialize` continua sendo o único fluxo. A
  afirmação "negocia só até `2025-11-25`" valia para o checkout antigo (`5845b49b6`).
