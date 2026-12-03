# Juízes independentes e pesquisa de especificação (2026-12-03)

Plano: `~/.nycode/agent/plans/2026-12-03-01a23982.md`. Log bruto das execuções: `/tmp/juizes-run/exec.log`.

## Progresso

- [x] 1. Abrir registro e diretório de execução
- [x] 2. Re-executar checagens do consolidado
- [x] 3. Pesquisar 20 ferramentas de spec, plano e docs
- [x] 4. Painel A: juízes sobre o consolidado
- [x] 5. Painel B: juízes sobre a pesquisa
- [x] 6. Escrever o relatório unificado
- [x] 7. Revisão do plano executado
- [x] 8. Capturar lição no IA-Brain

## Surpresas

- 23:17: o Painel A (tentativa 1) bateu 429 na conta `anthropic` dos subagentes (retry pedido pelo servidor: 2563 s). A sessão principal roda em `anthropic2`, mas a política de roteamento do repo só permite `anthropic/*`. Conforme A5, a pesquisa (tarefa 3) vem antes e os painéis tentam de novo uma vez depois dela. O effort pedido (max) foi limitado a medium pelo roteador.
- 00:02: a única nova tentativa rodou os dois painéis numa só chamada (6 juízes, 6/6 ok). Os 6 retornos foram salvos como `juiz1..3.json` em `/tmp/juizes-run/painel{A,B}/`, copiados da saída dos subagentes.
- 00:10: o Painel B deu FAIL em B1, pelo juiz Haiku. Conferi os dois achados e ambos procedem: `lint_spine.py` só aparece em `CHANGELOG.md:262` do BMAD e não está na árvore atual; o npm lista 39 versões do `specdx`, com `latest` 0.6.2. As linhas 13 e 14 foram corrigidas depois do veredito. O veredito vale para a versão julgada e não foi refeito.

## Decisões

- A1: "execuções" = scripts próprios e painéis de juízes; nada de terceiros é instalado ou executado.
- A2: N=3 juízes por painel; critérios definidos sem perguntar (overlay 2026-11-15).
- A3: relatório neste arquivo, sem commit.
- A4 (revista na tarefa 3): "spec-with-docs" existe como ficha de catálogo (skills.rest, achada por Perplexity e Keenable), mas o repositório de origem dá 404; a suposição de que não existia estava errada quanto ao nome.
- A5 (tarefa 2): C6 e C7 do Painel A foram decididos por código (`c6`, `c7.sh` no exec.log, ambos PASS) e saíram do painel (AC2). O Painel A julga C1–C5. C2 fica no painel: `verify.py` só confirma a ausência no clone local, e o critério pede o estado atual dos dois repositórios.
- A6: tarefa 8 rodou antes da 7, para o plan-reviewer ver a execução completa. Captura: `Projects/nycode/Juizes-Especificacao-Lessons-2026-12-03.md` (capture.py, status created, sha256 501ee4d4…).

## Resultado

Painel A (o consolidado de 2026-12-02): **PASS**, 5 de 5 critérios, 3 a 0 em todos. Painel B (a pesquisa abaixo): **FAIL** em B1, por um voto válido de reprovação num critério crítico. Os dois erros apontados (linhas 13 e 14) procediam e foram corrigidos. A pesquisa de 20 ferramentas acha só duas coisas que valem: P1, três regras a mais no `lintPlan` (Core), e P2, um passo de contrato no `test-author` (harness). O resto já está coberto ou custa de 2,6× a 11,6× a base sem ganho medido.

### Execuções

| Execução (`exec.log`) | Hora | Saída | Resultado |
|---|---|---|---|
| `verify.py` | 23:16 | 0 | 570 links; os 5 agents do lote1 em `claude-code` dados como MISSING, como esperado |
| `judge.py` | 23:16 | 0 | contagens únicas 326/132/29/3 |
| `coverage.py` | 23:16 | 0 | 490 itens, 0 sem nota, 0 sem chunk |
| `checks.sh`, `checks2.sh` | 23:16 | 0 | anexo de leitura regenerado com md5 igual |
| `rg` ×3 (octopus, mcp-remote, agentrc) | 23:16 | 0 | as citações do consolidado existem nas fontes |
| `c7.sh` | 23:16 | 0 | CHECK1/12/14/25 PASS na linha citada; CHECK6 em `pr-review/SKILL.md:10` |
| `c6` | 23:16 | 0 | os 3 instaladores sem pin existem nos arquivos-fonte |
| Painel A, tentativa 1 | 23:17 | 429 | cota da conta `anthropic` dos subagentes |
| `gh-repos.sh` | 23:17 | 0 | estrelas e licenças de 18 repositórios |
| pesquisa (contagem da tabela) | 23:22 | 0 | 20 linhas, 20 com veredito |
| `veredito.py` Painel A | 00:09 | 0 | PASS |
| `veredito.py` Painel B | 00:09 | 1 | FAIL |

### Painel A: consolidado-skills-agents-2026-12-02.md

Veredito geral: **PASS** (`veredito.py`, saída 0; abstenções 0). C6 e C7 saíram do painel e foram decididos por código (A5).

| Critério | juiz1 (Sonnet, Perplexity) | juiz2 (Sonnet, Keenable) | juiz3 (Haiku, Exa) | Resultado |
|---|---|---|---|---|
| C1 installs do skills.sh | pass | pass | pass | PASS |
| C2 os 5 agents mudaram de repositório | pass | pass | pass | PASS |
| C3 números da SkillsBench | pass | pass | pass | PASS |
| C4 técnica ausente no destino do Core | pass | pass | pass | PASS |
| C5 licenças H1–H4 | pass | pass | pass | PASS |

Sem FAIL e sem empate, não há citação decisiva. Ressalva fora dos critérios, do juiz3: o consolidado diz que os SDKs de MCP não checam Host/Origin por padrão. Trechos de busca sugerem que os SDKs de Python e TypeScript já validam o Host. Ninguém verificou; antes de implementar a proposta C4 do consolidado, isso precisa ser checado.

### Painel B: a pesquisa desta tarefa

Veredito geral: **FAIL** (`veredito.py`, saída 1; abstenções 1).

| Critério | juiz1 (Sonnet, Perplexity) | juiz2 (Sonnet, Keenable) | juiz3 (Haiku, Exa) | Resultado |
|---|---|---|---|---|
| B1 as 20 fontes existem | pass | pass | fail | FAIL |
| B2 números de custo e benefício | pass | pass | inconclusive (inválido) | PASS |
| B3 P1 e P2 são técnicas novas no destino | pass | pass | pass | PASS |
| B4 nada exige código de terceiros | pass | pass | pass | PASS |
| B5 spec-with-docs | pass | pass | pass | PASS |

Citações decisivas de B1 (juiz3, sobre a versão julgada):
- linha 13: "(`lint_spine.py`: placeholders, IDs duplicados ou fora de ordem, campos faltando, versão sem pin)". A árvore recursiva do branch padrão (1 326 entradas) não tem o arquivo.
- linha 14: "npm `specdx`, alpha | 14 pré-releases". O registro lista 39 versões, com `latest` 0.6.2 estável.

Os juízes 1 e 2 checaram só a existência por HTTP ou metadado e não leram esses dois detalhes. Por isso não há contradição real entre os votos.

B2: o voto do juiz3 foi `inconclusive`, que o script descarta como inválido (só aceita pass ou fail). O juiz3 disse que faltavam três evidências:
- os 38,0% e 336,6M de tokens do Tufano, porque o leitor dele parou antes da seção 5.4. Os juízes 1 e 2 citam a frase literal do HTML do arXiv.
- a citação "buys trace" do Kiruban, porque o artigo veio truncado no leitor. O juiz1 diz tê-la achado na página bruta.
- a faixa "1,5× a 12×" do texto, que divergia do 1,15×–11,6× do Kiruban. Procede e foi corrigida.

Correções feitas depois do veredito:
- linha 13: o `lint_spine.py` agora é dado como citado só no `CHANGELOG.md:262` e ausente da árvore atual.
- linha 14: 39 versões, `latest` 0.6.2.
- a faixa de custo agora é 1,15× a 11,6×.
- a origem do preço do Kiro: resenhas de terceiros achadas pelo Nimble, não o blog do Kiro.

Nenhuma correção muda um veredito da tabela, nem P1 ou P2: a regra de placeholder e de ID duplicado vem do artigo do Umar e do `openspec validate`, não do arquivo ausente.

### Custo

- 9 execuções de juiz: 6 com resultado e 3 que falharam por 429 na primeira tentativa. Foram 4 com Sonnet 5.5 e 2 com Haiku 5.5. O effort pedido (max) foi limitado a medium pelo roteador.
- Buscas declaradas: Painel A 0/0/5 e Painel B 0/0/5. Os dois Sonnet não usaram a ferramenta de busca designada; leram as fontes direto com curl, `gh api` e fetch. Só o Haiku fez buscas para tentar refutar.
- Pesquisa: 9 provedores MCP e a API do GitHub (lista abaixo); a busca de papers foi pelo Firecrawl, não pelo `paper_search`. Nenhum custo em dólar foi medido, porque as contas de assinatura não dão preço por chamada.

Limites: 3 juízes por painel, todos da mesma família de modelos e com effort medium. Os Sonnet não buscaram contraprova, então o PASS unânime pesa menos que três buscas independentes. Os JSON dos juízes foram copiados da saída dos subagentes e não há outro registro deles.

## Pesquisa: especificação, plano e docs (20 ferramentas)

Lida em 2026-12-03. Estrelas, licença e último push vêm da API do GitHub (`/tmp/juizes-run/gh-repos.out`). Installs vêm das páginas públicas do skills.sh, lidas pelo Keenable. Os arquivos primários foram baixados só para leitura em `/tmp/juizes-run/src/`; nada de terceiros foi instalado ou executado. Dono no inventário: Core = `resources/` do binário 2.0.3; harness = `~/.nycode/agent`.

### Evidência de custo e benefício (cada número em 2 provedores; fonte primária lida)

| Fonte | O que mediu | Números | Provedores |
|---|---|---|---|
| Kiruban, "18 tools put to the test" (2026-11-07), <https://blog.kiruban.fr/en/posts/spec-driven-development-tools-benchmark> | Mesmo app (Habit Quest), Claude Code 2.1.299 com `claude-opus-5-5`, 3 repetições por ferramenta contra a base, 116 runs principais | Custo × base: Spec Kit 1,57; OpenSpec 1,63; Superpowers 2,57; Matt Pocock skills 3,16; BMAD 3,99; cc-sdd 4,27; GSD Core 11,57. A base fez 62/62 em 50 de 52 runs. Conclusão do autor: "SDD doesn't buy outcome, it buys trace. On a precise spec, Claude Code alone does as well." | Keenable (fetch), Parallel |
| Umar Gora, "what each one actually checks" (2026-10-23), <https://umar.codes/spec-driven-development-tools> | Uma spec com 8 defeitos plantados, só o validador de cada ferramenta, sem agente | OpenSpec 1.14.3: 3/8; specdx 0.5.0: 5/8; Spec Kit 1.2.3: 0/8; BMAD 6.12.4: 0/8 no PRD. Nenhum pegou "must load fast and be user-friendly". Conflito de interesse declarado: o autor mantém o specdx e escolheu os defeitos. | Keenable (fetch), Exa |
| mattbutlerengineering/ai-tooling#715 (2026-10-18), <https://github.com/mattbutlerengineering/ai-tooling/issues/715> | 8 mudanças OpenSpec (1 limpa + 7 com defeito plantado) | `openspec validate --strict` reprovou 5 de 7; o archive recusou a sexta; 0 falso positivo no controle | You.com (segunda avaliação independente do validador do OpenSpec) |
| Tufano et al. (Google), arXiv 2608.17177, SpecOps 2026 (DOI 10.1145/3842652.3843195) | Agente escreve pré-condições, pós-condições e comportamento indefinido antes de gerar testes; bugs reais de produção do Google | Detecção de bugs em k=5: 63,2% contra 53,4% (+9,8 pp, p = 0,0352); 336,6M contra 243,9M tokens (+38,0%) | Firecrawl, Octen; HTML do arXiv lido |
| Taghavi e Bhavani, arXiv 2604.05278 (Spec Kit Agents) | 128 runs, 32 features, 5 repositórios | Hooks de grounding: +0,15 numa nota 1–5 de LLM-juiz (+3,0%, p < 0,05) | Perplexity, firecrawl paper search; abstract lido |
| arXiv 2608.25399 (2026-08-26) | 2 700 runs com Kimi K3 | Trocar a spec completa por uma user story crua sobe o gasto de tokens em 29,7% | Perplexity; abstract lido |
| arXiv 2608.25202 (SpecMine, 2026-08-25) | 21 entrevistas, 266 repositórios, 470 795 arquivos de spec | Praticantes relatam agente mais confiável e custo maior de plano e revisão; usam SDD só em features novas ou complexas | Perplexity, Parallel; abstract lido |
| arXiv 2606.30689 (traceSDD) | Citação obrigatória de requisito por linha de código | Detecção automática de alucinação 86,4% e 88,0% (0% nas outras), ao custo de menos determinismo | Perplexity; abstract lido |

Leitura: as fontes independentes concordam. Uma spec escrita antes ajuda pouco no resultado de um agente forte (Kiruban; Spec Kit Agents +3%) e custa de 1,15× a 11,6× a base (Kiruban). O ganho medido está em dois pontos estreitos. Primeiro, checagens determinísticas pegam defeitos estruturais que a revisão por LLM deixa passar (dois testes com defeitos plantados). Segundo, escrever o contrato antes dos testes acha mais bugs (Tufano, +9,8 pp com +38% de tokens).

### Tabela

| # | Ferramenta | Fonte primária lida | Licença | Uso (data) | Custo medido | Dono no inventário | Veredito |
|---|---|---|---|---|---|---|---|
| 1 | mattpocock `grill-with-docs` | `skills/engineering/grill-with-docs/SKILL.md` (7 linhas: chama `grilling` e `domain-modeling`) | MIT | 1,4M installs (2026-12-03) | Pacote Matt Pocock 3,16× (Kiruban) | `grill-me` (adaptado de `grilling` em 2026-11-07) + `sdd-workflow/references/design-interrogation.md` (glossário, ADR) | COVERED |
| 2 | mattpocock `grill-me` / `grilling` | `skills/productivity/grilling/SKILL.md` | MIT | 1,7M | idem | `grill-me` é a cópia adaptada, com o mesmo texto | COVERED |
| 3 | mattpocock `to-spec` | `skills/engineering/to-spec/SKILL.md` | MIT | 878,9K | idem | A escolha de seam já foi adotada em `sdd-workflow/references/planning-checklist.md:5` (2026-10-03) | COVERED |
| 4 | mattpocock `to-tickets` | `skills/engineering/to-tickets/SKILL.md` | MIT | 874,0K | idem | `to-issues` (adaptado em 2026-09-20) | COVERED |
| 5 | mattpocock `implement-spec` | `skills/engineering/implement-spec/SKILL.md` | MIT | 425,0K | idem; escritores paralelos custam 2,6–3,8× (nota de custo do overlay) | `swarm-orchestration`, `graph-engineering` | REJECT |
| 6 | "spec-with-docs" (Elijah-J/InfoScraper) | Só a ficha do catálogo <https://skills.rest/skill/spec-with-docs>; o repositório dá 404 no GitHub e no fetch (2026-12-03) | desconhecida | sem contagem | — | A descrição ("behavioral specs under docs/specs") é o modo feature spec do `sdd-workflow` | REJECT: fonte ilegível |
| 7 | obra `brainstorming` | `skills/brainstorming/SKILL.md` | MIT | 452,1K | Superpowers 2,57× (Kiruban); +27% de custo para o mesmo acerto (`superpowers-2026-12-02.md`) | `grill-me`, `sdd-workflow` | REJECT |
| 8 | obra `writing-plans` | `skills/writing-plans/SKILL.md` | MIT | 324,4K | idem | Core `plan-workflow` (tamanho por tier, CHECK3) | COVERED |
| 9 | anthropics `doc-coauthoring` | `skills/doc-coauthoring/SKILL.md` (375 linhas; Stage 3 "Reader Testing" com um Claude sem contexto) | Apache-2.0 (README do repo) | 109,3K | não medido | Já é a ideia I24 do consolidado (`docs-architect`) | IDEA (já registrada como I24) |
| 10 | addyosmani `spec-driven-development` | `skills/spec-driven-development/SKILL.md` (307 linhas) | MIT | 88,8K | não medido | `sdd-workflow` (assunções, non-goals, gates) e o A# com % do `plan-workflow` | COVERED |
| 11 | github/spec-kit | README; ciclo já adaptado em `sdd-workflow/references/specification-lifecycle.md` | MIT | 153 523 estrelas | 1,57× (Kiruban); `check-prerequisites.sh` pegou 0/8 (Umar) | `sdd-workflow` | COVERED |
| 12 | Fission-AI/OpenSpec | README (deltas ADDED/MODIFIED/REMOVED, archive, `openspec validate`) | MIT | 76 291 estrelas | 1,63× (Kiruban); validador 3/8 (Umar) e 5/7 com 0 FP (#715) | O modo "brownfield delta" do `sdd-workflow` existe, sem checagem por código | Técnica → P1 (CORE); a ferramenta: REJECT |
| 13 | bmad-code-org/BMAD-METHOD | `CHANGELOG.md:262` (#2467, #2475) cita um `lint_spine.py` endurecido, com 28 testes; as regras (placeholders, IDs duplicados ou fora de ordem, campos faltando, versão sem pin) vêm do artigo do Umar. O arquivo não está na árvore atual do branch padrão (corrigido após o Painel B) | MIT (arquivo LICENSE; a API do GitHub diz NOASSERTION) | 56 090 estrelas | 3,99× (Kiruban); PRD 0/8 sem agente (Umar) | — | Técnica → P1; o método: REJECT |
| 14 | specdx (Umar Gora) | <https://umar.codes/sdx> (13–15 regras de lint, lista de linguagem vaga com "TBD", referências checadas) | npm `specdx` | 39 versões no registro, `latest` 0.6.2 (2026-12-03; corrigido após o Painel B) | 5/8 (com o conflito de interesse acima) | — | Técnica → P1; a ferramenta: REJECT (instalação de terceiro; a técnica cabe no `lintPlan`) |
| 15 | Kiro (AWS) specs | <https://kiro.dev/blog/deep-spec-analysis/> (LLM traduz para SMT-LIB, amostras múltiplas agrupadas por equivalência lógica, solver acha conflito e lacuna) | proprietária | planos de US$ 0 (50 créditos) a US$ 200/mês, por resenhas de terceiros achadas pelo Nimble, não pelo blog do Kiro | sem resultado medido publicado | EARS: já checado por `lintPlan` (`plan-mode/utils.ts:586`) | REJECT |
| 16 | Tessl | Brave: o framework saiu do CLI na v0.50.3 ("The Framework functionality is no longer included"); hoje é um registro proprietário de skills | proprietária | — | — | — | REJECT |
| 17 | gotalab/cc-sdd | README (estilo Kiro, anotações `_Boundary:_`/`_Depends:_`) | MIT | 3 789 estrelas | 4,27× (Kiruban) | `plan-workflow` (agente, arquivos, after por tarefa) | REJECT |
| 18 | open-gsd/gsd-core | README (fases, executores com contexto novo de 200k) | MIT | 12 012 estrelas | 11,57× (Kiruban) | `loop-engineering`, `swarm-orchestration` | REJECT |
| 19 | spec-kitty/spec-kitty | README (work packages, gates review → accept → merge; "stable launch acceptance is still pending") | MIT | 1 752 estrelas | não medido | `plan-gate` + `plan-reviewer` + `git-delivery` | REJECT |
| 20 | awslabs/aidlc-workflows | README (avisa que confiar na pasta deixa os hooks `.kiro` rodarem comandos) | MIT-0 | 6 391 estrelas | não medido | `sdd-workflow` | REJECT |

Fora da tabela, vistos e descartados com o mesmo critério: Taskmaster AI (28 597 estrelas; Kiruban: 42% do custo fica fora do teto de orçamento), Agent OS (5 665 estrelas; o mais barato do Kiruban, 1,15–1,6×, sem técnica que o `plan-workflow` não tenha), SpecWeave (179 estrelas), raddue/crucible (13 estrelas), traceSDD (a citação de requisito por linha suja o código; o ganho é só detecção automática).

### O que vale

- **P1 (CORE, candidato): três regras determinísticas a mais em `lintPlan`** (`packages/coding-agent/src/extensions/plan-mode/utils.ts:543`).
  - Hoje a função checa: tier, tarefas, % nas assunções, ao menos um critério EARS, cobertura de cada AC por alguma tarefa, comando de check e rollback.
  - Pelas linhas 577–586, falta:
    - (a) placeholder literal (`TBD`, `TODO`, `XXX`, `???`): defeito D4 do Umar e o primeiro item do lint de spine do BMAD, segundo o Umar;
    - (b) id de AC ou de assunção definido duas vezes: D5, que o `openspec validate` dá como erro, e o "duplicate IDs" do BMAD (`defs` guarda só a primeira definição e não avisa);
    - (c) EARS em cada AC, e não só em um: D3, o aviso "no SHALL or MUST" do OpenSpec.
  - Por que vale: custa zero token quando o plano está limpo, e as fontes concordam que "LLMs miscount IDs and miss literal placeholders; a grep does not" (BMAD, citado por Umar). Os dois testes com defeitos plantados (Umar; #715) mostram validadores pegando o que a revisão por agente deixa passar.
  - Custo e risco: ~15 linhas com teste. A regra (c) pode reprovar planos que hoje passam e gerar uma rodada extra de lint.
  - Regra do dono (`nycode-merge-requires-gain`): só entra com aprovação, medido em fixtures de plano com e sem os defeitos. Não precisa de bench, porque o lint não muda o loop do agente quando o plano está limpo.
- **P2 (HARNESS, IDEA): passo de contrato no `test-author`.**
  - O passo: antes de escrever testes de código de alto risco, anotar pré-condições, pós-condições e comportamento indefinido da unidade.
  - Fonte: Tufano et al., +9,8 pp de bugs achados com +38% de tokens.
  - Hoje `test-author.md:17` diz "Derive assertions from the contract and a plausible faulty implementation", sem pedir que o contrato seja escrito antes.
  - Opcional, pelo custo; vale para auth, dinheiro e parsers.
- **Nada mais.** O inventário já cobre grill-me, grill-with-docs, to-spec, to-tickets, writing-plans e o ciclo do Spec Kit (por cópia adaptada e datada). Os métodos pesados (BMAD, cc-sdd, GSD, Superpowers, pacote Matt Pocock) custam de 2,6× a 11,6× sem ganho de resultado medido (Kiruban), o que bate com a regra "custo × benefício acima de tudo".

### Consultas e provedores usados

- Perplexity: `"spec-with-docs" skill Claude Code agent skill`; `empirical study spec-driven development coding agents Spec Kit tokens cost quality arXiv 2026` (web + scholar).
- Keenable: busca literal de "spec-with-docs"; fetch de skills.rest, do repositório (404), do Kiruban, do Umar, de 4 abstracts do arXiv, do HTML do arXiv 2608.17177, do blog do Kiro e de 4 páginas do skills.sh.
- Exa: `spec-with-docs skill SKILL.md`; `specdx spec linter`.
- Firecrawl: `"Grounding AI Agents in Contracts" Tufano SpecOps`; busca de papers sobre SDD com coding agents (desde 2026-01-01).
- Octen: Tufano, 90 bugs de produção.
- Brave (LLM context): estado e preço do Tessl.
- Nimble: preço do Kiro.
- You.com: `specdx seeded defects OpenSpec validate`.
- Parallel: descoberta no planejamento (achou Kiruban, specroot e SpecMine).
- GitHub API (`gh api`, só leitura): metadados dos 18 repositórios e os arquivos lidos.
- Lacunas:
  - A licença do Taskmaster não foi checada (a API diz NOASSERTION).
  - A afirmação "SpecMine: 2–3× tokens", da fase de planejamento, não aparece no abstract e foi descartada.
  - Ninguém mediu a análise SMT do Kiro.
  - O preço do Kiro (só Nimble) e o estado do Tessl (só Brave) têm um provedor cada, contra os 2 do AC4; nenhum dos dois decide veredito.
