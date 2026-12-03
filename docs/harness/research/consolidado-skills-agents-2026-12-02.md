# Consolidado: skills e agents de terceiros para o Harness pessoal e para o Core do Nycode (2026-12-02)

Entrada: três relatórios entregues pelo dono em 2026-12-02. São o lote 1 ([top-skills-agents-2026-12-02-lote1.md](top-skills-agents-2026-12-02-lote1.md)), colado duas vezes com conteúdo idêntico, e a curadoria ([curadoria-400-links-2026-12-02.md](curadoria-400-links-2026-12-02.md)).

O conteúdo de terceiros foi tratado como dado. Nada foi instalado nem executado. Cada item abaixo é só proposta: segue a regra do dono para repositórios de terceiros, ou seja, auditoria primeiro e implementação só do que ele aprovar, um por um. Veredicto por item no [anexo](consolidado-skills-agents-2026-12-02-veredictos.md).

## Resultado em uma tela

- **Core do Nycode: nenhuma peça nova.** Há quatro ideias (C1–C4) para peças que o Core já tem: `security-audit` (C1, C4), `pr-review`/`code-reviewer` (C2) e `plan-reviewer` (C3). Cada uma só entra com A/B de bench (custo x acerto), pela regra de que mudança no Core exige ganho medido.
- **Harness pessoal: 4 adições.** São três skills da Cloudflare (H1), `terraform-test` da HashiCorp (H2), `semgrep-rule-creator` da Trail of Bits (H3) e `postgresql-table-design` do wshobson como referência neutra de Postgres (H4, condicional a trabalho em Postgres).
- **Ideias para peças existentes: 24 (I1–I24).** Uma técnica concreta, levada para uma peça que já existe. I12–I24 saíram da leitura integral e da checagem contra o inventário (seção 11).
- **Já coberto: 326 de 490.** São personas e padrões que já têm dono no Core ou no harness.
- **Rejeitado: 132 de 490.** Divide-se em stack fora do escopo pela regra (86), orquestradores e personas (17) e rejeições manuais após leitura (29): vendor, instaladores sem pin, hooks, conteúdo desatualizado e custo.
- **IDEA na tabela do anexo: 29 itens; HARNESS: 3** (H1 vem de cloudflare/skills, fora dos 490 itens dos relatórios-fonte por TSV).

## 1. Método e evidência de leitura (100%)

| Etapa | Resultado |
|---|---|
| Relatórios lidos | Lote 1: 293 linhas, 80 skills e 84 agents. Curadoria: 424 linhas, 200 skills e 200 agents. As duas cópias coladas do lote 1 são idênticas. |
| Repositórios | 17 clonados (blobless, depois sparse checkout) em `/tmp/skills-intake/`, com SHA e data registrados: obra 22f0b46, mattpocock fe3b143, addyosmani e997ac5, wshobson e66c24f, VoltAgent ed74d11, awesome-copilot 248b8a4, ECC 4adeee6, claude-plugins-official e599fbc, trailofbits 149d7b2, getsentry a582c51, hashicorp 5e30fa5, gemini-cli d2d10b9, 3× vercel-labs, anthropics/skills, google-gemini. Depois vieram mais 2 para as fontes pendentes do lote 1: cloudflare/skills 47dfc2c (2026-12-02, Apache-2.0) e supabase/agent-skills c9be0e9 (MIT). |
| Links | 570 links únicos conferidos contra a árvore git do HEAD (`verify.py`): 565 existiam e os 5 restantes resolvem com a correção da seção 2. Resultado: 570/570. |
| Conteúdo | 562 arquivos principais varridos por `scan.py`: frontmatter, linhas, scripts e 7 classes de risco. Depois, **leitura integral** do arquivo principal de cada um dos 490 itens únicos, em 96 blocos de até 45 KB (`bundle.py` → `/tmp/skills-intake/full/c001..c096.md`), com nota por item em `/tmp/skills-intake/fullread-notes.md`. Prova item a item (bloco, tamanho lido, nota): [anexo de leitura](consolidado-skills-agents-2026-12-02-leitura.md). Além disso, as referências de fp-check (6), workers-best-practices, durable-objects e supabase-postgres. |
| Itens | 520 linhas: 106 + 113 + 127 + 174, uma por linha de TSV. Isso dá 490 itens únicos por (repo, nome). A diferença vem de itens que aparecem nos dois relatórios. Por relatório: só no lote 1, 120; nos dois, 42; só na curadoria, 358. |
| Comparação | Inventário real de 162 peças: as skills e agents pessoais e os `resources/skills` e `agents` do Core, abertos sempre que o veredicto dependia deles. Também as decisões anteriores: [decisoes-nucleo-harness-pessoal-2026-11-24.md](../decisoes-nucleo-harness-pessoal-2026-11-24.md), [superpowers-2026-12-02.md](superpowers-2026-12-02.md) e [research-core.md](../third-party/agent-research-20260920/research-core.md). |

Leitura dos 490 itens: os 4 subagentes de leitura falharam por cota (HTTP 429, retry de 4501 a 4877 s), então li todos na sessão principal. O método e as correções que essa leitura produziu estão na seção 1.1. A curadoria avisa que abriu só 8 arquivos; esse limite é dela, não deste consolidado, que conferiu os 570 links e leu o conteúdo de cada item.

### 1.1 Leitura item a item (490/490, texto integral)

Primeira passada: `digest.py` gerou um resumo por item (descrição, todos os títulos, abertura do corpo). Segunda passada, a que vale: `bundle.py` juntou o arquivo principal **inteiro** de cada item único em 96 blocos (c001–c096), lidos do começo ao fim na sessão principal. Cada item recebeu uma nota com o que faz, a técnica aproveitável e o veredicto (`fullread-notes.md`, 96/96 blocos). As afirmações "isto já existe" foram conferidas com `grep` nas peças reais do Core e do harness (CHECK1–25, seção 11).

A leitura integral mudou mais 44 veredictos, notas ou destinos (bloco `O.update` em `judge.py`). Os principais:

- **Viraram IDEA:** obra `writing-skills` (I12), ECC `code-reviewer`, VoltAgent `surgeon-reviewer` e `ponder-auditor` (C2), `llm-finetuning-eval-engineer` (I20), `mcp-implementation-security-review` (C4), `protobuf-grpc-api-review` (I19), `mcp-release-qa` (I21), `docs-sync-audit` e `test-gap-audit` (I13), `skill-distribution-audit` (I14), `Research Harness Engineer` e `ab-test-analysis` (I16), `gem-reviewer` (C3; a regra o rejeitava pelo prefixo `gem-`).
- **Virou HARNESS:** `postgresql-table-design` (H4, substitui a Supabase por ser neutra de vendor; CHECK20 mostrou que o harness não tem IDENTITY, índice manual de FK, `UNIQUE NULLS NOT DISTINCT` nem BRIN).
- **Confirmados COVERED pela checagem:** os geradores e experts de MCP em Python e TypeScript (o `mcp-builder` já está no SDK v2 e na spec 2026-07-28), `agent-owasp-compliance` (o Core já cita ASI01–ASI10), `auth-integration-engineer` (o Core já cobre OAuth/OIDC/SAML/JWT).
- **Rejeições manuais com motivo lido:** ver seção 9.1.

A primeira passada (resumos) já tinha mudado 17 veredictos:

- **Viraram IDEA (2):** mattpocock `pr` (seção "Merge Danger" no corpo do PR → I10) e `prototype` (protótipo descartável para responder uma pergunta de design → I11). Antes estavam como cobertos.
- **Nota corrigida (2):** o item do lote 1 "trailmark" estava rotulado `vector-forge`; `insecure-defaults` da Trail of Bits hoje não tem SKILL.md (seção 2).
- **Segunda fonte para C1 (1):** getsentry `security-review` ("Do Not Flag / Server-Controlled Values").
- **Dono errado pela regra (12):** a regra casava palavras do nome ("git" em "GitHub", "test" antes de "accessib", "doc", "mcp", "context"), e a leitura corrigiu o dono. `GitHub Actions Expert` → `ci-pipeline-design` + SUPPLY-CHAIN; `GitHub Actions Node Runtime Upgrade` → `ci-pipeline-design`/`dependency-remediator`; `Universal PR Comment Addresser` → `pr-review/references/review-feedback.md`; `Accessibility Runtime Tester` → `accessibility-audit`; `Terratest Module Testing` → `terraform-specialist` (+ H2); `docs-sync-audit` → `ripple-hunt`; `Context7-Expert` → linha dev de `providers.md`; `mcp-cli` → `tool_search` nativo; `codebase-memory-mcp` → `codegraph`; `agent-skill-stack` → `agent-routing`; `create-agentsmd` → `agent-systems`; `Cloud and SaaS Outage Triage` → Core `diagnose`/`ci-triage`.
- **Sem mudança de veredicto, mas registrado (3):** o bloco "Prompt Defense Baseline" dos agents do ECC (seção 2); a mesma etapa "Filter false positives" em `mcp-implementation-security-review` reforça C1; `embedding-anisotropy-check` (centralizar antes de reportar cosseno) e `Research Harness Engineer` (modelo nulo primeiro, calibração separada do held-out) já têm dono em `agent-systems` e `agent-systems-auditor`, e servem de referência para os relatórios de bench.

Os demais veredictos de regra conferiram com a leitura. Destacam-se os 86 de stack (o texto confirma Java, .NET, Azure etc.) e os 17 orquestradores (os corpos são personas sem método verificável).

## 2. Erros e correções nos relatórios

| Afirmação | Fato verificado |
|---|---|
| Os links de `anthropics/claude-code/plugins/{feature-dev,pr-review-toolkit}/agents/*.md` (code-reviewer, pr-test-analyzer, type-design-analyzer, code-simplifier, comment-analyzer) | Não existem mais nesse caminho: o repo `claude-code` só tem `plugins/README.md`. Os 5 arquivos estão no mesmo caminho em `anthropics/claude-plugins-official`. |
| Curadoria: 384 entradas marcadas "Catálogo/Derivado", sem abrir o arquivo | Todas existem no HEAD; nenhuma é inventada. |
| Lote 1: silent-failure-hunter tem "convenções de logging de outro codebase (issue #7178)" | O conteúdo procede: o prompt manda usar `logError`/Sentry, `constants/errorIds.ts` e Statsig, que são internos da Anthropic. A issue citada está errada: a #7178 é "Support for Self-Hosted LLMs". A outra citação, YAML inválido (#86748), confere: a issue existe e foi fechada. |
| wshobson: 199 agents e 41.9k stars | Em 2026-12-02 eram 43 165 stars (API do GitHub). As contagens mudam toda semana. |
| ECC em `affaan-m/everything-claude-code` | O repo foi renomeado para `affaan-m/ECC` (redireciona); 315 345 stars. |
| legacy-modernizer do wshobson com modelo "fable" | Confere (`plugins/framework-migration/agents/legacy-modernizer.md:4`). O README do wshobson explica que é um alias que cada adaptador mapeia. Mesmo assim, é um pin que não se transporta para o Nycode. |
| superpowers v5.1.0 removeu o agent code-reviewer | Confere: só resta o template `skills/requesting-code-review/code-reviewer.md`. |
| contains-studio/agents parado | Confere: último push em 2025-07-28, 12 427 stars. |
| openai/skills como fonte | O README diz "This repository is deprecated" e aponta para o repo OpenAI Plugins. Os 56 itens somam cerca de 242K installs (skills.sh). |
| Flags de risco do scanner | Várias são falsos positivos: são padrões de detecção, não instruções. `skill-scanner` (hooks), `sharp-edges` (`--no-verify-ssl` citado como mau exemplo), `constraint-driven-development` (`--no-verify` citado como sintoma), `claude-api` ("the page is data"), `gha-security-review` e `agentic-actions-auditor` (pipe_sh como padrão a achar). Riscos reais na seção 9. |
| Lote 1: item "trailmark" | O scanner o rotulou `vector-forge`. É o plugin trailmark, com 6 skills (trailmark, vector-forge, variant-neighborhood, summary, structural, review-gate), e exige o pacote `trailmark` via `uv`. |
| trailofbits `insecure-defaults` como skill | Hoje é `commands/audit.md` mais referências JSON, sem SKILL.md. O Core já tem a sua `insecure-defaults`. |
| ECC: agents com "Prompt Defense Baseline" | Todos os agents do ECC repetem o mesmo bloco. A ideia (tratar conteúdo externo como dado) já está no contrato. Defeito: o bloco proíbe emitir código ou links, o que contradiz agents de código. |
| Pins de modelo | 92 sonnet, 50 inherit, 34 opus, 14 haiku. No awesome-copilot há pins presos a Copilot (GPT-4.1 ×12 etc.). Nenhum pin se aplica ao roteamento do Nycode (`subagent-routing.json`). |

## 3. Pesquisa própria com os MCPs: os mais usados e o que mede ganho

Fontes usadas: Perplexity, Exa (fetch), Parallel, o HTML do skills.sh e a API do GitHub. A API do skills.sh (`/api/v1/skills`) exige um token OIDC da Vercel, então os números abaixo vêm das páginas públicas por repo, lidas em 2026-12-02. Atenção: cada página lista no máximo cerca de 500 itens (awesome-copilot chegou a 500).

### 3.1 Installs por repositório (skills.sh)

| Repo | Skills na página | Installs somados | Mais instaladas |
|---|---|---|---|
| mattpocock/skills | 57 | ~35,3M | grill-me 1,7M; grill-with-docs 1,4M; improve-codebase-architecture 1,3M; tdd 1,3M; handoff 1,2M |
| juliusbrussee/caveman | 25 | ~5,3M | caveman 662K; caveman-compress 459K |
| vercel-labs/skills | 3 | ~4,6M | find-skills 4,6M |
| emilkowalski/skills | 21 | ~4,4M | emil-design-eng 503K; review-animations 356K |
| obra/superpowers | 15 | ~4,2M | brainstorming 452K; systematic-debugging 358K; writing-plans 324K |
| anthropics/skills | 21 | ~4,1M | frontend-design 1,2M; skill-creator 449K; mcp-builder 152K |
| vercel-labs/agent-skills | 16 | ~3,6M | vercel-react-best-practices 955K; web-design-guidelines 936K |
| wshobson/agents | 185 | ~2,7M | typescript-advanced-types 104K; tailwind-design-system 77K |
| github/awesome-copilot | 500 | ~2,4M | git-commit 50K; excalidraw 35K; multi-stage-dockerfile 32K |
| cloudflare/skills | 27 | ~2,2M | cloudflare 176K; wrangler 166K; workers-best-practices 163K; durable-objects 145K |
| addyosmani/agent-skills | 26 | ~2,1M | code-review-and-quality 100K; security-and-hardening 97K |
| affaan-m/ECC | 345 | ~2,1M | video-editing 13K; security-review 9,5K |
| pbakaus/impeccable | 24 | ~2,0M | impeccable 455K |
| vercel-labs/agent-browser | 6 | ~1,8M | agent-browser 1,8M |
| supabase/agent-skills | 3 | ~0,9M | supabase-postgres-best-practices 507K |
| trailofbits/skills | 107 | ~544K | differential-review 12K; semgrep 12K; supply-chain-risk-auditor 11K |
| openai/skills (deprecated) | 56 | ~242K | pdf 14K; security-best-practices 14K; gh-fix-ci 12K |
| getsentry/skills | 35 | ~134K | security-review 26K |
| hashicorp/agent-skills | 20 | ~88K | terraform-style-guide 14K; terraform-test 10K |
| microsoft/skills | 232 | ~2K | frontend-design-review 264 |

Ranking geral (leaderboard do skills.sh, all-time): find-skills 4,6M; agent-browser 1,8M; grill-me 1,7M; frontend-design 1,2M; vercel-react-best-practices 955K; caveman 662K; emil-design-eng 503K; impeccable 455K; brainstorming 452K; skill-creator 449K. Estrelas no GitHub em 2026-12-02: mattpocock/skills 337 931, obra/superpowers 331 467, ECC 315 345, anthropics/skills 203 669, addyosmani 122 147, wshobson 43 165, VoltAgent 26 897.

O que fica de fora do Nycode entre os mais instalados, e por quê:

- **find-skills** é um instalador de skills: o dono já tem `find-skills` e a regra de intake por `presente-de-grego`.
- **caveman** prometia −65% de tokens. A JetBrains mediu 8,5%, e o Nycode já tem o ponytail medido (−20% de custo; memória `ponytail-ab-result`).
- **grill-me, frontend-design, agent-browser, emil-design-eng, impeccable, mcp-builder** já estão instalados no harness pessoal.

### 3.2 Ser popular não significa ganhar: evidência que decide

- **SkillsBench** (arXiv 2602.12670, <https://arxiv.org/html/2602.12670>): skills curadas sobem a taxa de acerto de 33,9% para 50,5% (+16,6 pp; de +4,1 a +25,7 por configuração). "Focused Skills with at most three modules outperform larger or exhaustive bundles." Pacotes inteiros perdem para skills pequenas e focadas.
- **Anthropic, 2026-10-22** ("When to fold subagents into your main agent loop", <https://claude.com/resources/articles/building-agents-when-to-fold-subagents-into-your-main-agent-loop>): "a single agent with skills frequently outperformed [...] the subagent design on quality, and often at a lower cost and latency". Subagente só se justifica em três casos: inchaço de contexto medido, trabalho paralelo com contexto descartável, ou conflito de ferramentas e instruções. Isso derruba as coleções de personas (VoltAgent, wshobson, Copilot) e os orquestradores.
- **superpowers**: já medido e rejeitado para o Core, com +27% de custo para o mesmo acerto (skillarena) e custo 1,33x (Krupa); detalhes em [superpowers-2026-12-02.md](superpowers-2026-12-02.md).
- **Risco do ecossistema** (spoko.space, 2026-12-01): a Snyk achou problema crítico em 13,4% de cerca de 4 000 skills. Há cópias falsas de "superpowers" inflando installs, e instaladores corporativos (Microsoft/Azure) inflam as contagens.

## 4. Core do Nycode

Nenhum dos 490 itens passa a régua de peça nova no Core: genérica, melhor que a atual, sem hooks ou instaladores, e com ganho medido. Os candidatos fortes já foram absorvidos antes. O `diagnose` do Core já é adaptação de mattpocock (commit 3cca18b); o `code-reviewer` do Core, de addyosmani (c004a74); e o mapa de agents do ECC está em `research-core.md`.

Duas ideias para peças existentes do Core. Cada uma só entra com A/B no bench (`bench-pr`), pela memória `nycode-merge-requires-gain`:

| # | Origem (lida na íntegra) | O que levar | Destino | Por que supera o atual | Custo e risco |
|---|---|---|---|---|---|
| C1 | trailofbits `fp-check` (repo sob CC-BY-SA 4.0: o Core é MIT, então só a ideia entra, reescrita com palavras próprias, sem copiar texto) | O "Step 0" (reescrever a alegação: causa, gatilho, impacto, modelo de ameaça; "metade dos falsos positivos cai aqui"), a tabela "Rationalizations to Reject" ("LLMs are biased toward seeing bugs and overrating severity") e o checklist de 13 itens de falso positivo (cadeia de validação, lógica condicional que torna o caminho inalcançável, TOCTOU exige prova de mudança entre checagem e uso, armazenamento interno não é entrada de atacante). Fontes de apoio que dizem o mesmo: getsentry `security-review` ("Do Not Flag / Server-Controlled Values") e awesome-copilot `mcp-implementation-security-review` ("Step 2 — Filter false positives") | `resources/skills/security-audit/references/full-audit/VALIDATION-AND-REPORTING.md`, carregado só na fase de validação | Hoje a validação consolida e deduplica, mas não tem um checklist explícito contra falso positivo | Cerca de 40 linhas de referência, carregadas sob demanda; nenhum custo fixo de contexto. Sem script e sem os hooks `Stop`/`SubagentStop` do plugin (seção 9). |
| C2 | anthropics `silent-failure-hunter` (pr-review-toolkit) | Só o checklist "Check for Hidden Failures": catch vazio; catch que só loga e segue; retorno de default ou null no erro sem log; `?.` que pula uma operação que pode falhar; cadeia de fallbacks sem explicação; retry esgotado sem avisar; fallback para mock fora de teste | `resources/skills/pr-review/references/review-feedback.md`, como lente "reliability" | A lente reliability existe, mas sem lista objetiva de padrões. O agente original fica rejeitado: YAML inválido (#86748), convenções internas da Anthropic e persona exagerada ("zero tolerance") | Cerca de 8 linhas. Risco: aumentar achados de baixo valor. Medir com pr-review em diffs conhecidos. |
| C2+ (mesmo A/B de C2) | ECC `code-reviewer`, VoltAgent `surgeon-reviewer` e `ponder-auditor`, awesome-copilot `quality-playbook` (só as lentes) | Um "pre-report gate" de 4 perguntas antes de cada achado: a linha exata existe? há um modo de falha concreto? o contexto foi lido? a severidade se defende? Achados HIGH exigem trecho, cenário e por que as guardas atuais não pegam. Lista curta de falsos positivos comuns. Lente "paridade": comparar caminhos paralelos (setup x teardown, encode x decode). Lente "adversária": rever o que foi descartado antes | `pr-review/references/review-feedback.md` e `agents/code-reviewer.md` | O Core já diz "zero findings is valid" (CHECK17), mas não tem o gate nem as lentes | Cerca de 12 linhas. Risco: o gate pode cortar achado verdadeiro; o A/B mede recall e precisão juntos. |
| C3 | awesome-copilot `gem-reviewer` (o agente fica rejeitado) | "Critério oco": o critério foi cumprido, mas a intenção foi violada (ex.: "teste adicionado" com um teste que não exercita o caminho). Para cada critério do checklist, perguntar se cumpri-lo realmente atinge o objetivo. Coletar todos os achados num passe, sem parar no primeiro bloqueante | `resources/agents/plan-reviewer.md` (passo 1, Checklist) | O plan-reviewer numera os critérios, mas só confere se foram cumpridos (CHECK I17) | 2 linhas. Mesmo A/B do review gate. |
| C4 | awesome-copilot `mcp-implementation-security-review` (reescrito) | Classificar a exposição do transporte antes de julgar a autenticação: bind em `0.0.0.0`, servidor HTTP sem host explícito, `ports:` do Docker publicando para a rede; em HTTP local, checar `Host`/`Origin` (DNS rebinding). Os SDKs de MCP não fazem isso por padrão (fonte cruzada: Java MCP Expert) | `security-audit/references/full-audit/AI-AND-LLM.md`, seção MCP | O Core já cobre classes de confiança, autorização por versão 2026-07-28 e handles (CHECK22); falta a exposição de rede | Cerca de 5 linhas sob demanda. |

Não propostos ao Core (o ganho não paga o A/B): "o que esta hipótese NÃO explica" no relatório do `diagnose` (AWS Incident Triage); "Review Focus" no `plan-workflow` (obra writing-plans; o Core já limita o tamanho do plano por tier, CHECK3); lista "Declined to judge" no `code-reviewer` (o Core já exclui preocupações não provadas, CHECK11). Ficam registrados para quando essas peças forem mexidas por outro motivo.

Não é Core: as skills da Cloudflare e da Supabase (presas a vendor), `writing-for-agents` (útil para quem escreve harness, não para todos os usuários) e todas as personas.

## 5. Harness pessoal: adições recomendadas

| # | Item | Fonte | Evidência | Por que vale | Custo e risco |
|---|---|---|---|---|---|
| H1 | `workers-best-practices` + `durable-objects` + `wrangler` | cloudflare/skills 47dfc2c, Apache-2.0, mantido pela Cloudflare, atualizado em 2026-12-02 | 163K / 145K / 166K installs. Arquivos de 68, 184 e 75 linhas, com referências sob demanda. Sem hooks e sem `curl\|sh`. | O próprio `web-platform-engineer.md:31` registra que não há skill de Cloudflare/Wrangler. A stack do dono é Workers, e o pacote Durable do Nycode roda sobre workerd. O conteúdo é "retrieval over pre-training" mais uma tabela de 15 antipadrões objetivos: `await response.text()` em corpo sem limite, `Math.random()` para token, trabalho fora de `ctx.waitUntil`, estado mutável no módulo, desestruturar `ctx`, `Env` escrito à mão em vez de `wrangler types`. | Três descrições a mais no índice de skills. Atende a regra da SkillsBench (≤3 módulos cada). Intake por `presente-de-grego` antes. |
| H2 | `terraform-test` (como referência de `terraform-specialist`) | hashicorp/agent-skills 5e30fa5, MPL-2.0 (copyleft por arquivo: o arquivo copiado mantém a MPL) | 451 linhas, dono oficial, 10K installs | Cobre sintaxe e estratégia de `terraform test` (`run`, `mock_provider`), que o agent não detalha | Só como referência sob demanda, sem nova entrada no índice |
| H3 | `semgrep-rule-creator` | trailofbits/skills 149d7b2 | 165 linhas | O harness já roda Semgrep e `variant-analysis`, mas não cria regra própria com teste. Fecha o ciclo "achou um bug → regra que impede a variante". | Uma skill. Menciona instalar semgrep, que o dono já tem. Licença CC-BY-SA 4.0: o uso pessoal é livre, mas redistribuir exige atribuição e a mesma licença. |
| H4 (condicional) | `postgresql-table-design` (como referência de `db-migration-safety`) | wshobson/agents e66c24f, MIT | Lido na íntegra: IDENTITY em vez de serial, FK não cria índice sozinha, `UNIQUE NULLS NOT DISTINCT`, tipos a evitar, BRIN, limites de particionamento. CHECK20: nada disso existe no harness | Neutro de vendor; o `db-migration-safety` cobre locks e rewrites, não desenho de tabela | Só se houver trabalho em Postgres. Alternativa: `supabase-postgres-best-practices` (supabase c9be0e9, MIT, 507K installs, 34 regras com SQL errado e certo), presa à Supabase em parte do texto. |

## 6. Ideias para peças existentes (não instalar)

| # | Origem | Técnica | Destino |
|---|---|---|---|
| I1 | mattpocock `writing-for-agents` | Um "context pointer" tem um gatilho por ramo; sinônimos do mesmo ramo contam como um só. Separar "context load" (o que fica sempre no contexto) de "cognitive load" (o que o humano precisa lembrar). | `agent-systems` |
| I2 | anthropics `skill-creator` | Eval de disparo da descrição (casos que devem e que não devem disparar) e A/B com e sem a skill | `agent-systems` |
| I3 | mattpocock `codebase-design` | Vocabulário de deep module, seam e adapter, e o "deletion test" (apagar o módulo espalha a complexidade?) | `architecture-decision` |
| I4 | mattpocock `improve-codebase-architecture` | Escolher o escopo pelos hotspots do `git log` antes de varrer (YAGNI) | `architecture-decision` |
| I5 | mattpocock `domain-modeling` | Gravar o glossário (`GLOSSARY.md`) e os ADRs durante a entrevista | `sdd-workflow` |
| I6 | hashicorp `terraform-style-guide` e `refactor-module` | Convenções oficiais de arquivos e nomes; refatorar com blocos `moved {}` sem recriar recursos | `engineering-standards/references/cloud-and-iac.md` e `terraform-specialist` |
| I7 | vercel `react-best-practices` e `composition-patterns` | Regras de performance React ordenadas por impacto (waterfalls, bundle) e composição em vez de props booleanas. Levar só a parte que não depende da Vercel. | `engineering-standards/references/react-next.md` |
| I8 | trailofbits `agentic-actions-auditor` | Checklist para GitHub Actions que rodam agentes de IA: injeção de prompt por título ou corpo de issue/PR, permissões do token | `presente-de-grego` (intake de "CI agent action") e `security-audit` SUPPLY-CHAIN |
| I9 | anthropics `claude-api` | Referência do SDK da Anthropic para quando o provider de `packages/ai` mudar | Skill do repo `add-llm-provider` (só como link) |
| I10 | mattpocock `pr` | Seção "Merge Danger" no corpo do PR: o que pode quebrar ao mergear e como reverter | `atualizador` (modelo do corpo do PR) |
| I11 | mattpocock `prototype` | Protótipo descartável para responder uma pergunta de design antes de escrever a spec; apagado depois | `sdd-workflow` |
| I12 | obra `writing-skills` | "Match the Form to the Failure": regra violada sob pressão vira proibição com tabela de racionalizações; forma errada vira receita positiva; elemento omitido vira campo obrigatório no template; condição vira predicado observável. Micro-teste de redação com controle sem orientação, 5+ repetições, variância como métrica. Par de I1 | `agent-systems` |
| I13 | awesome-copilot `docs-sync-audit` e `test-gap-audit` | Número sem o comando que o produziu é descartado; negação ("não há X") exige checar todos os lugares; seção "inspecionado sem profundidade" no relatório | `ripple-hunt` e `quality-gates` |
| I14 | awesome-copilot `skill-distribution-audit` | Comparar as skills esperadas com as descobertas **por nome**, não por total: totais iguais escondem uma omissão mais um vazamento | Skill do repo `release.md` (smoke do binário, que publica `resources/skills`) |
| I15 | awesome-copilot `OpenAPI to Application Generator` | Testar com URL de servidor fora da raiz (`/v1`) para pegar prefixo ausente ou duplicado | `contract-engineer` |
| I16 | awesome-copilot `Research Harness Engineer` e VoltAgent `ab-test-analysis` | Modelos nulos (saída constante, cópia da entrada) e um controle positivo antes de afirmar ganho; se o nulo pontua bem, a conclusão congela. Reproduzir o baseline antes. Ganho como diferença pareada com intervalo: abaixo de 1 ponto com intervalo cruzando zero é ruído. Números gravados em arquivo antes de citados. Todo guard novo é mostrado falhando numa entrada quebrada de propósito, com controle limpo (CHECK5). Não espiar nem parar cedo; métrica primária fixada antes (CHECK19) | `docs/bench/RUNBOOK.md` e `agent-systems/references/evaluation-design.md` |
| I17 | awesome-copilot `gem-reviewer` | Ver C3 (é Core) | Core `plan-reviewer` |
| I18 | mattpocock `tdd` | Anti-padrão "asserção tautológica" (o teste confere o mock que ele mesmo montou) | `tdd/references/test-design.md` (CHECK2) |
| I19 | awesome-copilot `protobuf-grpc-api-review` | Matriz mixed-version: escritor velho → leitor novo, escritor novo → leitor velho, rollback depois de novos writes. Quatro dimensões de compatibilidade: wire, JSON/texto, código gerado, comportamento | `wire-contract-change` (CHECK24) |
| I20 | wshobson `llm-finetuning-eval-engineer` | Juiz LLM calibrado com TPR e TNR num split selado; binário em vez de Likert; open coding em pelo menos 100 traces antes de definir as classes | `agent-systems/references/evaluation-design.md` (CHECK21: já tem calibração humana, falta a métrica) |
| I21 | awesome-copilot `mcp-release-qa` | QA de release de servidor MCP: sessão real (handshake, ping, list, calls), paridade de 4 inventários (fonte, runtime, metadados, docs), falhas de protocolo (JSON-RPC malformado, método desconhecido, versão não suportada) | `mcp-builder` (CHECK23: o SDK já está atual) |
| I22 | getsentry `skill-scanner` | Dois detectores que o `grego.py` não tem: metadados PNG `tEXt`/`iTXt` com texto para o modelo, e `conftest.py`/`test_*` que o pytest executa sozinho | `presente-de-grego/scripts/grego.py`, com teste (CHECK16) |
| I23 | addyosmani `performance-optimization` | Registro de todas as tentativas, inclusive as revertidas; resultado neutro = reverter | `performance-audit` (CHECK8: já tem baseline em condições iguais) |
| I24 | anthropics `doc-coauthoring` | "Reader testing": um subagente sem contexto lê o documento e responde às perguntas previstas; ambiguidades e contradições voltam como achado | `docs-architect` (CHECK9), opcional pelo custo de um subagente |

## 7. Já coberto: o mapa "um dono por papel"

Os 326 itens cobertos caem em donos que já existem (contagem por dono no anexo):

- **Planejamento, spec e issues (34):** `plan-workflow`, `sdd-workflow`, `to-issues`.
- **LLM, prompts, evals e contexto (35):** `agent-systems`, `context-economy`.
- **Testes (28):** `test-author`, `tdd`, `e2e`, `test-reviewer`. O `pr-test-analyzer` cai em `test-reviewer`.
- **Revisão (25):** Core `code-reviewer` e `pr-review`. Inclui os 4 code-reviewers idênticos do wshobson e os de ECC, VoltAgent, addyosmani e feature-dev.
- **Arquitetura (25):** `architecture-decision`, Core `Plan`.
- **Segurança (23):** `security-reviewer`, `security-audit`, `threat-modeling`, `differential-review`, `sharp-edges`, `insecure-defaults`, `supply-chain-risk-auditor`, `semgrep`.
- **Infra (20):** `terraform-specialist`, `containerization`, `reliability-operations`.
- **Outros donos:** debug e incidentes no Core `diagnose` e em `reliability-reviewer` (11); referências de linguagem em `engineering-standards` (11, mais `go.md` e `shell.md`); `mcp-builder` (10); `performance-audit` e `web-performance-audit` (10); simplificação e legado em Core `code-simplification`, `legacy-modernizer` e `zero-legado` (9); front-end em `web-platform-engineer`, `impeccable` e `frontend-design` (9); `api-contract-design` e `contract-engineer` (8); `docs-architect` (7); `db-migration-safety` (6); `observability-and-instrumentation` (5); `git-workflow` e `atualizador` (5); `accessibility-audit` (5); `presente-de-grego` (6); os donos corrigidos pela leitura (seção 1.1: `ripple-hunt`, `codegraph`, `agent-routing`, `tool_search`, context7); `claim-verifier` (Doublecheck); `quality-gates` e `doces-ou-travessuras` (test-gap-audit, audit-integrity).

Itens do topo do lote 1 que já estão cobertos:

- **verification-before-completion:** coberto pela seção Verification do contrato, `quality-gates` e `doces-ou-travessuras`.
- **systematic-debugging e diagnosing-bugs:** Core `diagnose`.
- **grill-with-docs, grilling e interview-me:** `grill-me`.
- **receiving-code-review:** `pr-review/references/review-feedback.md`.
- **using-git-worktrees:** `git-workflow` e `lane-integration`.
- **dispatching-parallel-agents:** `swarm-orchestration`.
- **finishing-a-development-branch:** `atualizador`.
- **handoff:** compaction mais `context-economy`.
- **type-design-analyzer:** `engineering-standards/typescript.md`.
- **comment-analyzer:** a regra de comentários do contrato.
- **skill-scanner:** `presente-de-grego`, que tem scanner próprio. O da Sentry exige `uv`.

## 8. Rejeitado (132)

- **Stack fora do escopo pela regra (86), mais as manuais da seção 9.1:** Java/Spring/Quarkus, .NET/C#, Azure/Bicep, AWS, PowerShell, Angular, Vue, Kotlin, Laravel/PHP/Symfony, Ruby, Swift/iOS, React Native/mobile, Django, LangChain, Temporal, BigQuery, Arize/Phoenix, Microsoft Agent Framework, Elasticsearch, Octopus, Neon, StackHawk, GitLab, multi-cloud e hybrid-cloud, service mesh, ML/MLOps/fine-tuning. Por origem: awesome-copilot 65, wshobson 26, VoltAgent 24.
- **Orquestradores e personas sem método (17 pela regra, mais os manuais):** agent-organizer, task-distributor, workflow-orchestrator, multi-agent-coordinator, codebase-orchestrator, error-coordinator, it-ops-orchestrator, agent-orchestration-context-manager, tdd-orchestrator, Blueprint Mode, Custom Agent Foundry, SWE, Software Engineer Agent, a família gem-*, WG Code Alchemist/Sentinel, structured-autonomy-plan, Meta Agentic Project Scaffold. Motivo: a orientação da Anthropic de 2026-10-22 (dobrar no loop único) e `swarm-orchestration` já é o dono.
- **Risco ou custo (6):**
  - `using-superpowers`: hook SessionStart sempre ativo.
  - `protect-mcp-setup`: instala hooks e um pacote externo.
  - `setup-matt-pocock-skills` e `using-agent-skills`: configuradores e roteadores do próprio pacote.
  - `vector-forge` (plugin trailmark): exige o pacote `trailmark` via `uv`; `codegraph` e `variant-analysis` já cobrem.
  - `doubt-driven-development`: revisão em contexto novo a cada decisão não trivial; o custo cresce com cada decisão.

Fontes do lote 1 e notas finais:

- **Já rejeitadas:**
  - Microsoft/skills: 232 skills, ~2K installs somados, presas a Azure.
  - openai/skills: deprecated.
  - ui-ux-pro-max e taste-skill: cobertos por `impeccable` e `design-taste-frontend`.
  - caveman: coberto pelo ponytail medido.
  - pdf/docx/xlsx: fora do papel de agente de código.
- **Ainda não verificadas e sem relevância para a decisão:** OpenCode e langchain deepagents.
- **Derivado, sem ganho:** lst97, derivado do wshobson.

## 9. Riscos encontrados (reais)

- **Hooks sempre ativos:** `obra/using-superpowers` (SessionStart) e o ECC (hooks e regras de sessão), além de `wshobson/protect-mcp-setup`.
- **Instaladores por rede:** o README do VoltAgent sugere `curl` de `install-agents.sh`, e há o `agent-installer`. Se algo for copiado, deve ser à mão, a partir do clone revisado.
- **Hooks de plugin escondidos:** o plugin `fp-check` traz `hooks/hooks.json` com hooks `Stop` e `SubagentStop` do tipo prompt. Cada parada vira uma chamada extra de modelo para checar se as fases foram cumpridas. Por isso só a técnica entra, nunca o plugin.
- **Licenças conferidas:** mattpocock MIT; supabase MIT; cloudflare, claude-plugins-official e skill-creator Apache-2.0; hashicorp MPL-2.0. anthropics/skills e vercel-labs/agent-skills não têm LICENSE na raiz: a licença vale por skill, só skill-creator foi conferida.
- **Licença:** trailofbits/skills é CC-BY-SA 4.0 (ShareAlike). Texto copiado para o Core, que é MIT, imporia a mesma licença. Por isso C1, H3 e I8 entram como ideia reescrita ou ficam só no uso pessoal.
- **Scripts empacotados:** 16 itens trazem scripts, por exemplo semgrep (27 scripts), skill-creator, webapp-testing e mcp-builder. Nada foi executado.
- **Frontmatter e prompt:** `silent-failure-hunter` tem YAML inválido (#86748) e convenções internas da Anthropic. O pin `fable` do wshobson não se transporta. Os pins GPT-4.1 do awesome-copilot estão velhos.
- **Ecossistema:** 13,4% das skills têm problema crítico (Snyk, via spoko.space), há cópias falsas e installs inflados. Popularidade não substitui intake.

### 9.1 Conteúdo desatualizado ou arriscado achado na leitura integral

Nada disto deve ser copiado; serve de alerta caso algum item seja reaproveitado.

- **Instaladores sem pin:** `npx -y github:microsoft/agentrc` (ai-readiness-reporter), `npx -y @octopusdeploy/mcp-server` com API key (octopus-release-notes), `npx mcp-remote` com header de API key (elasticsearch-agent).
- **Intake sem revisão:** Meta Agentic Project Scaffold e Repo Architect copiam ou instalam coleções do awesome-copilot; quality-playbook manda `git clone` + `cp -r` da skill para `.github`, `.cursor` e `.claude`, e alega "35% dos defeitos" sem fonte.
- **Conselho técnico errado ou velho:** `sanitize_input` como defesa contra prompt injection (ai-prompt-engineering-safety-review); `python-jose` (abandonado) em exemplos de auth; FID em vez de INP nos Core Web Vitals; `[Retry(3)]` para teste instável; `terraform refresh` (obsoleto, usar `plan -refresh-only`); "100% de cobertura" com pytest; Next.js com `middleware.ts` (Next 16 usa `proxy.ts`); ENUM, regex de email em CHECK e `uuid-ossp` em vez de `gen_random_uuid()` (postgresql-code-review).
- **SDKs de MCP velhos:** experts de Rust (rmcp 0.8), Ruby (0.4), Swift (0.10), C#, Kotlin e PHP não conhecem a spec 2026-07-28. Os de Python e TypeScript estão atuais, e o `mcp-builder` do harness também (CHECK23).
- **Conflito com as regras do dono:** agents que mandam "sempre pergunte" ou "confirme o plano" (SE: Architect, TDD Refactor, WG Code Sentinel, Project Architecture Planner) colidem com "nunca usar `question`"; Software Engineer Agent v1 pede ZERO-CONFIRMATION, que colide com os limites de autorização; `legacy-modernizer` sugere shims de compatibilidade, que o repo proíbe sem pedido.
- **Segredo em lugar errado:** Context7-Expert põe a chave em header de configuração versionada.
- **Pins de modelo:** claude-sonnet-4-6, GPT-4.1, GPT-5, GPT-5.4 e outros; nenhum se aplica ao roteamento do Nycode.
- **Pesquisa sem limite:** Technical spike e Task Researcher não têm critério de parada nem orçamento.

## 10. Recomendação e ordem de aprovação (item a item)

1. **H1 (Cloudflare ×3):** maior ganho direto para a stack, preenche uma lacuna documentada e é mantido pelo vendor.
2. **C1 (fp-check em `security-audit` do Core):** exige A/B no bench antes do merge.
3. **H3 (semgrep-rule-creator)** e **H2 (terraform-test, com a checagem de idempotência do Terratest: segundo `plan` vazio)**.
4. **I16 e I22:** baratos e protegem o próprio processo de decisão (bench e intake).
5. **I1–I15, I18–I21, I23–I24:** edições pequenas em peças existentes, uma por vez.
6. **C2 + C2+ + C3:** um único A/B do "review gate", com diffs de falhas conhecidas, medindo recall e precisão.
7. **C4:** junto com a próxima revisão da referência MCP do `security-audit`.
8. **H4:** só quando houver projeto com Postgres.

Nada disso foi instalado, editado ou commitado. Cada item depende de "aprovo" explícito do dono.

## 11. Checagem contra o inventário real (CHECK1–25)

Cada "isto já existe" da leitura foi conferido com `grep` nas peças reais: Core em `resources/skills` e `resources/agents` do binário 2.0.3, harness em `~/.nycode/agent/{skills,agents}`, `packages/ai` e `docs/bench/RUNBOOK.md` (scripts `checks.sh` e `checks2.sh` em `/tmp/skills-intake/`).

| CHECK | Pergunta | Achado | Resultado |
|---|---|---|---|
| 1 | `diagnose` manda questionar o design após 3 correções falhas? | Sim, `diagnose/SKILL.md:12` | Coberto |
| 2 | `tdd` cita asserção tautológica? | Não | I18 |
| 3 | `plan-workflow` limita o tamanho do plano? | Sim, por tier (~10/60/150 linhas); sem "Review Focus" | Coberto; Review Focus não proposto |
| 4 | `pr-review` faz mutação manual? | Não; `quality-gates` cobre mutação com ferramenta | Coberto |
| 5 | Algum gate exige provar o guard com violação conhecida? | Não | I16 |
| 6 | `pr-review` tem eixo de spec? | Sim, infere o problema pelo diff antes de ler a spec | Coberto |
| 7 | `observability-and-instrumentation` existe? | Sim | Coberto |
| 8 | `performance-audit` compara em condições iguais e registra tentativas? | Compara; não registra as revertidas | I23 |
| 9 | `docs-architect` faz reader testing? | Não | I24 |
| 10 | `packages/ai` agrupa tool results e lê cache? | Sim, `anthropic-messages.ts:1768` e `:971` | Coberto; I9 fica só como lista de armadilhas |
| 11 | `code-reviewer` lista o que não julgou? | Exclui preocupações não provadas e declara checks rodados | Coberto |
| 12 | `web-performance-audit` separa Lab, Field e Trace? | Sim, linha 10 | Coberto |
| 13 | `sdd-workflow` tem non-goals, assunções e glossário? | Sim | Coberto |
| 14 | Retry exige idempotência? | Sim, `reliability-operations:19` e o contrato ("effect unknown") | Coberto |
| 15 | `insecure-defaults` documenta ERE POSIX? | Pipeline próprio em scripts; diferença marginal | Sem ação |
| 16 | `grego.py` detecta PNG e conftest? | Detecta hooks, symlink para fora, scripts em `.claude`/`.nycode`, `npx`/`uvx` sem pin; não PNG nem conftest | I22 |
| 17 | Core tem gate contra falso positivo em review? | Só "zero findings is valid" | C2+ |
| 18 | Core cobre OAuth/OIDC/SAML/JWT? | Sim, `ATTACK-CLASSES.md` e mix-up PKCE em `AI-AND-LLM.md` | Coberto |
| 19 | Bench proíbe espiar e fixa métrica primária? | Tem pares, bootstrap, seed e A/A; não diz "não espiar" | I16 |
| 20 | Harness tem regras de desenho de tabela Postgres? | Não | H4 |
| 21 | `agent-systems` calibra juiz? | Calibra com amostra humana e A/B+B/A; sem TPR/TNR | I20 |
| 22 | `security-audit` tem referência MCP? | Sim, extensa (versão 2026-07-28); sem exposição de rede do transporte | C4 |
| 23 | `mcp-builder` está no SDK v2? | Sim, TS 2.4.0 e Python `MCPServer`, spec 2026-07-28 | Coberto; I21 para QA de release |
| 24 | `wire-contract-change` tem matriz mixed-version? | Tem números nunca reusados, `reserved` e rollback; sem a matriz | I19 |
| 25 | Core cita OWASP ASI01–ASI10? | Sim, `security-audit/SKILL.md:44` | Coberto |
