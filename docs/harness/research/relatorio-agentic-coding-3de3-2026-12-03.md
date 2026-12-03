<!-- markdownlint-disable -->

# Relatório 3/3 — Plugins, Hooks, Extensões, Módulos, Instruções, Regras e Prompts para Agentic Coding (SOTA dez/2026)

> **Proveniência**: relatório colado pelo dono na sessão de 2026-12-03, salvo sem alteração do texto (sem tradução nem correção; a URL com `∶` (U+2236) no CSV de prompts, linha 7, foi mantida como veio). A ferramenta de origem não foi informada. As afirmações, contagens de estrelas e installs, versões, datas e a coluna "Verif." são do próprio relatório e não foram verificadas aqui; a checagem fica no registro `juizes-agentic-coding-2026-12-03.md`.

Seu CORE generalista em dez/2026 cabe em três decisões: instale o marketplace oficial `claude-plugins-official` (feature-dev, pr-review-toolkit, security-guidance), padronize instruções em **AGENTS.md** (padrão da Linux Foundation, 60.000+ projetos segundo o press release de 09/12/2025) com rules de permissão determinísticas (Codex execpolicy, `permissions.deny` + `/sandbox` no Claude Code) e adicione três MCPs (GitHub, Context7, Playwright) mais `ccusage` para medir custo. O resto é situacional. Nenhuma lista chegou a 50/100 com qualidade **e** link verificado. Entrego menos itens, todos auditáveis, e digo quantos ficaram em cada lista.

## TL;DR

- **Plugins/Hooks/Extensões:** primeiro `feature-dev` + `pr-review-toolkit` + `security-guidance` do marketplace oficial da Anthropic. Depois os 2 hooks PreToolUse do Trail of Bits (bloqueiam `rm -rf` e push direto na main). Como extensão de IDE: Claude Code e Codex para VS Code (30,4M e 16,9M installs em 17/11/2026), com Cline como opção BYOK agnóstica de modelo. Roo Code (encerrado em 15/05/2026) e Continue (descontinuado em jun/2026) saem da lista.
- **Módulos/Regras/Instruções:** GitHub MCP + Context7 + Playwright MCP, `ccusage`, um único framework SDD (OpenSpec para brownfield, Spec Kit para greenfield), AGENTS.md como fonte única (CLAUDE.md importa `@AGENTS.md`), Ruler para gerar os formatos de harness que não leem AGENTS.md, e Codex `.rules` + `permissions.deny` como regras de segurança.
- **Prompts:** estude primeiro os prompts que vivem no código-fonte: Codex (`gpt_5_2_prompt.md`, `gpt_5_codex_prompt.md`, compaction em `codex-rs/prompts/`), Gemini CLI (`snippets.ts`, `prompts.ts`) e OpenCode (`session/prompt/*.txt`). Coleções vazadas servem só como referência de estudo, sem proveniência verificada.

### Panorama SOTA 2026 (fato → interpretação)

1. **Em alta — plugins como unidade de distribuição.** Claude Code tem o marketplace oficial (317 entradas no `marketplace.json` em 21/11/2026, segundo a AY Automate; eram 315 em 14/10) e o `claude-community` (2.283). O Cursor lançou plugins no 2.5 (changelog de 17/02/2026), com parceiros de lançamento Amplitude, AWS, Figma, Linear e Stripe. O Copilot CLI tem marketplace padrão (`awesome-copilot`) e o Codex ganhou `codex plugin`. Na prática, o formato `marketplace.json` + `plugin.json` virou padrão de fato.
2. **Em alta — hooks em todos os harnesses.** O Gemini CLI ativou hooks por padrão na v0.26.0 (Google Developers Blog; anúncio semanal de 28/01/2026). O Codex tem `/hooks` com *trust* explícito. O Copilot usa `hooks.json` e o Cursor `.cursor/hooks.json`. Os nomes convergiram (PreToolUse/Stop). Ressalva do README do Trail of Bits: hooks **não** são fronteira de segurança, porque prompt injection consegue contorná-los.
3. **Estabilizando — AGENTS.md venceu.** Foi doado à Agentic AI Foundation (Linux Foundation) em 09/12/2025. Segundo o press release da Linux Foundation, já foi adotado por mais de 60.000 projetos open source e frameworks (Amp, Codex, Cursor, Devin, Factory, Gemini CLI, GitHub Copilot, Jules, VS Code). Ferramentas de sync (Ruler/rulesync) viraram nicho para harnesses que não leem AGENTS.md.
4. **Em declínio — forks de extensões VS Code.** Roo Code fechou em 15/05/2026 e o Continue foi descontinuado em jun/2026. Kilo Code foi adquirida pela Anaconda (jul/2026). A Anysphere (Cursor) foi comprada pela SpaceX (fechamento em 14/08/2026), e parte da doc do Cursor já fala em "Grok Build". Isso indica possível rebrand: monitore.
5. **Em alta, com hype parcial — Spec-Driven Development.** Stars: Spec Kit 152k, OpenSpec 75k, BMAD 56k. No benchmark do fornecedor Uvik (Q4/2026, 50 tickets Python), OpenSpec teve 42/50 merges contra 36/50 sem spec. Por outro lado, custou US$ 2,71 por ticket mergeado contra US$ 2,43 sem spec, e tickets pequenos (1–2 arquivos) mostraram pouca vantagem. O ganho existe, mas é modesto e o estudo não é independente.
6. **Em alta, com risco — memória via hooks.** claude-mem tem 121,4k★ e captura sessões automaticamente, o que exige redaction de segredos.
7. **Hype de stars.** Superpowers (~292k★) e ECC (~280k★) têm métricas infladas em relação ao uso real. Contagens de *install* (ex.: feature-dev 256.017) são sinal melhor.
8. **Estabilizando — prompts em pastas dedicadas.** O Codex consolidou prompts em `codex-rs/prompts/` (01/06/2026). Fica mais fácil estudar e fazer diff entre versões.

**Legenda.** Harness: CC=Claude Code, CX=Codex, GC=Gemini CLI, OC=OpenCode, CU=Cursor, CP=Copilot. *Verificado* = **sim** quando URL/caminho apareceu em resultado indexado ou doc oficial nesta pesquisa (o GitHub bloqueou fetch direto por robots); **não** quando a URL canônica foi construída e não foi aberta. Data de verificação: 03/12/2026.

---

## 1. Plugins (20 itens)

| # | Nome | Link direto | Autor | Tipo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | claude-plugins-official | https://github.com/anthropics/claude-plugins-official/tree/main/plugins | Anthropic | marketplace | CC | S | Catálogo curado, auto-registrado no startup | ~45k★ (nov/26) | Baixo | sim |
| 2 | feature-dev | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/feature-dev | Anthropic | workflow | CC | S | Feature em 7 fases: explorar, arquitetar, revisar | 256.017 installs (26/09/26) | Baixo | sim |
| 3 | pr-review-toolkit | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit | Anthropic | review | CC | S | 6 agentes: testes, erros silenciosos, tipos, simplificação | 114.856 installs (26/09/26) | Baixo | sim |
| 4 | security-guidance | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance | Anthropic | segurança (hooks) | CC | S | Avisos em edits, review do diff no Stop | — | Baixo | sim |
| 5 | hookify | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify | Anthropic | gerador de hooks | CC | A | Cria hooks a partir de regras em markdown | — | Baixo | sim |
| 6 | code-review | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review | Anthropic | review | CC | A | Review multi-agente com confidence scoring | — | Baixo | sim |
| 7 | commit-commands | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/commit-commands | Anthropic | git | CC | A | commit, push e criação de PR | — | Baixo | sim |
| 8 | claude-code-setup | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-code-setup | Anthropic | meta | CC | A | Recomenda hooks/skills/MCP para o repo | — | Baixo | sim |
| 9 | gopls-lsp (+ csharp/jdtls/kotlin/lua-lsp) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/gopls-lsp | Anthropic | LSP | CC | A | Inteligência de código Go (seu gateway) | — | Baixo | sim |
| 10 | plugin-dev + mcp-server-dev | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/plugin-dev | Anthropic | autoria | CC | B | Construir plugins e MCP servers próprios | — | Baixo | sim |
| 11 | ralph-loop | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop | Anthropic | loop (Stop hook) | CC | B | Repete a tarefa até concluir (custo alto) | — | Médio | não |
| 12 | claude-community | https://code.claude.com/docs/en/plugins/anthropic-marketplaces | Anthropic | marketplace 3rd-party | CC | B | Submissões de terceiros revisadas, desligado por padrão | 2.283 plugins | Médio | sim |
| 13 | Superpowers | https://github.com/obra/superpowers | obra | metodologia (plugin) | CC/CX/OC | A | TDD, plano e brainstorming disciplinados | ~292k★ (26/09/26) | Baixo | sim |
| 14 | awesome-copilot marketplace | https://github.com/github/awesome-copilot | GitHub | marketplace | CP CLI/VS Code | S (CP) | Plugins, hooks e instruções para Copilot | commit 02/12/26 | Baixo | sim |
| 15 | Cursor Marketplace | https://cursor.com/docs/plugins | Cursor | marketplace | CU | A | Plugins revisados manualmente, sem auto-update | 150–160 plugins (28/11/26) | Baixo | sim |
| 16 | Gemini CLI Extensions Gallery | https://geminicli.com/extensions/ | Google/comunidade | marketplace | GC | A | Extensões com MCP, comandos, hooks e policies | 100+ extensões | Médio | sim |
| 17 | Codex plugins (`codex plugin`, `/plugins`) | https://developers.openai.com/codex/cli/reference | OpenAI | gestor de plugins | CX | A | Instalar e listar plugins de marketplaces | estável (dez/26) | Baixo | sim |
| 18 | wshobson/agents | https://github.com/wshobson/agents | wshobson | marketplace | CC | B | Plugins temáticos com agentes e comandos | 43,2k★ | Médio | sim |
| 19 | ECC (everything-claude-code) | https://github.com/affaan-m/everything-claude-code | affaan-m | bundle | CC/GC | R | Garimpar hooks, rules e commands; não instalar inteiro | ~280–290k★ (out/26, secundário) | Médio | sim |
| 20 | awesome-opencode (plugins) | https://github.com/awesome-opencode/awesome-opencode | comunidade | índice de plugins | OC | B | Plugins OC: context pruning, OTel, notify | — | Médio | sim |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,claude-plugins-official,https://github.com/anthropics/claude-plugins-official/tree/main/plugins,anthropics/claude-plugins-official,marketplace,S,sim
2,feature-dev,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/feature-dev,anthropics/claude-plugins-official,workflow,S,sim
3,pr-review-toolkit,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit,anthropics/claude-plugins-official,review,S,sim
4,security-guidance,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance,anthropics/claude-plugins-official,seguranca,S,sim
5,hookify,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify,anthropics/claude-plugins-official,hooks,A,sim
6,code-review,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review,anthropics/claude-plugins-official,review,A,sim
7,commit-commands,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/commit-commands,anthropics/claude-plugins-official,git,A,sim
8,claude-code-setup,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-code-setup,anthropics/claude-plugins-official,meta,A,sim
9,gopls-lsp,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/gopls-lsp,anthropics/claude-plugins-official,lsp,A,sim
10,plugin-dev,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/plugin-dev,anthropics/claude-plugins-official,autoria,B,sim
11,ralph-loop,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/ralph-loop,anthropics/claude-plugins-official,loop,B,nao
12,claude-community,https://code.claude.com/docs/en/plugins/anthropic-marketplaces,anthropics/claude-plugins-community,marketplace,B,sim
13,superpowers,https://github.com/obra/superpowers,obra/superpowers,metodologia,A,sim
14,awesome-copilot,https://github.com/github/awesome-copilot,github/awesome-copilot,marketplace,S,sim
15,cursor-marketplace,https://cursor.com/docs/plugins,cursor,marketplace,A,sim
16,gemini-extensions-gallery,https://geminicli.com/extensions/,google-gemini,marketplace,A,sim
17,codex-plugins,https://developers.openai.com/codex/cli/reference,openai/codex,gestor,A,sim
18,wshobson-agents,https://github.com/wshobson/agents,wshobson/agents,marketplace,B,sim
19,ECC,https://github.com/affaan-m/everything-claude-code,affaan-m/everything-claude-code,bundle,R,sim
20,awesome-opencode,https://github.com/awesome-opencode/awesome-opencode,awesome-opencode,indice,B,sim
```

Nota: os plugins da Anthropic saíram de `anthropics/claude-code/plugins` (hoje só há um README lá, desde o commit de 26/10/2026) e vivem em `claude-plugins-official`. `ralph-wiggum` foi renomeado para `ralph-loop`. Custo de contexto sempre ativo (developertoolkit, 26/09/2026): feature-dev ~238 tokens, pr-review-toolkit ~2.033.

---

## 2. Hooks (20 itens)

| # | Nome | Link direto | Autor | Evento | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Hooks reference (exemplo block-rm.sh) | https://code.claude.com/docs/en/hooks | Anthropic | todos | CC | S | Contrato oficial: permissionDecision, exit 2, defer | doc oficial | Baixo | sim |
| 2 | ToB: bloquear rm -rf e push na main | https://github.com/trailofbits/claude-code-config | Trail of Bits | PreToolUse(Bash) | CC | S | Únicos 2 hooks recomendados como default | — | Baixo | sim |
| 3 | security-guidance | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance | Anthropic | PreToolUse/Stop | CC | S | Padrões inseguros em edits, review LLM no Stop | — | Baixo | sim |
| 4 | Agent SDK hooks (protect_env_files, audit MCP) | https://code.claude.com/docs/en/agent-sdk/hooks | Anthropic | PreToolUse | SDK Py/TS | A | Modelo para hooks programáticos no seu harness | doc oficial | Baixo | sim |
| 5 | hookify | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify | Anthropic | vários | CC | A | Regras markdown viram hooks | — | Baixo | sim |
| 6 | Codex hooks (`/hooks`, trust) | https://developers.openai.com/codex/cli/reference | OpenAI | PreToolUse/PermissionRequest/Stop | CX | A | Hooks com trust explícito e revisão de mudanças | estável | Baixo | sim |
| 7 | Copilot: block-dangerous / commit-gate / format-on-save | https://awesome-copilot.github.com/instruction/hooks/ | GitHub | preToolUse/postToolUse | CP | A | Três scripts de referência com timeout e env | — | Baixo | sim |
| 8 | Copilot: Automating with Hooks | https://awesome-copilot.github.com/learning-hub/automating-with-hooks/ | GitHub | postToolUse | CP | A | Formatter automático; variáveis de plugin | — | Baixo | sim |
| 9 | Gemini secret-scanner (block-secrets.sh) | https://developers.googleblog.com/tailor-gemini-cli-to-your-workflow-with-hooks/ | Google | BeforeTool | GC | A | Bloqueia escrita de segredos | post 28/01/26 | Baixo | sim |
| 10 | karanb192/claude-code-hooks | https://github.com/karanb192/claude-code-hooks | karanb192 | vários | CC | A | block-dangerous, config-guard, rate-limiter, provenance | — | Médio | sim |
| 11 | destructive_command_guard | https://github.com/Dicklesworthstone/destructive_command_guard | Dicklesworthstone | PreToolUse | CC/CX/GC/CP/CU | A | Rust, 50+ rule packs (git, k8s, terraform, cloud) | — | Médio | não |
| 12 | ToB prompt-hook no Stop (Haiku) | https://github.com/trailofbits/claude-code-config | Trail of Bits | Stop (type: prompt) | CC | B | Modelo rápido julga se a tarefa terminou | — | Baixo | sim |
| 13 | liberzon/claude-hooks | https://github.com/liberzon/claude-hooks | liberzon | PreToolUse | CC | B | Decompõe `&&`, `;`, `$()` e checa cada parte | — | Médio | não |
| 14 | tool-gate-hook | https://github.com/kornysietsma/tool-gate-hook | kornysietsma | PreToolUse | CC/CP | B | allow/deny/ask em TOML + audit JSONL | — | Médio | não |
| 15 | agent-guard | https://github.com/JeongJaeSoon/agent-guard | JeongJaeSoon | PreToolUse | CC | B | Bloqueia .env e segredos via gitleaks | — | Médio | não |
| 16 | pawl | https://github.com/ulukaya/pawl | ulukaya | PreToolUse/Stop | CC/CX | B | Python stdlib, sem rede, bloqueia exfiltração de token | — | Médio | não |
| 17 | gemini-safety-net | https://github.com/kenryu42/gemini-safety-net | kenryu42 | BeforeTool | GC | B | cc-safety-net como extensão Gemini | — | Médio | não |
| 18 | claude-code-hooks-mastery | https://github.com/disler/claude-code-hooks-mastery | disler | todos | CC | R | Um script por evento, didático | 4,0k★; push 04/03/26 (>90d) | Médio | sim |
| 19 | multi-agent observability | https://github.com/disler/claude-code-hooks-multi-agent-observability | disler | todos | CC | R | Eventos de hooks para dashboard em tempo real | ~1,6k★ | Médio | sim |
| 20 | claude-code-hooks-library | https://github.com/CodyLunders/claude-code-hooks-library | CodyLunders | vários | CC | B | 60+ hooks JSON (segurança, git, logs) | — | Médio | sim |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,hooks-reference,https://code.claude.com/docs/en/hooks,anthropic-docs,doc,S,sim
2,tob-block-rm-push-main,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,PreToolUse,S,sim
3,security-guidance,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance,anthropics/claude-plugins-official,PreToolUse/Stop,S,sim
4,agent-sdk-hooks,https://code.claude.com/docs/en/agent-sdk/hooks,anthropic-docs,SDK,A,sim
5,hookify,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/hookify,anthropics/claude-plugins-official,gerador,A,sim
6,codex-hooks,https://developers.openai.com/codex/cli/reference,openai/codex,hooks,A,sim
7,copilot-hook-scripts,https://awesome-copilot.github.com/instruction/hooks/,github/awesome-copilot,preToolUse,A,sim
8,copilot-automating-hooks,https://awesome-copilot.github.com/learning-hub/automating-with-hooks/,github/awesome-copilot,postToolUse,A,sim
9,gemini-secret-scanner,https://developers.googleblog.com/tailor-gemini-cli-to-your-workflow-with-hooks/,google,BeforeTool,A,sim
10,karanb192-hooks,https://github.com/karanb192/claude-code-hooks,karanb192/claude-code-hooks,colecao,A,sim
11,destructive_command_guard,https://github.com/Dicklesworthstone/destructive_command_guard,Dicklesworthstone,PreToolUse,A,nao
12,tob-stop-prompt-hook,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,Stop,B,sim
13,liberzon-claude-hooks,https://github.com/liberzon/claude-hooks,liberzon,PreToolUse,B,nao
14,tool-gate-hook,https://github.com/kornysietsma/tool-gate-hook,kornysietsma,PreToolUse,B,nao
15,agent-guard,https://github.com/JeongJaeSoon/agent-guard,JeongJaeSoon,PreToolUse,B,nao
16,pawl,https://github.com/ulukaya/pawl,ulukaya,PreToolUse,B,nao
17,gemini-safety-net,https://github.com/kenryu42/gemini-safety-net,kenryu42,BeforeTool,B,nao
18,hooks-mastery,https://github.com/disler/claude-code-hooks-mastery,disler,referencia,R,sim
19,multi-agent-observability,https://github.com/disler/claude-code-hooks-multi-agent-observability,disler,observabilidade,R,sim
20,hooks-library,https://github.com/CodyLunders/claude-code-hooks-library,CodyLunders,colecao,B,sim
```

Opinião: hooks de bloqueio sem `/sandbox` (CC) ou sem sandbox do Codex são contornáveis por prompt injection e por `bash -c`. O Trail of Bits documenta que, sem sandbox, `deny` só cobre as ferramentas nativas. Use hooks para fluxo e sandbox para segurança.

---

## 3. Extensões (10 válidas + 2 alertas)

| # | Nome | Link direto | Autor | Tipo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Claude Code para VS Code | https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code | Anthropic | IDE | VS Code | S | Agente first-party no editor | 30,4M installs (17/11/26) | Baixo | não |
| 2 | OpenAI Codex (IDE) | https://marketplace.visualstudio.com/items?itemName=openai.chatgpt | OpenAI | IDE | VS Code/Cursor/JetBrains/Xcode | S | Codex no editor | 16,9M installs (17/11/26) | Baixo | não |
| 3 | Cline | https://github.com/cline/cline | Cline | IDE+CLI+SDK | VS Code/JetBrains/Zed/Neovim | A | Agente BYOK, aprovação por ação | 6,09M installs; ~72,0k★; v4.1.28 (26/11/26) | Baixo | não |
| 4 | Kilo Code | https://github.com/Kilo-Org/kilocode | Kilo/Anaconda | IDE+CLI | VS Code/JetBrains | A | Sucessor de Roo, 500+ modelos | 1,78M installs; ~28,2k★; v7.8.40 (27/11/26) | Médio (defaults permissivos) | não |
| 5 | GitHub Copilot Chat (agent) | https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat | GitHub | IDE | VS Code | S (se usa CP) | Agent mode e plugins `@agentPlugins` | — | Baixo | não |
| 6 | Gemini Workspace extension | https://github.com/gemini-cli-extensions/workspace | Google | CLI ext | GC | B | Docs, Sheets, Drive, Gmail no CLI | 652★ (12/11/26) | Médio (OAuth) | não |
| 7 | Ralph (Gemini) | https://geminicli.com/extensions/ | gemini-cli-extensions | CLI ext (AfterAgent) | GC | B | Loop Ralph via hook | — | Médio | sim |
| 8 | oh-my-gemini-cli | https://pauldatta.github.io/gemini-cli-field-workshop/extensions-ecosystem/ | comunidade | CLI ext | GC | B | 12 agentes, 43 comandos, hooks | — | Médio | sim |
| 9 | gemini-safety-net | https://github.com/kenryu42/gemini-safety-net | kenryu42 | CLI ext | GC | B | Guardrail BeforeTool | — | Médio | não |
| 10 | opencode.nvim | https://www.opencode.asia/ecosystem/awesome/ | comunidade | editor | Neovim/OC | B | Frontend Neovim para OpenCode | — | Médio | sim |
| ⚠ | Roo Code | https://github.com/RooCodeInc/Roo-Code | RooCode | IDE | VS Code | — | **Encerrado em 15/05/2026**: migrar | 24,2k★ (arquivado) | Alto | não |
| ⚠ | Continue | https://github.com/continuedev/continue | Continue | IDE | VS Code/JetBrains | — | **Descontinuado em jun/2026** (2.0.0 final) | 36,6k★ | Alto | não |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,claude-code-vscode,https://marketplace.visualstudio.com/items?itemName=anthropic.claude-code,anthropic,ide,S,nao
2,codex-ide,https://marketplace.visualstudio.com/items?itemName=openai.chatgpt,openai,ide,S,nao
3,cline,https://github.com/cline/cline,cline/cline,ide,A,nao
4,kilo-code,https://github.com/Kilo-Org/kilocode,Kilo-Org/kilocode,ide,A,nao
5,copilot-chat,https://marketplace.visualstudio.com/items?itemName=GitHub.copilot-chat,github,ide,S,nao
6,gemini-workspace,https://github.com/gemini-cli-extensions/workspace,gemini-cli-extensions/workspace,cli-ext,B,nao
7,gemini-ralph,https://geminicli.com/extensions/,gemini-cli-extensions/ralph,cli-ext,B,sim
8,oh-my-gemini-cli,https://pauldatta.github.io/gemini-cli-field-workshop/extensions-ecosystem/,comunidade,cli-ext,B,sim
9,gemini-safety-net,https://github.com/kenryu42/gemini-safety-net,kenryu42,cli-ext,B,nao
10,opencode-nvim,https://www.opencode.asia/ecosystem/awesome/,comunidade,editor,B,sim
```

Amp, JetBrains AI/Junie, Zed nativo e extensões de browser não entraram porque não consegui verificá-los nesta rodada.

---

## 4. Outros módulos (22 itens)

| # | Nome | Link direto | Autor | Tipo de módulo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | GitHub MCP Server | https://github.com/github/github-mcp-server | GitHub | MCP | todos | S | Repos, issues, PRs, Actions | 33,2k★; 319.381 installs (26/09/26); v1.11.0 | Médio (token write) | não |
| 2 | Context7 | https://github.com/upstash/context7 | Upstash | MCP docs | todos | S | Docs versionadas, evita API alucinada | 62,4k★; 417.801 installs (26/09/26) | Médio (serviço externo) | não |
| 3 | Playwright MCP | https://github.com/microsoft/playwright-mcp | Microsoft | MCP browser | todos | S | Verificar UI e fluxos E2E | 37,6k★; 319.887 installs (26/09/26) | Médio | não |
| 4 | ccusage | https://github.com/ccusage/ccusage | ccusage | custo/uso | CC (+CX) | S | Custo por dia/sessão/modelo, janela de 5h | 19,7k★; v20.0.48 (02/11/26) | Baixo | sim |
| 5 | OpenSpec | https://github.com/Fission-AI/OpenSpec | Fission-AI | SDD brownfield | todos | S | Deltas de spec: propose→apply→archive | 74.944★ (16/11/26); v1.16.0 | Baixo | sim |
| 6 | GitHub Spec Kit | https://github.com/github/spec-kit | GitHub | SDD greenfield | todos | A | constitution→spec→plan→tasks | 152.244★ (27/11/26); v1.4.0 | Baixo | sim |
| 7 | /sandbox + deny (padrão ToB) | https://github.com/trailofbits/claude-code-config | Trail of Bits | sandbox/preset | CC | S | Impõe deny no nível do SO | — | Baixo | sim |
| 8 | Chrome DevTools MCP | https://github.com/ChromeDevTools/chrome-devtools-mcp | Google | MCP debug | todos | A | Console, rede, traces de performance | ~52k★ (2026) | Médio | não |
| 9 | claude-code-router | https://github.com/musistudio/claude-code-router | musistudio | router/proxy | CC | A | Roteia tarefas para modelos mais baratos | >38k★ (01/12/26); v3.1.3 | Médio (vê todo o tráfego) | sim |
| 10 | claude-mem | https://github.com/thedotmack/claude-mem | thedotmack | memória | CC/GC/OC | A | Memória entre sessões via hooks | 121,4k★; v17.2.0 (02/12/26) | Médio-Alto | sim |
| 11 | GSD (get-shit-done) | https://github.com/gsd-build/get-shit-done | gsd-build | context engineering | CC/OC/GC | A | Execução por fases com contexto limpo | 59,6k★ (03/05/26); v1.40.0 | Médio (instalador npx) | sim |
| 12 | Serena | https://github.com/oraios/serena | Oraios | MCP code intel/LSP | todos | A | Navegação e edição por símbolo | — | Baixo | não |
| 13 | ToB statusline.sh | https://github.com/trailofbits/claude-code-config | Trail of Bits | status line | CC | A | Status de 2 linhas: contexto e custo | — | Baixo | sim |
| 14 | BMAD-METHOD | https://github.com/bmad-code-org/BMAD-METHOD | bmad-code-org | SDD por papéis | todos | B | PM/Arquiteto/Dev; enterprise | 55.842★ (27/11/26); v6.12 | Baixo | sim |
| 15 | explanatory/learning-output-style | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/explanatory-output-style | Anthropic | output style | CC | B | Explicações didáticas das escolhas | — | Baixo | sim |
| 16 | agentmemory | https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/guide/core/memory-systems.md | (via guia) | memória | CC | B | Hybrid RRF, injection opt-in | 30k★ (03/11/26) | Médio | sim |
| 17 | LiteLLM | https://github.com/BerriAI/litellm | BerriAI | gateway | todos | B | Proxy OpenAI-compatible, orçamento de time | — | Médio | não |
| 18 | opencode-plugin-otel | https://github.com/awesome-opencode/awesome-opencode | comunidade | tracing OTLP | OC | B | Traces e métricas espelhando o CC | — | Médio | sim |
| 19 | Dynamic Context Pruning | https://github.com/awesome-opencode/awesome-opencode | comunidade | compressão de contexto | OC | B | Poda outputs antigos de ferramentas | — | Baixo | sim |
| 20 | OCX | https://github.com/awesome-opencode/awesome-opencode | comunidade | package manager | OC | B | Instala e fixa extensões OC | — | Médio | sim |
| 21 | entireio/cli | https://github.com/entireio/cli | entireio | captura de sessão | CC | B | Sessões em branch git pesquisável | — | Médio | não |
| 22 | Uvik SDD Benchmark | https://uvik.net/blog/spec-driven-development-benchmark/ | Uvik | eval (ref.) | — | R | 50 tickets Python: SDD vs sem spec | Q4/2026 | — | sim |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,github-mcp-server,https://github.com/github/github-mcp-server,github/github-mcp-server,mcp,S,nao
2,context7,https://github.com/upstash/context7,upstash/context7,mcp,S,nao
3,playwright-mcp,https://github.com/microsoft/playwright-mcp,microsoft/playwright-mcp,mcp,S,nao
4,ccusage,https://github.com/ccusage/ccusage,ccusage/ccusage,custo,S,sim
5,openspec,https://github.com/Fission-AI/OpenSpec,Fission-AI/OpenSpec,sdd,S,sim
6,spec-kit,https://github.com/github/spec-kit,github/spec-kit,sdd,A,sim
7,sandbox-deny-tob,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,sandbox,S,sim
8,chrome-devtools-mcp,https://github.com/ChromeDevTools/chrome-devtools-mcp,ChromeDevTools,mcp,A,nao
9,claude-code-router,https://github.com/musistudio/claude-code-router,musistudio/claude-code-router,router,A,sim
10,claude-mem,https://github.com/thedotmack/claude-mem,thedotmack/claude-mem,memoria,A,sim
11,gsd,https://github.com/gsd-build/get-shit-done,gsd-build/get-shit-done,context,A,sim
12,serena,https://github.com/oraios/serena,oraios/serena,mcp-lsp,A,nao
13,tob-statusline,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,statusline,A,sim
14,bmad,https://github.com/bmad-code-org/BMAD-METHOD,bmad-code-org/BMAD-METHOD,sdd,B,sim
15,output-styles,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/explanatory-output-style,anthropics/claude-plugins-official,output-style,B,sim
16,agentmemory,https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/guide/core/memory-systems.md,FlorianBruniaux,memoria,B,sim
17,litellm,https://github.com/BerriAI/litellm,BerriAI/litellm,gateway,B,nao
18,opencode-plugin-otel,https://github.com/awesome-opencode/awesome-opencode,awesome-opencode,tracing,B,sim
19,dynamic-context-pruning,https://github.com/awesome-opencode/awesome-opencode,awesome-opencode,contexto,B,sim
20,ocx,https://github.com/awesome-opencode/awesome-opencode,awesome-opencode,pkg-manager,B,sim
21,entireio-cli,https://github.com/entireio/cli,entireio/cli,sessao,B,nao
22,uvik-sdd-benchmark,https://uvik.net/blog/spec-driven-development-benchmark/,uvik,eval,R,sim
```

Para seu gateway em Go: claude-code-router e LiteLLM servem como referência de design (roteamento por categoria de tarefa, orçamento por time), não como dependência.

---

## 5. Instruções (12 itens)

| # | Nome | Link direto | Autor | Tipo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | AGENTS.md (anúncio AAIF) | https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation | Linux Foundation | padrão | 25+ tools | S | Formato único de instrução de projeto | 60.000+ projetos (LF, 09/12/25) | Baixo | sim |
| 2 | Doação do AGENTS.md | https://openai.com/index/agentic-ai-foundation/ | OpenAI | contexto | — | R | Por que e como o padrão é governado | 09/12/25 | Baixo | sim |
| 3 | CLAUDE.md → `@AGENTS.md` | https://enjoy.dev/blog/agents-md-vs-claude-md/ | enjoy.dev | guia | CC+outros | S | 7 formas de compartilhar instruções | — | Baixo | sim |
| 4 | awesome-copilot instructions/ | https://github.com/github/awesome-copilot | GitHub | *.instructions.md | CP | S (CP) | Padrões aplicados por glob (applyTo) | commit 30/11/26 | Baixo | sim |
| 5 | AGENTS.md do awesome-copilot | https://github.com/github/awesome-copilot/blob/HEAD/AGENTS.md | GitHub | exemplo real | todos | A | Exemplo de repo grande com estrutura e build | — | Baixo | sim |
| 6 | CLAUDE.md global ToB | https://github.com/trailofbits/claude-code-config | Trail of Bits | CLAUDE.md | CC | A | Padrões de qualidade e de tooling | — | Baixo | sim |
| 7 | claude-md-management | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-md-management | Anthropic | plugin de manutenção | CC | A | Manter CLAUDE.md enxuto e atualizado | — | Baixo | sim |
| 8 | GEMINI_SYSTEM_MD | https://medium.com/google-cloud/practical-gemini-cli-bring-your-own-system-instruction-19ea7f07faa2 | Google Cloud (Medium) | guia | GC | B | Substituir/exportar o system prompt | — | Baixo | sim |
| 9 | AGENTS.md cross-tool (Codex global) | https://codex.danielvaughan.com/2026/04/07/agents-md-open-standard-cross-tool-portability/ | D. Vaughan | guia | CX+ | B | `~/.codex/AGENTS.md` e symlinks | abr/26 | Baixo | sim |
| 10 | Impacto do AGENTS.md (arXiv 2601.20404) | https://arxiv.org/pdf/2601.20404 | acadêmico | estudo | — | R | Efeito do AGENTS.md em eficiência | 2026 | — | sim |
| 11 | Gaps de qualidade (arXiv 2604.21090) | https://arxiv.org/pdf/2604.21090 | acadêmico | estudo | — | R | 5 princípios para avaliar instruções | 2026 | — | sim |
| 12 | Memory systems guide | https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/guide/core/memory-systems.md | FlorianBruniaux | guia | CC | B | Quando usar CLAUDE.md, memória ou MCP | nov/26 | Baixo | sim |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,agents-md-aaif,https://www.linuxfoundation.org/press/linux-foundation-announces-the-formation-of-the-agentic-ai-foundation,linuxfoundation,padrao,S,sim
2,agents-md-openai,https://openai.com/index/agentic-ai-foundation/,openai,contexto,R,sim
3,claude-md-import-agents,https://enjoy.dev/blog/agents-md-vs-claude-md/,enjoy.dev,guia,S,sim
4,awesome-copilot-instructions,https://github.com/github/awesome-copilot,github/awesome-copilot,instructions,S,sim
5,awesome-copilot-agents-md,https://github.com/github/awesome-copilot/blob/HEAD/AGENTS.md,github/awesome-copilot,exemplo,A,sim
6,tob-claude-md,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,claude-md,A,sim
7,claude-md-management,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/claude-md-management,anthropics/claude-plugins-official,plugin,A,sim
8,gemini-system-md,https://medium.com/google-cloud/practical-gemini-cli-bring-your-own-system-instruction-19ea7f07faa2,google-cloud,guia,B,sim
9,agents-md-portability,https://codex.danielvaughan.com/2026/04/07/agents-md-open-standard-cross-tool-portability/,danielvaughan,guia,B,sim
10,arxiv-2601.20404,https://arxiv.org/pdf/2601.20404,arxiv,estudo,R,sim
11,arxiv-2604.21090,https://arxiv.org/pdf/2604.21090,arxiv,estudo,R,sim
12,memory-systems-guide,https://github.com/FlorianBruniaux/claude-code-ultimate-guide/blob/main/guide/core/memory-systems.md,FlorianBruniaux,guia,B,sim
```

Fato: numa checagem de 40 repositórios conhecidos (01/10/2026), 31 tinham AGENTS.md na raiz, com mediana de 8.528 bytes. Opinião: mire em menos que isso. O que precisa valer sempre vai em hook, não em texto.

---

## 6. Regras (12 itens)

| # | Nome | Link direto | Autor | Tipo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Codex Rules (execpolicy) | https://developers.openai.com/codex/exec-policy | OpenAI | permissão (Starlark) | CX | S | prefix_rule; forbidden > prompt > allow | doc oficial | Baixo | sim |
| 2 | codex-execpolicy README | https://github.com/openai/codex/blob/rust-v0.107.0/codex-rs/execpolicy/README.md | OpenAI | spec | CX | A | match/not_match, host_executable, `check` | v0.107.0 | Baixo | sim |
| 3 | ToB permissions.deny | https://github.com/trailofbits/claude-code-config | Trail of Bits | deny list | CC | S | Bloqueia credenciais e edição de shell rc | — | Baixo | sim |
| 4 | ToB path-scoped rules | https://github.com/trailofbits/claude-code-config | Trail of Bits | .claude/rules por glob | CC | A | Regras por linguagem (ex.: bash.md) | — | Baixo | sim |
| 5 | Ruler | https://github.com/intellectronica/ruler | intellectronica | sync cross-tool | 30+ agentes | S | `.ruler/` gera CLAUDE.md, .mdc, .clinerules | 2.934★ (26/09/26); v0.3.44 | Baixo | sim |
| 6 | rulesync | https://github.com/dyoshikawa/rulesync | dyoshikawa | sync cross-tool | 30+ agentes | A | Regras compartilhadas com lockfile | 1.474★ (26/09/26); v21.0.0 | Médio (homônimo no PyPI) | não |
| 7 | Cursor rules (.mdc) | https://prod.cursor.com/docs/reference/plugins | Cursor | rules | CU | A | Frontmatter; Always/Intelligent/Files/Manual | doc oficial | Baixo | sim |
| 8 | awesome-copilot: submissão por tag + SHA | https://github.com/github/awesome-copilot/blob/HEAD/CONTRIBUTING.md | GitHub | regra supply-chain | CP | A | Plugin externo exige tag e SHA de 40 chars | — | Baixo | sim |
| 9 | Codex requirements.toml | https://codex.danielvaughan.com/2026/04/18/policy-as-code-governance-cookbook-codex-cli-guardrails/ | D. Vaughan | política admin | CX | B | Regras impostas pela organização | abr/26 | Baixo | sim |
| 10 | Gemini CLI policies | https://pauldatta.github.io/gemini-cli-field-workshop/extensions-ecosystem/ | comunidade | policy em extensão | GC | B | Template `policies` de extensão | — | Baixo | sim |
| 11 | cursor.directory | https://cursor.directory | comunidade | coleção | CU | B | Rules e MCPs comunitários | — | Médio | não |
| 12 | awesome-cursorrules | https://github.com/PatrickJS/awesome-cursorrules | PatrickJS | coleção | CU (legado) | R | Exemplos de `.cursorrules` por stack | — | Médio | não |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,codex-rules,https://developers.openai.com/codex/exec-policy,openai/codex,permissao,S,sim
2,codex-execpolicy-readme,https://github.com/openai/codex/blob/rust-v0.107.0/codex-rs/execpolicy/README.md,openai/codex,spec,A,sim
3,tob-permissions-deny,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,deny,S,sim
4,tob-path-rules,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,rules,A,sim
5,ruler,https://github.com/intellectronica/ruler,intellectronica/ruler,sync,S,sim
6,rulesync,https://github.com/dyoshikawa/rulesync,dyoshikawa/rulesync,sync,A,nao
7,cursor-mdc-rules,https://prod.cursor.com/docs/reference/plugins,cursor,rules,A,sim
8,copilot-tag-sha-rule,https://github.com/github/awesome-copilot/blob/HEAD/CONTRIBUTING.md,github/awesome-copilot,supply-chain,A,sim
9,codex-requirements-toml,https://codex.danielvaughan.com/2026/04/18/policy-as-code-governance-cookbook-codex-cli-guardrails/,danielvaughan,admin,B,sim
10,gemini-policies,https://pauldatta.github.io/gemini-cli-field-workshop/extensions-ecosystem/,comunidade,policy,B,sim
11,cursor-directory,https://cursor.directory,comunidade,colecao,B,nao
12,awesome-cursorrules,https://github.com/PatrickJS/awesome-cursorrules,PatrickJS/awesome-cursorrules,colecao,R,nao
```

Alerta: `pip install rulesync` instala outro projeto (laozhej/agentsync), não o rulesync do dyoshikawa (npm). O pacote npm do Ruler é `@intellectronica/ruler`; `ruler` no npm é uma biblioteca não relacionada, publicada pela última vez em 2013.

---

## 7. Prompts (24 itens)

| # | Nome | Link direto | Autor | Tipo | Harness | Tier | Para que serve | Métrica (data) | Risco | Verif. |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | gpt_5_2_prompt.md | https://github.com/openai/codex/blob/main/codex-rs/core/gpt_5_2_prompt.md | OpenAI | system | CX | S | Planejamento, sandbox/approvals, persistência | ~137k★ repo | Baixo | sim |
| 2 | gpt_5_codex_prompt.md | https://github.com/openai/codex/blob/main/codex-rs/core/gpt_5_codex_prompt.md | OpenAI | system | CX | S | Restrições de edição e worktree sujo | — | Baixo | sim |
| 3 | Compaction do Codex | https://github.com/openai/codex/blob/main/codex-rs/prompts/templates/compact/prompt.md | OpenAI | compaction | CX | S | Resumo de handoff do histórico | movido 01/06/26 | Baixo | sim |
| 4 | snippets.ts (Gemini CLI) | https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/prompts/snippets.ts | Google | system composável | GC | S | Mandates, plan mode, defesa contra hook_context | — | Baixo | sim |
| 5 | prompts.ts (compression) | https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/core/prompts.ts | Google | compaction | GC | A | Compressão de histórico em snapshot XML | — | Baixo | sim |
| 6 | OpenCode anthropic.txt | https://github.com/anomalyco/opencode/tree/dev/packages/opencode/src/session/prompt | anomalyco (ex-sst) | system | OC | A | Prompt para Claude com uso intenso de todos | 230k★ repo (30/11/26) | Baixo | sim |
| 7 | OpenCode beast.txt | https://github.com/anomalyco/opencode/blob/c5db39f6268a36194a7fe5f833ae3197dfe250b6/packages/opencode/src/session/prompt/beast.txt | anomalyco | system autônomo | OC | A | Modo persistente para modelos GPT | — | Baixo | sim |
| 8 | plan-reminder-anthropic.txt | https://github.com/anomalyco/opencode/tree/dev/packages/opencode/src/session/prompt | anomalyco | planejamento | OC | B | Lembrete de plan mode | — | Baixo | sim |
| 9 | Codex prompts/templates (review, guardian, permissions) | https://github.com/openai/codex/tree/main/codex-rs/prompts/templates | OpenAI | review/verificação | CX | A | Review e guardian de permissões | — | Baixo | não |
| 10 | Override de system prompt no Codex | https://github.com/openai/codex/discussions/7296 | comunidade/OpenAI | técnica | CX | B | `experimental_instructions_file` e ordem das mensagens | nov/25 | Baixo | sim |
| 11 | pr-review-toolkit (6 agentes) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit | Anthropic | code review | CC | S | Prompts de review especializados | 114.856 installs | Baixo | sim |
| 12 | feature-dev (comando) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/feature-dev | Anthropic | planejamento | CC | S | Explorar → arquitetar → implementar → revisar | 256.017 installs | Baixo | sim |
| 13 | code-review (comando) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review | Anthropic | code review | CC | A | Filtra falsos positivos por confiança | — | Baixo | sim |
| 14 | commit-commands | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/commit-commands | Anthropic | commit/PR | CC | A | Mensagens de commit e PR | — | Baixo | sim |
| 15 | security-guidance (review no Stop) | https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance | Anthropic | verificação | CC | A | Revisor LLM de diff: injeção, XSS, SSRF | — | Baixo | sim |
| 16 | ToB /review-pr e /fix-issue | https://github.com/trailofbits/claude-code-config | Trail of Bits | slash commands | CC | A | Review de PR e correção de issue | — | Baixo | sim |
| 17 | ToB Stop prompt-hook | https://github.com/trailofbits/claude-code-config | Trail of Bits | verificação | CC | B | Pergunta sim/não: "terminou mesmo?" | — | Baixo | sim |
| 18 | Spec Kit (/speckit.*) | https://github.com/github/spec-kit | GitHub | spec/plan/tasks | todos | A | specify, clarify, plan, analyze | 152k★ | Baixo | sim |
| 19 | OpenSpec (propose/apply/archive) | https://github.com/Fission-AI/OpenSpec | Fission-AI | spec delta | todos | A | Prompts de mudança incremental | 75k★ | Baixo | sim |
| 20 | GSD (fases) | https://github.com/gsd-build/get-shit-done | gsd-build | orquestração | CC/OC/GC | B | Subagentes com contexto limpo por tarefa | 59,6k★ | Médio | sim |
| 21 | Hooks reference: prompt/agent hooks | https://code.claude.com/docs/en/hooks | Anthropic | verificação | CC | B | Hooks avaliados por LLM | — | Baixo | sim |
| 22 | Gemini hooks blog (Ralph/AfterAgent) | https://developers.googleblog.com/tailor-gemini-cli-to-your-workflow-with-hooks/ | Google | loop | GC | B | Continuação forçada controlada | 28/01/26 | Médio | sim |
| 23 | asgeirtj/system_prompts_leaks | https://github.com/asgeirtj/system_prompts_leaks | comunidade | coleção | — | R | Referência de estudo, não oficial, proveniência não verificada | — | Médio | sim |
| 24 | jujumilk3/leaked-system-prompts | https://github.com/jujumilk3/leaked-system-prompts | comunidade | coleção | — | R | Referência de estudo, não oficial, proveniência não verificada | — | Médio | sim |

```csv
rank,nome,url,repo,tipo,tier,verificado
1,codex-gpt-5.2-prompt,https://github.com/openai/codex/blob/main/codex-rs/core/gpt_5_2_prompt.md,openai/codex,system,S,sim
2,codex-gpt-5-codex-prompt,https://github.com/openai/codex/blob/main/codex-rs/core/gpt_5_codex_prompt.md,openai/codex,system,S,sim
3,codex-compact,https://github.com/openai/codex/blob/main/codex-rs/prompts/templates/compact/prompt.md,openai/codex,compaction,S,sim
4,gemini-snippets,https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/prompts/snippets.ts,google-gemini/gemini-cli,system,S,sim
5,gemini-prompts-ts,https://github.com/google-gemini/gemini-cli/blob/main/packages/core/src/core/prompts.ts,google-gemini/gemini-cli,compaction,A,sim
6,opencode-anthropic,https://github.com/anomalyco/opencode/tree/dev/packages/opencode/src/session/prompt,anomalyco/opencode,system,A,sim
7,opencode-beast,https∶//github.com/anomalyco/opencode/blob/c5db39f6268a36194a7fe5f833ae3197dfe250b6/packages/opencode/src/session/prompt/beast.txt,anomalyco/opencode,system,A,sim
8,opencode-plan-reminder,https://github.com/anomalyco/opencode/tree/dev/packages/opencode/src/session/prompt,anomalyco/opencode,plan,B,sim
9,codex-prompt-templates,https://github.com/openai/codex/tree/main/codex-rs/prompts/templates,openai/codex,review,A,nao
10,codex-custom-system-prompt,https://github.com/openai/codex/discussions/7296,openai/codex,tecnica,B,sim
11,pr-review-toolkit,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/pr-review-toolkit,anthropics/claude-plugins-official,review,S,sim
12,feature-dev,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/feature-dev,anthropics/claude-plugins-official,plan,S,sim
13,code-review,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/code-review,anthropics/claude-plugins-official,review,A,sim
14,commit-commands,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/commit-commands,anthropics/claude-plugins-official,commit,A,sim
15,security-guidance,https://github.com/anthropics/claude-plugins-official/tree/main/plugins/security-guidance,anthropics/claude-plugins-official,verificacao,A,sim
16,tob-commands,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,commands,A,sim
17,tob-stop-prompt,https://github.com/trailofbits/claude-code-config,trailofbits/claude-code-config,verificacao,B,sim
18,spec-kit,https://github.com/github/spec-kit,github/spec-kit,spec,A,sim
19,openspec,https://github.com/Fission-AI/OpenSpec,Fission-AI/OpenSpec,spec,A,sim
20,gsd,https://github.com/gsd-build/get-shit-done,gsd-build/get-shit-done,orquestracao,B,sim
21,cc-prompt-hooks,https://code.claude.com/docs/en/hooks,anthropic-docs,verificacao,B,sim
22,gemini-ralph-hooks,https://developers.googleblog.com/tailor-gemini-cli-to-your-workflow-with-hooks/,google,loop,B,sim
23,system_prompts_leaks,https://github.com/asgeirtj/system_prompts_leaks,asgeirtj,colecao,R,sim
24,leaked-system-prompts,https://github.com/jujumilk3/leaked-system-prompts,jujumilk3,colecao,R,sim
```

Prompts de Cline, Aider (`editblock_prompts.py`), mini-swe-agent, Goose e Pi ficaram **sem verificação** nesta rodada.

---

## Fechamento

**(a) Contagem final.** Plugins 20/50, Hooks 20/50, Extensões 10/50 (+2 alertas), Outros módulos 22/50, Instruções 12/50, Regras 12/50, Prompts 24/100. Total: 120. Ficou abaixo do pedido por três motivos: (1) o GitHub bloqueou fetch direto, então cada link precisou de confirmação indireta; (2) a regra de não completar com itens fracos; (3) a consolidação do mercado (Roo e Continue morreram) encolheu o universo real de extensões.

**(b) CORE KIT (5 por lista, em ordem de adoção)**
- Plugins: claude-plugins-official → feature-dev → pr-review-toolkit → security-guidance → gopls-lsp.
- Hooks: ToB rm-rf/push-main → security-guidance → padrão de secret-scan (Gemini/Copilot) → formatter postToolUse → Codex hooks com trust.
- Extensões: Claude Code VS Code → Codex IDE → Cline → Copilot Chat (se já paga) → Kilo Code (avaliar).
- Módulos: ccusage → GitHub MCP → Context7 → Playwright MCP → OpenSpec.
- Instruções: AGENTS.md → CLAUDE.md com `@AGENTS.md` → instructions por glob → CLAUDE.md global estilo ToB → claude-md-management.
- Regras: permissions.deny + `/sandbox` → Codex `.rules` → Ruler → path-scoped rules → regra interna de pin por tag+SHA.
- Prompts (estudo): gpt_5_2_prompt.md → snippets.ts → compaction do Codex → anthropic.txt/beast.txt → pr-review-toolkit.

**(c) Sobreposições e qual escolher**
- code-review × pr-review-toolkit: use um só. pr-review-toolkit é mais completo, mas custa ~2.033 tokens sempre ativos.
- Spec Kit × OpenSpec × BMAD × GSD: OpenSpec por padrão (brownfield, menor custo de spec), Spec Kit para greenfield com gates, BMAD só com papéis formais.
- Ruler × rulesync × symlink: com AGENTS.md + `@AGENTS.md` dá para dispensar os dois. Ruler entra quando há Cline, Kiro ou Warp no time.
- claude-mem × agentmemory: claude-mem para recall automático, agentmemory se quiser injeção opt-in.
- Playwright MCP × Chrome DevTools MCP: Playwright automatiza, DevTools depura.
- Superpowers × ECC × wshobson: uma metodologia (Superpowers); garimpe o resto.

**(d) Supply chain — política mínima**
1. Fixe versões: plugins por tag + SHA completo (como exige o awesome-copilot), MCPs com versão exata no npx/uvx, nunca `@latest` em CI.
2. Desligue auto-update de marketplaces de terceiros. O Cursor já revisa manualmente e não auto-atualiza; o `claude-community` vem desligado por padrão.
3. Revise todo `hooks.json` e script antes de confiar (Codex `/hooks` trust). Não use `--dangerously-bypass-hook-trust`.
4. Hooks e memória sempre ativos (claude-mem, ECC) capturam prompts: ligue redaction e revise a retenção.
5. Recuse `curl | sh` e instaladores npx sem lockfile. Rode em devcontainer/sandbox.
6. Fique fora do ClawHub (malware documentado). A galeria Gemini é auto-indexada por topic do GitHub, ou seja, sem curadoria: trate como não confiável.

**(e) Fontes, limitações e o que ficou sem verificação.** Fontes primárias: docs Claude Code (hooks, Agent SDK, marketplaces), OpenAI Codex (rules, CLI reference), Cursor (plugins), Google Developers Blog, Linux Foundation/OpenAI (AAIF), e repositórios anthropics, openai/codex, google-gemini, anomalyco/opencode, github/awesome-copilot e trailofbits, lidos via snapshots indexados. Stars e installs vêm de agregadores datados (developertoolkit.ai, Second Talent, agentscamp, claudecodeclub) e podem divergir do GitHub atual. Itens com "não" têm URL canônica plausível que não foi aberta. Não verificados: prompts de Cline/Aider/mini-swe-agent/Goose/Pi, Amp, JetBrains Junie, extensões de browser, cursor.directory, awesome-cursorrules, Serena, Chrome DevTools MCP e `examples/hooks/bash_command_validator_example.py` (possivelmente removido do anthropics/claude-code). Thoughtworks Radar vol. 34/35 não foi consultado. Rode `gh api repos/<owner>/<repo>` nos itens "não" antes de fixá-los no seu harness.
