# Set SOTA de design de terminal para o harness do repo (2026-11-26)

Pedido: baixar skills e agents para o harness deste repo (`.nycode/`), não para o fonte (`packages/*`); pesquisar na
web (até 50 buscas, todos os MCPs: repositórios, sites, blogs, papers) skills e agents SOTA de design de terminal,
UI e UX minimalista de terminal agêntico e terminal em geral; montar um Set SOTA e um harness para trabalhar nele.

Plano aprovado: `~/.nycode/agent/plans/2026-11-26-01a219dd.md` (T2).

## Decisões

- Os itens novos ficam só locais (`.git/info/exclude`), sem commit; este registro também fica sem commit até o dono
  pedir. Motivo: o pedido diz "pro harness, não pro fonte". Decidido sem `question` (regra do overlay, 2026-11-15).
- Terceiros: auditar (`presente-de-grego`) e apresentar; instalar só o que o dono aprovar item por item (overlay,
  2026-11-13).
- Base reaproveitada: `docs/harness/pi-terminal-sota-2026-11-13.md`, `docs/harness/pi-ui-sota.md`, skill
  `interactive-testing`.
- Lacuna: `~/.nycode/agent/skills/plan-workflow/SKILL.md` não existe.
- Atualizado em 2026-11-26 (contrato antigo → novo). Antes: tudo local via `.git/info/exclude`, AC5 exigindo
  `git status` vazio, dois agentes (revisor e implementador). Agora: o pedido seguinte do dono (harness do repositório
  com PRD, ADR e docs) torna o harness versionado (`docs/ADR.md`, ADR-0001); sem aprovação item a item, nenhum item de
  terceiros foi instalado e a skill saiu das fontes primárias (ADR-0004); só o agente revisor, porque dividir escrita
  por tipo de trabalho piora a coordenação (`../repo-harness-sota-2026-11-26.md`, Pesquisa). AC3 vale com zero itens;
  AC4 vale com um agente; AC5 vira "o nycode lista os itens novos".

## Critérios de aceite

- AC1: registro pt-BR com no máximo 50 buscas, cada uma com provedor, consulta e URL primária lida.
- AC2: cada candidato de terceiros clonado fora do repo, escaneado com `grego.py`, lido por inteiro; veredito e SHA aqui.
- AC3: só itens aprovados instalados em `.nycode/skills` ou `.nycode/agents`, fixados no SHA revisado.
- AC4: skill `terminal-design` e dois agentes de projeto (revisor somente leitura, implementador).
- AC5: o nycode lista os itens novos e `git status` não mostra nenhum.

## Pesquisa (acesso 2026-11-26)

Três lanes em paralelo, todas em `devin3/swe-2.1` (rota confirmada no handback de cada uma): `perplexity-scout`
(catálogos), `web-scout` (princípios, sem Perplexity), `scholar-scout` (papers). Total: 29 buscas de 50 (8 + 9 + 12);
leituras de página não contam. Nenhum provedor caiu; Semantic Scholar, DBLP e Google Scholar voltaram vazios uma vez
cada (linhas S1, S5, S6) e a consulta foi refeita em outro provedor.

### Ledger de buscas

| # | provedor:ferramenta | consulta | URL primária lida |
|:-|:-|:-|:-|
| C1 | perplexity:perplexity_search | skills `SKILL.md` de terminal/TUI/CLI, ANSI, acessibilidade, frameworks | <https://github.com/gfargo/tui-design-skill/blob/main/plugins/tui-design/skills/tui-design/SKILL.md> |
| C2 | parallel:web_search | mesma cobertura, independente | <https://github.com/gfargo/skills/blob/main/plugins/terminal/skills/tui-design/SKILL.md> |
| C3 | perplexity:perplexity_search | subagentes `.md` de CLI/TUI em VoltAgent, wshobson, marketplaces | <https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/cli-developer.md> |
| C4 | exa:web_search_exa | mesma cobertura, independente | <https://github.com/kevinelliott/agentmanager/blob/main/.claude/agents/cli-tui-craftsman.md> |
| C5 | perplexity:perplexity_search | skills de Bubble Tea, Lip Gloss, Ratatui, Textual, Ink, OpenTUI | <https://github.com/tpscloud/charmedimsure/blob/main/skills/charmed-bubbletea/SKILL.md> |
| C6 | octen:broad_search | mesma cobertura, independente (5 subconsultas, 1 chamada) | <https://github.com/programmersd21/ratatui-skill/blob/main/skills/ratatui/SKILL.md> |
| C7 | perplexity:perplexity_search | anthropics/skills, awesome lists, wshobson, skills.sh, Vercel, Superpowers | <https://github.com/yahyabedirhan/skills/blob/main/skills/cli-design/SKILL.md> |
| C8 | keenable:search_web_pages | mesma auditoria, independente | <https://github.com/vercel-labs/agent-skills> |
| P1 | parallel:web_search | design de UI de terminal de agentes de código (Claude Code, opencode, Amp, permissões) | <https://quidproquo.cc/posts/ai/2026-08-25-coding-agent-tui-to-transcript-en> |
| P2 | octen:broad_search | OSC 9;4, movimento reduzido, acessibilidade TUI, saída sincronizada (8 subconsultas) | <https://code.claude.com/docs/en/accessibility> |
| P3 | keenable:search_web_pages | filosofia de design Charm, Bubble Tea, Lip Gloss, Textual | <https://charm.land/blog/100k> |
| P4 | exa:web_search_exa | largura Unicode, wcwidth, grapheme clusters, emoji | <https://mitchellh.com/writing/grapheme-clusters-in-terminals> |
| P5 | brave:brave_web_search | contraste em terminal, APCA/WCAG, paleta ANSI 16 | <https://earendil.com/posts/system-theme> |
| P6 | youcom:you_search | fila e steering de input com o agente trabalhando | <https://solmaz.io/agentic-coding-tools-message-queueing> |
| P7 | context7:resolve_library_id | Textual | `textualize/textual` |
| P8 | context7:query_docs | wrap, overflow e largura em células no Textual | <https://textual.textualize.io/styles/text_overflow> |
| P9 | firecrawl:firecrawl_search | artigos de design da Textualize | <https://textual.textualize.io/blog/2024/12/12/algorithms-for-high-performance-terminal-apps> |
| S1 | paper_search:search_semantic | LLM coding agents oversight, trust, approval, steering (vazio) | — |
| S2 | paper_search:search_arxiv | human-AI collaboration, coding agents, terminal, trust | <https://arxiv.org/abs/2603.10664> |
| S3 | paper_search:search_openalex | igual a S1, refeita | <https://arxiv.org/abs/2610.27801> |
| S4 | paper_search:search_crossref | CLI usability, developer experience, TUI (baixa relevância) | — |
| S5 | paper_search:search_dblp | screen reader, terminal, blind programmers (vazio) | — |
| S6 | paper_search:search_google_scholar | igual a S5, refeita (vazio) | — |
| S7 | firecrawl:firecrawl_research_search_papers | oversight, trust, steering, cognitive load em agentes de código | <https://arxiv.org/abs/2611.10058> |
| S8 | firecrawl:firecrawl_research_search_papers | acessibilidade de CLI, leitores de tela, baixa visão | <https://arxiv.org/abs/2506.13270> |
| S9 | firecrawl:firecrawl_research_search_papers | indicadores de progresso, latência percebida | <https://arxiv.org/abs/2604.06183> |
| S10 | perplexity:perplexity_search (scholar) | confiança, aprovação, steering, diffs em agentes de código 2022-2026 | <https://arxiv.org/abs/2502.18658> |
| S11 | perplexity:perplexity_search (scholar) | usabilidade de CLI, leitores de tela, latência | <https://dl.acm.org/doi/10.1145/3411764.3445544> |
| S12 | paper_search:search_semantic | visualização de diff e carga cognitiva em código gerado | <https://arxiv.org/abs/2606.01969> |

Leituras extras sem custo de busca (web-scout): clig.dev, no-color.org, force-color.org,
sw.kovidgoyal.net/kitty/keyboard-protocol, gist egmontkob (OSC 8), gist christianparpart (DEC 2026),
steipete.me/posts/2025/signature-flicker, ampcode.com/news/look-ma-no-flicker,
mariozechner.at/posts/2025-11-30-pi-coding-agent, code.claude.com/docs/en/{terminal-config,fullscreen,interactive-mode},
opencode.ai/docs/tui, medium.com/@jdxcode/12-factor-cli-apps, conemu.github.io/en/AnsiEscapeCodes.html,
github.com/{sst/opentui, vadimdemedes/ink, charmbracelet/crush, charmbracelet/lipgloss, Myndex/apca-w3,
flipt-io/flipt DESIGN.md}, github.com/google-gemini/gemini-cli/discussions/13633, github.com/openai/codex/pull/44666,
docs.warp.dev/agents/agent-mode, ratatui.rs/concepts/rendering/under-the-hood, unicode.org/reports/tr11,
w3.org/WAI/WCAG22/Understanding/contrast-minimum.html, kovidgoyal/kitty#9948.

### Candidatos de terceiros (skills e agents)

Datas: último commit do arquivo (feed Atom do GitHub). Todas as URLs foram abertas pelo scout.

| nome | tipo | arquivo | licença | último commit | o que faz | relevância |
|:-|:-|:-|:-|:-|:-|:-|
| gfargo `tui-design` | skill | <https://github.com/gfargo/tui-design-skill/blob/main/plugins/tui-design/skills/tui-design/SKILL.md> | MIT | 2026-10-27 | design/UX de TUI e CLI; referências por framework, padrões visuais, interação, protocolos | alta |
| hyperb1iss `tui-design` | skill | <https://github.com/hyperb1iss/hyperskills/blob/main/skills/tui-design/SKILL.md> | MIT | 2026-10-27 | sistema de design agnóstico: capacidades, NO_COLOR, 16/256/truecolor, Unicode, foco, contraste | alta |
| pproenca `terminal-ui` | skill | <https://github.com/pproenca/dot-skills/blob/master/skills/.curated/terminal-ui/SKILL.md> | MIT | 2026-01-17 | performance e UX de TUI TypeScript (Ink, Clack): sem flicker, input, feedback | alta |
| pproenca `cli-for-agents` | skill | <https://github.com/pproenca/dot-skills/blob/master/skills/.experimental/cli-for-agents/SKILL.md> | MIT | 2026-05-27 | CLIs chamadas por agentes: flags não interativas, help, JSON, dry-run | alta |
| yahyabedirhan `cli-design` | skill | <https://github.com/yahyabedirhan/skills/blob/main/skills/cli-design/SKILL.md> | MIT | 2026-10-18 | CLI como contrato: comandos, flags, saída, erros, exit codes | alta |
| ratacat `terminal-ui-design` | skill | <https://github.com/ratacat/claude-skills/blob/main/skills/terminal-ui/SKILL.md> | MIT (só README) | 2026-01-31 | direção visual: ANSI, bordas, tipografia, anti-padrões estéticos | média |
| Fabio-RibeiroB `tui-designer` | plugin+skill | <https://github.com/Fabio-RibeiroB/tui-designer/blob/main/plugins/tui-designer/skills/tui-designer/SKILL.md> | MIT | 2026-03-23 | product design de TUI: layout ASCII, keymaps, tokens, contraste AA | alta |
| anomalyco `opentui` | skill oficial | <https://github.com/anomalyco/opentui/blob/main/packages/web/src/content/SKILL.md> | MIT | 2026-11-20 | API do OpenTUI (Core, React/Solid, componentes, testes) | alta para OpenTUI |
| tpscloud `charmed-bubbletea` | skill | <https://github.com/tpscloud/charmedimsure/blob/main/skills/charmed-bubbletea/SKILL.md> | MIT | 2026-10-14 | Bubble Tea v2 (Go) | média |
| tpscloud `charmed-lipgloss` | skill | <https://github.com/tpscloud/charmedimsure/blob/main/skills/charmed-lipgloss/SKILL.md> | MIT | 2026-10-12 | Lip Gloss v2 (Go): cores adaptativas, boxes, tabelas | média |
| aperepel `textual-tui` | skill | <https://github.com/aperepel/textual-tui-skill/blob/main/skill/SKILL.md> | MIT | 2025-11-04 | Textual (Python) | média |
| programmersd21 `ratatui` | skill | <https://github.com/programmersd21/ratatui-skill/blob/main/skills/ratatui/SKILL.md> | MIT | 2026-11-26 | Ratatui (Rust): brief, layout, uma cor de acento, keymap | média |
| melvinmt `ink-react-tui` | skill | <https://github.com/melvinmt/skills/blob/main/skills/ink-react-tui/SKILL.md> | MIT (só README) | 2026-02-02 | Ink/React para CLIs | alta para Ink |
| VoltAgent `cli-developer` | agent | <https://github.com/VoltAgent/awesome-claude-code-subagents/blob/main/categories/06-developer-experience/cli-developer.md> | MIT | 2026-02-10 | subagente de CLIs e apps de terminal | alta |
| kevinelliott `cli-tui-craftsman` | agent | <https://github.com/kevinelliott/agentmanager/blob/main/.claude/agents/cli-tui-craftsman.md> | MIT | 2026-01-08 | subagente CLI/TUI: ANSI, Unicode, NO_COLOR, acessibilidade | alta |

Sem match de terminal/TUI nas raízes de anthropics/skills, ComposioHQ/awesome-claude-skills,
VoltAgent/awesome-agent-skills, wshobson/agents, vercel-labs/agent-skills, obra/superpowers e
anthropics/claude-plugins-official (sem enumeração recursiva: ausência não provada). Charm, Ratatui, Textual e Ink não
distribuem skill oficial; OpenTUI sim.

### Princípios (fonte primária, acesso 2026-11-26)

Ids `Pn` são citados pela skill `terminal-design`.

Layout e densidade
- P-L1 Otimizar para 80 colunas, degradar até ~48, encurtar dicas em vez de quebrar linha: flipt-io/flipt `DESIGN.md`; <https://code.claude.com/docs/en/fullscreen>.
- P-L2 Dizer só o suficiente; densidade escaneável: <https://clig.dev>.
- P-L3 Saída de dados sem bordas de tabela, uma entrada por linha: <https://medium.com/@jdxcode/12-factor-cli-apps-dd3c227a0e46>.
- P-L4 Decidir inline vs alt screen de forma explícita: <https://charm.land/blog/100k>.
- P-L5 Limitar a largura da prosa em terminal largo: <https://code.claude.com/docs/en/terminal-config> (`maxProseWidth`).
- P-L6 Cabeçalho e rodapé fixos, área de rolagem flexível, input sempre visível: <https://textual.textualize.io/blog/2024/09/15/anatomy-of-a-textual-user-interface/>.

Cor e tema
- P-C1 Cor com intenção e parcimônia ("if everything is a different color, then the color means nothing"): <https://clig.dev>.
- P-C2 Sem cor fora de TTY, com `TERM=dumb` ou `NO_COLOR` não vazio: <https://no-color.org>.
- P-C3 `FORCE_COLOR` não vazio força ANSI; precedência NO_COLOR, flags/config, FORCE_COLOR: <https://force-color.org>.
- P-C4 Downsample truecolor, 256, 16, sem cor conforme o terminal: <https://github.com/charmbracelet/lipgloss>.
- P-C5 Não confiar na paleta ANSI 16 do usuário para contraste (bright black falha 3:1 em temas escuros): <https://earendil.com/posts/system-theme>.
- P-C6 Piso WCAG AA: 4.5:1 texto, 3:1 UI, sem arredondar: <https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html>.
- P-C7 Em fundo escuro conferir também APCA (Lc < ~45 é fraco para corpo de texto): <https://github.com/Myndex/apca-w3>.
- P-C8 Detectar fundo real do terminal e escolher variante clara/escura: <https://github.com/charmbracelet/lipgloss> (`HasDarkBackground`).

Tipografia e Unicode
- P-U1 Medir em células, segmentar por grapheme cluster (UAX #29): <https://mitchellh.com/writing/grapheme-clusters-in-terminals>.
- P-U2 Largura de emoji varia por terminal; modo 2027 e `CSI 6 n` quando precisar de precisão: mesma fonte.
- P-U3 East Asian Ambiguous como estreito por padrão: <https://www.unicode.org/reports/tr11/>.
- P-U4 Truncar em fronteira de cluster; reticências só se couberem: <https://textual.textualize.io/styles/text_overflow/>.
- P-U5 Emoji e símbolos só quando esclarecem: <https://clig.dev>.

Movimento e progresso
- P-M1 Mostrar algo em < 100 ms: <https://clig.dev>.
- P-M2 Animação só em TTY; em CI só o quadro final: <https://clig.dev>; <https://github.com/vadimdemedes/ink>.
- P-M3 Respeitar movimento reduzido do SO sem mudar a config salva: <https://github.com/openai/codex/pull/44666>.
- P-M4 Progresso longo via OSC 9;4 (0 limpa, 1 valor, 2 erro, 3 indeterminado, 4 pausa); Windows Terminal trata como notificação: <https://conemu.github.io/en/AnsiEscapeCodes.html>; kovidgoyal/kitty#9948.
- P-M5 Notificar (bell/desktop) só com a janela sem foco, em permissão pendente ou fim de turno: <https://github.com/charmbracelet/crush>; <https://opencode.ai/docs/tui/>.

Interação e teclado
- P-K1 Protocolo de teclado kitty progressivo (`CSI > 1 u`/`CSI < u`): <https://sw.kovidgoyal.net/kitty/keyboard-protocol/>.
- P-K2 Fallback para teclas estendidas (Ctrl+Enter vira Enter em terminais antigos): <https://code.claude.com/docs/en/interactive-mode>.
- P-K3 Mostrar as teclas do contexto (rodapé/dicas): <https://charm.land/blog/100k>.
- P-K4 Convenções POSIX antes de inventar: <https://medium.com/@jdxcode/12-factor-cli-apps-dd3c227a0e46>.
- P-K5 Atalhos configuráveis, leader key documentada, mouse opcional preservando seleção nativa: <https://opencode.ai/docs/tui/>.

UX agêntica
- P-A1 Transcript semântico com ids estáveis; tool call é uma linha que muda de estado no lugar: <https://quidproquo.cc/posts/ai/2026-08-25-coding-agent-tui-to-transcript-en>.
- P-A2 Tela principal (scrollback, busca e seleção nativos) vs alt screen (sem flicker); Gemini CLI reverteu alt screen: <https://steipete.me/posts/2025/signature-flicker>; <https://github.com/google-gemini/gemini-cli/discussions/13633>.
- P-A3 Em alt screen, devolver a conversa ao scrollback ou ao `$EDITOR`: <https://code.claude.com/docs/en/fullscreen>.
- P-A4 Permissão inline no transcript com o diff visível: <https://opencode.ai/docs/tui/>.
- P-A5 Auto-follow pausável e "ir ao fim" com contador: <https://code.claude.com/docs/en/fullscreen>.
- P-A6 Fila e steering separados e visíveis, editáveis: <https://solmaz.io/agentic-coding-tools-message-queueing>; <https://code.claude.com/docs/en/interactive-mode>.
- P-A7 Agrupar leituras/execuções consecutivas em uma linha com diffstat; virtualizar conversas longas: <https://quidproquo.cc/posts/ai/2026-08-25-coding-agent-tui-to-transcript-en>.
- P-A8 Colagem grande vira chip `[Pasted text #1 +120 lines]`: <https://code.claude.com/docs/en/terminal-config>.
- P-A9 Status line com modelo, cwd e branch: mesma fonte.
- P-A10 Desfazer/refazer turno com restauração de arquivos: <https://opencode.ai/docs/tui/>.
- P-A11 Aprovar antes de agir, com perfis de autonomia: <https://docs.warp.dev/agents/agent-mode>.

Acessibilidade
- P-X1 Modo leitor de tela: texto linear sem box-drawing nem redesenho, spinner estático, diff com `+`/`-`: <https://code.claude.com/docs/en/accessibility>.
- P-X2 Cursor no input e OSC 133 nas fronteiras de turno: mesma fonte.
- P-X3 Nada comunicado só por cor: <https://github.com/vadimdemedes/ink>.
- P-X4 Não redesenhar o que não mudou (cada tick de spinner interrompe o leitor de tela): <https://blog.fortrabbit.com/tui-design-patterns>.

Renderização
- P-R1 Cada quadro dentro de saída sincronizada (`CSI ? 2026 h/l`), detectada por DECRQM: <https://gist.github.com/christianparpart/d8a62cc1ab659194337d73e399004036>.
- P-R2 Renderização diferencial e cache de componentes estáticos: <https://mariozechner.at/posts/2025-11-30-pi-coding-agent/>; <https://ratatui.rs/concepts/rendering/under-the-hood/>.
- P-R3 Compor tudo num buffer e escrever uma vez; descartar fora do viewport: <https://textual.textualize.io/blog/2024/12/12/algorithms-for-high-performance-terminal-apps/>.
- P-R4 Links OSC 8 com `id`, URI ≤ ~2000 bytes, nunca o único jeito de ver o destino: <https://gist.github.com/egmontkob/eb114294efbcd5adb1944c9f3cb5feda>.
- P-R5 Escape de repaint completo para ConPTY defeituoso: <https://code.claude.com/docs/en/fullscreen>.

Lacunas (web-scout): Aider e Cursor CLI com cobertura fraca; o post "7 things I've learned building a modern TUI" saiu
do ar (404); quidproquo.cc e nohzafk.github.io são análises de terceiros do código dos agentes, usadas como evidência
de padrão convergente e não como autoridade.

### Papers (conferidos pelo `claim-verifier`: 12 verified, 0 parcial, 0 refutado)

Ids `Rn` são citados pela skill `terminal-design`. Preprints arXiv sem revisão por pares estão marcados.

| id | paper | id | achado | implicação para a TUI |
|:-|:-|:-|:-|:-|
| R1 | De Masi, *Terminal Is All You Need* (2026, workshop CHI, position) | arXiv:2603.10664 | adoção vem de compatibilidade representacional, transparência das ações, baixa barreira | o transcript é a representação compartilhada: ações, arquivos e comandos legíveis |
| R2 | Wu et al., *From Delegation to Action Approval* (2026, preprint) | arXiv:2611.10058 | 203 devs; 61% dos que revisam código com cuidado aprovam ações sem revisão | separar revisão de diff de aprovação de ação; permissão por risco e escopo |
| R3 | Dissanayake et al., *Looks Fine to Me* (2026, preprint) | arXiv:2610.27801 | confiança alta com defeitos silenciosos perdidos | destacar evidência (testes, falhas), não só "feito" |
| R4 | Grunde-McLaughlin et al., *Overseeing Agents Without Constant Oversight* (2026, preprint) | arXiv:2602.16844 | trace melhor reduz tempo para achar erros, não a acurácia | trace hierárquico colapsável, resumo por padrão |
| R5 | Pu et al., *Assistance or Disruption?* (CHI 2025) | doi:10.1145/3706598.3713357 | proatividade ganha eficiência e interrompe; indicador de presença reduz a interrupção | mostrar presença, intenção e próximo passo; pausa e steering |
| R6 | Heander et al., *Trust-Calibrated Code Review* (2026, preprint) | arXiv:2606.01969 | revisão em três níveis com risco por arquivo e linha | diff: visão geral, arquivo, trecho |
| R7 | Sampath, Merrick, Macvean, *Accessibility of Command Line Interfaces* (CHI 2021) | doi:10.1145/3411764.3445544 | CLI é texto não estruturado para leitor de tela | marcadores textuais por região (prompt, saída, erro, diff, status) |
| R8 | Seo, Rogge, *Coding Non-Visually in VS Code* (ASSETS 2023) | doi:10.1145/3597638.3614550 | buffer de terminal acessível, pistas sonoras de diff, verbosidade ajustável | verbosidade configurável; alternativa não visual a diff e estado |
| R9 | Chen et al., *Screen Reader Programmers in the Vibe Coding Era* (2025, preprint) | arXiv:2506.13270 | difícil expressar intenção, ler saídas, manter consciência situacional | layout de coluna única, resumos de estado explícitos |
| R10 | Haque, Csallner, *Visual Accessibility Issues in AI Developer Tools* (2026, preprint) | arXiv:2608.05116 | 600 relatos: leitor de tela, contraste, legibilidade em chat, terminal, diff | nada só por cor, spinner ou posição |
| R11 | Tan et al., *Impact of Response Latency* (CHI 2026) | doi:10.1145/3772318.3790716 | resposta em 2 s parece menos cuidadosa que em 9-20 s | comunicar trabalho real, sem espera artificial |
| R12 | Wang, Kang, Rau, *Slow-to-Fast and Constant* (2022, preprint) | arXiv:2211.13909 | barra constante ou acelerando parece mais rápida | progresso monótono por etapas reais, sem percentual inventado |

Lacunas: pouca evidência empírica direta sobre TUI minimalista de agente (R1 é position paper); grande parte de 2026
é preprint; retração não conferida nos preprints. Leads não lidos: arXiv:2305.11248, 2506.20062, 2605.29442,
2609.33113, 2211.03622, 2212.03491.

## Intake de terceiros (presente-de-grego)

Clones `git clone --depth 1` em `$TMPDIR/terminal-design-intake/` (fora do repo, nunca abertos no nycode), 2026-11-26.

| item | caminho no clone | commit | grego.py |
|:-|:-|:-|:-|
| A1 gfargo `tui-design` | `plugins/tui-design/` (12 arquivos, 298 KB) | `0a0ce996e00fc2a5db7f1f85495257381cc90df9` | 1 HIGH `instruction-override` em `references/ecosystem-typescript.md:323`: falso positivo (texto "configure or bypass the library" sobre NO_COLOR) |
| A2 ratacat `terminal-ui` | `skills/terminal-ui/SKILL.md` (7 KB) | `d4b471d05ddad5c69a8c0e1da69fd94e957f0a4b` | 0 |
| A3 VoltAgent `cli-developer` | `categories/06-developer-experience/cli-developer.md` | `ed74d115b7fb7026a22a4f816a8e3250f425e3b4` | 0 |
| A4 kevinelliott `cli-tui-craftsman` | `.claude/agents/cli-tui-craftsman.md` | `a48aeee0ea106115e0eb4bcc69ff9bcacefd55b6` | 0 |
| B1 hyperb1iss `tui-design` | `skills/tui-design/` (4 arquivos, 28 KB) | `8fe9ceb124c3aeaf5050b9ddcc5cd14f8795151b` | 0 |
| B2 pproenca `terminal-ui` | `skills/.curated/terminal-ui/` (48 arquivos, 107 KB) | `cf93c57cac89d6fc3e4194686000411567f5caf3` | 0 |
| B3 pproenca `cli-for-agents` | `skills/.experimental/cli-for-agents/` (50 arquivos, 131 KB) | `cf93c57cac89d6fc3e4194686000411567f5caf3` | 0 |
| B4 yahyabedirhan `cli-design` | `skills/cli-design/` (2 arquivos, 23 KB) | `8bd92c5096fe5ab55c8b47493ebe0fa7f83b4ba6` | 0 |
| B5 Fabio-RibeiroB `tui-designer` | `plugins/tui-designer/` (9 arquivos, 112 KB) | `3d16e2f9e6a60161da953472000de8851502bbbf` | 0 |

Rejeitados sem clone (fora do stack do nycode, que tem TUI própria em TypeScript em `packages/tui`):
`charmed-bubbletea` e `charmed-lipgloss` (Go), `ratatui` (Rust), `textual-tui` (Python), `opentui` (API do OpenTUI),
`ink-react-tui` (Ink/React). Ficam como leitura de referência, não como skill carregada.

### Leitura completa e vereditos

Dois `security-reviewer` (devin3/swe-2.1) leram por inteiro os 9 itens: A1 12/12 arquivos, A2 1 (+ README para a
licença), A3 1, A4 1, B1-B5 113 arquivos (10.363 linhas). Nada executado. Segurança: nenhuma injeção, comentário
oculto, zero-width, hook, MCP ou pedido de credencial; o HIGH do A1 é falso positivo; `curl` do B3 só aparece em
exemplos "Incorrect/Correct" contra `api.example.com`; o `pnpm install` do B2 é do README de contribuidor.

| item | achados (arquivo:linha) | qualidade | veredito proposto |
|:-|:-|:-|:-|
| A1 gfargo `tui-design` | falso positivo `ecosystem-typescript.md:323`; `npx react-devtools` e `pip install textual-dev` são dicas de debug para o usuário | a melhor fonte; caso "inline append-only vs alt screen virtualizado" de Claude Code/Gemini em `exemplar-apps.md` | adaptar: condensar `visual-patterns`, `interaction-patterns`, `terminal-protocols`, `cli-basics` e o caso de chat; descartar Go/Rust/Python/Ink |
| A2 ratacat `terminal-ui` | sem `LICENSE` (só README diz MIT); repo tem skills de bypass de paywall e e-books piratas | estética decorativa; ignora TTY, NO_COLOR e acessibilidade | rejeitar |
| A3 VoltAgent `cli-developer` | `tools: Read, Write, Edit, Bash...` (l.4), `model: sonnet` (l.5) | listas genéricas; template induz métricas inventadas | rejeitar |
| A4 kevinelliott `cli-tui-craftsman` | `model: sonnet` (l.4), sem `tools` (herda tudo) | persona; recomenda Blessed (abandonado) | rejeitar |
| B1 hyperb1iss `tui-design` | nenhum | alta; agnóstica; nega corretamente "write único = atômico" e detecção de fonte; `evidence.md` com fontes datadas | adotar como está (base genérica) |
| B2 pproenca `terminal-ui` | nenhum | Ink/Clack; erros: Ctrl+S "sem código" (é XOFF), "100% sem flicker", leitor de tela via `Apple_Terminal`; impactos % sem fonte | adaptar: só `render-*` e `robust-*`, corrigidos |
| B3 pproenca `cli-for-agents` | `curl` só em exemplo | boa; dúvida: npm/terraform `--no-input` "verbatim" | adaptar: contrato de CLI (`nycode -p`, flags, `--json`, exit codes) |
| B4 yahyabedirhan `cli-design` | referências soltas a skills do autor | boa; dúvida sobre sysexits "deprecated" | adaptar: tabela de comandos como dado, testes de contrato, evolução por alias |
| B5 Fabio-RibeiroB `tui-designer` | nenhum | `deep-research-report.md` truncado; "detectar Nerd Font" impossível | rejeitar (B1 cobre CWE-150 e request-id melhor) |

Licença: A1, B1-B4 MIT. Adaptar = reescrever condensado na skill própria com atribuição (autor, URL, SHA) no topo de
cada referência; adotar = cópia byte a byte do diretório no SHA revisado, com o `LICENSE` do repo.

## Progresso

- [x] 1. Pesquisar catálogos de skills e agents
- [x] 2. Pesquisar princípios SOTA de design de terminal
- [x] 3. Pesquisar papers sobre UX de CLI e agentes
- [x] 4. Escrever o registro da pesquisa
- [x] 5. Clonar e escanear candidatos
- [x] 6. Apresentar síntese e esperar aprovação (síntese apresentada; aprovação não veio, decisão em ADR-0004)
- [x] 7. Instalar só os itens aprovados (zero aprovados, nada instalado)
- [x] 8. Criar skill terminal-design (`.nycode/skills/terminal-design.md`)
- [x] 9. Criar agentes de projeto (`.nycode/agents/tui-design-reviewer.md`)
- [x] 10. Validar o carregamento e o isolamento (tmux: `/skills`, `/agents`; ver `../repo-harness-sota-2026-11-26.md`)
