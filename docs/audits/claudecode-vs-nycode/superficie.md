# Inventário 100% da Superfície Pública do Claude Code (`v2.1.332`)

Reconciliação integral (1-para-1) de **todos** os arquivos de `git ls-files` dos três repositórios públicos da Anthropic, **todas** as páginas dos sitemaps oficiais (`code.claude.com/docs` e `platform.claude.com`), todos os flags/subcomandos do CLI (`claude --help` `2.1.332`) e o JSON Schema público de configurações (`settings-schema.json`).

## 1. Tabela de Reconciliação de Contagens (100%)

| Fonte | Universo exato | Linhas inventariadas | Lidos / Canônicos | Fora de escopo (com motivo) | Onde conferir |
|---|---:|---:|---:|---:|---|
| `anthropics/claude-code` (`v2.1.332`, `eb8e6d25`) | **3.405** (`git ls-files`) | **3.405** (`90 + 1.812 + 848 + 655`) | 1691 | 1714 | §2 abaixo (`90`) + [mods-easel.md](superficie/mods-easel.md) (`1.812`) + [mods-diff.md](superficie/mods-diff.md) (`848`) + [mods-sec-telemetry-outros.md](superficie/mods-sec-telemetry-outros.md) (`655`) |
| `anthropics/claude-agent-sdk-typescript` (`v0.3.332`, `e774912d`) | **37** (`git ls-files`) | **37** | 0 | 37 | §3 abaixo (`37/37` inline) |
| `anthropics/claude-agent-sdk-python` (`v0.2.189`, `6c1b03f9`) | **161** (`git ls-files`) | **161** | 0 | 161 | §4 abaixo (`161/161` inline) |
| **Subtotal 3 repositórios (`git ls-files`)** | **3.603** | **3.603** | **1691** | **1912** | **Reconciliação 100% (`0` faltantes, `0` extras)** |
| `code.claude.com/docs/sitemap.xml` | **2.629** URLs (`220` `en/` + `2.409` traduções) | **220** canônicas + reconciliação explícita de `2.409` espelhos | 220 | 2.409 (`11 idiomas × 219 páginas`) | §5 abaixo |
| `code.claude.com/docs/llms.txt` extra | **1** URL (`claude-tag.md`) | **1** | 1 | 0 | §5 abaixo |
| `platform.claude.com/sitemap.xml` (Claude Code) | **26** URLs (`4` EN + `22` traduções) | **4** canônicas + reconciliação explícita de `22` espelhos | 4 | 22 (`11 idiomas × 2 páginas`) | §5 abaixo |
| `platform.claude.com/docs` (API suporte contexto/tools) | **11** URLs | **11** | 11 | 0 | §5 abaixo |
| **Subtotal Documentação Oficial** | **2.667** relevantes | **236** canônicas + **2.431** espelhos | **236** | **2.431** | **Reconciliação 100%** |
| CLI `claude 2.1.332 --help` + subcomandos | **66** flags raiz (+16 SDK) + **18** subcomandos | **84** flags + **18** subcomandos | 100% | 0 | §6 abaixo |
| `json.schemastore.org/claude-code-settings.json` | **142** props top-level, **31** hooks, **340** env vars, **27** managed-only | 100% | 100% | 0 | §7 abaixo e [matriz.md](matriz.md) |

## 2. Repositório `anthropics/claude-code` (`v2.1.332`) — Arquivos fora de `mods/` (`90` de `3.405`)

Os **3.315** arquivos sob `mods/` (`1.812` em `mods/easel/`, `848` em `mods/diff/`, `279` em `mods/sec-default/`, `276` em `mods/telemetry/`, `75` em `mods/agents-md/`, `12` em `mods/privacy/`, `10` em `mods/hipaa-default/`, `1` `mods/types/claude-code.d.ts`, `1` `mods/README.md`, `1` `mods/tsconfig.json`) estão inventariados 1-a-1 nos três arquivos particionados acima (`90 + 1.812 + 848 + 655 = 3.405`).

| Arquivo (`git ls-files`) | Papel em uma linha | Equivalente no `nycode` | Status |
|---|---|---|---|
| `.claude-plugin/marketplace.json` | Catálogo oficial do marketplace claude-code-plugins com 12 plugins externos via git-subdir (claude-plugins-official) e tabela de renames | packages/coding-agent/src/extensions/_shared/settings/plugins.ts (leitura de cache/marketplace local; sem catálogo oficial remoto) | lido |
| `.claude/commands/commit-push-pr.md` | Slash command do repo para criar branch, commit, push e PR em um único turno usando context injection !`git ...` e allowed-tools | packages/coding-agent/src/extensions/commands/index.ts (prompt commands e expansão de shell inline) | lido |
| `.claude/commands/dedupe.md` | Slash command multi-agente (5 agentes de busca + 1 filtro) para detectar issues duplicadas usando scripts/gh.sh e comment-on-duplicates.sh | packages/coding-agent/src/extensions/commands/index.ts + extensions/subagent/ | lido |
| `.claude/commands/triage-issue.md` | Slash command de triagem automática de issues/comentários aplicando labels de categoria e ciclo de vida via scripts/edit-issue-labels.sh | packages/coding-agent/src/extensions/commands/index.ts | lido |
| `.devcontainer/Dockerfile` | Imagem Node 20 do devcontainer sandbox com git-delta, zsh, iptables/ipset/aggregate e sudo restrito a /usr/local/bin/init-firewall.sh | nenhum (nycode não fornece .devcontainer) | lido |
| `.devcontainer/devcontainer.json` | Configuração do DevContainer com NET_ADMIN/NET_RAW, volumes persistentes (.claude e commandhistory) e postStartCommand do firewall | nenhum (nycode não fornece .devcontainer) | lido |
| `.devcontainer/init-firewall.sh` | Script de firewall de egress (iptables DROP padrão + ipset allowed-domains para GitHub meta, npm, api.anthropic.com, sentry, statsig, VS Code + autoverificação) | nenhum (nycode não fornece firewall de egress local em container) | lido |
| `.gitattributes` | Normalização de fim de linha LF para arquivos de texto e scripts .sh | .gitattributes | lido |
| `.github/ISSUE_TEMPLATE/bug_report.yml` | Formulário GitHub de Bug Report estruturado com versão, plataforma, OS, terminal e flag de regressão | .github/ISSUE_TEMPLATE/ | lido |
| `.github/ISSUE_TEMPLATE/config.yml` | Configuração de templates de issue desabilitando blank issues e listando links de Discord e documentação | .github/ISSUE_TEMPLATE/ | lido |
| `.github/ISSUE_TEMPLATE/documentation.yml` | Formulário GitHub para reportar documentação ausente, desatualizada ou incorreta | .github/ISSUE_TEMPLATE/ | lido |
| `.github/ISSUE_TEMPLATE/feature_request.yml` | Formulário GitHub para solicitação de novas funcionalidades e prioridades | .github/ISSUE_TEMPLATE/ | lido |
| `.github/ISSUE_TEMPLATE/github_connection.yml` | Formulário GitHub para falhas do conector GitHub no claude.ai com bloco de diagnósticos | nenhum (específico do produto claude.ai) | lido |
| `.github/ISSUE_TEMPLATE/model_behavior.yml` | Formulário GitHub para reportar violações de permissão ou comportamento inesperado do modelo | .github/ISSUE_TEMPLATE/ | lido |
| `.github/egress-firewall.yaml` | Política mode: enforce do runner ubuntu-24.04-firewall listando 11 domínios exatos (sem wildcards) permitidos a jobs com Claude | .github/workflows/ci-security.yml (step-security/harden-runner egress-policy: block com allowed-endpoints por workflow) | lido |
| `.github/scripts/check_workflow_hardening.py` | Validador Python de CI que obriga runner ubuntu-24.04-firewall, mode: enforce sem *, --permission-mode auto, modelo >= 4.6 e proíbe --dangerously-skip-permissions/defaultMode | scripts/ci/run-security.sh (check_pins, check_workflow_policy, actionlint, zizmor; sem validador de workflows de agente) | lido |
| `.github/workflows/auto-close-duplicates.yml` | Workflow agendado diário que executa scripts/auto-close-duplicates.ts via Bun para fechar issues duplicadas sem contestação após 3 dias | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/backfill-duplicate-comments.yml` | Workflow manual para disparar detecção retroativa de duplicatas em issues antigas via scripts/backfill-duplicate-comments.ts | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/claude-dedupe-issues.yml` | Workflow de dedupe por agente em ubuntu-24.04-firewall com WIF/OIDC, --permission-mode auto, --disallowedTools e CLAUDE_CODE_SCRIPT_CAPS | nenhum (nycode não executa agente em GitHub Actions para triagem) | lido |
| `.github/workflows/claude-issue-triage.yml` | Workflow de triagem por agente em ubuntu-24.04-firewall com WIF/OIDC, --permission-mode auto, --disallowedTools e CLAUDE_CODE_SCRIPT_CAPS | nenhum (nycode não executa agente em GitHub Actions para triagem) | lido |
| `.github/workflows/claude.yml` | Workflow @claude em ubuntu-24.04-firewall com allow_fork_prs=false, WIF/OIDC e --permission-mode auto sobrepondo acceptEdits | nenhum (nycode não usa claude-code-action em CI) | lido |
| `.github/workflows/issue-lifecycle-comment.yml` | Workflow disparado ao rotular issue que posta aviso de prazo de auto-fechamento via scripts/lifecycle-comment.ts | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/issue-opened-dispatch.yml` | Workflow que encaminha repository_dispatch ao abrir issue para repositório interno configurado em secret | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/lock-closed-issues.yml` | Workflow agendado que trava até 250 issues fechadas inativas há mais de 7 dias via actions/github-script | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/log-issue-events.yml` | Workflow que registra eventos de abertura/fechamento de issues na API do Statsig via env vars | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/mod-tests.yml` | Workflow de CI em PRs que altera mods/**: roda tsc -p mods/tsconfig.json e claude plugin test com CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1 | .github/workflows/ci.yml + .github/workflows/ci-static.yml (check e ./test.sh do nycode) | lido |
| `.github/workflows/non-write-users-check.yml` | Workflow de segurança em PRs de .github/** que alerta quando allowed_non_write_users é adicionado ou modificado | scripts/ci/run-security.sh (zizmor + check_workflow_policy; sem alerta específico para non-write users) | lido |
| `.github/workflows/remove-autoclose-label.yml` | Workflow que remove label autoclose quando um humano comenta em uma issue aberta | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/sweep.yml` | Workflow agendado 2x/dia que marca issues stale e fecha expiradas via scripts/sweep.ts | nenhum (repo-ops específico do repositório claude-code) | lido |
| `.github/workflows/workflow-hardening.yml` | Workflow obrigatório em PR/push para main que executa .github/scripts/check_workflow_hardening.py | .github/workflows/ci-security.yml (executa scripts/ci/run-security.sh) | lido |
| `.gitignore` | Ignora .DS_Store na raiz do repositório | .gitignore | lido |
| `.vscode/extensions.json` | Recomendações de extensões VS Code (ESLint, Prettier, Remote Containers, GitLens) | nenhum (nycode não versiona .vscode/extensions.json) | lido |
| `CHANGELOG.md` | Histórico completo de 448 releases do Claude Code (v0.2.21 até v2.1.332; 11.952 linhas; v2.1.332 lida na íntegra) | packages/*/CHANGELOG.md (changelog por pacote) | lido |
| `CLAUDE.md` | Instruções do repositório exigindo 3 proteções em GitHub Actions com Claude (runner firewall, egress allowlist enforce, --permission-mode auto) | AGENTS.md (regras de desenvolvimento e segurança do repositório nycode) | lido |
| `LICENSE.md` | Licença proprietária © Anthropic PBC (All rights reserved; sujeito aos Commercial Terms of Service) | LICENSE (licença open-source do nycode) | lido |
| `README.md` | README principal do Claude Code (instalação via script/brew/winget, npm depreciado, plugins, coleta de dados e privacidade) | README.md | lido |
| `SECURITY.md` | Política de divulgação de vulnerabilidades e programa de Bug Bounty no HackerOne | SECURITY.md | lido |
| `Script/run_devcontainer_claude_code.ps1` | Script PowerShell para Windows inicializar e conectar no DevContainer do Claude Code via Docker ou Podman | nycode-test.ps1 (apenas script de teste; sem DevContainer) | lido |
| `demo.gif` | Animação GIF de demonstração referenciada pelo README.md (11 MB) | nenhum | fora de escopo (asset binário GIF de demonstração do README, 11 MB) |
| `examples/gateway/aws/.dockerignore` | Exclui estado Terraform, segredos e downloads temporários do contexto Docker do gateway AWS mantendo rds-global-bundle.pem | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/.gitignore` | Ignora gateway.yaml preenchido, segredos, PEMs, políticas IAM geradas e binário claude baixado no exemplo AWS | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/Dockerfile` | Imagem distroless/cc-debian12:nonroot (pinada por sha256) que embute binário claude, gateway.yaml e CA RDS via NODE_EXTRA_CA_CERTS | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/README.md` | Guia de implantação de referência do Claude apps gateway na AWS (ECS Fargate/EKS, RDS Postgres, Secrets Manager, Bedrock) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/gateway.yaml.example` | Template YAML do Claude apps gateway na AWS (Okta OIDC, JWT, Postgres SSL verify-full, Bedrock failover, OTLP fan-out, RBAC managed policies, Admin API) | nenhum (nycode delega roteamento de provedores a packages/coding-agent/src/core/model-runtime.ts sem gateway OIDC/RBAC server-side) | lido |
| `examples/gateway/aws/setup.sh` | Script bash idempotente (964 linhas) que provisiona SGs, IAM least-privilege, ECR imutável, RDS criptografado force_ssl, Secrets Manager e ECS+ALB interno | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/.gitignore` | Ignora estado Terraform, tfvars locais e .terraform.lock.hcl no módulo AWS do gateway | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/README.md` | Documentação do módulo Terraform ECS Fargate para o gateway AWS (apply em duas etapas, guard rails, acesso privado IPv4) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/main.tf` | Recursos Terraform do gateway AWS (SGs encadeados, IAM task/execution, ECR imutável, RDS force_ssl, Secrets Manager, ECS Fargate, ALB interno TLS 1.3/1.2) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/outputs.tf` | Outputs Terraform do gateway AWS (ALB DNS/zone, imagem ECR, ARNs IAM, endpoint RDS) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/terraform.tfvars.example` | Exemplo de variáveis Terraform para deploy do gateway AWS (VPC, subnets privadas, CIDR corporativo, ACM, tag) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/variables.tf` | Definição e validação de todas as variáveis do módulo Terraform AWS do gateway | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/aws/terraform/versions.tf` | Restrições de versão do Terraform (>= 1.5) e providers aws (>= 6.0, < 7.0) e random | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/.dockerignore` | Exclui Terraform, gateway.yaml e segredos do contexto de build Docker do gateway GCP | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/.gitignore` | Ignora gateway.yaml, segredos OAuth, binário claude e .claude-version no exemplo GCP | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/Dockerfile` | Imagem distroless/cc-debian12:nonroot para `claude gateway` no GCP com montagem externa de /etc/claude/gateway.yaml | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/README.md` | Guia de implantação de referência do Claude Gateway no GCP (Cloud Run/GKE, Cloud SQL privado, Secret Manager, Vertex/Agent Platform) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/gateway.yaml.example` | Template YAML do gateway GCP (Google Workspace OIDC + Admin SDK groups, Cloud SQL SSL, Vertex upstream, OTLP fan-out, RBAC, Admin API) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/setup.sh` | Script bash idempotente (558 linhas) que baixa/verifica sha256 do binário claude, cria VPC+PSA, Cloud SQL privado, Secret Manager e Cloud Run internal | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/.gitignore` | Ignora estado Terraform, tfvars e lockfile no módulo GCP do gateway | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/README.md` | Documentação do módulo Terraform Cloud Run para o gateway GCP (apply em 2 passos, invoker_iam_disabled sob DRS, ingress interno) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/main.tf` | Recursos Terraform do gateway GCP (APIs, SA aiplatform.user, Artifact Registry, VPC+PSA, Cloud SQL privado, Secret Manager, Cloud Run v2 Direct VPC) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/outputs.tf` | Outputs Terraform do gateway GCP (service_url, oauth_redirect_uri, SA, imagem, IP privado Cloud SQL) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/terraform.tfvars.example` | Exemplo de variáveis Terraform para deploy do gateway GCP | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/variables.tf` | Definição e validação de todas as variáveis do módulo Terraform GCP do gateway (incluindo restrição de ingress interno) | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/gateway/gcp/terraform/versions.tf` | Restrições de versão do Terraform (>= 1.5) e providers google (>= 6.8, < 7.0) e random | nenhum (nycode não possui subcomando gateway self-hosted) | lido |
| `examples/hooks/bash_command_validator_example.py` | Exemplo de hook PreToolUse em Python que lê JSON via stdin, valida regex de grep/find na tool Bash e bloqueia com exit code 2 + stderr | packages/coding-agent/src/extensions/hooks/index.ts (execução de hooks command PreToolUse com stdin JSON e bloqueio em exit 2) | lido |
| `examples/mdm/README.md` | Guia de implantação MDM corporativa (Jamf, Kandji/Iru, Intune, GPO) para managed-settings.json, plist/mobileconfig e ADMX/Registry | packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts (lê apenas arquivo JSON em disco; sem templates MDM, plist nem Registry) | lido |
| `examples/mdm/macos/com.anthropic.claudecode.mobileconfig` | Perfil de configuração macOS (.mobileconfig) forçando preferências MCX no domínio com.anthropic.claudecode (disableBypassPermissionsMode) | nenhum (nycode não lê preferências MCX/plist do macOS, apenas /Library/Application Support/Nycode/managed-settings.json) | lido |
| `examples/mdm/macos/com.anthropic.claudecode.plist` | Payload Custom Settings (.plist) para Jamf/Kandji no domínio com.anthropic.claudecode desabilitando bypass permissions | nenhum (nycode não lê plist/MDM do macOS) | lido |
| `examples/mdm/managed-settings.json` | Exemplo mínimo multiplataforma de managed-settings.json desabilitando bypassPermissionsMode | packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts (suporta managed-settings.json, mas não implementa disableBypassPermissionsMode) | lido |
| `examples/mdm/windows/ClaudeCode.admx` | Template Group Policy ADMX para Windows gravando JSON gerenciado em HKLM\SOFTWARE\Policies\ClaudeCode\Settings (REG_SZ até 1 MB) | nenhum (nycode não lê Windows Registry HKLM\SOFTWARE\Policies, apenas C:\Program Files\Nycode\managed-settings.json) | lido |
| `examples/mdm/windows/Set-ClaudeCodePolicy.ps1` | Script PowerShell para Intune gravar C:\Program Files\ClaudeCode\managed-settings.json em UTF-8 sem BOM | packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts:20 (caminho análogo C:\Program Files\Nycode\managed-settings.json; sem script MDM) | lido |
| `examples/mdm/windows/en-US/ClaudeCode.adml` | Recursos de localização en-US do template ADMX ClaudeCode.admx para Group Policy/Intune | nenhum (sem suporte a ADMX/Registry no nycode) | lido |
| `examples/settings/README-hipaa.md` | Guia detalhado de implantação HIPAA (bubblewrap/socat, proxy, OTEL redigido, autoMode com $defaults, sandbox.credentials, limitações e checklist) | nenhum (nycode não tem perfil HIPAA, sandbox bwrap/seatbelt nem OTLP redigido) | lido |
| `examples/settings/README.md` | Matriz comparativa dos perfis de exemplo de settings (lax, strict, bash-sandbox, hipaa) e notas sobre escopo do sandbox | packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts (suporta apenas subconjunto de chaves gerenciadas) | lido |
| `examples/settings/managed-mcp-hipaa.json` | Exemplo de managed-mcp.json com mcpServers vazio para desligar completamente MCP em ambientes HIPAA | packages/coding-agent/src/extensions/_shared/settings/cli-settings.ts:179-201 (managedMcpDeployed bloqueia --mcp-config, mas extensions/mcp/config.ts não bloqueia mcp.json global/projeto via managed-mcp.json) | lido |
| `examples/settings/settings-bash-sandbox.json` | Perfil de settings exigindo allowManagedPermissionRulesOnly e sandbox obrigatório no Bash sem auto-allow, sem sockets Unix e sem domínios liberados | nenhum (nycode não possui sandbox OS de rede/filesystem nem allowManagedPermissionRulesOnly) | lido |
| `examples/settings/settings-hipaa.json` | Política managed-settings.json completa para HIPAA: forceLoginOrgUUID, allowedProviders, sandbox.credentials (files+envVars), autoMode $defaults, OTLP sem conteúdo e bloqueio de tools de exfiltração | packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts (apenas allowManagedHooksOnly, allowedHttpHookUrls, claudeMd, enabledPlugins; faltam sandbox, credentials, autoMode, disableBypassPermissionsMode, allowedMcpServers/deniedMcpServers, OTLP) | lido |
| `examples/settings/settings-lax.json` | Perfil permissivo mínimo desabilitando bypassPermissionsMode e bloqueando marketplaces desconhecidos (strictKnownMarketplaces: []) | nenhum (nycode não implementa disableBypassPermissionsMode nem strictKnownMarketplaces) | lido |
| `examples/settings/settings-strict.json` | Perfil corporativo estrito bloqueando bypass, marketplaces, regras/hooks do usuário, WebSearch/WebFetch e exigindo aprovação para Bash | packages/coding-agent/src/extensions/hooks/index.ts:468 (allowManagedHooksOnly implementado; faltam allowManagedPermissionRulesOnly, disableBypassPermissionsMode, strictKnownMarketplaces, sandbox) | lido |
| `feed.xml` | Feed Atom com as 20 releases mais recentes do Claude Code (v2.1.309 a v2.1.332; 2.650 linhas; cabeçalho inspecionado) | nenhum | fora de escopo (feed Atom gerado automaticamente a partir do CHANGELOG.md) |
| `plugins/README.md` | Documentação introdutória do ecossistema de plugins (estrutura plugin.json, commands, agents, skills, hooks, .mcp.json) apontando para claude-plugins-official | packages/coding-agent/src/extensions/_shared/settings/plugins.ts + extensions/skills-compat/plugins-command.ts | lido |
| `scripts/auto-close-duplicates.ts` | Script Bun de repo-ops que fecha issues marcadas pelo bot de duplicatas após 3 dias sem atividade nem reação -1 do autor | nenhum (repo-ops específico do repositório claude-code) | lido |
| `scripts/backfill-duplicate-comments.ts` | Script Bun de repo-ops para disparar workflow claude-dedupe-issues em issues históricas sem comentário de duplicata | nenhum (repo-ops específico do repositório claude-code) | lido |
| `scripts/comment-on-duplicates.sh` | Wrapper bash seguro para CI que lê o número da issue do GITHUB_EVENT_PATH (não do LLM), valida até 3 duplicatas e posta comentário padrão | nenhum (padrão defensivo de wrapper de ação para agente em CI; ausente no nycode) | lido |
| `scripts/edit-issue-labels.sh` | Wrapper bash seguro para CI que fixa o alvo via GITHUB_EVENT_PATH e filtra labels contra gh label list antes de aplicar | nenhum (padrão defensivo de wrapper de ação para agente em CI; ausente no nycode) | lido |
| `scripts/gh.sh` | Wrapper bash restritivo em torno de gh CLI permitindo apenas 4 subcomandos somente-leitura, 4 flags e bloqueando qualificadores repo:/org:/user: | nenhum (padrão defensivo de wrapper read-only para agente em CI; ausente no nycode) | lido |
| `scripts/issue-lifecycle.ts` | Tabela canônica de labels de ciclo de vida (invalid 3d, needs-repro/needs-info 7d, stale/autoclose 14d) e limiar de upvotes | nenhum (repo-ops específico do repositório claude-code) | lido |
| `scripts/lifecycle-comment.ts` | Script Bun que posta aviso de auto-fechamento ao aplicar uma label de ciclo de vida | nenhum (repo-ops específico do repositório claude-code) | lido |
| `scripts/sweep.ts` | Script Bun que rotula issues inativas como stale e fecha issues expiradas respeitando upvotes e comentários humanos | nenhum (repo-ops específico do repositório claude-code) | lido |

## 3. Repositório `anthropics/claude-agent-sdk-typescript` (`v0.3.332`) — `37/37` arquivos

| Arquivo (`git ls-files`) | Papel em uma linha | Equivalente no `nycode` | Status |
|---|---|---|---|
| `.claude/commands/label-issue.md` | Comando slash interno do repositório para rotulagem automática de issues no GitHub | — | infra_repo |
| `.github/egress-firewall.yaml` | Allowlist de hosts de saída para runners com egress-firewall nas GitHub Actions | — | infra_repo |
| `.github/scripts/check_workflow_hardening.py` | Script de verificação de hardening de segurança em workflows GitHub Actions que acionam Claude | — | infra_repo |
| `.github/workflows/issue-triage.yml` | Workflow CI de triagem automatizada de issues usando claude-code-action | — | infra_repo |
| `.github/workflows/non-write-users-check.yml` | Workflow CI de proteção para acionamentos de usuários sem permissão de escrita | — | infra_repo |
| `.github/workflows/slack-issue-notification.yml` | Workflow CI de notificação de issues para Slack | — | infra_repo |
| `.github/workflows/workflow-hardening.yml` | Workflow CI que executa check_workflow_hardening.py em PRs e pushes | — | infra_repo |
| `CHANGELOG.md` | Histórico completo de versões do @anthropic-ai/claude-agent-sdk (até v0.3.332), documentando APIs, remoções (V2 em 0.3.142) e mudanças de contrato | packages/coding-agent/CHANGELOG.md | equivalente |
| `CLAUDE.md` | Instruções do repositório e regras de hardening de GitHub Actions para o repo público do TS SDK | AGENTS.md | equivalente |
| `LICENSE.md` | Licença comercial da Anthropic aplicável ao SDK TypeScript | LICENSE | infra_repo |
| `README.md` | Visão geral do pacote @anthropic-ai/claude-agent-sdk, links de documentação e canais de bug report | packages/coding-agent/README.md | equivalente |
| `examples/.gitignore` | Regras de ignore para artefatos locais de exemplos (node_modules, dist, .env) | .gitignore | infra_repo |
| `examples/session-stores/README.md` | Guia de arquitetura, contrato e testes de conformidade para adaptadores de referência de SessionStore externo | — | ausente |
| `examples/session-stores/postgres/demo.ts` | Exemplo executável de espelhamento e retomada de sessão com PostgresSessionStore | — | ausente |
| `examples/session-stores/postgres/package.json` | Manifesto npm e scripts de teste/build do exemplo PostgresSessionStore (pg + vitest) | — | ausente |
| `examples/session-stores/postgres/src/PostgresSessionStore.ts` | Adaptador de referência SessionStore em PostgreSQL (tabela BIGSERIAL + JSONB, índice parcial para listSessions e leitura ordenada por seq) | — | ausente |
| `examples/session-stores/postgres/src/index.ts` | Ponto de reexportação pública do adaptador PostgresSessionStore | — | ausente |
| `examples/session-stores/postgres/test/PostgresSessionStore.test.ts` | Testes unitários com mock/pool fake do PostgresSessionStore cobrindo SQL e validação | — | ausente |
| `examples/session-stores/postgres/test/conformance.live.test.ts` | Suite de conformidade ao vivo rodando runSessionStoreConformance contra instância real de PostgreSQL | — | ausente |
| `examples/session-stores/postgres/tsconfig.json` | Configuração TypeScript do pacote de exemplo PostgresSessionStore | — | infra_repo |
| `examples/session-stores/redis/demo.ts` | Exemplo executável de espelhamento e retomada de sessão com RedisSessionStore | — | ausente |
| `examples/session-stores/redis/package.json` | Manifesto npm do exemplo RedisSessionStore (ioredis + vitest) | — | ausente |
| `examples/session-stores/redis/src/RedisSessionStore.ts` | Adaptador de referência SessionStore em Redis (RPUSH/LRANGE em listas, ZSET de mtime por projeto e SET __subkeys em transação MULTI) | — | ausente |
| `examples/session-stores/redis/src/index.ts` | Ponto de reexportação pública do adaptador RedisSessionStore | — | ausente |
| `examples/session-stores/redis/test/RedisSessionStore.test.ts` | Testes unitários do RedisSessionStore com cliente em memória/simulado | — | ausente |
| `examples/session-stores/redis/test/conformance.live.test.ts` | Suite de conformidade ao vivo rodando runSessionStoreConformance contra instância real de Redis | — | ausente |
| `examples/session-stores/redis/tsconfig.json` | Configuração TypeScript do pacote de exemplo RedisSessionStore | — | infra_repo |
| `examples/session-stores/s3/demo.ts` | Exemplo executável de espelhamento e retomada de sessão com S3SessionStore | — | ausente |
| `examples/session-stores/s3/package.json` | Manifesto npm do exemplo S3SessionStore (@aws-sdk/client-s3 + vitest) | — | ausente |
| `examples/session-stores/s3/src/S3SessionStore.ts` | Adaptador de referência SessionStore em S3 (arquivos part-{epochMs13}-{rand6}.jsonl, contador monotônico e leitura paralela limitada a 16) | — | ausente |
| `examples/session-stores/s3/src/index.ts` | Ponto de reexportação pública do adaptador S3SessionStore | — | ausente |
| `examples/session-stores/s3/test/S3SessionStore.test.ts` | Testes unitários do S3SessionStore validando prefixos, ordenação de partes e tratamento de erros | — | ausente |
| `examples/session-stores/s3/test/conformance.live.test.ts` | Suite de conformidade ao vivo rodando runSessionStoreConformance contra bucket S3 real | — | ausente |
| `examples/session-stores/s3/tsconfig.json` | Configuração TypeScript do pacote de exemplo S3SessionStore | — | infra_repo |
| `examples/session-stores/shared/conformance.ts` | Harness compartilhado de conformidade de SessionStore com 13 contratos (append/load, round-trip, concorrência, isolamento, subkeys, delete, listSessions) | — | ausente |
| `scripts/edit-issue-labels.sh` | Script auxiliar restrito para alterar labels de issues via API do GitHub a partir do payload do evento | — | infra_repo |
| `scripts/gh.sh` | Wrapper restrito do CLI gh permitindo apenas issue view/list, search issues e label list no repositório corrente | — | infra_repo |

## 4. Repositório `anthropics/claude-agent-sdk-python` (`v0.2.189`) — `161/161` arquivos

| Arquivo (`git ls-files`) | Papel em uma linha | Equivalente no `nycode` | Status |
|---|---|---|---|
| `.claude/agents/test-agent.md` | Definição de subagente interno do repositório para escrita e execução de testes | .nycode/agents/ | infra_repo |
| `.claude/commands/commit.md` | Comando slash interno do repositório para preparação de commits | — | infra_repo |
| `.claude/commands/generate-changelog.md` | Comando slash interno do repositório para geração de changelog | — | infra_repo |
| `.claude/commands/label-issue.md` | Comando slash interno do repositório para rotulagem de issues no GitHub | — | infra_repo |
| `.claude/settings.json` | Configurações de projeto Claude Code usadas no desenvolvimento do SDK Python | .claude/settings.json | infra_repo |
| `.claude/skills/verify/SKILL.md` | Skill interna do repositório para pipeline de verificação antes de PR | — | infra_repo |
| `.dockerignore` | Regras de exclusão de contexto do build Docker de testes | — | infra_repo |
| `.github/actions/setup-claude-auth/action.yml` | Action composta de autenticação Claude em CI via federação OIDC | — | infra_repo |
| `.github/actions/setup-claude-auth/refresh-identity-token.js` | Script auxiliar de renovação de token de identidade em CI | — | infra_repo |
| `.github/egress-firewall.yaml` | Allowlist de hosts de saída para jobs de CI em runners firewalled | — | infra_repo |
| `.github/scripts/check_workflow_hardening.py` | Verificador de hardening de segurança dos workflows GitHub Actions | — | infra_repo |
| `.github/scripts/e2e-failure-summary.sh` | Agregador de resumo de falhas dos testes E2E em CI | — | infra_repo |
| `.github/scripts/run-e2e-firewalled-macos.sh` | Executor dos testes E2E sob firewall de saída em macOS | — | infra_repo |
| `.github/scripts/run-e2e-firewalled-windows.ps1` | Executor dos testes E2E sob firewall de saída em Windows | — | infra_repo |
| `.github/workflows/auto-release.yml` | Workflow CI de release automático do SDK Python | — | infra_repo |
| `.github/workflows/build-and-publish.yml` | Workflow CI de build de wheels multiplataforma e publicação no PyPI | — | infra_repo |
| `.github/workflows/build-wheel-check.yml` | Workflow CI de validação de construção dos wheels com CLI embutido | — | infra_repo |
| `.github/workflows/claude-code-review.yml` | Workflow CI de revisão de PRs usando Claude Code | — | infra_repo |
| `.github/workflows/claude-issue-triage.yml` | Workflow CI de triagem automatizada de issues | — | infra_repo |
| `.github/workflows/generate-changelog.yml` | Workflow CI de geração de changelog | — | infra_repo |
| `.github/workflows/lint.yml` | Workflow CI de lint (ruff/mypy) | .github/workflows/ | infra_repo |
| `.github/workflows/publish.yml` | Workflow CI de publicação de pacotes no PyPI | — | infra_repo |
| `.github/workflows/pypi-quota-check.yml` | Workflow CI de monitoramento da cota de armazenamento no PyPI | — | infra_repo |
| `.github/workflows/release-alert.yml` | Workflow CI de alerta de releases | — | infra_repo |
| `.github/workflows/slack-issue-notification.yml` | Workflow CI de notificação de issues no Slack | — | infra_repo |
| `.github/workflows/test.yml` | Workflow CI de testes unitários e E2E | .github/workflows/ | infra_repo |
| `.github/workflows/workflow-hardening.yml` | Workflow CI que executa verificação de hardening de workflows | — | infra_repo |
| `.gitignore` | Regras de ignore git do repositório Python SDK | .gitignore | infra_repo |
| `CHANGELOG.md` | Histórico de releases do claude-agent-sdk Python (até v0.2.189 / CLI 2.1.332) | packages/coding-agent/CHANGELOG.md | equivalente |
| `CLAUDE.md` | Diretrizes de desenvolvimento, testes, compatibilidade Trio/asyncio e segurança do repo Python SDK | AGENTS.md | equivalente |
| `Dockerfile.test` | Imagem Docker para execução isolada da suíte de testes do SDK Python | — | infra_repo |
| `LICENSE` | Licença MIT do pacote claude-agent-sdk Python | LICENSE | infra_repo |
| `README.md` | Documentação inicial de instalação, quick start, ferramentas SDK MCP, hooks e ClaudeSDKClient | README.md | equivalente |
| `RELEASING.md` | Runbook interno de release e empacotamento de wheels multiplataforma | .nycode/skills/release.md | infra_repo |
| `e2e-tests/README.md` | Instruções de execução dos testes E2E reais contra o CLI bundled | — | infra_repo |
| `e2e-tests/conftest.py` | Fixtures pytest de configuração e isolamento para testes E2E | packages/coding-agent/test/suite/harness.ts | infra_repo |
| `e2e-tests/test_agents_and_settings.py` | Teste E2E de AgentDefinition programático e setting_sources | — | ausente |
| `e2e-tests/test_conversation_reset.py` | Teste E2E de eventos ConversationResetMessage | — | ausente |
| `e2e-tests/test_dynamic_control.py` | Teste E2E de controle dinâmico em sessão ativa (set_model, set_permission_mode, interrupt, get_context_usage) | packages/coding-agent/test/rpc.test.ts | parcial |
| `e2e-tests/test_error_results.py` | Teste E2E de erros tipados ResultError com api_error_status e terminal_reason | — | ausente |
| `e2e-tests/test_forward_subagent_text.py` | Teste E2E de forward_subagent_text emitindo texto de subagentes no stream | — | ausente |
| `e2e-tests/test_hook_events.py` | Teste E2E de include_hook_events e HookEventMessage (hook_started/progress/response) | — | ausente |
| `e2e-tests/test_hooks.py` | Teste E2E de hooks programáticos via protocolo de controle (PreToolUse, PostToolUse, Stop, on_failure) | — | ausente |
| `e2e-tests/test_include_partial_messages.py` | Teste E2E de include_partial_messages e StreamEvent | packages/coding-agent/test/rpc.test.ts | parcial |
| `e2e-tests/test_message_origin.py` | Teste E2E de MessageOrigin em UserMessage e ResultMessage | — | ausente |
| `e2e-tests/test_parallel_tool_session_reads.py` | Teste E2E de reconstrução de tool calls paralelos em get_session_messages | — | ausente |
| `e2e-tests/test_run_end.py` | Teste E2E de fechamento de stdin com agentes em background e session_state_changed | — | ausente |
| `e2e-tests/test_sdk_mcp_tools.py` | Teste E2E de servidores MCP in-process (@tool + create_sdk_mcp_server) | — | ausente |
| `e2e-tests/test_session_store_resume_settings.py` | Teste E2E de retomada via SessionStore preservando settings e credenciais redigidas | — | ausente |
| `e2e-tests/test_stderr_callback.py` | Teste E2E de redirecionamento de stderr via callback | — | ausente |
| `e2e-tests/test_structured_output.py` | Teste E2E de output_format com validação json_schema | — | ausente |
| `e2e-tests/test_subagent_session_reads.py` | Teste E2E de list_subagents e get_subagent_messages com sidecar .meta.json | — | ausente |
| `e2e-tests/test_tool_permissions.py` | Teste E2E de callback can_use_tool (allow/deny/updated_input/updated_permissions) | — | ausente |
| `e2e-tests/test_truncating_resume.py` | Teste E2E de resume_drops_turn truncando turno específico na retomada | — | ausente |
| `e2e-tests/test_verbatim_prompts.py` | Teste E2E de verbatim_prompts marcando client_composed sem expansão de slash commands | — | ausente |
| `examples/agents.py` | Exemplo de definição programática de subagentes via ClaudeAgentOptions.agents | — | ausente |
| `examples/filesystem_agents.py` | Exemplo de carregamento de subagentes do filesystem via setting_sources | — | ausente |
| `examples/hooks.py` | Exemplo de registro de callbacks de hook programáticos em ClaudeAgentOptions.hooks | — | ausente |
| `examples/include_partial_messages.py` | Exemplo de consumo de eventos parciais StreamEvent | packages/coding-agent/examples/sdk/ | parcial |
| `examples/max_budget_usd.py` | Exemplo de limite de custo de execução via max_budget_usd | — | ausente |
| `examples/mcp_calculator.py` | Exemplo de servidor MCP in-process com decorador @tool e create_sdk_mcp_server | — | ausente |
| `examples/plugin_example.py` | Exemplo de carregamento de plugin local via ClaudeAgentOptions.plugins | — | ausente |
| `examples/plugins/demo-plugin/.claude-plugin/plugin.json` | Manifesto de plugin de demonstração usado em examples/plugin_example.py | — | ausente |
| `examples/plugins/demo-plugin/commands/greet.md` | Comando slash de demonstração empacotado no demo-plugin | — | ausente |
| `examples/quick_start.py` | Exemplo mínimo de uso da função assíncrona query() | packages/coding-agent/examples/sdk/ | parcial |
| `examples/session_stores/README.md` | Documentação dos adaptadores de referência SessionStore em Python (Postgres, Redis, S3) | — | ausente |
| `examples/session_stores/__init__.py` | Inicializador do pacote de exemplos session_stores | — | ausente |
| `examples/session_stores/postgres_session_store.py` | Adaptador de referência SessionStore em PostgreSQL usando asyncpg (BIGSERIAL + JSONB) | — | ausente |
| `examples/session_stores/redis_session_store.py` | Adaptador de referência SessionStore em Redis usando redis.asyncio (list + zset + set) | — | ausente |
| `examples/session_stores/s3_session_store.py` | Adaptador de referência SessionStore em S3 usando boto3 e part-files JSONL | — | ausente |
| `examples/setting_sources.py` | Exemplo de controle de fontes de configuração (user/project/local/vazio) | — | ausente |
| `examples/stderr_callback_example.py` | Exemplo de captura de logs stderr do CLI via callback | — | ausente |
| `examples/streaming_mode.py` | Exemplo de conversação multi-turno interativa com ClaudeSDKClient | packages/coding-agent/examples/sdk/ | parcial |
| `examples/streaming_mode_ipython.py` | Exemplo de uso de ClaudeSDKClient em ambiente IPython/Jupyter | — | ausente |
| `examples/streaming_mode_trio.py` | Exemplo de uso de ClaudeSDKClient sobre runtime assíncrono Trio via anyio | — | ausente |
| `examples/system_prompt.py` | Exemplo de customização de system_prompt (string, preset, append, file) | packages/coding-agent/examples/sdk/ | parcial |
| `examples/tool_permission_callback.py` | Exemplo de política dinâmica de permissão via callback can_use_tool | — | ausente |
| `examples/tools_option.py` | Exemplo de restrição de ferramentas via options.tools / allowed_tools / disallowed_tools | packages/coding-agent/examples/sdk/ | parcial |
| `pyproject.toml` | Metadados do pacote PyPI claude-agent-sdk, dependências (anyio, mcp, jsonschema, typing_extensions), ruff/mypy/pytest | package.json | infra_repo |
| `scripts/_cli_version_validation.py` | Validação de versão semântica do CLI durante empacotamento | — | infra_repo |
| `scripts/build_wheel.py` | Script de construção de wheels específicos de plataforma embutindo o binário nativo do CLI | — | infra_repo |
| `scripts/check_pypi_quota.py` | Verificador de cota restante no projeto PyPI | — | infra_repo |
| `scripts/download_cli.py` | Downloader do binário oficial do Claude Code CLI com verificação de checksum | — | infra_repo |
| `scripts/edit-issue-labels.sh` | Script auxiliar restrito para edição de labels em issues GitHub | — | infra_repo |
| `scripts/gh.sh` | Wrapper restrito de leitura do CLI gh para automação em CI | — | infra_repo |
| `scripts/initial-setup.sh` | Script de setup inicial do ambiente local de desenvolvimento | — | infra_repo |
| `scripts/pre-push` | Hook git pre-push de checagens locais | scripts/harness/ | infra_repo |
| `scripts/requirements-build.in` | Dependências de entrada para toolchain de build de wheels | — | infra_repo |
| `scripts/requirements-build.txt` | Lockfile de dependências de build de wheels | — | infra_repo |
| `scripts/requirements-recompress.txt` | Dependências para recompressão de wheels | — | infra_repo |
| `scripts/test-docker.sh` | Script auxiliar de execução dos testes no Dockerfile.test | — | infra_repo |
| `scripts/trust_workspace.py` | Helper para pré-aprovar workspace em ambientes de teste | — | infra_repo |
| `scripts/update_cli_version.py` | Script de atualização sincronizada da versão bundled do CLI em _cli_version.py | — | infra_repo |
| `scripts/update_version.py` | Script de bump de versão do pacote Python em _version.py e pyproject.toml | — | infra_repo |
| `src/claude_agent_sdk/__init__.py` | API pública do SDK Python: exports, decorador @tool, create_sdk_mcp_server, helpers de sessão e SessionStore | packages/coding-agent/src/index.ts; packages/coding-agent/src/core/sdk.ts | parcial |
| `src/claude_agent_sdk/_bundled/.gitignore` | Ignore git para o binário nativo do CLI embutido em build time | — | infra_repo |
| `src/claude_agent_sdk/_cli_version.py` | Constante `__cli_version__` (2.1.332) e versão mínima suportada do CLI | — | ausente |
| `src/claude_agent_sdk/_errors.py` | Hierarquia de exceções tipadas (ClaudeSDKError, CLIConnectionError, CLINotFoundError, ProcessError, ResultError, CLIJSONDecodeError, MessageParseError) | — | ausente |
| `src/claude_agent_sdk/_internal/__init__.py` | Marcador de pacote interno _internal | — | infra_repo |
| `src/claude_agent_sdk/_internal/_client_app.py` | Normalização e serialização do identificador client_app enviado via env ao CLI | — | ausente |
| `src/claude_agent_sdk/_internal/_mcp_compat.py` | Camada de compatibilidade transparente entre mcp SDK 1.x e 2.x para servidor in-process e anotações | — | ausente |
| `src/claude_agent_sdk/_internal/_task_compat.py` | Executor detached compatível com asyncio e Trio via anyio/sniffio para tarefas de controle e teardown | — | ausente |
| `src/claude_agent_sdk/_internal/client.py` | InternalClient.process_query: valida can_use_tool/hooks, cria transporte, inicializa protocolo de controle, espelha sessão e faz streaming de mensagens | packages/coding-agent/src/modes/rpc/rpc-client.ts; packages/coding-agent/src/core/sdk.ts | parcial |
| `src/claude_agent_sdk/_internal/message_parser.py` | Parser tipado e forward-compatible do stream JSON do CLI em dataclasses (UserMessage, AssistantMessage, SystemMessage, Task*, HookEventMessage, ResultMessage, StreamEvent, RateLimitEvent, ConversationResetMessage) | packages/coding-agent/src/modes/json-event.ts; packages/coding-agent/src/modes/rpc/rpc-types.ts | parcial |
| `src/claude_agent_sdk/_internal/query.py` | Motor bidirecional do protocolo de controle (initialize, interrupt, set_model, set_permission_mode, rewind_files, mcp_status/reconnect/toggle, get_context_usage, stop_task; despacho de can_use_tool, hook_callback, mcp_message; transcript_mirror e coordenação de fim de run) | packages/coding-agent/src/modes/rpc/rpc-mode.ts; packages/coding-agent/src/modes/rpc/rpc-client.ts | parcial |
| `src/claude_agent_sdk/_internal/sdk_mcp_bridge.py` | Ponte in-process JSON-RPC MCP sobre streams em memória conectando control_request mcp_message ao servidor Python criado por create_sdk_mcp_server | — | ausente |
| `src/claude_agent_sdk/_internal/session_import.py` | Utilitário import_session_to_store para migrar transcrições locais em disco (e subagentes) para um SessionStore externo | — | ausente |
| `src/claude_agent_sdk/_internal/session_mutations.py` | Operações de mutação de sessão local e via SessionStore: rename_session, tag_session (sanitização NFKC/Unicode), delete_session (cascata) e fork_session (remapeamento de UUIDs e forkedFrom) | packages/coding-agent/src/core/session-manager.ts | parcial |
| `src/claude_agent_sdk/_internal/session_resume.py` | Materialização de sessão a partir de SessionStore externo para diretório temporário seguro (0700), incluindo cópia de credenciais redigidas (sem refreshToken) e settings.json | — | ausente |
| `src/claude_agent_sdk/_internal/session_store.py` | Implementação de referência InMemorySessionStore e helpers de chave/subkey (project_key_for_directory, parse_session_key) | — | ausente |
| `src/claude_agent_sdk/_internal/session_store_validation.py` | Validação de segurança de SessionStoreKey/subpath contra path traversal e segmentos reservados | — | ausente |
| `src/claude_agent_sdk/_internal/session_summary.py` | Redutor incremental fold_session_summary para computação O(1) de metadados de sessão (título, tag, cwd, branch, mtime) em SessionStore | — | ausente |
| `src/claude_agent_sdk/_internal/sessions.py` | Leitura e listagem de sessões e subagentes em disco e via SessionStore (list_sessions, get_session_info, get_session_messages com recuperação de tool calls paralelos, list_subagents, get_subagent_messages e varredura de worktrees) | packages/coding-agent/src/core/session-manager.ts | parcial |
| `src/claude_agent_sdk/_internal/transcript_mirror_batcher.py` | Batcher assíncrono de espelhamento de transcript_mirror para SessionStore (lotes de 500 entradas / 1 MiB ou modo eager, 3 retries com backoff, timeout 60s e MirrorErrorMessage sintético) | — | ausente |
| `src/claude_agent_sdk/_internal/transport/__init__.py` | Classe base abstrata Transport permitindo injeção de transportes customizados (containers, remotos, mocks) | — | ausente |
| `src/claude_agent_sdk/_internal/transport/subprocess_cli.py` | SubprocessCLITransport: descoberta do CLI, construção segura de argv (--flag=val, bloqueio BatBadBut/cmd.exe, validação anti-injeção de skills), herança de env/OTEL traceparent, buffer JSON configurável e shutdown blindado EOF->SIGTERM->SIGKILL | packages/coding-agent/src/modes/rpc/rpc-client.ts | parcial |
| `src/claude_agent_sdk/_version.py` | Versão do pacote Python SDK (0.2.189) | packages/coding-agent/package.json | infra_repo |
| `src/claude_agent_sdk/client.py` | ClaudeSDKClient: cliente bidirecional persistente multi-turno com context manager e 15 métodos de controle/consulta | packages/coding-agent/src/modes/rpc/rpc-client.ts | parcial |
| `src/claude_agent_sdk/py.typed` | Marcador PEP 561 indicando tipagem estática completa do pacote | — | infra_repo |
| `src/claude_agent_sdk/query.py` | Função de alto nível query() para execução streaming one-shot ou com AsyncIterable de entrada | packages/coding-agent/src/core/sdk.ts | parcial |
| `src/claude_agent_sdk/testing/__init__.py` | Exports públicos do módulo de testes de conformidade (run_session_store_conformance) | — | ausente |
| `src/claude_agent_sdk/testing/session_store_conformance.py` | Suite oficial de conformidade de SessionStore com 14 contratos (inclui list_session_summaries além dos 13 da versão TS) | — | ausente |
| `src/claude_agent_sdk/types.py` | Contrato completo de tipos (3.024 linhas): ClaudeAgentOptions (45 campos), 10 HookEvent / 21 HookSpecificOutput, permissões, sandbox, MCP, SessionStore Protocol, mensagens e subtipos do protocolo de controle | packages/coding-agent/src/core/sdk.ts; packages/coding-agent/src/modes/rpc/rpc-types.ts; packages/coding-agent/src/core/settings-schema.ts | parcial |
| `tests/conftest.py` | Fixtures unitárias pytest e utilitários compartilhados | — | infra_repo |
| `tests/test_build_wheel.py` | Testes unitários do empacotador scripts/build_wheel.py | — | infra_repo |
| `tests/test_changelog.py` | Testes de integridade de formato do CHANGELOG.md | — | infra_repo |
| `tests/test_client.py` | Testes unitários de InternalClient e fluxo de query() | packages/coding-agent/test/sdk.test.ts | parcial |
| `tests/test_client_app.py` | Testes unitários da validação e serialização de client_app | — | ausente |
| `tests/test_close_cancellation.py` | Testes de cancelamento blindado e encerramento limpo do subprocesso (asyncio e Trio) | — | ausente |
| `tests/test_download_cli.py` | Testes unitários do script download_cli.py | — | infra_repo |
| `tests/test_errors.py` | Testes da hierarquia de erros e ResultError | — | ausente |
| `tests/test_example_postgres_session_store.py` | Testes unitários do adaptador de exemplo PostgresSessionStore | — | ausente |
| `tests/test_example_redis_session_store.py` | Testes unitários do adaptador de exemplo RedisSessionStore | — | ausente |
| `tests/test_example_redis_session_store_live.py` | Testes de conformidade ao vivo do RedisSessionStore | — | ausente |
| `tests/test_example_s3_session_store.py` | Testes unitários do adaptador de exemplo S3SessionStore | — | ausente |
| `tests/test_example_s3_session_store_live.py` | Testes de conformidade ao vivo do S3SessionStore | — | ausente |
| `tests/test_integration.py` | Testes de integração do fluxo ponta a ponta com transporte mockado | packages/coding-agent/test/rpc.test.ts | parcial |
| `tests/test_mcp_large_output.py` | Testes do limite maxResultSizeChars via _meta em ferramentas SDK MCP | — | ausente |
| `tests/test_message_parser.py` | Testes de parsing de todos os tipos de mensagem e forward-compatibility | — | ausente |
| `tests/test_option_warnings.py` | Testes do aviso CanUseToolShadowedWarning e validações de opções | — | ausente |
| `tests/test_query.py` | Testes do protocolo de controle interno (_internal/query.py) | — | ausente |
| `tests/test_rate_limit_event_repro.py` | Testes de regressão para eventos RateLimitEvent | — | ausente |
| `tests/test_run_end_subprocess.py` | Testes de encerramento de stdin com subagentes em background e session_state_changed | — | ausente |
| `tests/test_sdk_mcp_integration.py` | Testes de integração da ponte SdkMcpBridge e compatibilidade mcp 1.x/2.x | — | ausente |
| `tests/test_session_helpers_store.py` | Testes dos helpers `*_from_store` e `*_via_store` | — | ausente |
| `tests/test_session_import.py` | Testes de import_session_to_store | — | ausente |
| `tests/test_session_mutations.py` | Testes de rename_session, tag_session, delete_session e fork_session | packages/coding-agent/test/session-manager/ | parcial |
| `tests/test_session_resume.py` | Testes de materialize_resume_session e redação de credenciais | — | ausente |
| `tests/test_session_store_anyio.py` | Testes de SessionStore sob asyncio e Trio | — | ausente |
| `tests/test_session_store_conformance.py` | Testes do harness de conformidade contra InMemorySessionStore | — | ausente |
| `tests/test_session_summary.py` | Testes do redutor incremental fold_session_summary | — | ausente |
| `tests/test_sessions.py` | Testes de leitura de sessões, recuperação de tool calls paralelos e subagentes | packages/coding-agent/test/session-manager/ | parcial |
| `tests/test_streaming_client.py` | Testes de ClaudeSDKClient em modo streaming bidirecional | packages/coding-agent/test/rpc.test.ts | parcial |
| `tests/test_subprocess_buffering.py` | Testes de max_buffer_size e frames JSON fragmentados/grandes no transporte | — | ausente |
| `tests/test_task_compat.py` | Testes do spawner detached em asyncio e Trio | — | ausente |
| `tests/test_tool_callbacks.py` | Testes de can_use_tool e ToolPermissionContext | — | ausente |
| `tests/test_transcript_mirror.py` | Testes de TranscriptMirrorBatcher (batching, retries, timeout, MirrorErrorMessage) | — | ausente |
| `tests/test_transport.py` | Testes de SubprocessCLITransport, argv seguro, BatBadBut e env/OTEL | — | ausente |
| `tests/test_types.py` | Testes de contratos e defaults dos tipos em types.py | — | ausente |
| `tests/test_update_cli_version.py` | Testes unitários do script update_cli_version.py | — | infra_repo |
| `tests/test_verbatim_prompts.py` | Testes da flag verbatim_prompts e marcação client_composed | — | ausente |

## 5. Sitemap da Documentação Oficial (`code.claude.com/docs` + `platform.claude.com`) — `236` canônicas + `2.431` espelhos = `2.667`

| URL | Tema | Features citadas | Equivalente no `nycode` | Status |
|---|---|---|---|---|
| `https://code.claude.com/docs/en/accessibility` | UX / Acessibilidade | Modo screen reader (screenReader), desativa spinner/token counter inline, verbalização acessível | ausente (packages/tui sem modo screen-reader dedicado) | ausente |
| `https://code.claude.com/docs/en/admin-setup` | Enterprise / Admin | Guia de implantação corporativa: escolha de provider/gateway, managed settings, enforcement, visibilidade de uso | parcial (env-settings + diagnostico/observabilidade; sem console/MDM central) | parcial |
| `https://code.claude.com/docs/en/advisor` | Tools / Contexto | Tool server-side advisor (/advisor, advisorModel), consulta modelo mais forte com histórico completo preservando prompt cache | packages/coding-agent/src/extensions/claude-compat/commands/agents/advisor.ts (compat/scaffold) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/agent-loop` | Agent SDK / Sessão | Loop agêntico, turnos, System/Assistant/User/StreamEvent/ResultMessage, maxTurns, maxBudgetUsd, esforço, execução paralela read-only | packages/agent + packages/coding-agent/src/core/sdk.ts + modes/json-event.ts | parcial |
| `https://code.claude.com/docs/en/agent-sdk/claude-code-features` | Agent SDK / Extensão | settingSources para carregar CLAUDE.md, rules, skills, hooks e plugins do filesystem no SDK | packages/coding-agent/src/core/sdk.ts + resource-loader.ts | parcial |
| `https://code.claude.com/docs/en/agent-sdk/configuration` | Agent SDK / Controle | Options/ClaudeAgentOptions: modelo, settings, env, ferramentas, diretórios | packages/coding-agent/src/core/sdk.ts (createAgentSession) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/cost-tracking` | Agent SDK / Ops | total_cost_usd, uso por passo/modelo, acumulação entre --resume, cache_creation/cache_read tokens | packages/coding-agent/src/core/session-manager.ts + extensions/context-usage/ | parcial |
| `https://code.claude.com/docs/en/agent-sdk/custom-tools` | Agent SDK / Tools | Definição de custom tools in-process via MCP SDK (type: sdk), readOnlyHint, controle de acesso | packages/coding-agent/src/core/sdk.ts (customTools / ExtensionAPI.registerTool) | coberto |
| `https://code.claude.com/docs/en/agent-sdk/examples` | Agent SDK / Referência | Exemplos de agentes TS/Python com Agent SDK | packages/coding-agent/examples/sdk/ | parcial |
| `https://code.claude.com/docs/en/agent-sdk/file-checkpointing` | Agent SDK / Sessão | File checkpointing e rewind programático de edições de arquivo via SDK | packages/coding-agent/src/extensions/git-checkpoint/ (CLI; sem API SDK dedicada de file-checkpoint) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/hooks` | Agent SDK / Controle | Callbacks de hooks in-process em TS/Python (PreToolUse, PostToolUse, UserPromptSubmit fail-closed em timeout, etc.) | packages/coding-agent/src/extensions/hooks/ + ExtensionAPI event hooks | coberto |
| `https://code.claude.com/docs/en/agent-sdk/hosting` | Agent SDK / Ops | Arquitetura subprocesso do binário Claude Code, containers efêmeros/persistentes, padrões de hospedagem | packages/coding-agent/src/modes/rpc/ + apps/p3 (Nycode Roam headless server) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/mcp` | Agent SDK / Extensão | Configuração de servidores MCP (stdio/http/sdk) no SDK, connection timing e cache de tool list | packages/mcp + packages/coding-agent/src/extensions/mcp/ | coberto |
| `https://code.claude.com/docs/en/agent-sdk/migration-guide` | Agent SDK / Referência | Migração do pacote legado Claude Code SDK para @anthropic-ai/claude-agent-sdk e claude-agent-sdk | N/A (específico de pacotes Anthropic SDK) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/agent-sdk/modifying-system-prompts` | Agent SDK / Contexto | systemPrompt preset/append/replace, excludeDynamicSections para prompt cache cross-user, CLAUDE.md e output styles | packages/coding-agent/src/core/system-prompt.ts (sem excludeDynamicSections nem snapshot recording) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/observability` | Agent SDK / Ops | Exportação OpenTelemetry no SDK, propagação inbound TRACEPARENT/TRACESTATE e spans aninhados | packages/coding-agent/src/extensions/diagnostico/observabilidade/ (OTLP parcial; sem spans W3C inbound/outbound) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/overview` | Agent SDK / Visão Geral | Comparação Agent SDK (TS/Python) vs CLI vs Client SDK vs Managed Agents; binário embarcado | packages/coding-agent/src/core/sdk.ts (TS apenas; sem SDK Python nem binário embarcado separado) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/permissions` | Agent SDK / Controle | Modos de permissão no SDK (default, acceptEdits, plan, dontAsk, auto, bypassPermissions), canUseTool callback, allow/deny rules | packages/coding-agent/src/core/permissions/ (sem auto-mode classifier nem dontAsk dedicado) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/plugins` | Agent SDK / Extensão | Carregamento de plugins locais por caminho no SDK, uso de skills de plugin | packages/coding-agent/src/core/resource-loader.ts (extensions/packages nycode; sem loader de .claude-plugin) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/python` | Agent SDK / Referência | Referência API Python: query(), ClaudeSDKClient, ClaudeAgentOptions, tipos de mensagem, hooks, ThinkingConfig | ausente (nycode SDK é apenas TypeScript/Node) | ausente |
| `https://code.claude.com/docs/en/agent-sdk/quickstart` | Agent SDK / Referência | Guia rápido de instalação e uso do Agent SDK TS/Python | packages/coding-agent/examples/sdk/ | parcial |
| `https://code.claude.com/docs/en/agent-sdk/secure-deployment` | Agent SDK / Controle | Modelo de ameaças, sandbox OS, containers/VMs, credential proxy, least-privilege para agentes em produção | packages/coding-agent/src/core/permissions/ (sem OS sandbox nem credential proxy) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/session-storage` | Agent SDK / Sessão | Interface SessionStore plugável para persistência externa de sessões (DB/S3/Redis) | packages/coding-agent/src/core/session-manager.ts (JSONL local; sem SessionStore externo plugável) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/sessions` | Agent SDK / Sessão | Gerenciamento de sessões, resume, forkSession, persistSession: false, retomada entre hosts | packages/coding-agent/src/core/session-manager.ts | parcial |
| `https://code.claude.com/docs/en/agent-sdk/skills` | Agent SDK / Extensão | Skills e dispatch de /commands por nome no Agent SDK | packages/coding-agent/src/extensions/skills-compat/ + core/skills.ts | coberto |
| `https://code.claude.com/docs/en/agent-sdk/streaming-output` | Agent SDK / Sessão | Streaming em tempo real via StreamEvent (includePartialMessages), deltas de texto e tool calls | packages/coding-agent/src/modes/json-event.ts + core/agent-session.ts | coberto |
| `https://code.claude.com/docs/en/agent-sdk/streaming-vs-single-mode` | Agent SDK / Sessão | Single-shot vs streaming input multi-turno, filas prioritárias e interrupt() | packages/coding-agent/src/modes/rpc/ + core/agent-session.ts | coberto |
| `https://code.claude.com/docs/en/agent-sdk/structured-outputs` | Agent SDK / Sessão | outputFormat json_schema (Zod/Pydantic) e campo structured_output validado no ResultMessage | ausente (--json-schema / structured_output não implementado no CLI/SDK nycode) | ausente |
| `https://code.claude.com/docs/en/agent-sdk/subagents` | Agent SDK / Tools | AgentDefinition programática (tools, disallowedTools, model, effort, maxTurns, skills, mcpServers, memory) | packages/coding-agent/src/extensions/subagent/ | coberto |
| `https://code.claude.com/docs/en/agent-sdk/todo-tracking` | Agent SDK / Tools | TaskCreate/TaskUpdate/TaskList/TaskGet e disponibilidade por geração de modelo | packages/coding-agent/src/extensions/todo/ | coberto |
| `https://code.claude.com/docs/en/agent-sdk/tool-search` | Agent SDK / Contexto | Tool search diferido (ENABLE_TOOL_SEARCH=true\|auto\|auto:N\|false), fallback por provider/modelo | packages/coding-agent/src/extensions/tool-search/ + packages/ai/src/api/anthropic-messages.ts (defer_loading) | coberto |
| `https://code.claude.com/docs/en/agent-sdk/troubleshooting` | Agent SDK / Ops | Diagnóstico de startup CLI, exit codes, resultados grandes de tools e streaming input | packages/coding-agent/src/extensions/diagnostico/ | parcial |
| `https://code.claude.com/docs/en/agent-sdk/typescript-v2-preview` | Agent SDK / Referência | Nota de remoção da API V2 preview do TypeScript SDK | N/A (específico de histórico Anthropic SDK) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/agent-sdk/typescript` | Agent SDK / Referência | Referência completa TS SDK: query(), Options, SDKMessage union, RemoteTrigger, canUseTool, ThinkingConfig | packages/coding-agent/src/core/sdk.ts (superfície menor e própria) | parcial |
| `https://code.claude.com/docs/en/agent-sdk/user-input` | Agent SDK / Controle | canUseTool, tratamento de AskUserQuestion e elicitation via callback no SDK | packages/coding-agent/src/extensions/question/ + core/permissions/ + modes/rpc/ | parcial |
| `https://code.claude.com/docs/en/agent-teams` | Tools / Multiagente | Agent teams (CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS=1), time implícito por sessão, Agent(name), caixa de entrada SendMessage, task list compartilhada, display modes in-process/tmux/iTerm2 | packages/coding-agent/src/extensions/subagent/team/ (time/roteamento/tasks; sem tmux split-pane nativo de teammates) | parcial |
| `https://code.claude.com/docs/en/agent-view` | Sessão & Ops / Multiagente | Agent view (claude agents), mover sessão para background (←), claude attach/stop/rm, dispatch --bg, estado em ~/.claude/jobs e daemon/ | packages/coding-agent/src/extensions/claude-compat/fleet.ts + processes (sem daemon bg-session attach/detach nativo) | parcial |
| `https://code.claude.com/docs/en/agents` | Tools / Multiagente | Guia comparativo de paralelismo: subagents vs agent teams vs workflows vs worktrees vs cloud | packages/coding-agent/src/extensions/subagent/ | parcial |
| `https://code.claude.com/docs/en/amazon-bedrock` | Providers / Enterprise | Claude Code on Amazon Bedrock (CLAUDE_CODE_USE_BEDROCK, IAM/SSO, prompt caching, 1M context, regiões) | packages/ai/src/providers/amazon-bedrock.ts | coberto |
| `https://code.claude.com/docs/en/analytics` | Sessão & Ops / Enterprise | Dashboards claude.ai/analytics/claude-code e platform.claude.com/claude-code, atribuição de PRs/LOC com GitHub, leaderboard e APIs de analytics | N/A (serviço cloud de analytics Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-classifiers` | Produto Cloud / Approvals | Classificadores de risco do Claude Approvals para aprovação automática de PRs | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-github-rules` | Produto Cloud / Approvals | Integração do Claude Approvals com branch protection, CODEOWNERS, auto-merge e merge queues | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-policy` | Produto Cloud / Approvals | Referência de arquivo de política do Claude Approvals | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-pull-requests` | Produto Cloud / Approvals | Fluxo de PRs com Claude Approvals, modo observe e comandos em comentários | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-setup` | Produto Cloud / Approvals | Configuração e rollout do Claude Approvals em repositórios GitHub | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals-troubleshooting` | Produto Cloud / Approvals | Troubleshooting de checks e políticas do Claude Approvals | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/approvals` | Produto Cloud / Approvals | Visão geral do Claude Approvals (aprovação automatizada de PRs por política + classificadores) | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/artifacts` | Tools / Produto Cloud | Tool Artifact (publica HTML/Markdown interativo em claude.ai com compartilhamento e comentários auto-reply), Claude Docs connector | ausente (acoplado à hospedagem claude.ai; sem ferramenta Artifact local) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/authentication` | Controle / Auth | Precedência de autenticação (/login claude.ai OAuth, Console API key, setup-token, apiKeyHelper, federation/OIDC, profiles, macOS Keychain / 0600) | packages/coding-agent/src/core/auth-storage.ts + modes/interactive/components/login-dialog.ts | coberto |
| `https://code.claude.com/docs/en/auto-mode-classifier-billing` | Controle / Auto Mode | Cobrança e elegibilidade das chamadas do classificador server-side do auto mode | ausente (nycode não possui classificador de auto mode) | ausente |
| `https://code.claude.com/docs/en/auto-mode-config` | Controle / Auto Mode | Configuração autoMode.{environment,allow,soft_deny,hard_deny,classifyAllShell}, splice $defaults, claude auto-mode defaults\|config\|critique\|reset, /auto-mode-setup | ausente (nycode não possui modo auto com classificador) | ausente |
| `https://code.claude.com/docs/en/best-practices` | Contexto / Guia | Instruções determinísticas (hooks/permissions) vs não-determinísticas (CLAUDE.md), verificação com testes, gerenciamento de contexto e custos | docs/ + AGENTS.md (conceitos aplicáveis ao nycode) | coberto |
| `https://code.claude.com/docs/en/champion-kit` | Enterprise / Adoção | Kit de habilitação interna para champions de adoção corporativa do Claude Code | N/A (material organizacional de adoção) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/changelog` | Referência / Releases | Histórico completo de releases do Claude Code até v2.1.332+ (ferramentas, hooks, mods, auto mode, compaction, MCP tasks/skills) | packages/*/CHANGELOG.md | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/channels-reference` | Tools / Extensão | Protocolo de Channels sobre MCP (notifications/claude/channel, reply tool, permission relay, webhook receiver) | ausente (sem arquitetura de Channels push-into-session sobre MCP) | ausente |
| `https://code.claude.com/docs/en/channels` | Tools / Extensão | Channels (Telegram, Discord, iMessage, fakechat, --channels), push de eventos em sessão ativa, allowlists de remetente e controle enterprise | ausente (sem integração Channels) | ausente |
| `https://code.claude.com/docs/en/checkpointing` | Sessão & Ops | Checkpoints automáticos por prompt (100 snapshots), /rewind (/undo) ou Esc+Esc: restaurar código/conversa, Summarize from here / Summarize up to here | packages/coding-agent/src/extensions/git-checkpoint/ (rewind via git; sem Summarize from/up to here no menu rewind) | parcial |
| `https://code.claude.com/docs/en/chrome` | Tools / Produto | Claude in Chrome (/chrome, --chrome), automação do navegador real do usuário via extensão Chrome + native host | ausente (sem extensão de browser nativa integrada ao CLI) | ausente |
| `https://code.claude.com/docs/en/claude-apps-gateway-config` | Enterprise / Gateway | Configuração YAML do Claude apps gateway self-hosted (IdP OIDC, secret expansion, telemetry, settings por grupo) | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-apps-gateway-deploy` | Enterprise / Gateway | Deploy e operação do Claude apps gateway com IdP | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-apps-gateway-on-aws` | Enterprise / Gateway | Deploy Terraform do Claude apps gateway na AWS | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-apps-gateway-on-gcp` | Enterprise / Gateway | Deploy Terraform do Claude apps gateway no Google Cloud | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-apps-gateway-spend-limits` | Enterprise / Gateway | Spend limits por usuário/grupo e Admin API no Claude apps gateway | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-apps-gateway` | Enterprise / Gateway | Visão geral do Claude apps gateway para Bedrock, AWS, GCP e Foundry | N/A (produto gateway enterprise Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-code-on-the-web` | Sessão & Ops / Cloud | Sessões cloud em claude.ai/code (VM gerenciada Anthropic, --cloud, /teleport, auto-fix de PRs, upload de repo local) | apps/p2 e apps/p3 (experimental self-hosted Roam/p2; sem serviço cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-directory` | Extensão / Config | Mapa completo de .claude/ e ~/.claude/ (CLAUDE.md, rules, skills, commands, agents, workflows, output-styles, themes, scratchpad, retention sweep, claude purge) | packages/coding-agent/src/extensions/claude-compat/directory/ + core/config.ts (lê .claude/ parcialmente; sem scratchpad, themes JSON, workflows .js nem claude purge) | parcial |
| `https://code.claude.com/docs/en/claude-models-on-google-cloud-anthropic-managed` | Providers / Enterprise | Claude Models on Google Cloud (Anthropic managed), variáveis de ambiente e pin de versões | packages/ai/src/providers/google-vertex.ts (Vertex/GCP; sem preset específico Anthropic-managed) | parcial |
| `https://code.claude.com/docs/en/claude-platform-on-aws` | Providers / Enterprise | Claude Code na Claude Platform on AWS (setup, SDK, proxy corporativo) | packages/ai/src/providers/amazon-bedrock.ts (Bedrock; sem preset Claude Platform on AWS) | parcial |
| `https://code.claude.com/docs/en/claude-projects` | Produto Cloud / Projetos | Projects em claude.ai/code para coordenar múltiplas threads, repositórios e tarefas agendadas | N/A (produto cloud claude.ai) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-security` | Extensão / Segurança | Plugin Claude Security para varredura e correção de vulnerabilidades na base de código | ausente (sem plugin oficial de security scanning) | ausente |
| `https://code.claude.com/docs/en/claude-ship` | Produto Cloud / Ship | Claude Ship: conjunto de agentes gerenciados no ciclo de PR/deploy (Code Review, PR Steward, Approvals) | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/claude-tag.md` | Produto Cloud / Slack | Claude Tag (mencionar Claude em canais Slack rodando sessões cloud com identidade compartilhada) | N/A (integração cloud Slack/claude.ai; página extra presente apenas em code-llms.txt) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/cli-reference` | Sessão & Ops / CLI | Subcomandos e flags CLI completas (-p, --bare, --system-prompt-snapshot, --exclude-dynamic-system-prompt-sections, --worktree, --from-pr, --fork-session, --permission-prompts, --json-schema, --effort, --max-budget-usd) | packages/coding-agent/src/cli/args.ts (flags núcleo cobertas; faltam --bare, --system-prompt-snapshot, --exclude-dynamic-system-prompt-sections, --from-pr, --json-schema, --permission-prompts) | parcial |
| `https://code.claude.com/docs/en/cloud-environments` | Produto Cloud / Ambientes | Ambientes cloud (Default, network access allowlists, network secrets, setup script caching, GitHub proxy) | N/A (infraestrutura VM cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-mode` | Tools / Code Mode | Code Mode experimental (tool REPL): modelo executa JavaScript (await $`...`, await edit(...)) encadeando/paralelizando tools em 1 passo; revisão pelo classificador auto-mode; redação via PostToolUse updatedToolOutput | packages/codemode + packages/coding-agent/src/extensions/codemode/ (execução JS em sandbox; sem integração REPL + classificador auto-mode nem redação PostToolUse) | parcial |
| `https://code.claude.com/docs/en/code-review-costs` | Produto Cloud / Code Review | Preços, estimativa e limites de gasto do produto gerenciado Code Review | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-review-customize` | Produto Cloud / Code Review | Customização do Code Review via CLAUDE.md e REVIEW.md | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-review-local` | Tools / Extensão | Revisão local /code-review (--fix, escopos, ReportFindings estruturado, ajuste de esforço) | ausente (sem comando/skill bundled /code-review nem tool ReportFindings) | ausente |
| `https://code.claude.com/docs/en/code-review-pull-requests` | Produto Cloud / Code Review | Severidades, check runs, respostas a achados e solicitação de revisão em PRs | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-review-setup` | Produto Cloud / Code Review | Ativação e configuração organizacional do Code Review no GitHub | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-review-troubleshooting` | Produto Cloud / Code Review | Troubleshooting de revisões falhas, timeouts e comentários inline no Code Review | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/code-review` | Produto Cloud / Code Review | Visão geral do produto Code Review automático em PRs | N/A (produto cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/commands` | Extensão / UX | Referência completa de slash commands (/compact, /context, /usage, /cost, /btw, /recap, /rewind, /branch, /plan, /effort, /advisor, /loop, /goal, /insights, /sandbox, /plugin, /mcp, /hooks, /permissions, /worktree, etc.) | packages/coding-agent/src/core/slash-commands.ts + extensions/claude-compat/ (boa cobertura compat; faltam /btw, /recap, /sandbox, /rate-limit-options, /chrome, /remote-control, /schedule) | parcial |
| `https://code.claude.com/docs/en/common-workflows` | Sessão & Ops / Guia | Receitas de uso: exploração, plan mode, testes, worktrees paralelos, retomada de sessão, piping headless | packages/coding-agent/ (fluxos de trabalho suportados em grande parte) | coberto |
| `https://code.claude.com/docs/en/communications-kit` | Enterprise / Adoção | Templates de comunicação interna e campanhas de dicas para rollout de Claude Code | N/A (material organizacional de adoção) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/computer-use` | Tools / Produto | Computer Use a partir do CLI (controle de tela/mouse/teclado macOS com aprovação por aplicativo por sessão) | ausente (nycode não possui tool de controle de GUI/desktop) | ausente |
| `https://code.claude.com/docs/en/context-window` | Contexto | Linha do tempo da janela de contexto (200K/1M), o que sobrevive à compactação (5 arquivos recentes <=5k tokens, skills até 25k, CLAUDE.md raiz, rules sem path, auto memory, plano, git status, SessionStart compact), /context | packages/coding-agent/src/core/compaction/ + extensions/context-usage/ + contexto/ (compactação client-side; sem restauração automática pós-compactação de 5 arquivos/skills/plano no mesmo contrato) | parcial |
| `https://code.claude.com/docs/en/corporate-launcher` | Enterprise / Controle | Execução do Claude Code atrás de launcher corporativo e relação com CLAUDE_CODE_SHELL_PREFIX | ausente (sem contrato de corporate launcher / CLAUDE_CODE_SHELL_PREFIX) | ausente |
| `https://code.claude.com/docs/en/costs` | Sessão & Ops / Custos | /usage (/cost, /stats), estatísticas de prompt cache (misses, expected rebuilds, warm/cold, likely cause), atribuição por skill/subagent/plugin/MCP/loops, atalho f (fix), /insights HTML, modelPricing contratual, usage-credits, spinner token counter | packages/coding-agent/src/extensions/context-usage/ + claude-compat/commands/session/insights.ts + claude-compat/runbooks/usage.ts (sem diagnóstico de cache misses/expected rebuilds, sem atribuição por skill/plugin/MCP nem modelPricing gerenciado) | parcial |
| `https://code.claude.com/docs/en/cross-session-messaging` | Tools / Multiagente | Mensagens entre sessões locais via Unix domain socket (/tmp/cc-socks-<uid>) / Windows pipe e remotas via Remote Control; ListAgents + SendMessage (notify_when_idle até 12h), crossSessionInbound (accept/hold/refuse), isolatePeerMachines, @session autocomplete | ausente (subagent/team comunica apenas dentro da mesma sessão, sem barramento UDS cross-session) | ausente |
| `https://code.claude.com/docs/en/data-usage` | Enterprise / Compliance | Políticas de dados, retenção, telemetria operacional Anthropic, fluxo de dados local vs cloud | N/A (políticas legais e telemetria Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/debug-your-config` | Sessão & Ops / Debug | Inspeção de contexto carregado (/context), settings resolvidos (/status, claude doctor), MCP, hooks e --debug-file | packages/coding-agent/src/extensions/diagnostico/doctor.ts + claude-compat/commands/skills/doctor.ts | parcial |
| `https://code.claude.com/docs/en/deep-links` | Produto / Desktop | Deep links claude:// para lançar sessões a partir de URLs externas | ausente (sem handler de protocolo URI no OS) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop-ios-simulator` | Produto / Desktop | Integração do Claude Desktop com simulador iOS no macOS | N/A (app Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop-linux` | Produto / Desktop | Instalação beta do Claude Desktop em Linux | N/A (app Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop-quickstart` | Produto / Desktop | Início rápido no aplicativo Claude Desktop | N/A (app Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop-scheduled-tasks` | Produto / Desktop | Agendamento local recorrente de tarefas no Claude Code Desktop | N/A (app Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop-wsl` | Produto / Desktop | Sessões WSL no aplicativo Claude Code Desktop | N/A (app Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/desktop` | Produto / Desktop | Aplicativo Claude Desktop (aba Code, sessões locais/SSH/cloud, Cowork, Computer Use, diff/tasks panes) | apps/p2-mac (protótipo macOS experimental; fora de paridade com Claude Desktop) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/devcontainer` | Sessão & Ops / Sandbox | Referência de devcontainer com firewall de saída, persistência de credenciais/settings e política organizacional | ausente (nycode não fornece template oficial de devcontainer + firewall) | ausente |
| `https://code.claude.com/docs/en/env-vars` | Controle / Config | Referência de dezenas de env vars (`CLAUDE_CODE_*`, `BASH_*_TIMEOUT_MS`, `ENABLE_TOOL_SEARCH`, `MAX_MCP_OUTPUT_TOKENS`, `MAX_THINKING_TOKENS`, `OTEL_*`, etc.) e subprocess environment scrub | `packages/env` + `packages/coding-agent/src/extensions/env-settings/` (subconjunto de variáveis `NYCODE_*`/`CLAUDE_CODE_*`; sem scrub completo de env vars sensíveis em subprocessos) | parcial |
| `https://code.claude.com/docs/en/errors` | Referência / Troubleshooting | Catálogo de erros, retries automáticos (400/422 beta retry, 401/403 apiKeyHelper, 429/529), limites de uso e diagnósticos | packages/ai + packages/coding-agent (retries básicos; sem retry automático por remoção de beta header/campo rejeitado por gateway) | parcial |
| `https://code.claude.com/docs/en/fast-mode` | Contexto / Modelos | Fast mode (/fast, Meta+O, fastMode): saída mais rápida no mesmo modelo (ex. Opus) com tarifa mais alta / usage credits | ausente (sem parâmetro speed=fast / fast-mode no nycode) | ausente |
| `https://code.claude.com/docs/en/feature-availability` | Referência / Matriz | Matriz de disponibilidade de features por provider (API, Bedrock, Vertex/Agent Platform, Foundry) e plano | N/A (matriz de produto Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/features-overview` | Extensão / Visão Geral | Guia de escolha entre CLAUDE.md, rules, skills, subagents, hooks, MCP, plugins e mods + tabela de custo de contexto | docs/README.md + packages/coding-agent/src/extensions/ | coberto |
| `https://code.claude.com/docs/en/fullscreen` | UX / Terminal | Renderizador fullscreen (/tui), mouse (clique/hover/wheel), seleção de texto com Shift+Setas, scroll nativo, export para scrollback ([) e editor (v), painel lateral de diff | packages/tui (TUI diferencial própria; sem modo fullscreen com mouse selection/export scrollback idêntico) | parcial |
| `https://code.claude.com/docs/en/gateways` | Enterprise / Gateway | Visão geral de execução atrás de Claude apps gateway vs LLM gateways de terceiros | packages/ai/src/providers/ (baseUrl customizável, Cloudflare/Vercel AI Gateway) | parcial |
| `https://code.claude.com/docs/en/github-actions-cloud-providers` | Sessão & Ops / CI | Claude Code GitHub Action com OIDC/IAM em Bedrock, GCP Agent Platform e Microsoft Foundry | ausente (sem GitHub Action oficial nycode) | ausente |
| `https://code.claude.com/docs/en/github-actions` | Sessão & Ops / CI | anthropics/claude-code-action@v1: /install-github-app, modo interativo (@claude) e automação (prompt/cron/skills/plugins), Workload Identity Federation OIDC, filtro de atores/bots | ausente (sem GitHub Action dedicada no nycode) | ausente |
| `https://code.claude.com/docs/en/github-enterprise-server` | Enterprise / CI | Uso do Claude Code e marketplaces de plugins com GitHub Enterprise Server (GHES) | ausente (sem integração específica GHES) | ausente |
| `https://code.claude.com/docs/en/gitlab-ci-cd` | Sessão & Ops / CI | Integração Claude Code em pipelines GitLab CI/CD | ausente (sem template/integração oficial GitLab CI) | ausente |
| `https://code.claude.com/docs/en/glossary` | Referência / Glossário | Definições oficiais de termos (session, skill, mod, system-reminder, compaction, frontmatter, tool search, etc.) | docs/ | coberto |
| `https://code.claude.com/docs/en/goal` | Tools / Autonomia | /goal: Stop hook de sessão avaliado por modelo pequeno/rápido (Met / Not yet met / Impossible), check-ins ociosos exponenciais (30m->1h->2h, máx 3), limite de turnos/orçamento | packages/coding-agent/src/extensions/goal/ (evaluator-model.ts + session.ts) | coberto |
| `https://code.claude.com/docs/en/google-vertex-ai` | Providers / Enterprise | Claude Code no Google Cloud Vertex AI / Agent Platform, regiões, modelos e tool search por geração | packages/ai/src/providers/google-vertex.ts | coberto |
| `https://code.claude.com/docs/en/headless` | Sessão & Ops / Headless | claude -p (--print), --bare (sem auto-discovery/hooks/OAuth), --output-format text\|json\|stream-json, --json-schema, --permission-prompts none, espera por bg tasks (10m cap), SIGTERM (143), --forward-subagent-text, system/init & api_retry | packages/coding-agent/src/modes/print-mode.ts + json-event.ts + extensions/headless-lean/ (faltam --bare formal, --json-schema, --permission-prompts none e stream-json compatível com system/init + api_retry) | parcial |
| `https://code.claude.com/docs/en/hipaa-setup` | Enterprise / Compliance | Configuração HIPAA-ready para Claude Code local (desativa tool search, Remote Control, MCP skills, retenção de history.jsonl) | N/A (programa/contrato HIPAA Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/hooks-guide` | Controle / Hooks | Guia prático de automação com hooks (validação Bash, filtragem de saída, prompt-based hooks, if filter) | packages/coding-agent/src/extensions/hooks/ | coberto |
| `https://code.claude.com/docs/en/hooks` | Controle / Hooks | 34 eventos de ciclo de vida, 5 tipos de handler (command/http/mcp_tool/prompt/agent), exec-form args vs shell-form (bash/powershell), async/asyncRewake, onFailure, if, once, timeout, statusMessage, JSON stdout (decision, hookSpecificOutput, updatedInput, updatedToolOutput, terminalSequence, watchPaths, reloadSkills, CLAUDE_ENV_FILE) | packages/coding-agent/src/extensions/hooks/ (suporta command/http/prompt/agent/mcp_tool, args, if, once, async/asyncRewake, onFailure; subconjunto de eventos comparado aos 34 do CC, ex. sem WorktreeCreate/MessageDisplay/Elicitation/PreModelSwitch/terminalSequence) | parcial |
| `https://code.claude.com/docs/en/how-claude-code-works` | Tools / Arquitetura | Loop agêntico (gather context -> take action -> verify results), categorias de tools, checkpoints, sessões, subagents | packages/agent + packages/coding-agent/src/core/ | coberto |
| `https://code.claude.com/docs/en/interactive-mode` | UX / Terminal | Atalhos, modo ! shell (com resposta automática configurável), fila de mensagens enquanto trabalha + Ctrl+Enter sendNow + Up dequeue, vim mode completo (+ vimInsertModeRemaps), prompt suggestions, You should know side-agent mod, /btw, /recap, Ctrl+B bg, Ctrl+R busca em pastes | packages/coding-agent/src/modes/interactive/ + extensions/claude-compat/vim/ + up-dequeue + send-now (faltam prompt suggestions, You should know mod, /btw, /recap, busca Ctrl+R em pastes) | parcial |
| `https://code.claude.com/docs/en/jetbrains` | Sessão & Ops / IDE | Plugin JetBrains (IntelliJ, PyCharm, etc.), servidor MCP embutido via WebSocket local sem TLS (`ide`, getDiagnostics), diffs nativos, seleção automática, /ide, WSL2 | ausente (sem plugin JetBrains nem servidor IDE MCP) | ausente |
| `https://code.claude.com/docs/en/keybindings` | Extensão / UX | ~/.claude/keybindings.json hot-reloaded, 27 contextos (Global, Chat, Pane, Agents, Scroll, etc.), chords (ctrl+x ...), binding command:<name>, layout não-US Kitty protocol, unbind com null | packages/coding-agent/src/core/keybindings.ts + packages/tui/src/keybindings.ts (suporta rebind/schema; menos contextos e sem binding command:<name> nem contextos Pane/Agents) | parcial |
| `https://code.claude.com/docs/en/large-codebases` | Contexto / Guia | Monorepos e bases grandes: CLAUDE.md em camadas por subdiretório, .claude/rules paths, claudeMdExcludes, subagents e LSP | packages/coding-agent/src/extensions/claude-rules/ + lsp/ + subagent/ | coberto |
| `https://code.claude.com/docs/en/legal-and-compliance` | Enterprise / Compliance | Termos comerciais/consumidor, SOC 2 Type 2, ISO 27001, Trust Center | N/A (documentação legal Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/llm-gateway-connect` | Enterprise / Gateway | Conexão do Claude Code a gateways LLM (ANTHROPIC_BASE_URL, headers, auth, troubleshooting 400 context_management) | packages/ai/src/providers/ (baseUrl e headers customizados) | parcial |
| `https://code.claude.com/docs/en/llm-gateway-protocol` | Enterprise / Gateway | Contrato de protocolo para gateways: pares anthropic-beta + body (context_management, defer_loading), retry automático sem beta rejeitado, CLAUDE_CODE_DISABLE_EXPERIMENTAL_BETAS | packages/ai/src/api/anthropic-messages.ts (sem auto-retry stripping de beta headers/campos rejeitados por gateway) | parcial |
| `https://code.claude.com/docs/en/llm-gateway-rollout` | Enterprise / Gateway | Guia de rollout e manutenção de LLM gateway em organizações | N/A (guia operacional de gateway) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/llm-gateway` | Enterprise / Gateway | Visão geral de gateways de terceiros (ex. LiteLLM) com Claude Code | packages/ai/src/providers/ (suporte a endpoints compatíveis) | parcial |
| `https://code.claude.com/docs/en/managed-mcp` | Controle / MCP | managed-mcp.json exclusivo, managedMcpServers, allowedMcpServers/deniedMcpServers, allowManagedMcpServersOnly, allowAllClaudeAiMcps | packages/coding-agent/src/extensions/mcp/ (sem managed-mcp.json nem allowlist/denylist corporativo) | ausente |
| `https://code.claude.com/docs/en/managed-settings` | Controle / Settings | Entrega de managed settings: server-managed > MDM (macOS plist / Windows HKLM) > managed-settings.json + managed-settings.d/*.json > HKCU; policyHelper executável; managedSourcesBehavior first-wins\|merge; parentSettingsBehavior; fail-closed em JSON malformado | packages/coding-agent/src/extensions/hooks/ (suporte parcial a managed settings; sem MDM plist/registry, managed-settings.d, policyHelper nem managedSourcesBehavior) | parcial |
| `https://code.claude.com/docs/en/mcp-quickstart` | Extensão / MCP | Guia rápido de claude mcp add/list/get e escopos local/project/user | packages/mcp + packages/coding-agent/src/extensions/mcp/ | coberto |
| `https://code.claude.com/docs/en/mcp` | Extensão / MCP | Transportes http/sse/stdio/ws, escopos local/project/user, OAuth 2.0/PKCE/CIMD/headersHelper, `claude mcp serve` (+ `backgroundOutputPath`), MCP Tasks (rev 2026-07-28, async cross-restart), Elicitation form/url, Resources (`@server:uri`), Prompts (`/server:prompt`), Skills over MCP (v2.1.331+), Tool Search (`ENABLE_TOOL_SEARCH`, `alwaysLoad`, 4k/16k caps), `MAX_MCP_OUTPUT_TOKENS` (25k) / 50k chars / `_meta` `anthropic/maxResultSizeChars` (500k) / `requiresUserInteraction` / `idempotentHint` retry, flatten `anyOf`/`oneOf`/`allOf` | `packages/mcp` + `packages/coding-agent/src/extensions/mcp/` + `tool-search/` (cobre stdio/http/sse, OAuth, tools/resources/prompts e tool search; faltam MCP Tasks rev 2026-07-28, Skills over MCP, Elicitation URL/form completa, `claude mcp serve`, `_meta` `maxResultSizeChars`/`requiresUserInteraction` e retry `idempotentHint`) | parcial |
| `https://code.claude.com/docs/en/memory` | Contexto / Memória | Hierarquia CLAUDE.md (Managed -> User -> Project -> Local + subdirs lazy com caps 40k/150k/200k), @imports até 4 níveis, .claude/rules/ com globs paths:, claudeMdExcludes, AGENTS.md nativo (plugin builtin), auto memory (~/.claude/projects/<p>/memory/MEMORY.md 200 linhas/25KB + topic files tipados user/feedback/project/reference) | packages/coding-agent/src/core/resource-loader.ts + extensions/claude-rules/ + context-imports/ + memory/ (cobre AGENTS.md/CLAUDE.md, @imports, rules com paths e store de auto-memory; faltam managed inline claudeMd, aprovação de @import externo e caps/avisos idênticos de escrita) | parcial |
| `https://code.claude.com/docs/en/microsoft-foundry` | Providers / Enterprise | Claude Code no Microsoft Foundry (Azure RBAC, 1M context, limitações de tool search em Azure-hosted) | packages/ai/src/providers/azure-openai-responses.ts (Azure OpenAI; sem suporte dedicado Anthropic-on-Microsoft-Foundry) | ausente |
| `https://code.claude.com/docs/en/mobile` | Produto / Mobile | Claude Code nos apps móveis iOS/Android (sessões cloud e Remote Control) | N/A (app móvel Claude) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/model-config` | Contexto / Modelos | Aliases e famílias (Opus/Sonnet/Haiku/Fable), availableModels/deniedModels/modelPicker, esforços low/medium/high/xhigh/max, ultrathink keyword, adaptive reasoning vs MAX_THINKING_TOKENS, 1M context, autoCompactWindow, maxEffortLevel, fallbackModel | packages/ai + packages/coding-agent/src/extensions/thinking/ + effort-sandwich/ + travar-modelos/ (cobre modelos, thinking/effort e trava de modelos; faltam autoCompactWindow gerenciado, ultrathink keyword e modelPicker enterprise) | parcial |
| `https://code.claude.com/docs/en/monitoring-usage` | Sessão & Ops / Telemetria | OpenTelemetry completo: 8 métricas (session, lines_of_code, pull_request, commit, cost, token, code_edit_tool.decision, active_time), 28 eventos de log (incl. api_request_body/response_body, safety_event, retention_sweep, managed_settings_resolved, hook_*, subagent_completed), Traces beta com W3C TRACEPARENT, mTLS, otelHeadersHelper, lock gerenciado de destino OTLP | packages/coding-agent/src/extensions/diagnostico/observabilidade/ (exportador OTLP + OTEL_LOG_RAW_API_BODIES; faltam traces W3C, mTLS, otelHeadersHelper, 28 eventos de auditoria e lock gerenciado) | parcial |
| `https://code.claude.com/docs/en/network-config` | Enterprise / Rede | Proxy corporativo HTTP/HTTPS/NO_PROXY, CA customizada (NODE_EXTRA_CA_CERTS), mTLS (CLAUDE_CODE_CLIENT_CERT/KEY) | Node.js proxy/CA nativo (sem configuração dedicada de mTLS CLAUDE_CODE_CLIENT_CERT) | parcial |
| `https://code.claude.com/docs/en/output-styles` | Extensão / Contexto | 5 estilos embutidos (Default, Proactive, Concise, Explanatory, Learning), custom .md em .claude/output-styles/ com keep-coding-instructions e force-for-plugin, troca mid-session sem quebrar prompt cache | packages/coding-agent/src/extensions/output-styles/ | coberto |
| `https://code.claude.com/docs/en/overview` | Visão Geral | Introdução geral ao Claude Code em terminal, IDE, desktop, web e mobile | README.md + docs/PRD.md | coberto |
| `https://code.claude.com/docs/en/permission-modes` | Controle / Permissões | 6 modos (default/manual, acceptEdits, plan, auto [padrão interativo v2.1.283+], dontAsk, bypassPermissions), protected paths, ações que nenhum modo auto-aprova, ciclo Shift+Tab, disableBypassPermissionsMode, useAutoModeDuringPlan | packages/coding-agent/src/core/permissions/ + extensions/claude-compat/permissions/ (cobre default, acceptEdits, plan e bypass; ausentes auto com classificador e dontAsk dedicado) | parcial |
| `https://code.claude.com/docs/en/permissions` | Controle / Permissões | Sintaxe Tool / Tool(specifier) / Tool(param:value), precedência estrita deny -> ask -> allow, globs gitignore (//, ~/, /, ./), análise de comandos compostos Bash/PowerShell AST e wrapper stripping, read-only commands, working directories, workspace trust, interação com sandboxing/hooks/mods | packages/coding-agent/src/core/permissions/ (motor de regras nativo; sem interação com OS sandbox, sem PowerShell AST parser nem precedência com mods) | parcial |
| `https://code.claude.com/docs/en/platforms` | Visão Geral / Superfícies | Mapa de superfícies (CLI, VS Code, JetBrains, Desktop, Web, Mobile, GitHub Actions, GitLab, Slack, Remote Control) | N/A (mapa de superfícies do ecossistema Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/plugin-evals` | Extensão / Evals | claude plugin eval: suítes de avaliação declarativas dentro de plugins (evals/) para testar skills / agentes / hooks | packages/evals + bench/ (harness de evals próprio do nycode, não empacotado em plugins) | parcial |
| `https://code.claude.com/docs/en/plugins/anthropic-marketplaces` | Extensão / Plugins | Marketplaces oficiais Anthropic (claude-plugins-official, claude-code-plugins) vs comunidade vs terceiros | N/A (catálogos hospedados pela Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/plugins/cli-hints` | Extensão / Plugins | Protocolo para CLIs externas emitirem hints sugerindo instalação de plugins do Claude Code | ausente (sem descoberta de hints de plugin emitidos por CLIs) | ausente |
| `https://code.claude.com/docs/en/plugins/cli-reference` | Extensão / Plugins | Comandos claude plugin (install/uninstall/enable/disable/update/validate/list/init/tag/eval), marketplace, /plugin e /reload-plugins | packages/coding-agent/src/package-manager-cli.ts + extensions/claude-compat/commands/settings/plugin.ts (gerenciador próprio de pacotes nycode; sem CLI compatível com marketplaces .claude-plugin) | parcial |
| `https://code.claude.com/docs/en/plugins/code-intelligence` | Tools / Extensão | Plugins oficiais de LSP (TypeScript, Python, Go, Rust, etc.), diagnóstico automático pós-edição e diálogo de recomendação | packages/coding-agent/src/extensions/lsp/ (suporte LSP embutido; sem plugins LSP via marketplace) | parcial |
| `https://code.claude.com/docs/en/plugins/components` | Extensão / Plugins | Componentes empacotáveis: skills, commands, agents, hooks, mods, mcpServers (.mcpb/.dxt), lspServers, outputStyles, workflows, themes, monitors, channels, userConfig e ${CLAUDE_PLUGIN_ROOT}/${CLAUDE_PLUGIN_DATA} | packages/coding-agent/src/core/extensions/ (sistema de extensões/packages nycode; não implementa o formato completo .claude-plugin com userConfig/monitors/channels/mods) | parcial |
| `https://code.claude.com/docs/en/plugins/create-marketplace` | Extensão / Plugins | Criação de catálogo .claude-plugin/marketplace.json e tipos de fonte (git, github, url, npm, directory, command) | ausente (sem sistema de marketplaces de plugins) | ausente |
| `https://code.claude.com/docs/en/plugins/create` | Extensão / Plugins | Autoria de plugins, desenvolvimento local com --plugin-dir e validação | packages/coding-agent/src/core/extensions/ (autoria de extensões nycode via -e / packages) | parcial |
| `https://code.claude.com/docs/en/plugins/dependencies` | Extensão / Plugins | Resolução de dependências entre plugins e restrições de versão | ausente (sem grafo de dependências entre plugins .claude-plugin) | ausente |
| `https://code.claude.com/docs/en/plugins/host-marketplace` | Enterprise / Plugins | Hospedagem de marketplaces privados, distribuição via managed settings e controle de acesso | ausente (sem marketplaces corporativos) | ausente |
| `https://code.claude.com/docs/en/plugins/install` | Extensão / Plugins | Instalação e escopos (user, project, local) via /plugin, CLI, Desktop e VS Code; auto-updates | packages/coding-agent/src/package-manager-cli.ts (instalação npm/git de pacotes nycode; sem escopos/UX /plugin completos) | parcial |
| `https://code.claude.com/docs/en/plugins/loading` | Extensão / Plugins | Ciclo de carregamento (settings -> ~/.claude/plugins cache/in-place/synced -> sessão), auto-install de deps Node.js, limpeza de versões órfãs e .trash/ | packages/coding-agent/src/core/resource-loader.ts (carregamento de extensões nycode; sem cache/sync de plugins CC) | parcial |
| `https://code.claude.com/docs/en/plugins/manifest-reference` | Extensão / Plugins | Esquema completo de .claude-plugin/plugin.json (name, engines, dependencies, network, userConfig com sensitive keychain/options, channels, skills, commands, agents, hooks, mcpServers, lspServers, outputStyles, workflows, experimental.themes/monitors/evals) | ausente (nycode usa package.json / manifests próprios de extensão, não plugin.json) | ausente |
| `https://code.claude.com/docs/en/plugins/marketplace-reference` | Extensão / Plugins | Esquema de marketplace.json, plugin entries e fontes (incluindo command plugin source) | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/measure` | Extensão / Ops | Medição de custo de contexto e uso de plugins (/plugin Context cost, Not used recently, métricas OTel por plugin) | ausente (sem medição de custo/uso por plugin) | ausente |
| `https://code.claude.com/docs/en/plugins/mods/admin` | Controle / Mods | Governança corporativa de mods: guarda embutido cc-plugin-sec-default@builtin (allowManagedModsOnly, allowModsToOverrideDenyRules), prependPlugins/appendPlugins, disableSideloadFlags, auditoria estática claude plugin validate (hooks:/calls:), policy mods | ausente (nycode não tem runtime de mods nem policy guard) | ausente |
| `https://code.claude.com/docs/en/plugins/mods/api` | Extensão / Mods | API $ de mods: $.command, $.tool, $.model.complete/classify, $.fs, $.process, $.http, $.mcp, $.session.send, $.store, $.state, $.clock, $.wasm, $.audio | packages/coding-agent/src/core/extensions/types.ts (ExtensionAPI TS de nycode; não é runtime de mods com middleware chain / $ API / wasm / audio) | parcial |
| `https://code.claude.com/docs/en/plugins/mods/create` | Extensão / Mods | Criação de mods JS/TS, inclusive pedir ao Claude para escrever e carregar um dev-mod durante a sessão (~/.claude/dev-mods/) | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/mods/events` | Extensão / Mods | Middleware assíncrono on(event, matcher, ($, e, next) => ...), ordem de execução entre mods e settings hooks, tratamento de falhas | packages/coding-agent/src/core/extensions/ (event listeners; sem cadeia middleware next() interceptando eventos internos e chamadas $) | parcial |
| `https://code.claude.com/docs/en/plugins/mods/gallery` | Extensão / Mods | Galeria de elementos declarativos de UI para mods (Box, Text, Button, Link, Code, Markdown, Input, Select, Svg, Shader, Client, Raster, Image) | ausente (extensões nycode usam componentes TUI imperativos, não árvore declarativa multi-superfície Terminal/Desktop/VS Code) | ausente |
| `https://code.claude.com/docs/en/plugins/mods/interface` | Extensão / Mods | Renderização de UI por mods em 20+ render sites (Pane, AbovePrompt, BesidePrompt, ToolUse, Spinner, etc.) com foco/atalhos e suporte cross-surface | packages/coding-agent/src/modes/interactive/mode/extension-chrome.ts (slots TUI limitados no nycode; sem render sites declarativos nem suporte Desktop/VS Code) | parcial |
| `https://code.claude.com/docs/en/plugins/mods/overview` | Extensão / Mods | Visão geral de mods (hooks JS in-process), mods embutidos (cc-plugin-agents-md, cc-plugin-diff, sec-default, You should know), --safe-mode | ausente (conceito arquitetural de mods não existe no nycode) | ausente |
| `https://code.claude.com/docs/en/plugins/mods/reference` | Extensão / Mods | Referência técnica de mods: register(on, options), catálogo completo de eventos (tool.*, prompt.*, turn.*, session.*, agent.*, ui.*, classic.*, telemetry.log), métodos $ e elementos UI | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/mods/test` | Extensão / Mods | Harness de testes unitários para mods (timers, desenhos UI, policy mods) | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/mods/troubleshoot` | Extensão / Mods | Troubleshooting de mods, mensagens de recusa do built-in guard e debug logs | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/org` | Enterprise / Plugins | Gestão organizacional de plugins: strictKnownMarketplaces, blockedMarketplaces, extraKnownMarketplaces, enabledPlugins forçados, políticas de update e seeding em CI/containers | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/overview` | Extensão / Plugins | Visão geral de plugins (empacotamento unificado de skills / agents / hooks/mods/MCP) e marketplaces | packages/coding-agent/src/package-manager-cli.ts (nycode packages; ecossistema próprio distinto) | parcial |
| `https://code.claude.com/docs/en/plugins/publish` | Extensão / Plugins | Publicação de plugins em marketplaces próprios ou no Anthropic Directory | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/relevance` | Enterprise / Plugins | Metadados de relevância em marketplaces para recomendar plugins automaticamente por repo/stack | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/security` | Controle / Plugins | Segurança e confiança em plugins, tiers de marketplace, revisão pré-instalação e avisos/recusas | ausente | ausente |
| `https://code.claude.com/docs/en/plugins/troubleshooting` | Extensão / Plugins | Troubleshooting de instalação, validação e carregamento de plugins | ausente | ausente |
| `https://code.claude.com/docs/en/pr-steward-pull-requests` | Produto Cloud / PR Steward | Operação do PR Steward em PRs (watch de CI, auto-fix, comentários, start/stop) | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/pr-steward-security` | Produto Cloud / PR Steward | Identidade, permissões e limites de aprovação/merge do PR Steward | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/pr-steward-setup` | Produto Cloud / PR Steward | Setup e rollout do PR Steward em repositórios | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/pr-steward-troubleshooting` | Produto Cloud / PR Steward | Troubleshooting de PR Steward e auto-fix | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/pr-steward` | Produto Cloud / PR Steward | Visão geral do PR Steward (agente cloud que monitora e corrige PRs até merge) | N/A (produto cloud GitHub Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/prompt-caching` | Contexto / Prompt Caching | Camadas ordenadas tools -> system -> project context -> conversation; fronteira estático/dinâmico (SYSTEM_PROMPT_DYNAMIC_BOUNDARY, --exclude-dynamic-system-prompt-sections); system prompt snapshot em --resume; TTLs 5m/1h (promptCacheTtl, subagentPromptCacheTtl); ações que preservam vs invalidam cache; advisor após breakpoint; diagnóstico /usage e statusline | packages/coding-agent/src/extensions/prefix-cache-1h/ + packages/ai/src/api/anthropic-messages.ts (cache_control + ttl 1h; faltam SYSTEM_PROMPT_DYNAMIC_BOUNDARY, snapshot recording em resume, subagentPromptCacheTtl separado e diagnóstico de causa de cache miss) | parcial |
| `https://code.claude.com/docs/en/prompt-library` | Referência / Guia | Biblioteca de prompts recomendados para tarefas comuns no Claude Code | N/A (material de referência genérico) | coberto |
| `https://code.claude.com/docs/en/quickstart` | Visão Geral / Instalação | Instalação e primeiros passos do Claude Code CLI | README.md | coberto |
| `https://code.claude.com/docs/en/remote-control` | Sessão & Ops / Remoto | Remote Control (claude remote-control / rc, --remote-control, /remote-control): controla sessão local a partir de claude.ai/code e mobile via HTTPS outbound, QR code, modo servidor multi-sessão (--spawn worktree, --capacity 32), fork pelo navegador, Trusted Devices biométrico/passkey | apps/p2 + apps/p3 (Nycode Roam / p2 self-hosted via Chord; sem bridge claude.ai/mobile nem Trusted Devices passkey) | parcial |
| `https://code.claude.com/docs/en/routines` | Sessão & Ops / Cloud | Cloud Scheduled Tasks (antigo Routines, /schedule, RemoteTrigger): gatilhos Schedule/cron, API POST /fire (payload isolado em <routine-fire-payload>) e eventos GitHub em VMs cloud | ausente (serviço de execução cloud Anthropic; nycode não tem scheduler cloud nem endpoint /fire) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/sandbox-environments` | Controle / Sandbox | Comparação de abordagens de isolamento: Sandboxed Bash tool, @anthropic-ai/sandbox-runtime, devcontainers, VMs | ausente (sem runtime de sandboxing OS integrado no nycode) | ausente |
| `https://code.claude.com/docs/en/sandboxing` | Controle / Sandbox | Sandboxed Bash tool (@anthropic-ai/sandbox-runtime): Seatbelt (macOS) / bubblewrap+socat+seccomp (Linux/WSL2), auto-allow vs regular, modo estrito (allowUnsandboxedCommands: false, failIfUnavailable), excludedCommands, filesystem allowWrite/denyWrite/denyRead/allowRead, proxy de rede (allowedDomains/deniedDomains/Unix sockets/tlsTerminate) e sandbox.credentials (deny ou mask com sentinela + injeção TLS + JWT masking + re-assinatura AWS SigV4) | ausente (nycode não possui sandboxing OS bubblewrap/Seatbelt nem proxy de rede/mascaramento de credenciais) | ausente |
| `https://code.claude.com/docs/en/scheduled-tasks` | Tools / Autonomia | Tarefas agendadas na sessão: /loop, CronCreate/CronList/CronDelete (50 tarefas, expira em 30d), ScheduleWakeup self-paced (1m-1h), .claude/loop.md (25KB), jitter cache-aware (*/5 roda a cada 4m45s antes do TTL de 5m expirar) | packages/coding-agent/src/extensions/claude-compat/commands/agents/loop.ts (comando /loop compat; faltam tools CronCreate/CronList/CronDelete/ScheduleWakeup, .claude/loop.md e jitter cache-aware) | parcial |
| `https://code.claude.com/docs/en/security-guidance` | Controle / Segurança | Plugin oficial security-guidance: revisa e corrige vulnerabilidades introduzidas durante a sessão com regras customizáveis | ausente (sem plugin de revisão contínua de segurança integrado) | ausente |
| `https://code.claude.com/docs/en/security` | Controle / Segurança | Arquitetura de segurança, defesa contra prompt injection (WebFetch resumido por modelo separado, detecção de command injection, fail-closed, workspace trust, aviso WebDAV Windows), segurança MCP/IDE/Cloud/Remote Control | packages/coding-agent/src/core/permissions/ + modes/interactive/components/trust-selector.ts (faltam sandbox OS, WebFetch via modelo isolado e detecção de command injection equivalente) | parcial |
| `https://code.claude.com/docs/en/self-hosted-environments-configuration` | Enterprise / Self-Hosted | Wrapper scripts, lifecycle hooks, runners on-demand e roteamento Bedrock/GCP em self-hosted environments | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments-deploy` | Enterprise / Self-Hosted | Hardening, requisitos de rede, git e build de imagem de runner self-hosted | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments-identity` | Enterprise / Self-Hosted | Token de identidade de sessão, verificação de claims e credenciais derivadas em runners self-hosted | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments-quickstart` | Enterprise / Self-Hosted | Quickstart de ambiente e runner self-hosted | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments-reference` | Enterprise / Self-Hosted | Flags de CLI do runner e orquestrador self-hosted, env vars e telemetria | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments-testing` | Enterprise / Self-Hosted | Testes end-to-end de runners self-hosted com capture hook | N/A (runner self-hosted para cloud sessions Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/self-hosted-environments` | Enterprise / Self-Hosted | Visão geral de self-hosted environments para executar sessões cloud do claude.ai em infra própria | N/A (produto enterprise cloud Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/server-managed-settings` | Controle / Settings | Server-managed settings via claude.ai admin console (polling horário, cache local 24h, fail-closed forceRemoteSettingsRefresh, configs por grupo SCIM/Enterprise, diálogos de aprovação para hooks/env/rede) | ausente (sem painel remoto de configurações gerenciadas) | ausente |
| `https://code.claude.com/docs/en/sessions` | Sessão & Ops | JSONL em ~/.claude/projects/<project>/<id>.jsonl, --continue, --resume (por ID, nome ou caminho .jsonl), --from-pr, --fork-session, /branch, /rename + título gerado por modelo pequeno, session picker (Ctrl+W worktrees, Ctrl+A todos projetos, Ctrl+B branch, Space preview), diálogo de custo ao retomar sessão antiga, /export, CLAUDE_CODE_PROJECT_DIR_NAME | packages/coding-agent/src/core/session-manager.ts + cli/session-picker.ts + extensions/session-title/ + claude-compat/commands/session/branch.ts (faltam --from-pr, diálogo de estimativa de custo de re-cache no resume, filtro Ctrl+W/Ctrl+B e retomada automática de background session via attach) | parcial |
| `https://code.claude.com/docs/en/settings-example` | Controle / Settings | Exemplos completos de settings.json pessoal, compartilhado de projeto e managed-settings.json corporativo | packages/coding-agent/src/core/settings-manager.ts | parcial |
| `https://code.claude.com/docs/en/settings-reference` | Controle / Settings | Referência exaustiva de todas as chaves settings.json (modelo, permissões, sandbox, hooks, plugins, mods, idleCompaction, promptCacheTtl, modelPricing, statusLine, attribution, cleanupPeriodDays, etc.) e global ~/.claude.json | packages/coding-agent/src/core/settings-manager.ts + extensions/settings-flags/ (cobre núcleo de settings nycode; dezenas de chaves enterprise/sandbox/cache/mods do CC ausentes) | parcial |
| `https://code.claude.com/docs/en/settings` | Controle / Settings | Hierarquia de 5 camadas (Managed > CLI --settings > project local > project shared > user), merge de listas, exceções onde escopo menor mais restritivo vence, hot-reload em sessão ativa | packages/coding-agent/src/core/settings-manager.ts + extensions/settings-flags/ (camadas projeto/user/CLI existem; sem camada Managed completa nem matriz de exceções restritivas) | parcial |
| `https://code.claude.com/docs/en/setup` | Instalação / Ops | Requisitos de sistema, instalador nativo, canais de release, auto-updater, verificação e autenticação | README.md + package.json (instalação npm/binário) | coberto |
| `https://code.claude.com/docs/en/share-sessions` | Produto Cloud / Sessão | Compartilhamento de links públicos/org de sessões cloud ou Remote Control | N/A (hospedagem de sessões em claude.ai) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/ship-command-troubleshooting` | Produto / Ship CLI | Troubleshooting dos comandos /ship e /steward | ausente (sem comandos bundled /ship e /steward) | ausente |
| `https://code.claude.com/docs/en/ship-command` | Tools / Autonomia | Comandos bundled /ship e /steward: prepara PR, abre/atualiza e monitora CI + reviews em watch loop | ausente (sem comandos bundled /ship e /steward) | ausente |
| `https://code.claude.com/docs/en/skills` | Extensão / Skills | Agent Skills (SKILL.md) unificando .claude/commands/; 20 campos de frontmatter (description/when_to_use cap 1536 chars, arguments, allowed-tools por turno, disallowed-tools, model, effort, context: fork, agent, background, hooks, paths, shell, disable-model-invocation, user-invocable), substituições $ARGUMENTS/$N/$name/${CLAUDE_SKILL_DIR}, pré-processamento shell !`cmd` e ```! (+ PreSkillShellCommand), empilhamento de até 6 skills, skills sincronizadas claude.ai e Skills over MCP | packages/coding-agent/src/core/skills.ts + extensions/skills-compat/ (cobre SKILL.md, frontmatter principal e compat de comandos; faltam !`cmd` preprocessing + PreSkillShellCommand, empilhamento de 6 skills, allowed-tools por turno completo, paths lazy em skill e Skills over MCP) | parcial |
| `https://code.claude.com/docs/en/slack` | Produto Cloud / Slack | Integração Claude Code no Slack | N/A (integração cloud Slack Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/statusline` | Extensão / UX | Status line via comando externo recebendo JSON completo em stdin (model, workspace/worktree/repo, cost, context_window, exceeds_200k_tokens, prompt_cache incl. last_miss_cause, fast_mode, effort, thinking, rate_limits, session_id/name, prompt_id, transcript_path, output_style, vim, agent, pr), debounce 300ms, refreshInterval, links OSC 8 | packages/coding-agent/src/extensions/status-line/ + footer/ (status line suportada; contrato JSON stdin mais enxuto, sem prompt_cache.last_miss_cause, rate_limits, pr, fast_mode) | parcial |
| `https://code.claude.com/docs/en/sub-agents` | Tools / Subagents | 7 subagents embutidos (Explore, Plan, general-purpose, claude, statusline-setup, claude-code-guide, web-fetch); custom .md com 19 campos (tools, disallowedTools, model, permissionMode, maxTurns, autoCompactWindow, skills, mcpServers, hooks, memory user/project/local, background, effort, isolation: worktree, omitClaudeMd, initialPrompt, experimental.cacheTtl); aninhamento até 3 níveis; limite 20 concorrentes; varredura anti-injeção de saída + SubagentHandback em auto mode; conversation forks (/subtask) | packages/coding-agent/src/extensions/subagent/ (cobre subagents customizados, isolamento worktree, background e times; faltam memory isolada por subagent, autoCompactWindow por subagent, varredura anti-injeção/SubagentHandback, cacheTtl por subagent e conversation forks /subtask) | parcial |
| `https://code.claude.com/docs/en/terminal-config` | UX / Terminal | Multiline (Shift+Enter/Option+Enter/Ctrl+J), Option-as-Meta macOS, notificações OSC, status de terminal, temas customizados ~/.claude/themes/*.json hot-reloaded, marcação de paste grande (<pasted_content>) | packages/coding-agent/src/extensions/claude-compat/lifecycle/terminal-setup.ts + modes/interactive/theme/ (cobre setup terminal e temas; sem marcação <pasted_content>) | parcial |
| `https://code.claude.com/docs/en/third-party-integrations` | Providers / Enterprise | Comparação de opções de implantação enterprise (Claude API, Bedrock, GCP, Foundry, Gateways, Proxies) | packages/ai/src/providers/ | coberto |
| `https://code.claude.com/docs/en/tools-reference` | Tools / Referência | Catálogo oficial de 54 entradas (53 ativas + TaskOutput removida v2.1.277): Read (25k/256KB ou allow_large dinâmico, PDF pdftoppm), Write/Edit (UTF-8 guard, Perforce), Bash (30k-128k inline, spill 64MiB, kill 5GB, benign exit-1, auto-bg timeout, cgroup memory cap), PowerShell, Glob/Grep (ausentes por padrão Unix usando bfs/ugrep embutidos no Bash), WebFetch (modelo isolado), WebSearch, Task*/TodoWrite (omitidas por padrão pós-Opus 4.7), Agent, SubagentHandback, Monitor (shell+WebSocket), Cron*/ScheduleWakeup, Enter/ExitWorktree, LSP, REPL, Workflow, ListAgents/SendMessage, AskUserQuestion, Enter/ExitPlanMode, NotebookEdit, Skill, ToolSearch/WaitForMcpServers, Artifact, ReportFindings, SendUserFile, PushNotification, RemoteTrigger, etc. | packages/coding-agent/src/core/tools/ + extensions/ (cobre read/write/edit/bash/powershell/grep/find/ls, subagent, run, web_fetch/search, monitor, plan-mode, skill, mcp, codemode, todo, tool_search, question, lsp; faltam bfs/ugrep embutidos, cgroup memory limit, Read allow_large dinâmico, NotebookEdit, Enter/ExitWorktree como tools, Monitor WebSocket, Workflow, Cron*/ScheduleWakeup, ListAgents/SendMessage cross-session, SubagentHandback, ReportFindings) | parcial |
| `https://code.claude.com/docs/en/troubleshoot-install` | Instalação / Ops | Diagnóstico de instalação, PATH, login e claude doctor | packages/coding-agent/src/extensions/diagnostico/doctor.ts | parcial |
| `https://code.claude.com/docs/en/troubleshooting` | Sessão & Ops / Debug | Performance, memória (/heapdump), travamentos e coleta de logs | packages/coding-agent/src/extensions/claude-compat/commands/session/heapdump.ts + diagnostico/ | parcial |
| `https://code.claude.com/docs/en/ultrareview` | Produto Cloud / Review | Ultrareview (/ultrareview): revisão profunda assíncrona empacotando repo em nuvem Anthropic com cobrança dedicada | N/A (serviço cloud de revisão Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/voice-dictation` | UX / Voz | Ditado por voz nativo no CLI (/voice, segurar ou tocar Space para ditar prompts) | apps/p2 (experimento voice-server no p2; ausente no CLI interativo principal) | ausente |
| `https://code.claude.com/docs/en/vs-code` | Sessão & Ops / IDE | Extensão oficial VS Code/Cursor: painel gráfico, diffs aceitos/rejeitados por mudança, revisão de plano com comentários inline, @-menções e @terminal:name, LaTeX math, Focus view, Agent map em árvore, relógio regressivo de prompt cache, /btw em painel lateral, Bookmarks, auto-archive 14d, servidor IDE MCP | ausente (nycode não possui extensão VS Code) | ausente |
| `https://code.claude.com/docs/en/web-quickstart` | Produto Cloud / Web | Quickstart de sessões Claude Code na web em claude.ai/code | N/A (produto web Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://code.claude.com/docs/en/workflows` | Tools / Orquestração | Dynamic Workflows (tool Workflow, .claude/workflows/*.js): orquestração JS com agent(), pipeline(), parallel(), phase(), log(), args; até 1.000 agentes/run e 256 concorrentes; replay determinístico; stagger de prompt-cache (5000ms); restart automático de stall (5x) e pausa/retomada em usage limit; /effort ultracode e /deep-research | ausente (nycode tem subagents/team/codemode, mas não possui runtime Workflow determinístico com replay, fan-out stagger de prompt cache e auto-resume de stalls) | ausente |
| `https://code.claude.com/docs/en/worktrees` | Tools / Sessão | Worktrees git paralelos: claude --worktree (-w), tools EnterWorktree/ExitWorktree, isolation: worktree em subagents, .worktreeinclude para copiar gitignored (.env), 4 checagens de isolamento (git-redirect/command-shape), hooks WorktreeCreate/WorktreeRemove, limpeza automática de órfãos | packages/coding-agent/src/extensions/subagent/core/worktree.ts (isolamento de worktree em subagents; faltam flag --worktree no CLI principal, tools Enter/ExitWorktree, .worktreeinclude e hooks WorktreeCreate/Remove) | parcial |
| `https://code.claude.com/docs/en/zero-data-retention` | Enterprise / Compliance | Zero Data Retention (ZDR): escopo e lista de features desabilitadas sob ZDR (Remote Control, MCP skills, analytics de contribuição, etc.) | N/A (contrato ZDR Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://platform.claude.com/claude-code` | Sessão & Ops / Analytics | Console dashboard platform.claude.com/claude-code (métricas de uso, gasto, linhas aceitas por usuário API) | N/A (portal Console Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://platform.claude.com/claude-code/settings` | Controle / Settings | Portal Console platform.claude.com/claude-code/settings para gestão de Managed Settings | N/A (portal Console Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://platform.claude.com/docs/en/api/claude-code/routines-fire` | Sessão & Ops / Cloud | Referência REST POST /v1/claude_code/routines/{id}/fire (beta experimental-cc-routine-2026-04-01), Bearer token por rotina, campo text encapsulado como dado não confiável | N/A (API cloud de rotinas claude.ai) | fora de escopo (produto/cloud Anthropic) |
| `https://platform.claude.com/docs/en/manage-claude/claude-code-analytics-api` | Sessão & Ops / Analytics | REST API de Analytics do Claude Code (Admin API key, métricas diárias por usuário, paginação) | N/A (API administrativa Anthropic) | fora de escopo (produto/cloud Anthropic) |
| `https://platform.claude.com/docs/en/build-with-claude/compaction-background` | Contexto / Platform API | Compactação server-side em background (compact-2026-09-04): gera resumo em paralelo enquanto o trabalho continua e troca o histórico preservando thinking | ausente (packages/coding-agent/src/core/compaction/ faz compactação client-side síncrona; sem suporte a API server-side compact-2026-09-04) | ausente |
| `https://platform.claude.com/docs/en/build-with-claude/compaction-keep-recent-turns` | Contexto / Platform API | Compactação server-side mantendo turnos recentes intactos após o bloco de resumo e preservando assinaturas de thinking | ausente (sem integração de compaction server-side na Messages API) | ausente |
| `https://platform.claude.com/docs/en/build-with-claude/compaction-on-demand` | Contexto / Platform API | Compactação server-side on-demand (compact-2026-09-04): chamada explícita retornando bloco compaction reutilizável no loop | ausente (sem uso de blocos compaction server-side) | ausente |
| `https://platform.claude.com/docs/en/build-with-claude/compaction-thinking-blocks` | Contexto / Platform API | Regras de preservação de thinking blocks através de compactação (assinaturas criptográficas, troca de system prompt/tools) | ausente (nycode compacta no cliente descartando thinking antigo) | ausente |
| `https://platform.claude.com/docs/en/build-with-claude/compaction-threshold` | Contexto / Platform API | Compactação server-side por limiar (compact-2026-01-12, edit compact_20260112 em context_management.edits, trigger padrão 150k tokens) | ausente (packages/ai/src/api/anthropic-messages.ts não envia context_management.edits compact_20260112) | ausente |
| `https://platform.claude.com/docs/en/build-with-claude/compaction` | Contexto / Platform API | Visão geral da API de Compaction server-side Anthropic (threshold vs on-demand, background, keep-recent-turns) | packages/coding-agent/src/core/compaction/ (implementação client-side própria; sem API server-side) | parcial |
| `https://platform.claude.com/docs/en/build-with-claude/context-editing` | Contexto / Platform API | Context Editing server-side (beta context-management-2025-06-27): estratégias clear_tool_uses_20250919 e clear_thinking_20251015 com triggers, keep, exclude_tools e clear_at_least | ausente (packages/ai/src/api/anthropic-messages.ts não envia context_management clear_tool_uses/clear_thinking) | ausente |
| `https://platform.claude.com/docs/en/agents-and-tools/tool-use/memory-tool` | Contexto / Platform API | API Memory Tool client-side (memory_20250818: view/create/str_replace/insert/delete/rename em diretório de memória isolado) | packages/coding-agent/src/extensions/memory/ (memória via Read/Write/Edit locais, não usa o tool schema memory_20250818 da API) | parcial |
| `https://platform.claude.com/docs/en/build-with-claude/prompt-caching` | Contexto / Platform API | Prompt caching da Claude API: breakpoints cache_control ephemeral (5m/1h), automatic caching top-level, tabela de preços (0.1x read, 1.25x 5m write, 2x 1h write), limites mínimos de tokens | packages/ai/src/api/anthropic-messages.ts + extensions/prefix-cache-1h/ (envia cache_control + ttl 1h) | coberto |
| `https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-search-tool` | Contexto / Platform API | Tool Search Tool API (tool_search_tool_regex_20251119 / bm25_20251119), defer_loading: true em tools e retorno de blocos tool_reference | packages/ai/src/api/anthropic-messages.ts + packages/coding-agent/src/extensions/tool-search/ (suporta defer_loading e tool_search) | coberto |
| `https://platform.claude.com/docs/en/agents-and-tools/tool-use/tool-use-with-prompt-caching` | Contexto / Platform API | Interação entre tool use e prompt caching: cache_control em tool definitions, defer_loading preservando prefixo e strict grammar cache, auto-breakpoint 5m em server tool results | packages/ai/src/api/anthropic-messages.ts (cache_control + defer_loading) | coberto |
| `https://code.claude.com/docs/{de,es,fr,id,it,ja,ko,pt,ru,zh-CN,zh-TW}/* (2409 URLs)` | Reconciliação sitemap (code.claude.com) | 11 idiomas x 219 páginas (todas as en/ exceto changelog); reconciliação exata: 220 canônicas en/ + 2409 espelhos = 2629 URLs em code-sitemap.xml (+ 1 extra claude-tag.md de code-llms.txt) | N/A (espelhos traduzidos do canônico en/) | fora de escopo (espelho traduzido do canônico en/) |
| `https://platform.claude.com/docs/{de,es,fr,id,it,ja,ko,pt,ru,zh-CN,zh-TW}/*claude-code* (22 URLs)` | Reconciliação sitemap (platform.claude.com) | 11 idiomas x 2 páginas docs (routines-fire, claude-code-analytics-api); reconciliação exata: 4 canônicas en/ + 22 espelhos = 26 URLs claude-code em platform-sitemap.xml | N/A (espelhos traduzidos do canônico en/) | fora de escopo (espelho traduzido do canônico en/) |

## 6. Superfície CLI `claude 2.1.332 --help` (`66` flags raiz + `16` SDK + `18` subcomandos)

Capturas analisadas em `scratch/cli-help/`: **20 arquivos** (`version.txt`, `root.txt` + 18 subcomandos).
Lado nycode analisado em: `packages/coding-agent/src/cli/args.ts`, `src/main.ts`, `src/package-manager-cli.ts`, `src/cli/auth-command.ts`, `src/extensions/mcp/cli/cli.ts`, `src/extensions/settings-flags/index.ts`, `src/extensions/context-imports/index.ts`, `src/extensions/plan-mode/index.ts`.

### 6.1 Mapeamento Completo das 66 Flags Raiz Visíveis (`root.txt:10-262`)

| # | Flag `claude 2.1.332` (`root.txt`) | Equivalente `nycode` (`arquivo:linha`) | Status | Notas técnicas |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `--add-dir <directories...>` (`:10`) | `--add-dir` (`extensions/context-imports/index.ts:339`) | Parcial | Carrega `CLAUDE.md`/contexto extra, mas não expande escopo de escrita/permissão OS ou sandbox |
| 2 | `--agent <agent>` (`:11`) | — | Ausente | Seleciona definição de agente para a thread principal |
| 3 | `--agents <json-or-file>` (`:13`) | — | Ausente | Injeta definições customizadas de subagentes via CLI |
| 4 | `--allow-dangerously-skip-permissions` (`:18`) | — | Ausente | Habilita bypass como opção sem ativar por padrão |
| 5 | `--allowedTools`, `--allowed-tools <tools...>` (`:22`) | — | Ausente | Pré-aprovação granular com sintaxe de regras (ex.: `Bash(git *)`) |
| 6 | `--append-system-prompt <prompt>` (`:25`) | `--append-system-prompt <text>` (`cli/args.ts:129,330`; aceita texto ou caminho de arquivo e repete) | Equivalente | nycode suporta múltiplas ocorrências e arquivos |
| 7 | `--autocompact <auto\|tokens>` (`:27`) | `NYCODE_COMPACT_AT` / `compaction.maxContextTokens` (`core/settings-nycode.ts:122-127`) | Parcial | Sem flag CLI dedicada; configurável via env/settings |
| 8 | `--ax-screen-reader` (`:29`) | — | Ausente | Modo screen-reader plano sem bordas/animações |
| 9 | `--bg`, `--background` (`:32`) | — | Ausente | Daemon de sessão em background gerenciado por `agents`/`attach`/`logs`/`stop`/`rm` |
| 10 | `--bare` (`:40`) | Combinação parcial: `--no-extensions --no-mcp --no-skills --no-context-files --no-prompt-templates --no-themes` (`cli/args.ts:202-230`) | Parcial | Sem flag única `--bare` nem política estrita de desabilitar OAuth/keychain/LSP/memory |
| 11 | `--betas <betas...>` (`:60`) | — | Ausente | Headers `anthropic-beta` explícitos via CLI |
| 12 | `--brief` (`:62`) | — | Ausente | Ativa ferramenta `SendUserMessage` |
| 13 | `--chrome` (`:64`) | — | Ausente | Integração Claude in Chrome |
| 14 | `--cloud [desc\|id\|url]` (`:65`) | — | Ausente | Sessões remotas na nuvem (`claude.ai/code`) |
| 15 | `-c`, `--continue` (`:68`) | `-c`, `--continue` (`cli/args.ts:117,333`; `main.ts:297`) | Equivalente | Continua a sessão mais recente do diretório atual |
| 16 | `--dangerously-skip-permissions` (`:70`) | `--bypass`, `--dangerously-skip-permissions` (`cli/args.ts:261,368`) | Equivalente | Auto-aprova prompts de permissão; regras `deny` do guard continuam válidas |
| 17 | `-d`, `--debug [filter]` (`:73`) | — | Ausente | Log de depuração com filtro de categoria (`hooks,mcp`, `!hooks`) |
| 18 | `--debug-file <path>` (`:76`) | — | Ausente | Redireciona log de depuração para arquivo específico |
| 19 | `--desktop` (`:78`) | — | Ausente | Abre sessão no Claude Desktop |
| 20 | `--disable-slash-commands` (`:81`) | `--no-skills --no-prompt-templates` (`cli/args.ts:223-226`) | Parcial | Não desabilita comandos registrados por extensões/built-ins |
| 21 | `--disallowedTools`, `--disallowed-tools <tools...>` (`:82`) | `--exclude-tools`, `-xt <tools>` (`cli/args.ts:168,348`) | Parcial | nycode faz glob por nome de ferramenta (incl. MCP), mas não filtra por argumento (ex.: `Bash(rm *)`) |
| 22 | `--effort <level>` (`:85`) | `--thinking <level>` (`cli/args.ts:63,173,350`) | Equivalente | nycode aceita `off\|minimal\|low\|medium\|high\|xhigh\|max` e sufixo `--model id:high` |
| 23 | `--environment <env_id>` (`:87`) | — | Ausente | Ambiente self-hosted cloud (`ccpool_...`) |
| 24 | `--exclude-dynamic-system-prompt-sections` (`:90`) | — | Ausente | Move seções dinâmicas (cwd, git status, memory) para a 1ª mensagem do usuário para cache cross-user |
| 25 | `--fallback-model <model>` (`:95`) | — | Ausente | Cadeia de fallback automática por turno em sobrecarga/indisponibilidade |
| 26 | `--file <specs...>` (`:100`) | `@file` posicional (`cli/args.ts:268`) | Parcial | nycode anexa arquivos locais (`@path`), não baixa `file_id:path` da API Files |
| 27 | `--fork-session` (`:103`) | `--fork <path\|id>` (`cli/args.ts:144,337`) | Equivalente | nycode recebe o ID/caminho diretamente em `--fork` em vez de combinar com `--resume` |
| 28 | `--forward-subagent-text` (`:106`) | — | Ausente | Encaminha blocos de texto/thinking de subagentes no stream JSON |
| 29 | `--from-pr [value]` (`:110`) | — | Ausente | Retoma sessão vinculada a um PR do GitHub |
| 30 | `-h`, `--help` (`:113`) | `-h`, `--help` (`cli/args.ts:97,373`) | Equivalente | Exibe ajuda raiz + flags dinâmicas de extensões |
| 31 | `--ide` (`:114`) | — | Ausente | Auto-conexão com extensão de IDE (VS Code / JetBrains) |
| 32 | `--include-hook-events` (`:116`) | — | Ausente | Emite eventos de ciclo de vida de hooks no stream JSON |
| 33 | `--include-partial-messages` (`:119`) | `--mode json` / `--mode rpc` (`cli/args.ts:101`; `modes/json-event.ts:48`) | Equivalente | Streaming de deltas (`message_update`) já é padrão em `json` e `rpc` |
| 34 | `--input-format <text\|stream-json>` (`:122`) | `--mode rpc` (`cli/args.ts:101,331`) | Parcial | `rpc` usa stdin JSONL estruturado; `-p` aceita apenas texto em stdin |
| 35 | `--json-schema <schema>` (`:126`) | — | Ausente | Validação e retry de saída estruturada em modo não-interativo |
| 36 | `--max-budget-usd <amount>` (`:130`) | — | Ausente | Teto rígido de custo em USD no modo `-p` |
| 37 | `--mcp-config <configs...>` (`:132`) | `--mcp-config` (`extensions/settings-flags/index.ts:55`; `_shared/settings/cli-settings.ts:189`) | Quebrado/Parcial | Flag é registrada, validada e propagada a subagentes, mas **`extensions/mcp/` não consome `cliSettings().mcp`** |
| 38 | `--model <model>` (`:134`) | `--model <pattern>` + `--provider <name>` (`cli/args.ts:121-124,326-327`) | Equivalente | nycode suporta `provider/id`, globs e `:thinking` |
| 39 | `-n`, `--name <name>` (`:138`) | `-n`, `--name <name>` (`cli/args.ts:132,340`) | Equivalente | Define nome de exibição da sessão |
| 40 | `--no-chrome` (`:142`) | — | Ausente | Desliga Claude in Chrome |
| 41 | `--no-session-persistence` (`:143`) | `--no-session` (`cli/args.ts:138,339`) | Equivalente | Sessão efêmera sem gravação em disco (funciona em todos os modos no nycode) |
| 42 | `--output-format <text\|json\|stream-json>` (`:145`) | `--mode <text\|json\|rpc>` (`cli/args.ts:101,331`) | Parcial | `json` no nycode é JSONL streaming (equivalente a `stream-json`); não há modo single-JSON final puro |
| 43 | `--permission-mode <mode>` (`:150`) | `--plan` (`extensions/plan-mode/index.ts:221`), `--bypass`/`--safe` (`cli/args.ts:261-265`), `NYCODE_PERMISSION_MODE` (`core/permissions/gate.ts:39`) | Parcial | Sem flag unificada `--permission-mode`; sem `dontAsk` nem classificador `auto` |
| 44 | `--permission-prompts <host\|none>` (`:154`) | — | Ausente | Controla delegação vs auto-negação de prompts de permissão em `-p` |
| 45 | `--plugin-dir <path>` (`:162`) | `-e`, `--extension <path>` (`cli/args.ts:199,351`) | Parcial | Carrega extensões TS do nycode, não pacotes `.claude-plugin/plugin.json` ou `.zip` por flag CLI |
| 46 | `--plugin-url <url>` (`:167`) | — | Ausente | Carrega plugin `.zip` remoto só para a sessão |
| 47 | `-p`, `--print` (`:170`) | `-p`, `--print` (`cli/args.ts:183,332`; `modes/print-mode.ts:29`) | Equivalente | Modo não-interativo |
| 48 | `--prompt-suggestions [value]` (`:180`) | — | Ausente | Sugestão preditiva do próximo prompt do usuário |
| 49 | `--remote-control [name]` (`:186`) | — | Ausente | Controle remoto via `claude.ai` / app mobile |
| 50 | `--remote-control-session-name-prefix` (`:188`) | — | Ausente | Prefixo de nomeação de sessões Remote Control |
| 51 | `--replay-user-messages` (`:190`) | — | Ausente | Re-emite mensagens de stdin em stdout com UUID (usado por checkpointing SDK) |
| 52 | `--restricted` (`:194`) | — | Ausente | Perfil endurecido sem ferramentas de execução, sem settings locais/usuário, sem bypass, com confinamento de diretório |
| 53 | `-r`, `--resume [value]` (`:210`) | `-r`, `--resume` (picker) + `--session <path\|id>` (`cli/args.ts:119,140,334-335`) | Equivalente | Separado entre picker interativo (`-r`) e abertura direta (`--session`) |
| 54 | `--safe-mode` (`:213`) | — | Ausente | Desliga todas as customizações preservando managed settings (troubleshoot) |
| 55 | `--session-id <uuid>` (`:225`) | `--session-id <id>` (`cli/args.ts:142,336`) | Equivalente | Usa ou cria sessão com ID explícito no diretório atual |
| 56 | `--setting-sources <sources>` (`:227`) | `--setting-sources` (`extensions/settings-flags/index.ts:51`; `_shared/settings/cli-settings.ts:90`) | Equivalente | Filtra fontes `user,project,local` na cadeia Claude das extensões (não filtra `SettingsManager` nativo) |
| 57 | `--settings <file-or-json>` (`:229`) | `--settings` (`extensions/settings-flags/index.ts:46`; `_shared/settings/cli-settings.ts:238`) | Parcial | Aplicado nas extensões Claude (hooks, env, memory, output-styles, status-line), mas não sobrescreve `core/settings-manager.ts` |
| 58 | `--strict-mcp-config` (`:231`) | `--strict-mcp-config` (`extensions/settings-flags/index.ts:60`; `cli/args.ts:75`) | Quebrado/Parcial | Validado em `cli-settings.ts:195`, mas não lido por `extensions/mcp/` |
| 59 | `--system-prompt <prompt>` (`:233`) | `--system-prompt <text>` (`cli/args.ts:127,329`) | Equivalente | Substitui o system prompt padrão |
| 60 | `--system-prompt-snapshot <on\|off>` (`:234`) | — | Ausente | Congela e reutiliza verbatim o system prompt gravado na 1ª requisição |
| 61 | `--teleport [session]` (`:250`) | — | Ausente | Retoma sessão teleportada entre cloud e local |
| 62 | `--tmux` (`:252`) | — | Ausente | Abre sessão worktree em painel tmux ou iTerm2 nativo |
| 63 | `--tools <tools...>` (`:256`) | `-t`, `--tools <tools>` + `-nt`/`--no-tools` + `-nbt`/`--no-builtin-tools` (`cli/args.ts:153-167,343-347`) | Equivalente | nycode adiciona modificadores `+name`/`-name` e globs `*` |
| 64 | `--verbose` (`:259`) | `--verbose` (`cli/args.ts:255,364`) | Parcial | No nycode sobrescreve `quietStartup`; no Claude também expande saída completa de ferramentas e é obrigatório para `stream-json` |
| 65 | `-v`, `--version` (`:260`) | `-v`, `--version` (`cli/args.ts:99,374`) | Equivalente | Imprime versão |
| 66 | `-w`, `--worktree [name]` (`:261`) | — | Ausente | Cria e isola sessão em git worktree |

**Flags ocultas/SDK adicionais observadas em `subprocess_cli.py` e `settings-schema.json`** (16 flags que não aparecem no `--help` raiz): `--system-prompt-file`, `--append-system-prompt-file`, `--append-subagent-system-prompt`, `--max-turns`, `--permission-prompt-tool`, `--resume-session-at`, `--resume-drops-turn`, `--rewind-files`, `--max-thinking-tokens`, `--thinking-display`, `--task-budget`, `--skills`, `--init`, `--init-only`, `--maintenance`, `--advisor`. Nenhuma possui flag equivalente direta no nycode.

**Flags exclusivas do `nycode` sem equivalente direto no `claude`** (`cli/args.ts:326-371`): `--provider`, `--api-key`, `--session-dir`, `--models` (cycling patterns), `--no-builtin-tools`/`-nbt`, `--no-mcp`, `--skill <path>`, `--prompt-template`, `--theme`, `--use-theme`, `--no-themes`, `--no-context-files`/`-nc`, `--export <file> [output]` (HTML), `--list-models [search]`, `--tui-mode <regular|fullscreen>`, `--approve`/`-a` e `--no-approve`/`-na`, `--safe`/`--no-bypass`, `--offline`.

### 6.2 Mapeamento Completo dos 18 Subcomandos (`scratch/cli-help/*.txt`)

| # | Subcomando `claude 2.1.332` | Sub-subcomandos / Flags capturadas (`cli-help/*.txt`) | Equivalente `nycode` (`arquivo:linha`) | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `agents` (`agents.txt:1-43`) | `[--list]`, `[--running]`, `[--all]`, `[--json]` — lista/gerencia agentes e sessões em background (`claude --bg`) | — (existe apenas `/agents` in-session via `claude-compat/commands/agents/listing.ts`) | Ausente |
| 2 | `attach <id\|name>` (`attach.txt`) | Abre sessão em background no terminal atual | — | Ausente |
| 3 | `auth` (`auth.txt`) | `login` (`--email`, `--sso`, `--console`, `--claudeai`, `--gateway`), `logout`, `status` (`--json`, `--text`) | `nycode auth` (`cli/auth-command.ts:39-70`): `login <provider> [--api-key] [--no-browser]`, `logout <provider>`, `print-api-key`, `print-bearer-token [--min-expiry]`, `check [--json] [--credentials] [--no-refresh]` | Equivalente+ |
| 4 | `auto-mode` (`auto-mode.txt`) | `config`, `critique`, `defaults`, `reset` — inspeciona/avalia/reseta regras do classificador de auto mode | — | Ausente |
| 5 | `doctor` (`doctor.txt`) | Diagnóstico de saúde da instalação e settings sem prompt de trust | Parcial: existe apenas `/doctor` in-session (`claude-compat/commands/skills/doctor.ts`), sem subcomando CLI | Ausente na CLI |
| 6 | `gateway` (`gateway.txt`) | Executa gateway enterprise de autenticação e telemetria | — | Ausente |
| 7 | `import [source]` (`import.txt`) | Importa configuração de `codex`, `gemini` ou `cursor` para Claude Code | — | Ausente |
| 8 | `install [target]` (`install.txt`) | Instala/reinstala binário nativo do Claude Code (`stable`, `latest`, versão) | `nycode install <source> [-l]` (`package-manager-cli.ts:1035`) instala **pacotes/extensões**, não o binário principal (auto-atualização fica em `nycode update self`) | Diferente |
| 9 | `logs <id\|name>` (`logs.txt`) | Imprime saída recente de terminal de sessão em background | — | Ausente |
| 10 | `mcp` (`mcp.txt:1-35`) | **10** subcomandos: `add`, `add-from-claude-desktop`, `add-json`, `get`, `list`, `login`, `logout`, `remove`, `reset-project-choices`, `serve` | `nycode mcp` (`extensions/mcp/cli/cli.ts:34-77`): **5** subcomandos (`add`, `remove`, `list [--json]`, `login`, `logout`). Faltam: `add-json`, `add-from-claude-desktop`, `get`, `reset-project-choices`, **`serve`** (expor o próprio agente como servidor MCP). Diferencial nycode: `--exposure codemode\|deferred\|direct\|hidden`, `--bearer-token-env-var`, `--oauth-client-registration` | Parcial |
| 11 | `plugin\|plugins` (`plugin.txt:1-61`) | **16** subcomandos (+ `help`): `configure`, `details`, `disable`, `enable`, `eval`, `init\|new`, `install\|i`, `list`, `marketplace`, `prune\|autoremove`, `restore-set-aside`, `tag`, `test`, `uninstall\|remove`, `update`, `validate` | `nycode install/remove/uninstall/update/list/config` (`package-manager-cli.ts:936-1040`, `cli/args.ts:315-320`) gerencia pacotes npm/git do nycode; plugins Claude têm apenas toggle `/claude-plugins` in-session (`skills-compat/plugins-command.ts:3`). Faltam marketplaces, `eval`, `init`, `validate`, `details`, `configure`, `prune`, `tag`, `test` | Parcial |
| 12 | `purge [path]` (`purge.txt`) | Remove todos os dados locais de um projeto (transcripts, tasks, file history, entrada em `~/.claude.json`) | — | Ausente |
| 13 | `respawn [id]` (`respawn.txt`) | Reinicia sessão(ões) em background (`--all`) na versão atual do binário | — | Ausente |
| 14 | `rm <id>` (`rm.txt`) | Remove sessão em background e exclui worktree mantendo transcript | — | Ausente |
| 15 | `setup-token` (`setup-token.txt`) | Gera token de autenticação de longa duração (assinatura Claude) | `nycode auth print-bearer-token` / `auth login` (`cli/auth-command.ts:41-45`) | Parcial |
| 16 | `stop\|kill <id>` (`stop.txt`) | Encerra sessão em background preservando conversa para `--resume`/`attach` | — | Ausente |
| 17 | `ultrareview [target]` (`ultrareview.txt`) | Executa code review multi-agente na nuvem para branch ou PR | — | Ausente |
| 18 | `update\|upgrade` (`update.txt`) | Atualiza o próprio CLI (ou via package manager) | `nycode update [source\|self\|nycode\|models]` (`package-manager-cli.ts:986`, `cli/args.ts:318`) | Equivalente+ |

---

## 7. Superfície `settings-schema.json` (`142` propriedades top-level, `31` hooks, `340` env vars, `27` managed-only)

Referência: `scratch/docs-meta/settings-schema.json` (4.305 linhas, Draft-07, `$id: https://json.schemastore.org/claude-code-settings.json`, `additionalProperties: true`).
Totais verificados: **3 `$defs`**, **142 propriedades top-level**, **31 eventos de hook**, **340 variáveis de ambiente em `env.properties`**, **27 chaves exclusivas ou prioritariamente de política gerenciada (managed-only / MDM / policy)**.

No `nycode`, as configurações operam em **dois planos separados**:
1. **Core nativo (`SettingsManager`)**: `packages/coding-agent/src/core/settings-schema.ts` (536 L), `settings-nycode-schema.ts` (201 L), `settings-nycode.ts` (199 L), `settings-defaults.ts` (118 L) e `settings-manager.ts` (1.507 L) — lê apenas 2 camadas (`~/.nycode/agent/settings.json` + `<cwd>/.nycode/settings.json` sob trust gate, com `FileSettingsStorage` + `proper-lockfile`). **Não há validação de schema em tempo de carga** (`settings-nycode.ts:2-3`).
2. **Camada de compatibilidade Claude em extensões**: `src/extensions/_shared/settings/managed-settings.ts` (`/etc/nycode/managed-settings.json` + `managed-settings.d/*.json`, `:18-22,86-103`), `settings-chain.ts` (cadeia `user -> project -> local -> --settings`), `cli-settings.ts` (`--settings`, `--setting-sources`) e extensões consumidoras (`hooks`, `env-settings`, `context-imports`, `memory`, `output-styles`, `skills-compat`, `commands`, `question`, `git-checkpoint`, `status-line`, `claude-compat`, `ui`).

### 7.1 Inventário Completo das 142 Propriedades Top-Level (`settings-schema.json:288-4302`)

Legenda de escopo: `[M]` = Managed-only / policy tier apenas; `[U/M]` = User, `--settings` ou Managed (ignorado em projeto/local).

| # | Propriedade (`settings-schema.json`) | Tipo / Escopo | Equivalente `nycode` (`arquivo:linha`) | Status |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `$schema` (`:288`) | `string` | `$schema` (`core/settings-schema.ts:242`) | Equivalente |
| 2 | `apiKeyHelper` (`:292`) | `string` (script executável) | — (usa `auth.json` + `auth print-api-key`) | Ausente |
| 3 | `autoMemoryEnabled` (`:298`) | `boolean` (padrão `true`) | `extensions/memory/index.ts:97,438-442` | Equivalente |
| 4 | `autoUpdatesChannel` (`:303`) | `"stable"\|"latest"` | — (`selfUpdateCommand` em `settings-schema.ts:323`) | Ausente |
| 5 | `awsCredentialExport` (`:309`) | `string` | — | Ausente |
| 6 | `awsAuthRefresh` (`:315`) | `string` | — | Ausente |
| 7 | `claudeMdExcludes` (`:321`) | `string[]` (globs absolutos) | `extensions/context-imports/excludes.ts:15-27` | Equivalente |
| 8 | `cleanupPeriodDays` (`:335`) | `integer >= 1` (padrão `30`) `[U/M]` | `extensions/git-checkpoint/checkpoints.ts:114-118` (somente retenção de shadow repos; não expurga sessões/tasks) | Parcial |
| 9 | `env` (`:342`) | `Record<string, string>` (340 vars) | `settings-nycode-schema.ts:193`; `extensions/env-settings/index.ts:56-205` (com `REPO_HOSTILE_ENV_KEYS` `:129-156`) | Equivalente |
| 10 | `attribution` (`:1886`) | `{commit?, pr?, sessionUrl?}` | — | Ausente |
| 11 | `includeGitInstructions` (`:1906`) | `boolean` (padrão `true`) | — | Ausente |
| 12 | `includeCoAuthoredBy` (`:1911`) | `boolean` (depreciado) | — | Ausente |
| 13 | `plansDirectory` (`:1916`) | `string` (padrão `~/.claude/plans`) | — | Ausente |
| 14 | `respectGitignore` (`:1922`) | `boolean` (padrão `true`) | — | Ausente |
| 15 | `permissions` (`:1927`) | `{allow, deny, ask, defaultMode, disableBypassPermissionsMode, disableAutoMode, blockWritesOutsideWorkingDirectories, additionalDirectories}` | `settings-nycode-schema.ts:9-24`: contém apenas `{bypass?: boolean, engine?: "native"}` (global-only); sem `allow`/`deny`/`ask`, sem `defaultMode`, sem `blockWritesOutsideWorkingDirectories` nem `additionalDirectories` | Parcial (muito reduzido) |
| 16 | `language` (`:2004`) | `string` | — | Ausente |
| 17 | `model` (`:2009`) | `string` | `defaultModel` + `defaultProvider` (`settings-schema.ts:249-250`) | Equivalente (nome distinto) |
| 18 | `availableModels` (`:2013`) | `string[]` | Parcial: `enabledModels` (`settings-schema.ts:378`, só cycling) + `NYCODE_MODEL_LOCK` (`extensions/travar-modelos/trava.ts:47`) | Parcial |
| 19 | `modelOverrides` (`:2021`) | `Record<string, string>` | — (usa `models.json` em `ModelRegistry`) | Ausente |
| 20 | `effortLevel` (`:2033`) | `"low"\|"medium"\|"high"\|"xhigh"` | `defaultThinkingLevel` + `modelThinkingLevels` (`settings-schema.ts:251-256`) | Equivalente (nome distinto) |
| 21 | `fastMode` (`:2038`) | `boolean` | — | Ausente |
| 22 | `fastModePerSessionOptIn` (`:2043`) | `boolean` | — | Ausente |
| 23 | `feedbackSurveyRate` (`:2048`) | `number [0..1]` | — | Ausente |
| 24 | `enableAllProjectMcpServers` (`:2055`) | `boolean` | — (usa `defaultProjectTrust` global em `settings-schema.ts:305`) | Ausente |
| 25 | `enabledMcpjsonServers` (`:2060`) | `string[]` | — (`mcp.json` usa `enabled: boolean` por servidor) | Ausente |
| 26 | `disabledMcpjsonServers` (`:2069`) | `string[]` | — (`mcp.json` override `{enabled: false}`) | Ausente |
| 27 | `allowedMcpServers` (`:2078`) | `Array<{serverName\|serverCommand\|serverUrl}>` `[M]` | — | Ausente |
| 28 | `deniedMcpServers` (`:2123`) | `Array<{serverName\|serverCommand\|serverUrl}>` `[M]` | — | Ausente |
| 29 | `httpHookAllowedEnvVars` (`:2168`) | `string[]` | — (`hooks/runners.ts:377` aplica apenas `hook.allowedEnvVars` local, sem interseção com allowlist global/managed) | Ausente |
| 30 | `hooks` (`:2177`) | `Record<HookEvent(31), HookMatcher[]>` | `settings-nycode-schema.ts:187`; `extensions/hooks/` (14 eventos, 5 tipos Claude + `internal`) | Parcial (14/31 eventos) |
| 31 | `disableAllHooks` (`:2417`) | `boolean` | `extensions/hooks/config.ts:135-150`; `status-line/config.ts:54`; `goal/session.ts:108` | Equivalente |
| 32 | `allowedChannelPlugins` (`:2421`) | `Array<{marketplace, plugin}>` `[M]` | — | Ausente |
| 33 | `allowedHttpHookUrls` (`:2440`) | `string[]` | `extensions/hooks/config.ts:222-246`; `hooks/runners.ts:367` | Equivalente |
| 34 | `allowManagedHooksOnly` (`:2449`) | `boolean` `[M]` | `extensions/hooks/index.ts:468-480`; `status-line/config.ts:39`; `goal/session.ts:109` | Equivalente |
| 35 | `allowManagedPermissionRulesOnly` (`:2453`) | `boolean` `[M]` | — | Ausente |
| 36 | `statusLine` (`:2457`) | `{type:"command", command, padding?, refreshInterval?, hideVimModeIndicator?}` | `settings-nycode-schema.ts:163-167`; `extensions/status-line/config.ts:15-57` (sem `hideVimModeIndicator`) | Equivalente (exceto 1 campo) |
| 37 | `fileSuggestion` (`:2493`) | `{type:"command", command}` | — | Ausente |
| 38 | `enabledPlugins` (`:2516`) | `Record<string, boolean\|string[]>` | `extensions/_shared/settings/plugins.ts:388-478` | Equivalente |
| 39 | `extraKnownMarketplaces` (`:2536`) | `Record<string, MarketplaceSpec>` (8 tipos de `source`) | — | Ausente |
| 40 | `strictKnownMarketplaces` (`:2838`) | `Array<MarketplaceMatch>` (9 tipos) `[M]` | — | Ausente |
| 41 | `skippedMarketplaces` (`:3023`) | `string[]` | — | Ausente |
| 42 | `skippedPlugins` (`:3031`) | `string[]` | — | Ausente |
| 43 | `forceLoginMethod` (`:3039`) | `"claudeai"\|"console"\|"gateway"` `[M]` | — | Ausente |
| 44 | `forceLoginOrgUUID` (`:3045`) | `string \| string[]` `[M]` | — | Ausente |
| 45 | `otelHeadersHelper` (`:3062`) | `string` | — (`extensions/diagnostico/index.ts:356` lê apenas `OTEL_EXPORTER_OTLP_ENDPOINT`/`HEADERS`) | Ausente |
| 46 | `outputStyle` (`:3067`) | `string` | `extensions/output-styles/index.ts:184-226` | Equivalente |
| 47 | `skipWebFetchPreflight` (`:3073`) | `boolean` | — | Ausente |
| 48 | `sandbox` (`:3077`) | Objeto complexo (ver §5.4) | — | Ausente |
| 49 | `spinnerVerbs` (`:3352`) | `{mode?, verbs}` | — | Ausente |
| 50 | `spinnerTipsEnabled` (`:3374`) | `boolean` | — | Ausente |
| 51 | `spinnerTipsOverride` (`:3379`) | `{excludeDefault?, tips}` | — | Ausente |
| 52 | `terminalProgressBarEnabled` (`:3401`) | `boolean` (padrão `true`) | `terminal.showTerminalProgress` (`settings-schema.ts:103`, padrão `false`) | Equivalente (nome distinto) |
| 53 | `showTurnDuration` (`:3406`) | `boolean` | — | Ausente |
| 54 | `skillOverrides` (`:3411`) | `Record<string, "on"\|"name-only"\|"user-invocable-only"\|"off">` | `extensions/skills-compat/index.ts:322-340` | Parcial (`off` ativo; `name-only` parcial) |
| 55 | `prefersReducedMotion` (`:3425`) | `boolean` | `terminal.reducedMotion` (`settings-schema.ts:120`) | Equivalente (nome distinto) |
| 56 | `prUrlTemplate` (`:3430`) | `string` | — | Ausente |
| 57 | `alwaysThinkingEnabled` (`:3435`) | `boolean` | `defaultThinkingLevel` (`settings-schema.ts:251`) | Parcial |
| 58 | `companyAnnouncements` (`:3439`) | `string[]` | — | Ausente |
| 59 | `teammateMode` (`:3447`) | `"auto"\|"in-process"\|"tmux"\|"iterm2"` | — | Ausente |
| 60 | `worktree` (`:3453`) | `{sparsePaths, baseRef, bgIsolation, symlinkDirectories}` | — | Ausente |
| 61 | `parentSettingsBehavior` (`:3489`) | `"first-wins"\|"merge"` `[M]` | — | Ausente |
| 62 | `pluginTrustMessage` (`:3495`) | `string` `[M]` | — | Ausente |
| 63 | `pluginConfigs` (`:3500`) | `Record<id, {mcpServers?, options?}>` | `extensions/_shared/settings/plugins.ts:193-205` (lê `options`, sem `mcpServers`) | Parcial |
| 64 | `allowManagedMcpServersOnly` (`:3559`) | `boolean` `[M]` | — | Ausente |
| 65 | `blockedMarketplaces` (`:3563`) | `Array<MarketplaceMatch>` (9 tipos) `[M]` | — | Ausente |
| 66 | `agent` (`:3737`) | `string` | — | Ausente |
| 67 | `autoMemoryDirectory` (`:3742`) | `string` (ignorado em projeto) | `extensions/memory/index.ts:85,439-443` | Equivalente |
| 68 | `autoMode` (`:3747`) | `{allow, soft_deny, environment, hard_deny, classifyAllShell}` | — | Ausente |
| 69 | `channelsEnabled` (`:3787`) | `boolean` `[M]` | — | Ausente |
| 70 | `defaultShell` (`:3791`) | `"bash"\|"powershell"` | `shellPath` (`settings-schema.ts:294`) | Parcial |
| 71 | `disableDeepLinkRegistration` (`:3796`) | `"disable"` | — | Ausente |
| 72 | `disableSkillShellExecution` (`:3801`) | `boolean` | `extensions/commands/expand.ts:111-125` | Equivalente |
| 73 | `forceRemoteSettingsRefresh` (`:3805`) | `boolean` `[M]` | — | Ausente |
| 74 | `minimumVersion` (`:3809`) | `string` | — | Ausente |
| 75 | `showClearContextOnPlanAccept` (`:3815`) | `boolean` | — | Ausente |
| 76 | `showThinkingSummaries` (`:3820`) | `boolean` | `hideThinkingBlock` (`settings-schema.ts:284`, semântica inversa) | Equivalente (nome distinto) |
| 77 | `skipDangerousModePermissionPrompt` (`:3825`) | `boolean` | — (`permissions.bypass` em `settings-nycode-schema.ts:10`) | Parcial |
| 78 | `strictPluginOnlyCustomization` (`:3829`) | `boolean \| Array<"skills"\|"agents"\|"hooks"\|"mcp">` `[M]` | — | Ausente |
| 79 | `tui` (`:3845`) | `"fullscreen"\|"default"` | `tuiMode` (`"regular"\|"fullscreen"`, `settings-schema.ts:466`) | Equivalente (nome distinto) |
| 80 | `viewMode` (`:3850`) | `"default"\|"verbose"\|"focus"` | `extensions/claude-compat/commands/settings/store.ts:134`; `interface/focus.ts:32` (`"focus"\|"default"`, sem `"verbose"`) | Parcial |
| 81 | `useAutoModeDuringPlan` (`:3855`) | `boolean` | — | Ausente |
| 82 | `voiceEnabled` (`:3859`) | `boolean` (legado de `voice.enabled`) | — | Ausente |
| 83 | `wslInheritsWindowsSettings` (`:3863`) | `boolean` `[M]` (Windows) | — | Ausente |
| 84 | `subagentStatusLine` (`:3867`) | `{type:"command", command}` | — | Ausente |
| 85 | `advisorModel` (`:3885`) | `string` | — (existe `/advisor` em `claude-compat/commands/agents/advisor.ts`) | Ausente |
| 86 | `autoCompactEnabled` (`:3889`) | `boolean` | `compaction.enabled` (`settings-schema.ts:20`) | Equivalente (nome distinto) |
| 87 | `disableAgentView` (`:3894`) | `boolean` `[M]` | — | Ausente |
| 88 | `editorMode` (`:3898`) | `"normal"\|"vim"` | `editorMode` (`settings-nycode-schema.ts:179`; `settings-nycode.ts:181`) | Equivalente |
| 89 | `enforceAvailableModels` (`:3904`) | `boolean` `[M]` | — | Ausente |
| 90 | `fallbackModel` (`:3908`) | `string[]` (máx. 3) | — | Ausente |
| 91 | `fileCheckpointingEnabled` (`:3916`) | `boolean` (padrão `true`) | Parcial: `CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING=1` (`git-checkpoint/index.ts:507`), sem chave JSON | Parcial |
| 92 | `gcpAuthRefresh` (`:3921`) | `string` | — | Ausente |
| 93 | `managedMcpServers` (`:3927`) | `object[]` `[M]` (Desktop) | — | Ausente |
| 94 | `skillListingMaxDescChars` (`:3935`) | `integer > 0` (padrão `1536`) | — | Ausente |
| 95 | `preferredNotifChannel` (`:3941`) | `enum` (7 canais) | `notify` (`settings-nycode-schema.ts:132`) + `avisos.json` (`extensions/notify/config.ts:8`: `sistema\|sino\|ambos\|desligado`) | Parcial (arquivo/formato próprio) |
| 96 | `pluginSuggestionMarketplaces` (`:3955`) | `string[]` `[M]` | — | Ausente |
| 97 | `requiredMaximumVersion` (`:3962`) | `string` `[M]` | — | Ausente |
| 98 | `requiredMinimumVersion` (`:3966`) | `string` `[M]` | — | Ausente |
| 99 | `respondToBashCommands` (`:3970`) | `boolean` | — (`!` vs `!!` no TUI) | Ausente |
| 100 | `skillListingBudgetFraction` (`:3975`) | `number (0..1]` (padrão `0.01`) | — | Ausente |
| 101 | `sshConfigs` (`:3982`) | `Array<{id, name, sshHost, ...}>` `[M]` | — | Ausente |
| 102 | `sshHostAllowlist` (`:4017`) | `string[]` `[M]` | — | Ausente |
| 103 | `theme` (`:4024`) | `enum` (7) \| `^custom:.+` | `theme` (`settings-schema.ts:280`) + `themes` paths (`:369`) | Equivalente |
| 104 | `voice` (`:4047`) | `{enabled?, mode?, autoSubmit?}` | — | Ausente |
| 105 | `wheelScrollAccelerationEnabled` (`:4067`) | `boolean` | `fullscreenWheelScrollLines` (`settings-schema.ts:489`, linhas fixas/`auto`) | Parcial |
| 106 | `disableBundledSkills` (`:4071`) | `boolean` | — | Ausente |
| 107 | `awaySummaryEnabled` (`:4075`) | `boolean` | — | Ausente |
| 108 | `autoScrollEnabled` (`:4080`) | `boolean` | — | Ausente |
| 109 | `allowAllClaudeAiMcps` (`:4085`) | `boolean` `[M]` | — | Ausente |
| 110 | `agentPushNotifEnabled` (`:4089`) | `boolean` | — | Ausente |
| 111 | `axScreenReader` (`:4094`) | `boolean` | — | Ausente |
| 112 | `claudeMd` (`:4098`) | `string` `[M]` | `extensions/context-imports/prompt-blocks.ts:229`; `sources.ts:77` | Equivalente |
| 113 | `disableArtifact` (`:4102`) | `boolean` | — | Ausente |
| 114 | `disableAutoMode` (`:4106`) | `"disable"` (top-level + em `permissions`) | — | Ausente |
| 115 | `disableClaudeAiConnectors` (`:4111`) | `boolean` | — | Ausente |
| 116 | `disableRemoteControl` (`:4115`) | `boolean` | — | Ausente |
| 117 | `disableWorkflows` (`:4119`) | `boolean` | — | Ausente |
| 118 | `footerLinksRegexes` (`:4124`) | `Array<{type?, pattern, url, label?}>` `[U/M]` | — | Ausente |
| 119 | `inputNeededNotifEnabled` (`:4152`) | `boolean` | — | Ausente |
| 120 | `policyHelper` (`:4157`) | `{path, timeoutMs?, refreshIntervalMs?}` `[M]` | — | Ausente |
| 121 | `remoteControlAtStartup` (`:4186`) | `boolean` | — | Ausente |
| 122 | `syntaxHighlightingDisabled` (`:4190`) | `boolean` | — | Ausente |
| 123 | `verbose` (`:4194`) | `boolean` | `quietStartup` (`settings-schema.ts:299`, apenas startup) | Parcial |
| 124 | `workflowKeywordTriggerEnabled` (`:4199`) | `boolean` | — | Ausente |
| 125 | `askUserQuestionTimeout` (`:4204`) | `"60s"\|"5m"\|"10m"\|"never"` `[U/M]` | `extensions/question/ask.ts:32-37` | Equivalente |
| 126 | `teammateDefaultModel` (`:4210`) | `string \| null` | — | Ausente |
| 127 | `workflowSizeGuideline` (`:4215`) | `"unrestricted"\|"small"\|"medium"\|"large"` | — | Ausente |
| 128 | `enableArtifact` (`:4221`) | `boolean` `[U/M]` | — | Ausente |
| 129 | `permissionExplainerEnabled` (`:4225`) | `boolean` | — | Ausente |
| 130 | `diffTool` (`:4230`) | `"auto"\|"terminal"` | — | Ausente |
| 131 | `externalEditorContext` (`:4236`) | `boolean` | — (existe `externalEditor` em `settings-schema.ts:291`) | Ausente |
| 132 | `autoConnectIde` (`:4241`) | `boolean` | — | Ausente |
| 133 | `autoInstallIdeExtension` (`:4246`) | `boolean` | — | Ausente |
| 134 | `emojiCompletionEnabled` (`:4251`) | `boolean` | — | Ausente |
| 135 | `vimInsertModeRemaps` (`:4256`) | `Record<pattern "^..$", "<Esc>">` `[U/M]` | `extensions/ui/editor.ts:61-90`; `claude-compat/commands/settings/store.ts:90-152` | Equivalente |
| 136 | `processWrapper` (`:4272`) | `string` `[U/M]` | — | Ausente |
| 137 | `forceLoginGatewayUrl` (`:4277`) | `string` `[M]` | — | Ausente |
| 138 | `disableSideloadFlags` (`:4282`) | `boolean` `[M]` | — | Ausente |
| 139 | `browserExternalPageTools` (`:4286`) | `"disabled"` `[M]` | — | Ausente |
| 140 | `disableBrowserExternalNavigation` (`:4291`) | `boolean` `[M]` | — | Ausente |
| 141 | `disableMobileSimulatorTools` (`:4295`) | `boolean` `[M]` | — | Ausente |
| 142 | `requireCoworkFullVmSandbox` (`:4299`) | `boolean` `[M]` | — | Ausente |

**Resumo numérico das 142 propriedades top-level**: ~22 equivalentes (incluindo ~6 sob nome nativo distinto no `nycode`), ~14 parciais, ~106 ausentes (das quais ~25 são específicas de produtos proprietários Anthropic/Desktop/Cowork/Remote Control/Cloud/Voice/IDE, e ~81 são recursos gerais de CLI/segurança/enterprise).

### 7.2 Schema de Regras de Permissão (`$defs.permissionRule`, `:5-30` e `permissions`, `:1927-2003`)

- **Regex oficial (`:8`)**: Aceita exatamente **30 ferramentas built-in** (`Agent`, `Artifact`, `Bash`, `Cd`, `Edit`, `EnterWorktree`, `ExitPlanMode`, `Glob`, `Grep`, `KillShell`, `LSP`, `Monitor`, `MultiEdit`, `NotebookEdit`, `PowerShell`, `Read`, `ShareOnboardingGuide`, `Skill`, `TaskCreate`, `TaskGet`, `TaskList`, `TaskOutput`, `TaskStop`, `TaskUpdate`, `TodoWrite`, `ToolSearch`, `WebFetch`, `WebSearch`, `Workflow`, `Write`) com especificador opcional `(<arg>)` (prefixo/glob de comando, caminho relativo/absoluto/`//`/`~/`, `domain:...`, nome de subagente) ou `mcp__.*`.
- **8 modos em `permissions.defaultMode` (`:1954-1967`)**: `default`, `manual` (alias não documentado de `default`), `acceptEdits`, `plan`, `dontAsk`, `bypassPermissions`, `auto`, `delegate` (experimental para líder de agent teams).
- **Travas de governança**: `disableBypassPermissionsMode: "disable"`, `disableAutoMode: "disable"`, `blockWritesOutsideWorkingDirectories: true` (bloqueia `Write`/`Edit`/`NotebookEdit` fora dos diretórios de trabalho inclusive sob `bypassPermissions`, `:1978-1981`), `additionalDirectories`.
- **Comparação com `nycode`**: O `nycode` usa motor nativo hardcoded em TypeScript (`core/permissions/gate.ts:11-81`, `guard/decide.ts:1-80`, `guard/modes/decide.ts:5-83`) que julga 8 ferramentas (`Bash`, `PowerShell`, `run`, `Edit`, `Write`, `MultiEdit`, `Read`, `Grep`) com regras compiladas em código (`bash/rules.ts`, `powershell.ts`, `rules/edit.ts`, `rules/read.ts`), sem `permissions.{allow,deny,ask}` configuráveis em `settings.json`, sem `dontAsk`/`auto` classificador e sem `blockWritesOutsideWorkingDirectories`.

### 7.3 Schema de Hooks (`$defs.hookCommand`, `:31-262`; `$defs.hookMatcher`, `:263-281`; `hooks`, `:2177-2416`)

- **5 tipos de handler em `hookCommand`**:
  1. `command` (`:34-88`): `command`, `args` (exec-form sem shell), `shell` (`bash`|`powershell`), `timeout` (600 s padrão; 30 s em `UserPromptSubmit`; 10 s em `MessageDisplay`), `onFailure` (`continue`|`block`), `async`, `asyncRewake`, `if` (filtro em sintaxe `permissionRule` só para eventos de ferramenta), `statusMessage`.
  2. `prompt` (`:90-128`): `prompt` (`$ARGUMENTS`), `model`, `timeout` (30 s), `if`, `statusMessage`, `continueOnBlock`.
  3. `agent` (`:130-163`): `prompt`, `model`, `timeout` (60 s), `if`, `statusMessage`.
  4. `http` (`:165-214`): `url`, `headers` (`$VAR`/`${VAR}`), `allowedEnvVars`, `timeout`, `onFailure`, `if`, `statusMessage`.
  5. `mcp_tool` (`:216-260`): `server`, `tool`, `input` (substituição `${path}` do JSON do hook), `timeout`, `onFailure`, `if`, `statusMessage`.
- **31 eventos em `settings-schema.json:2198-2415`** vs **14 bridged no `nycode`** (`extensions/hooks/index.ts`, `bridge/*.ts`):
  - **Suportados no `nycode` (14)**: `PreToolUse`, `PostToolUse`, `PostToolUseFailure`, `UserPromptSubmit`, `Stop`, `SubagentStart`, `SubagentStop`, `PreCompact`, `PostCompact`, `SessionStart`, `SessionEnd`, `Notification`, `InstructionsLoaded`, `PostModelSwitch` (este último está no TS SDK mas não no `settings-schema.json`!).
  - **Ausentes no `nycode` (18 do schema + 2 extras do TS SDK)**: `PermissionRequest`, `PermissionDenied`, `StopFailure`, `Elicitation`, `ElicitationResult`, `TeammateIdle`, `TaskCreated`, `TaskCompleted`, `Setup`, `CwdChanged`, `FileChanged`, `ConfigChange`, `WorktreeCreate`, `WorktreeRemove`, `PostToolBatch`, `UserPromptExpansion`, `MessageDisplay`, `DirectoryAdded`, além de `PreModelSwitch` e `PreSkillShellCommand` do TS SDK.
  - **Divergências de campo nos handlers do `nycode`**: `hooks/config.ts:18-78` já suporta todos os 5 tipos (`command`/`http`/`prompt`/`agent`/`mcp_tool`) + `internal`, além de `args`, `shell`, `onFailure`, `async`/`asyncRewake`, `if` e `once`; porém `settings-nycode-schema.ts:145-156` declara no schema TypeBox apenas `command` e `internal` (omitindo `http`, `prompt`, `agent`, `mcp_tool` e campos como `args`/`onFailure`/`if`/`async`), não há `statusMessage` nem `continueOnBlock`, e `httpHookAllowedEnvVars` global/managed não é aplicado.

### 7.4 Schema de Sandbox (`sandbox`, `:3077-3351`)

Totalmente **ausente no `nycode`** (o nycode possui apenas recuperação de `process.env` quando executado *dentro* de um sandbox externo como `nono`, em `src/bun/restore-sandbox-env.ts`). A especificação do Claude Code abrange:
- **`sandbox.enabled`** (`:3199`), `autoAllowBashIfSandboxed` (`:3181`), `excludedCommands` (`:3174`), `allowUnsandboxedCommands` (`:3195`), `failIfUnavailable` (`:3281`), `enabledPlatforms` (`macos|linux|wsl|windows`, managed-only, `:3285`), `enableWeakerNetworkIsolation` (`:3186`), `enableWeakerNestedSandbox` (`:3191`), `allowAppleEvents` (`:3345`), `bwrapPath` (`:3271`, managed-only), `socatPath` (`:3276`, managed-only), `ripgrep.{command,args}` (`:3251`), `ignoreViolations` (`:3163`).
- **`sandbox.network`** (`:3081-3162`): `allowedDomains`, `deniedDomains`, `allowManagedDomainsOnly` (managed-only), `strictAllowlist`, `allowLocalBinding`, `allowUnixSockets`, `allowAllUnixSockets`, `httpProxyPort`, `socksProxyPort`, `allowMachLookup` (macOS XPC), `tlsTerminate.{caCertPath,caKeyPath}` (MITM proxy para substituição de credenciais).
- **`sandbox.filesystem`** (`:3203-3250`): `allowWrite`, `denyWrite`, `denyRead`, `allowRead`, `allowManagedReadPathsOnly` (managed-only), `disabled` (desliga isolamento de FS mantendo egress de rede).
- **`sandbox.credentials`** (`:3293-3344`): `files: [{path, mode: "deny"}]`, `envVars: [{name, mode: "deny"}]`, `allowPlaintextInject` (user/managed/flag only).

### 7.5 Variáveis de Ambiente (`env.properties`, `:352-1884` — 340 variáveis)

As **340 variáveis documentadas** distribuem-se em 9 grandes grupos funcionais:
1. **Provedores, Auth, Roteamento e Modelos (~78 vars)**: `ANTHROPIC_{API_KEY,AUTH_TOKEN,BASE_URL,MODEL,BETAS,CUSTOM_HEADERS,WORKSPACE_ID,DEFAULT_{FABLE,OPUS,SONNET,HAIKU}_MODEL*,CUSTOM_MODEL_OPTION*}`, `ANTHROPIC_AWS_*`, `ANTHROPIC_BEDROCK_*`, `ANTHROPIC_FOUNDRY_*`, `ANTHROPIC_VERTEX_*`, `AWS_{REGION,BEARER_TOKEN_BEDROCK}`, `CLOUD_ML_REGION`, `GOOGLE_APPLICATION_CREDENTIALS`, `VERTEX_REGION_CLAUDE_*` (16 modelos), `CLAUDE_CODE_USE_{ANTHROPIC_AWS,BEDROCK,FOUNDRY,MANTLE,VERTEX}`, `CLAUDE_CODE_SKIP_*_AUTH` (6), `CLAUDE_CODE_AWS_CHAIN_RESOLVE_TIMEOUT_MS`, `CLAUDE_CODE_SKIP_AWS_CRED_CACHE`, `CLAUDE_CODE_OAUTH_*`, `CLAUDE_CODE_SUBAGENT_MODEL`, `CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY`.
2. **OpenTelemetry, Tracing e Diagnóstico (~46 vars)**: `CLAUDE_CODE_ENABLE_TELEMETRY`, `CLAUDE_CODE_ENHANCED_TELEMETRY_BETA`, `BETA_TRACING_ENDPOINT`, `ENABLE_BETA_TRACING_DETAILED`, `CLAUDE_CODE_PROPAGATE_TRACEPARENT`, `CLAUDE_CODE_OTEL_*`, `OTEL_EXPORTER_OTLP_*` (endpoints, protocolos e mTLS por sinal), `OTEL_{LOGS,METRICS,TRACES}_EXPORTER`, `OTEL_LOG_{USER_PROMPTS,ASSISTANT_RESPONSES,TOOL_DETAILS,TOOL_CONTENT,RAW_API_BODIES}`, `OTEL_METRICS_INCLUDE_*`, `OTEL_ATTRIBUTE_VALUE_LENGTH_LIMIT`, `DEBUG`, `CLAUDE_CODE_DEBUG_*`.
3. **Execução de Ferramentas, Subagentes, Watchdogs e Limites (~58 vars)**: `BASH_{DEFAULT_TIMEOUT_MS,MAX_TIMEOUT_MS,MAX_OUTPUT_LENGTH}`, `API_{TIMEOUT_MS,FORCE_IDLE_TIMEOUT}`, `CLAUDE_ENABLE_{BYTE,STREAM}_WATCHDOG*`, `CLAUDE_STREAM_IDLE_TIMEOUT_MS`, `CLAUDE_CODE_MAX_{RETRIES,OUTPUT_TOKENS,CONTEXT_TOKENS,TOOL_USE_CONCURRENCY,TURNS,CONCURRENT_SUBAGENTS,SUBAGENTS_PER_SESSION,SUBAGENT_SPAWN_DEPTH,WEB_SEARCHES_PER_SESSION}`, `CLAUDE_CODE_RETRY_WATCHDOG`, `CLAUDE_ASYNC_AGENT_STALL_TIMEOUT_MS`, `TASK_MAX_OUTPUT_LENGTH`, `MAX_STRUCTURED_OUTPUT_RETRIES`, `MAX_THINKING_TOKENS`, `CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS`, `CLAUDE_CODE_GLOB_*`, `USE_BUILTIN_RIPGREP`.
4. **MCP e Tool Search (~14 vars)**: `MCP_{TIMEOUT,TOOL_TIMEOUT,CONNECT_TIMEOUT_MS,CONNECTION_NONBLOCKING,SERVER_CONNECTION_BATCH_SIZE,REMOTE_SERVER_CONNECTION_BATCH_SIZE,CLIENT_SECRET,OAUTH_CALLBACK_PORT}`, `MAX_MCP_OUTPUT_TOKENS`, `ENABLE_TOOL_SEARCH`, `CLAUDE_CODE_MCP_{ALLOWLIST_ENV,AUTO_BACKGROUND_MS,TOOL_IDLE_TIMEOUT}`, `ENABLE_CLAUDEAI_MCP_SERVERS`.
5. **Prompt Caching e Reasoning (~13 vars)**: `DISABLE_PROMPT_CACHING{,_FABLE,_HAIKU,_OPUS,_SONNET}`, `ENABLE_PROMPT_CACHING_1H`, `FORCE_PROMPT_CACHING_5M`, `DISABLE_INTERLEAVED_THINKING`, `CLAUDE_CODE_EFFORT_LEVEL`, `CLAUDE_EFFORT`, `CLAUDE_CODE_ALWAYS_ENABLE_EFFORT`, `CLAUDE_CODE_DISABLE_{ADAPTIVE_THINKING,THINKING,1M_CONTEXT}`.
6. **Hooks, Subprocessos, Sessão e Segurança (~35 vars)**: `CLAUDECODE`, `CLAUDE_PID`, `CLAUDE_PROJECT_DIR`, `CLAUDE_ENV_FILE`, `CLAUDE_CONFIG_DIR`, `CLAUDE_CODE_{SESSION_ID,CHILD_SESSION,FORCE_SESSION_PERSISTENCE,SHELL,SHELL_PREFIX,GIT_BASH_PATH,POWERSHELL_RESPECT_EXECUTION_POLICY,SUBPROCESS_ENV_SCRUB,PROCESS_WRAPPER,SAFE_MODE,SIMPLE,SIMPLE_SYSTEM_PROMPT,STOP_HOOK_BLOCK_CAP,SESSIONEND_HOOKS_TIMEOUT_MS,ENABLE_SDK_FILE_CHECKPOINTING,RESUME_INTERRUPTED_TURN*,RESUME_PROMPT,PRINT_BG_WAIT_CEILING_MS,EXIT_AFTER_STOP_DELAY,SKIP_PROMPT_HISTORY,TMPDIR,PERFORCE_MODE,SCRIPT_CAPS}`.
7. **TUI, Acessibilidade, IDE e Rede (~36 vars)**: `CLAUDE_AX_SCREEN_READER`, `CLAUDE_CODE_{ACCESSIBILITY,ALT_SCREEN_FULL_REPAINT,DISABLE_ALTERNATE_SCREEN,DISABLE_MOUSE,DISABLE_MOUSE_CLICKS,DISABLE_TERMINAL_TITLE,DISABLE_VIRTUAL_SCROLL,FORCE_STRIKETHROUGH,FORCE_SYNC_OUTPUT,HIDE_CWD,NATIVE_CURSOR,NO_FLICKER,SCROLL_SPEED,SYNTAX_HIGHLIGHT,TMUX_TRUECOLOR}`, `FORCE_HYPERLINK`, `CLAUDE_AFK_{COUNTDOWN,TIMEOUT}_MS`, `CLAUDE_CODE_AUTO_CONNECT_IDE`, `CLAUDE_CODE_IDE_*`, `HTTP_PROXY`, `HTTPS_PROXY`, `NO_PROXY`, `NODE_EXTRA_CA_CERTS`, `CLAUDE_CODE_{CERT_STORE,CLIENT_CERT,CLIENT_KEY,CLIENT_KEY_PASSPHRASE,PROXY_RESOLVES_HOSTS}`.
8. **Plugins, Skills, Teams, Background, Remote e Updates (~40 vars)**: `CLAUDE_CODE_PLUGIN_*`, `CLAUDE_CODE_SYNC_SKILLS*`, `SLASH_COMMAND_TOOL_CHAR_BUDGET`, `CLAUDE_CODE_EXPERIMENTAL_AGENT_TEAMS`, `CLAUDE_CODE_{TEAM_NAME,TASK_LIST_ID,TEAM_TEARDOWN_PARK_TIMEOUT_MS}`, `CLAUDE_DISABLE_ADOPT`, `CLAUDE_CODE_DISABLE_BG_*`, `CLAUDE_CODE_{REMOTE,REMOTE_SESSION_ID,BRIDGE_SESSION_ID}`, `CLAUDE_REMOTE_CONTROL_SESSION_NAME_PREFIX`, `CCR_FORCE_BUNDLE`, `DISABLE_{AUTOUPDATER,UPDATES,TELEMETRY,GROWTHBOOK,ERROR_REPORTING,COST_WARNINGS,AUTO_COMPACT,COMPACT,DOCTOR_COMMAND,EXTRA_USAGE_COMMAND,FEEDBACK_COMMAND,INSTALL_GITHUB_APP_COMMAND,LOGIN_COMMAND,LOGOUT_COMMAND,UPGRADE_COMMAND,INSTALLATION_CHECKS}`, `DO_NOT_TRACK`, `IS_DEMO`.
9. **Agent SDK específicas (~6 vars)**: `CLAUDE_AGENT_SDK_DISABLE_BUILTIN_AGENTS`, `CLAUDE_AGENT_SDK_MCP_NO_PREFIX`, `CLAUDE_CODE_FORWARD_SUBAGENT_TEXT`, `CLAUDE_CODE_ENABLE_APPEND_SUBAGENT_PROMPT`, `CLAUDE_CODE_FORK_SUBAGENT`, `CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST`.

**Variáveis do schema efetivamente lidas no `nycode`** (verificadas via `rg process.env` em `packages/coding-agent/src/`): apenas ~15 variáveis (`CLAUDE_CODE_DISABLE_CLAUDE_MDS`, `CLAUDE_CODE_ADDITIONAL_DIRECTORIES_CLAUDE_MD`, `CLAUDE_CODE_DISABLE_POLICY_SKILLS`, `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS`, `CLAUDE_CODE_DISABLE_TERMINAL_TITLE`, `CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING`, `CLAUDE_CODE_STOP_HOOK_BLOCK_CAP`, `CLAUDE_CODE_SUBAGENT_MODEL`, `CLAUDE_CONFIG_DIR`, `ANTHROPIC_DEFAULT_HAIKU_MODEL`, `OTEL_EXPORTER_OTLP_ENDPOINT`, `OTEL_EXPORTER_OTLP_HEADERS`, `HTTP_PROXY`, `HTTPS_PROXY`, + `CLAUDE_PROJECT_DIR`/`CLAUDE_CODE_SESSION_ID` exportadas para hooks). Em compensação, o `nycode` define seu próprio namespace `NYCODE_*` (`settings-nycode.ts:124-197`) e já sanitiza `REPO_HOSTILE_ENV_KEYS` + `XDG_*` + `NYCODE_*` em `extensions/env-settings/index.ts:129-156`.

### 7.6 Chaves Exclusivas de Política Gerenciada (Managed-Only / MDM)

Das **27** chaves managed-only no schema (`allowedMcpServers`, `deniedMcpServers`, `allowManagedMcpServersOnly`, `managedMcpServers`, `allowAllClaudeAiMcps`, `allowManagedHooksOnly`, `allowManagedPermissionRulesOnly`, `allowedChannelPlugins`, `channelsEnabled`, `strictKnownMarketplaces`, `blockedMarketplaces`, `pluginTrustMessage`, `pluginSuggestionMarketplaces`, `strictPluginOnlyCustomization`, `parentSettingsBehavior`, `forceLoginMethod`, `forceLoginOrgUUID`, `forceLoginGatewayUrl`, `forceRemoteSettingsRefresh`, `policyHelper`, `requiredMinimumVersion`, `requiredMaximumVersion`, `enforceAvailableModels`, `disableAgentView`, `disableSideloadFlags`, `claudeMd`, `wslInheritsWindowsSettings`, além das 4 de Desktop `browserExternalPageTools`/`disableBrowserExternalNavigation`/`disableMobileSimulatorTools`/`requireCoworkFullVmSandbox`, `sshConfigs`/`sshHostAllowlist` e subchaves `sandbox.{bwrapPath,socatPath,enabledPlatforms,network.allowManagedDomainsOnly,filesystem.allowManagedReadPathsOnly}`):
- O `nycode` (`extensions/_shared/settings/managed-settings.ts`) honra efetivamente apenas **4** delas (`claudeMd`, `allowManagedHooksOnly`, `disableAllHooks` no tier managed, e `enabledPlugins`/`outputStyle`/`autoMemory*`/`claudeMdExcludes`/`skillOverrides`/`disableSkillShellExecution`/`askUserQuestionTimeout`/`env`/`statusLine` com precedência managed), além de ler `managed-settings.d/*.json`.
- **Lacuna de plataforma**: Não há leitura de MDM (macOS plist, Windows HKLM/HKCU), nem `policyHelper` executável, nem `forceRemoteSettingsRefresh`, nem `disableSideloadFlags`, nem restrições managed de MCP/marketplaces/modelos/versão.

---
