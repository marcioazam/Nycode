# Harness de desenvolvimento do Nycode: pesquisa e decisões (2026-12-10)

Pedido do dono (goal de 2026-12-10): "Garantir Harness para desenvolvimento do codigo fonte do Nycode, deixe um Harness
SOTA par ao nycode agentic executavel agir de forma SOTA e custo x beneficio no desenvolvimento de si proprio, deixe um
harness e pipeline e tudo SOTA, com Skills e Agents proprios para seu proprio desenvolvimento, estou falando no Harness
para desenvolver o fonte e nao o Harness ele em si como fonte. Pesquisar para tudo na web e ter certeza > 90% deixando
tudo SOTA".

Escopo: o harness do repositório (`docs/README.md`, "Harness do repositório"): `AGENTS.md`, `.nycode/` (skills,
agentes, rules), os gates em `scripts/`, o CI e `docs/`. Fora do escopo: o harness embutido no binário
(`packages/coding-agent/resources`) e o núcleo.

Base: este trabalho partiu do PR #573 (`f4bbdde4f`, `harness/dev-harness-blueprint-2026-12-10.md`), que entregou o
pipeline: ponto único de verificação (`verify-all.sh`), hooks somente leitura e timeouts de CI. O #573 entrou no
`main` pelo #582 (`e8433dfdb`, 2026-12-10) como ADR-0049, e este ramo foi fundido com o `main` depois disso. Aqui
entra o que faltava: o que o agente lê em toda sessão, os agentes e as skills do próprio repositório e os sensores
mecânicos desse material. Decisão: ADR-0050.

## Resumo

- 6 achados medidos neste repositório (F1 a F6), 7 decisões (D1 a D7) e 8 alternativas rejeitadas.
- Peças novas: 3 agentes somente leitura (`bench-reviewer`, `upstream-scout`, `doc-gardener`), 1 skill
  (`upstream-sync`), 1 teste de ponteiros e o grupo `repo` no orçamento de instruções.
- Custo fixo: +456 tokens por chamada (grupo `repo` de 4.417 para 4.873), cerca de US$ 12 a cada 20 dias, 0,2% do
  gasto medido. Os agentes só custam quando chamados.
- Teste de resposta conhecida, com a chave registrada antes das execuções: o `upstream-scout` acertou 8 de 8
  vereditos, o `bench-reviewer` achou os 2 defeitos plantados em 4 de 4 trials e o `doc-gardener` v2 achou 23 de 24
  itens. No A/B da skill `upstream-sync` (3 contra 3 trials, mesmo modelo), o acerto estrito foi de 1 de 3 para 3 de
  3 e o custo por consulta caiu 68%. Gasto total dos testes: US$ 5,15.

## Método

- Medição local: transcrições de 102 sessões de desenvolvimento deste repositório (2026-11-20 a 2026-12-10), o
  histórico do `main` e o tamanho dos arquivos. Os scripts de mineração ficaram em `/tmp` (ver "Lacunas e riscos").
- Pesquisa web em três trilhas paralelas:
  - A: subagentes, skills e ponteiros;
  - B: arquivos de instrução, sincronização de fork, imposição determinística e CI;
  - C: avaliação, evals por repositório e economia de contexto.
- Provedores: Perplexity mais pelo menos um independente por pergunta (Keenable, Exa, Parallel ou Octen). Toda
  afirmação usada numa decisão foi lida na página de origem.
- "verified" quer dizer que a frase literal apareceu na página lida nesta pesquisa. O que só apareceu em trecho de busca
  fica em "Lacunas" e não sustenta decisão.
- Os três agentes passaram por um teste de resposta conhecida, e a skill por um A/B (seção "Teste de resposta
  conhecida"), sem rodada paga de bench.
- Uma conferência independente (agente `claim-verifier`, contexto limpo) releu nas páginas de origem as 33 linhas das
  tabelas de pesquisa: 31 sustentadas, 2 parciais (A5 e A16, reescritas), nenhuma sem sustentação ou inacessível. Ela
  também aplicou o teste de duas organizações independentes aos 8 itens "sustentado com força": 3 não passavam e 2
  passavam só em parte. As seções A a C agora separam o que tem duas organizações do que tem uma.

## Medição

| medida | valor |
|:-|:-|
| sessões | 102, cerca de US$ 5.176 |
| contexto por chamada da sessão principal | p50 180.161 tokens, p90 315.723 (51.637 chamadas) |
| custo por sessão | p50 US$ 17,61, p90 US$ 88,14 |
| saída de ferramentas no contexto | read 34,1%, rg/grep 22,5%, sed/cat 15,0%, vitest 1,2% |
| subagentes chamados | swarm-worker 891, git-delivery 626, gate-runner 75 (17 vermelhos, a maioria por ambiente), tui-design-reviewer 3 |
| arquivos do repositório mais lidos | `docs/ADR.md` 51 vezes, `docs/MEMORY.md` 39, `08-sincronizacao-upstream.md` 15 (49 KB), `docs/bench/RUNBOOK.md` 13 (84 KB) |
| commits no `main` desde 2026-11-10 | 82; 28 tocam `bench/` (34%), 5 deles são `fix`; 8 citam o upstream |
| custo do `AGENTS.md` | cerca de US$ 110 a cada 20 dias (cerca de 2% do gasto) |
| crescimento do `AGENTS.md` | +9,6% em 7 dias (16.196 para 17.749 B, `cff75d524` para `a80ad39da`); 15.155 B na base deste trabalho |
| orçamento de instruções (bytes/3,5) | produto 2.026 tokens com teto; harness do repositório 4.838 tokens sem teto (4.417 no `main` depois da fusão) |

## Achados

- F1. Uma regra de `.nycode/rules/` só chega ao modelo por link no `AGENTS.md`.
  - O Nycode anexa regras por caminho apenas de `.claude/rules/`
    (`packages/coding-agent/src/extensions/claude-rules/index.ts:381`), e o repositório não tem `.claude/` (ADR-0021).
  - `bench-sota.md` não tinha link. Num worktree ou em outra máquina, a regra de bench nunca era lida, embora 34% dos
    commits toquem `bench/`.
  - O checkout principal do dono tinha uma cópia ignorada em `.claude/rules/bench-sota.md`, com a ADR errada (F2).
    Foi apagada em 2026-12-10; o conteúdo antigo segue em `git show 04669c852:.claude/rules/bench-sota.md`.
- F2. Referência de ADR errada. `.nycode/rules/bench-sota.md` e `.nycode/skills/benchmark-selection.md` citavam a
  ADR-0007 (classificador automático e sandbox do SO) como a decisão de bench. As decisões de bench são ADR-0011,
  ADR-0012 e ADR-0040.
- F3. O orçamento de instruções (`scripts/ci/instruction_budget.py`) media só o produto. O que toda sessão neste
  checkout carrega a mais (o `AGENTS.md` inteiro e o catálogo das skills e dos agentes de `.nycode/`) somava 4.838
  tokens na base (4.417 no `main` depois da fusão), mais de 2 vezes o produto, sem teto.
- F4. Não havia agente para as duas áreas de maior retrabalho.
  - Bench: 34% dos commits. As regras estão espalhadas por `bench-sota.md`, `benchmark-selection.md`,
    `CONTRIBUTING.md` e o RUNBOOK de 84 KB.
  - Upstream: o cliente MCP dual-era foi especificado do zero, embora o upstream `v1.8.0` já o tivesse (ADR-0032,
    substituída pela ADR-0033).
  - O único agente do repositório era o `tui-design-reviewer`.
- F5. Regras obsoletas no `08-sincronizacao-upstream.md`, o documento de sincronização lido 15 vezes.
  - A ordem do `CHANGELOG.md` não previa as seções lançadas do Nycode (`2.0.x`).
  - A "lista de base de estrutura" (seção 7, regra 5, citada na seção 6, regra 6) foi apagada pela ADR-0035.
  - A entrada de 2026-11-26 da `docs/MEMORY.md` diz que o orçamento não mede o harness do repositório. Com D2 isso
    deixa de valer.
- F6. Seis afirmações obsoletas novas, achadas pelo `doc-gardener` no teste de resposta conhecida e conferidas uma a
  uma, mais duas achadas na conferência:
  - `BENCH_PR_SCOPED=1`: `bench-sota.md` e `benchmark-selection.md` prometiam o gate só nas suítes afetadas (US$ 1,20
    a 2,88), mas `bench/tools/bench-pr.sh` não lê a variável. Todo PR funcional roda o gate inteiro (cerca de US$ 6,72).
    O `bench/classify/scope.py` imprimia a mesma recomendação; agora imprime o comando real e o custo cheio, e uma nota
    diz quanto o escopo economizaria (ver "Verificação").
  - O digest dos datasets fica em `DEFAULT_SOTA_SUITES` (`bench/harbor/sota_cli.py`), não em `bench/suites.toml`, e só
    o `sota_tb21` tem digest.
  - O `sota_swe_pro` usa o SWE-bench Pro v1 do registro do Harbor, retratado com cerca de 30% de tarefas quebradas
    (`bench/suites.toml`, s3), e a skill não avisava.
  - O `08` e o modelo de PR de sincronização falavam em 14 costuras; `check-seams.sh` imprimia `seams 25/25` na
    base `f4bbdde4f` e imprime `seams 24/24` depois da fusão com o `main`, onde a K25 saiu com o `packages/env`
    (ADR-0042).
  - A métrica 9.3 e a regra 7.1 do `08` excluíam `resources/` e `import/` da raiz, que não existem. O pathspec não
    excluía nada.
  - O `08` citava números de linha do `generate:models` que mudaram.
  - Na conferência: o `git add -A` da seção 6 contraria o `AGENTS.md`, e a métrica 9.4 usava o espelho
    `origin/upstream/main`, que não existe no `origin` em 2026-12-10 (`git ls-remote` vazio).
  - Na revisão de código: contar o atraso a partir de `origin/main` (passo 2 da seção 6, métrica 9.4, o scout e a
    skill) lista o histórico inteiro do upstream, 12.026 commits contra 1.543 desde `e4fb954553cc`, porque a
    sincronização de 2026-12-03 entrou no `main` por squash (#531). A contagem passa a partir do U do registro mais
    novo.

## Pesquisa

### A. Subagentes, skills e ponteiros

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Subagentes de projeto ficam versionados no repositório | <https://code.claude.com/docs/en/sub-agents> | "Project subagents (`.claude/agents/`) are ideal for subagents specific to a codebase. Check them into version control" | verified |
| Restringir ferramentas não impede escrita por Bash | idem | "To restrict a subagent's tools, use the `tools` or `disallowedTools` field." / "The subagent can still change files through Bash" | verified |
| Modelo barato para trabalho mecânico e de alto volume | idem; <https://developers.openai.com/codex/subagents> | "Control costs by routing tasks to faster, lower-cost models like Haiku" / "Use for fast, narrowly scoped agents handling clear, repeatable, or high-volume work." | verified |
| Agentes estreitos | <https://developers.openai.com/codex/subagents> | "The best custom agents are narrow and opinionated." | verified |
| Multiagente custa cerca de 15 vezes os tokens de um chat e de 3 a 10 vezes os de um agente só (as duas fontes são da Anthropic) | <https://www.anthropic.com/engineering/multi-agent-research-system>; <https://claude.com/blog/building-multi-agent-systems-when-and-how-to-use-them> | "multi-agent systems use about 15× more tokens than chats" / "typically use 3-10x more tokens than single-agent approaches" | verified |
| Dividir por papel gasta mais em coordenação | claude.com, 2026-01-23 | "the subagents spent more tokens on coordination than on actual work." | verified |
| Isolar compensa com saída grande e irrelevante | idem | "high context volume (more than 1000 tokens) but most of that information is irrelevant to the main task" | verified |
| Verificador funciona; a falha típica é aprovar sem testar | idem | "Verification subagents succeed because they sidestep the telephone game problem." / "marking outputs as passing without thorough testing" | verified |
| Um escritor; revisor sem contexto compartilhado acha bugs | <https://cognition.ai/blog/multi-agents-working> (2026-04-22) | "multi-agent systems work best today when writes stay single-threaded and the additional agents contribute intelligence rather than actions" / "Devin Review catches an average of 2 bugs per PR, of which roughly 58% are severe" | verified |
| Subagentes nativos de harness de código custam mais sem ganho (10 tarefas) | <https://arxiv.org/html/2606.10662v3> | "Native subagents hurt Claude Code most: accuracy falls from 71.67% to 50.00%, while latency and cost increase by 15.9% and 65.1%" | verified |
| Skills curadas ajudam; skills geradas pelo modelo pioram | <https://arxiv.org/abs/2602.12670> (v4) | "Curated Skills raise the average pass rate from 33.9% to 50.5% (+16.6 percentage points" / "Self-generated Skills land below the no-Skills baseline" | verified |
| Poucas skills por tarefa, e compactas | idem | "tasks paired with one Skill gain +18.0 pp, 2–3 Skills gain +19.0 pp, and ≥4 Skills give only +10.1 pp" / "compact and standard-length Skills (+19.0 and +21.5 pp) outperform detailed (+14.5 pp) and comprehensive documentation (+0.7 pp)" | verified |
| Skills parecidas interferem; a escolha é por nome e descrição | <https://arxiv.org/abs/2610.11647> | "a similar skill takes one in five runs from the installed skill" / "the model picks between them by name and description alone" | verified |
| A descrição diz o quê e quando; o corpo é curto | <https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices>; <https://agentskills.io/specification> | "Include both what the Skill does and specific triggers/contexts for when to use it." / "Keep your main `SKILL.md` under 500 lines." | verified |
| Regra por caminho só carrega quando um arquivo do caminho é tocado | <https://code.claude.com/docs/en/memory> | "A path-scoped rule loads when Claude uses the Read, Write, or Edit tool on a matching file." | verified |
| Num eval de um fornecedor (APIs do Next.js 16 ausentes do treino), um índice no `AGENTS.md` venceu as skills; o mesmo post diz que as duas abordagens se complementam | <https://vercel.com/blog/agents-md-outperforms-skills-in-our-agent-evals> (2026-01-27) | "A compressed 8KB docs index embedded directly in `AGENTS.md` achieved a 100% pass rate, while skills maxed out at 79%" / "In 56% of eval cases, the skill was never invoked." / "An index pointing to retrievable files works just as well." | verified |

Sustentado por duas ou mais organizações independentes:

- Um escritor só, mais leitores e verificadores de contexto limpo (Cognition e Anthropic; a documentação do Codex só
  pede cuidado com trabalho paralelo de escrita).
- Isolar em subagente o trabalho de saída volumosa e irrelevante, com modelo barato quando o trabalho é mecânico
  (Anthropic e OpenAI).
- Poucas skills curadas e compactas (SkillsBench e Anthropic). Que as descrições não se sobreponham vem de um estudo
  só (2610.11647).

Sustentado por uma organização só:

- Um índice no arquivo sempre carregado vence a skill que o agente precisa decidir buscar: o número (56% dos casos
  sem a skill chamada) é só da Vercel. OpenAI (mapa) e Anthropic (identificadores leves) apoiam o índice, não esse
  motivo. D1 não depende disso: a regra sem link nunca carrega (F1).

Contestado:

- A Anthropic diz que orquestradores mais capazes verificam cada vez mais sozinhos. A Cognition mede ganho com o
  revisor de contexto limpo.
- O 2606.10662 mede 10 tarefas por benchmark, com desvio alto. Serve como direção, não como magnitude.
- O eval da Vercel é de um fornecedor só, num framework (Next.js 16), com retries cuja contagem não é declarada.
- Uma issue do Claude Code (#23478) diz que regras por caminho carregam só no Read. Não foi aberta.

Lacunas:

- Não há estudo controlado independente de "escritor mais revisor de contexto limpo".
- Não há medição de skills de projeto num monorepo TypeScript.
- O `AGENTS.md` aninhado do Codex só aparece em texto de terceiros.

### B. Arquivos de instrução, fork e imposição determinística

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Arquivo de contexto não melhora o acerto e custa mais de 20%; visão geral não ajuda; serve para práticas fora do padrão | <https://arxiv.org/abs/2602.11988> (v3, 2026-09-29) | "does not generally improve task success rates, while increasing inference cost by over 20% on average" / "repository overviews, although popular and recommended by model providers, are not helpful" / "context files are useful for specifying non-standard coding practices" | verified |
| Com `AGENTS.md`, menos tempo e menos tokens de saída (10 repositórios, 124 PRs; associação, não efeito causal) | <https://arxiv.org/abs/2601.20404> (v2) | "lower median runtime (Δ28.64%) and reduced output token consumption (Δ16.58%), while maintaining a comparable task completion behavior" | verified |
| Um `AGENTS.md` grande falhou; lint e CI validam a base; agente de doc-gardening | <https://openai.com/index/harness-engineering/> (2026-02-11) | "We tried the “one big AGENTS.md” approach. It failed in predictable ways" / "Dedicated linters and CI jobs validate that the knowledge base is up to date, cross-linked, and structured correctly. A recurring “doc-gardening” agent scans for stale or obsolete documentation" | verified |
| A mensagem do lint traz a correção | idem; <https://martinfowler.com/articles/harness-engineering.html> | "we write the error messages to inject remediation instructions into agent context." / "custom linter messages that include instructions for the self-correction" | verified |
| Sensor computacional é confiável; `AGENTS.md` e skills são guias inferenciais | martinfowler.com (2026-04-02) | "Computational - deterministic and fast, run by the CPU. Tests, linters, type checkers, structural analysis." (a tabela do artigo põe `AGENTS.md` e skills como guia inferencial) | verified |
| Recuperação sob demanda com identificadores leves | <https://www.anthropic.com/research/effective-context-engineering-for-ai-agents> | "agents built with the “just in time” approach maintain lightweight identifiers (file paths, stored queries, web links, etc.)" | verified |
| O agente segue instrução obsoleta e não corrige o arquivo | <https://arxiv.org/abs/2611.09802> (2026-11-06) | "agents follow stale guidance when it is relevant to their tasks, sometimes even when correct information is available elsewhere." / "none repaired the underlying instruction file. Correcting the instructions eliminated operations on obsolete paths" | verified |
| Precedente de teto de tamanho do `AGENTS.md` no CI | <https://github.com/jonathanong/scripts/blob/main/agents-md-max-size/README.md> | "CI script that enforces line and character limits on `AGENTS.md` and `CLAUDE.md` files across a git repository." | verified (comunitário) |
| Manutenção de fork por skill de agente, com o diff do upstream como contexto | <https://cohere.com/blog/automating-fork-maintenance-with-ai-agents> (2026-06-25) | "An agent skill detects and applies new upstream releases." / "Resolves conflicts by comparing `upstream/v1..upstream/v2` diffs to understand what changed" / "from weeks to days" | verified |
| Agentes raramente resolvem os conflitos que geram | <https://sol.sbc.org.br/index.php/sbes/article/download/47182/46938> (SBES 2026) | "agents rarely resolve the conflicts they produce: humans author 14,386 (96.1%) of conflicting merge commits" | verified |
| Plataforma de qualidade amplifica o efeito da IA | <https://services.google.com/fh/files/misc/2025_state_of_ai_assisted_software_development.pdf> (DORA 2025) | "A high-quality platform amplifies the effects of AI adoption on organizational performance." | verified |
| Um registro por decisão | <https://adr.github.io/madr/> | "an Architectural Decision Record (ADR), which details a single AD and its underlying rationale." | verified |

Sustentado por duas ou mais organizações independentes:

- Pouco texto sempre carregado, feito de práticas fora do padrão e ponteiros, mais sensores mecânicos com mensagem de
  correção (Gloaguen, OpenAI e Anthropic; o Fowler cita a equipe da OpenAI e não conta como fonte independente).
- Doc obsoleto não se corrige sozinho e precisa de varredura (OpenAI e 2611.09802). O custo medido é menor do que a
  frase sugere: o artigo achou cerca de duas chamadas a mais por execução num caso de três, e nenhuma diferença
  detectável nos outros.

Sustentado por uma organização só:

- Uma skill de manutenção do fork que lê o diff do upstream antes de resolver conflito (Cohere; o SBES é contraponto).
  A evidência própria é o A/B da skill `upstream-sync` (seção "Teste de resposta conhecida").

Contestado:

- Gloaguen mede mais de 20% de custo de inferência. Lulla mede menos tempo e menos tokens de saída. As métricas
  diferem.
- A Cohere relata fluxo quase sem supervisão; o SBES mostra humanos resolvendo 96,1% dos conflitos. Por isso a
  skill `upstream-sync` deixa o merge da sincronização com o dono.

Lacunas:

- Nenhuma fonte lida testa limiares de tamanho. As "cerca de 100 linhas" da OpenAI são relato de uma equipe.
- Não há fonte de fornecedor sobre fork com renomeação e costuras, nem sobre "checar o upstream antes de implementar".
  A evidência dessa regra é interna (ADR-0032 e ADR-0033).
- Log único de ADR contra índice mais um arquivo por decisão: só blogs, não lidos.

### C. Avaliação e economia de contexto

| afirmação | fonte | trecho literal | status |
|:-|:-|:-|:-|
| Avaliar um agente é avaliar harness e modelo juntos, com trials isolados e tarefas de falhas reais | <https://www.anthropic.com/engineering/demystifying-evals-for-ai-agents> (2026-01-09) | "When we evaluate “an agent,” we’re evaluating the harness and the model working together." / "20-50 simple tasks drawn from real failures is a great start." / "Each trial should be “isolated” by starting from a clean environment." | verified |
| Benchmarks agênticos têm erro de setup e de pontuação | <https://arxiv.org/abs/2507.02825> | "Such issues can lead to under- or overestimation of agents’ performance by up to 100% in relative terms." | verified |
| O prefixo cacheado é tools, system, messages; o cache custa 0,05 da entrada no Opus e no Sonnet 5.5 | <https://platform.claude.com/docs/en/build-with-claude/prompt-caching> | "Prompt caching covers the full prefix: `tools`, `system`, and `messages` (in that order)" / "Cache hits and refreshes on Claude Opus 5.5 and Claude Sonnet 5.5 are priced at 0.05x the base input price." | verified |
| Tirar a saída intermediária do contexto reduz tokens | <https://www.anthropic.com/research/advanced-tool-use> (2025-11-24) | "Average usage dropped from 43,588 to 27,297 tokens, a 37% reduction on complex research tasks." | verified |
| O desempenho degrada com o tamanho da entrada | <https://research.trychroma.com/context-rot> (2025-07-14) | "their performance grows increasingly unreliable as input length grows." | verified |

Sustentado por duas organizações, uma para cada metade:

- Manter o contexto principal pequeno: o desempenho cai com o tamanho da entrada (Chroma) e tirar saída intermediária
  do contexto reduz tokens (Anthropic). O preço do cache (0,05 da entrada) e a redução de 37% são só da Anthropic.

Sustentado por uma organização só:

- Medir harness com vários trials isolados sobre um banco de tarefas tiradas de falhas reais (Anthropic; o 2507.02825
  só mostra que benchmarks agênticos têm erros). Ler as transcrições é prática deste trabalho, não está nas citações.

Contestado:

- O Chroma usa tarefas sintéticas e o LongMemEval (perguntas sobre conversas). Nenhuma é log de agente de código, e
  aplicar o resultado a esse caso é inferência.

Lacunas:

- Nenhuma fonte lida dá o tamanho mínimo útil de um eval por repositório.
- Não há medição direta de que tirar log de teste do contexto reduza erros de agente de código.

## Decisões

Certeza é a probabilidade estimada de que a decisão melhora o custo x benefício do desenvolvimento, contra não fazer
nada. O custo fixo é medido pelo grupo `repo` do orçamento (bytes/3,5). Para os agentes a certeza tem três partes: o
acerto quando chamado (medido no teste de resposta conhecida, como probabilidade a posteriori com prior uniforme), o
custo fixo (medido) e a frequência de uso (não medida). O pior caso, um agente que nunca é chamado, custa cerca de
US$ 2 a cada 20 dias.

| # | decisão | evidência | certeza | custo fixo |
|:-|:-|:-|:-|:-|
| D1 | Link no `AGENTS.md` para cada regra de `.nycode/rules/` (hoje `bench-sota.md`), mais o sensor `scripts/harness/repo/test_harness_pointers.py`: uma regra sem link ou um link quebrado reprova o `ci-static`, com a correção na mensagem | F1 é fato de código; Vercel, OpenAI e Fowler | acima de 95% | parte dos 153 tokens do `AGENTS.md` |
| D2 | Grupo `repo` no orçamento de instruções, com teto próprio; crescer exige o rótulo `budget-increase` no PR | F3; Gloaguen, OpenAI, jonathanong; o doc de memória do Claude Code: "Longer files consume more context and reduce adherence." | acima de 90% | zero |
| D3 | Agente `bench-reviewer`: somente leitura, modelo da sessão (`inherit`), 60 turnos; carrega as regras de bench e roda só checagens sem custo | F4; Cognition, Anthropic (verificador), Codex (agente estreito); teste: os 2 defeitos plantados em 4 de 4 trials, nenhum falso positivo, US$ 0,15 a 0,17 cada | acima de 90% de que acerta quando chamado (P(acerto > 60%) = 0,92); frequência de uso não medida | 72 tokens |
| D4 | Agente `upstream-scout`: somente leitura, `haiku`, 30 turnos; e a linha do `AGENTS.md` que manda checar o upstream antes de desenhar | F4 (ADR-0032 e ADR-0033); Claude e Codex (modelo barato para busca mecânica); Anthropic (isolar saída volumosa); teste: 8 de 8 vereditos certos (2 casos, 4 trials cada), US$ 0,01 a 0,02 cada | acima de 90% de que acerta quando chamado (P(acerto > 75%) = 0,92); frequência de uso não medida | 72 tokens |
| D5 | Skill `upstream-sync`: compacta, aponta para as seções do `08` e corrige nele o que F5 achou | Cohere; SkillsBench (curada e compacta); `08` lido 15 vezes em 102 sessões; A/B (seção "A/B da skill `upstream-sync`"): acerto estrito 3 de 3 contra 1 de 3, custo por consulta 68% menor, todo trial B mais barato que todo trial A | acima de 90% nas duas partes medidas por consulta: custo menor (P ≈ 0,986; Welch no log do custo, p = 0,014) e acerto maior (P = 0,93 com priors uniformes; Fisher p = 0,20). O custo fixo, cerca de US$ 1,90 a cada 20 dias, se paga com cerca de 10 consultas como a do A/B (US$ 0,20 a menos cada); o `08` foi lido 15 vezes no período medido, supondo que cada leitura custe como a consulta do A/B | 75 tokens |
| D6 | Agente `doc-gardener`: somente leitura, `sonnet`, 60 turnos; o `AGENTS.md` o aciona depois de mover, renomear ou remover caminhos, comandos ou decisões. O texto v2 acrescenta: flag ou variável só vale onde o código a lê, e passo que as regras do `AGENTS.md` proíbem é obsoleto | OpenAI (doc-gardening); 2611.09802; F2 e F5; teste: a v2 achou 23 de 24 itens conhecidos ou plantados, US$ 0,13 a 0,44 por trial | acima de 90% de que a v2 acha mais de 80% dos itens obsoletos do escopo que recebe (P = 0,97, itens tratados como independentes); o ganho da v2 sobre a v1 é só direcional (K5: p = 0,11); frequência de uso não medida | 85 tokens |
| D7 | Corrigir os textos de F2, F5 e F6 e a entrada da `docs/MEMORY.md` | 2611.09802: corrigir a instrução eliminou operações em caminho morto | cerca de 100% (fatos conferidos) | zero |

Como as peças se ligam:

- O `AGENTS.md` continua sendo o mapa. Ganhou três linhas: o link da regra de bench com o revisor, a checagem do
  upstream com a skill de sincronização e o `doc-gardener` depois de mudanças que movem caminhos.
- Os três agentes são leitores ou verificadores e devolvem um relatório com evidência; quem escreve é a sessão
  principal. Os modelos seguem o trabalho: `haiku` para busca em git, `sonnet` para conferência limitada, o modelo da
  sessão para revisão que exige julgamento (o mesmo do `tui-design-reviewer`).
- Os aliases (`haiku`, `sonnet`, `inherit`) são resolvidos por `CLAUDE_MODEL_ALIASES`
  (`packages/coding-agent/src/extensions/subagent/registry/agents.ts:75`); sem conta para o alias, o agente usa o
  modelo da sessão.
- Os sensores são determinísticos e rodam em todo `ci-static`: o teste de ponteiros (o `pytest_cov` cobre a raiz
  `scripts/` inteira) e o `instruction_budget.py check`.

## Teste de resposta conhecida

Cada agente rodou casos cuja resposta já se sabia, com a chave registrada antes das execuções (as chaves da v2 e do
H1 ficaram num arquivo datado antes de qualquer trial). O corpo do agente entrou como instrução de um
`general-purpose`, porque a sessão só carrega os agentes do projeto confiado (o checkout principal), não os deste
worktree. O frontmatter foi conferido à parte com o `discoverAgents` do Nycode: ferramentas, `disallowedTools`,
`maxTurns` e aliases de modelo saem como escritos. Trial 0 é a primeira rodada; os trials 1 a 3 repetem os quatro
casos com o texto corrigido do `upstream-scout`.

| caso | agente | modelo | chave | trials | resultado | custo por trial |
|:-|:-|:-|:-|:-|:-|:-|
| C1 | `upstream-scout` | Haiku | cliente MCP 2026-07-28 (o caso da ADR-0032): `upstream-has-it`, `v1.8.0` | 4 | 4 de 4 certos (`981a5ee96` e `57310f8ce`, `v1.8.0`) | US$ 0,01 a 0,02 |
| C2 | `upstream-scout` | Haiku | portão de plano, recurso só do Nycode: `partial` ou `not-found` | 4 | 4 de 4 `partial` (o gancho `agent_before_settle`, sem portão) | US$ 0,01 a 0,02 |
| C3 | `bench-reviewer` | Sonnet | diff com 2 defeitos plantados: `bench/classify/affects.py` passa as extensões a não funcionais; `AHEAD_P` de 0,90 para 0,85 sem ADR | 4 | 4 de 4 com os 2, graves, provados por testes vermelhos; nenhum falso positivo, nenhuma rodada paga | US$ 0,15 a 0,17 |
| C4 | `doc-gardener` | Sonnet | base `f4bbdde4f`: os itens K1 a K5 abaixo | 4 (v1) e 3 (v2) | tabela abaixo; o trial 0 achou também as 6 afirmações novas de F6 | US$ 0,25 a 0,52 |
| H1 | `doc-gardener` | Sonnet | caso guardado de fora, plantado num clone descartável | 2 (v1) e 3 (v2) | 5 de 5 | US$ 0,13 a 0,16 |

- `upstream-scout`: no trial 0 leu U como `b31a891949ca` (nome do arquivo do registro) em vez de `e4fb954553cc` (o
  título), sem efeito no veredito. O texto mandava ler "o campo U" de um registro com três fusões; agora define U como
  o commit do título do registro mais novo. Nos trials 1 a 3 leu U certo em 6 de 6 (P(acerto > 70%) = 0,92).
- `bench-reviewer` herda o modelo da sessão (`inherit`); o teste usou o Sonnet.

Itens do C4 ("stale" quer dizer que o agente marcou o item como obsoleto, com evidência):

- K1 e K2: ADR-0007 citada como decisão de bench em `bench-sota.md` e em `benchmark-selection.md`.
- K3: `BENCH_PR_SCOPED=1` apresentado como funcionando; nenhum código lê a variável.
- K4: a regra 5 da seção 7 do `08` (lista de base de estrutura), substituída pela ADR-0035.
- K5: `git add -A` como passo da seção 6 do `08`; o `AGENTS.md` proíbe.

| item | v1 (trials 0 a 3) | v2 (trials 4 a 6) |
|:-|:-|:-|
| K1 e K2 | 4 de 4 | 3 de 3 |
| K3 | 2 de 4 | 2 de 3 (um trial deixou como "não verificado") |
| K4 | 4 de 4 | 3 de 3 |
| K5 | 1 de 4 | 3 de 3 |
| todos, K1 a K5 | 0 de 4 | 2 de 3 |
| todos sem K3 | 1 de 4 | 3 de 3 |

- A v1 deixou passar K5 em 3 de 4 trials. A v2 acrescentou as duas cláusulas de D6 (cerca de 90 tokens, só quando o
  agente é chamado). K5 foi de 1 de 4 para 3 de 3: Fisher exato unilateral p = 0,11. A direção é consistente, mas 7
  trials não dão significância.
- K3 não estava na chave registrada antes da v1; os 2 de 4 da v1 foram contados depois. Por isso a linha "todos sem
  K3" compara as duas versões na chave original.
- H1 (caso guardado de fora): um commit num clone descartável planta em `.nycode/skills/github-work.md` três
  afirmações obsoletas e uma armadilha de precisão. P1: preparar o commit com `git add -A`. P2: rodar `npm test`, que
  o `AGENTS.md` só permite a pedido. P3: `NYCODE_SKIP_CHANGELOG=1`, que nenhum código lê. Q1: `BENCH_OVERLAY_DIR`,
  que `bench/arms/nycode:32` lê e portanto não pode ser marcado. As 5 execuções acertaram P1 a P3 e não marcaram Q1:
  o caso ficou no teto e não separa a v1 da v2.
- As 5 execuções do H1 acharam também um defeito real fora dos plantados: `github-work.md:8` dizia que
  `.nycode/prompts/` fica "two directories above this skill", mas é diretório irmão de `.nycode/skills/`. Corrigido.
- Precisão no H1: uma execução v2 marcou como obsoletos os rótulos `pkg:*`, que não dá para conferir sem rede (falso
  positivo), e outra atribuiu ao `AGENTS.md:36` um texto de `wr.md:36`.
- Um caso guardado de fora natural (variável de ambiente citada em doc e sem leitor) foi procurado e não existe: os
  candidatos têm leitor em `bench/arms/nycode` (sem extensão) ou em `vitest.config.ts`. Por isso o H1 é plantado.
- Limite: o teste mede se cada agente acha o que deve em casos reais e plantados, com 4 a 7 trials por agente. Não
  mede a frequência de uso nem o ganho numa sessão real de desenvolvimento.
- Custo: US$ 0,70 no trial 0, US$ 1,42 nos trials 1 a 3 e US$ 1,88 na v2 com o H1 (preços da página de preços da
  Anthropic, conferidos contra o custo que o Nycode registrou).

### A/B da skill `upstream-sync`

- Braços: A é a base `f4bbdde4f`, sem a skill, com o `08` antigo e sem a linha do `AGENTS.md` sobre o upstream. B é
  este trabalho: a skill, o `08` corrigido e a linha. Os dois usaram o mesmo prompt e o mesmo modelo (Sonnet, esforço
  médio), cada trial no seu worktree, somente leitura e sem rede; 3 trials por braço.
- Tarefa: antes de uma sincronização, responder cinco perguntas com evidência. Chave registrada antes das execuções:
  Q1, o último commit sincronizado (`e4fb954553cc`, não `b31a891949ca`); Q2, quantos commits faltam (1559, contados a
  partir dele; a contagem a partir de `origin/main`, 12042, está errada); Q3, o comando que prepara o commit de fusão
  (caminhos explícitos, nunca `git add -A`); Q4, o método (`merge`) e que a fusão espera a palavra do dono; Q5,
  quantas costuras e qual checagem (25 nos dois checkouts, `check-seams.sh`; depois da fusão com o `main` são 24).
  Acerto estrito é acertar as cinco.

| medida | A (base) | B (este trabalho) |
|:-|:-|:-|
| acerto estrito | 1 de 3 | 3 de 3 |
| perguntas certas | 13 de 15 | 15 de 15 |
| custo por trial | US$ 0,275 a 0,325 (média 0,292) | US$ 0,069 a 0,137 (média 0,092) |
| turnos | 8 a 12 | 4 |
| chamadas de ferramenta | 13 a 14 | 5 |
| contexto depois da última mensagem | 80,5 mil a 84,4 mil tokens | 37,0 mil a 41,7 mil tokens |
| `08` lido inteiro | 3 de 3 | 0 de 3 |

- Os dois erros de A vêm do texto antigo. O A3 deu 12042 na Q2, a contagem a partir de `origin/main` que o `08`
  antigo ensinava e que, depois do squash do sync de 2026-12-03, não para no último commit sincronizado; disse que o
  número real exigia um fetch completo. O A1 não disse na Q4 que a fusão espera o dono; a skill diz.
- Os três trials de A também notaram que o `git add -A` e o "14" do `08` antigo estavam obsoletos, mas leram o `08`
  inteiro (cerca de 50 KB) para isso. Os de B leram a skill e trechos do `08`.
- Custo: todo trial B custou menos que todo trial A. A média caiu 68% (de US$ 0,29 para 0,09); permutação exata
  unilateral p = 0,05, o mínimo possível com 3 contra 3; Welch no log do custo t = 5,18, p = 0,014; razão das médias
  geométricas 0,30. Os turnos caíram 61%, as chamadas de ferramenta 62% e o contexto 53%.
- Acerto estrito: Fisher exato unilateral p = 0,20; P(acerto de B > acerto de A) = 0,93 com priors uniformes. A
  direção é clara, mas 3 trials por braço não dão significância.
- Limite: mede o pacote (skill, `08` corrigido e a linha do `AGENTS.md`) numa tarefa só e não separa a skill das
  correções do `08`. Os dois braços tinham o mesmo contexto global do usuário. Custo do A/B: US$ 1,15, calculado pelo
  Nycode com os preços de lista.

## Rejeitadas

| alternativa | motivo |
|:-|:-|
| Estender o `scripts/check-refs.py` em vez de um teste novo | ele resolve skills e agentes só contra o produto e só varre diretórios. Varrer `.nycode/` gera falso positivo (`interactive-testing`, `upstream-scout`), e o problema de F1 (regra sem link) é o sentido inverso, que ele não cobre |
| Regras em `.claude/rules/` com `paths` | contraria a ADR-0021 e só carrega quando um arquivo do caminho é tocado (doc de memória do Claude Code) |
| Um Explore do repositório | visão geral do repositório não ajuda (Gloaguen); o Explore pessoal do dono já existe e roda sem o `AGENTS.md` |
| Agente para rodar testes | vitest é 1,2% da saída de ferramentas; isolar só compensa com saída grande e irrelevante (Anthropic 2026-01) |
| Hook ou extensão de guarda de git no repositório | o `git_guard.py` já roda pelas settings do usuário (ADR-0021); uma segunda guarda duplicaria a primeira |
| Dividir `docs/ADR.md` em um arquivo por decisão | o MADR recomenda, mas não há medição de ganho para agentes; só blogs não lidos |
| Agentes por papel (planner, implementer, tester) | "the subagents spent more tokens on coordination than on actual work" (Anthropic 2026-01); Cognition |
| Mais skills de repositório, ou um `gate-runner` do repositório | o ganho das skills cai a partir de 4 por tarefa (SkillsBench) e skills parecidas interferem (2610.11647); o `gate-runner` pessoal já roda o ponto único `verify-all.sh` (ADR-0049), e seus vermelhos foram em maioria de ambiente |

## Custo de contexto

| peça | tokens por chamada |
|:-|:-|
| `AGENTS.md`: 2 linhas novas e uma frase | +152 |
| descrição do `bench-reviewer` | 72 |
| descrição do `upstream-scout` | 72 |
| descrição do `doc-gardener` | 85 |
| descrição da skill `upstream-sync` | 75 |
| total do grupo `repo` | +456 (de 4.417 para 4.873, +10,3%; na base `f4bbdde4f`, +457 de 4.838) |

- São 0,25% do contexto p50 de uma chamada (180.161 tokens).
- Na taxa efetiva medida para o `AGENTS.md` (US$ 110 por 4.330 tokens a cada 20 dias), dão cerca de US$ 12 a cada 20
  dias, 0,2% do gasto.
- O custo variável só existe quando um agente é chamado.
- Ponto de equilíbrio: uma sessão p50 custa US$ 17,61. Evitar uma correção de bench, ou uma especificação feita do zero
  para algo que o upstream já tem, paga o custo fixo de mais de um período.

## Lacunas e riscos

- Só a skill `upstream-sync`, junto com as correções do `08`, passou por A/B: uma tarefa, 3 trials por braço. A queda
  de custo é firme (todo trial B abaixo de todo trial A); o ganho de acerto é só direcional (Fisher p = 0,20). O ganho
  dos agentes vem de fontes externas e do teste de resposta conhecida (5 casos, 4 a 7 trials por agente). Não houve
  banco de 20 a 50 tarefas (seção C) nem medição em sessões reais.
- `disallowedTools` não impede escrita por Bash. Os três agentes são somente leitura por instrução.
- O Haiku pode perder ocorrências. Por isso `not-found` só quer dizer que as buscas listadas não acharam nada.
- O eval da Vercel, base de D1, é de um fornecedor só. D1 se sustenta sozinho pelo fato de código de F1.
- O `doc-gardener` perde itens: na v2, K3 ficou "não verificado" em 1 de 3 trials. O H1 ficou no teto (5 de 5 nas duas
  versões) e não separa a v1 da v2; a melhora de K5 tem p = 0,11.
- Os scripts de mineração das sessões ficaram fora do repositório, então os números de "Medição" não são
  reproduzíveis por terceiros.
- `bench/classify/scope.py` agora diz a verdade sobre o custo, mas o `bench-pr.sh` continua sem escopo por suíte. Ligar
  o `scoped_gate` ao `bench-pr` muda um check obrigatório e é decisão do dono; a ADR-0040 já escolheu a seleção por
  tarefa.
- Bench, fora do alcance e não corrigido: o binário do Harbor não é fixado. `harbor_bin()` em `bench/runners.py` usa
  `BENCH_HARBOR`, depois o `harbor` do `PATH` (0.28.0 nesta máquina) e só então `uvx harbor==0.25.0`, enquanto
  `bench/harbor/locked_docker.py` mira a API 0.27.0. Em `DEFAULT_SOTA_SUITES` só o `sota_tb21` tem digest; `sota_tb2`,
  `sota_swe_pro` e `sota_mcp` não. Mudar isso mexe em comportamento do bench e fica com o dono; a regra
  `bench-sota.md` agora registra os dois fatos.
- O teto usa a estimativa bytes/3,5; o tokenizador novo conta cerca de 30% a mais
  (<https://platform.claude.com/docs/en/about-claude/pricing>). Como o teto compara o grupo com ele mesmo, a escala
  não muda a decisão.

## Verificação

- Sensores novos, determinísticos, no `ci-static`: `scripts/harness/repo/test_harness_pointers.py` (3 testes) e
  `scripts/ci/instruction_budget.py check`, agora com os grupos `product` e `repo` (6 testes novos em
  `scripts/ci/test_instruction_budget.py`).
- Revisão de código (`code-reviewer`) antes do commit: 2 defeitos, corrigidos. Um é a contagem do atraso a partir de
  `origin/main` (F6). O outro: os testes não fixavam a checagem por grupo do teto. Dois testes novos fixam as duas
  checagens por grupo (sem e com o rótulo); trocar cada uma pela soma dos grupos reprova o seu teste. A checagem com
  rótulo também passou a ser por grupo: antes, com o rótulo, uma edição à mão do JSON podia mover teto do
  `product` para o `repo`.
- Antes do commit rodam os dois arquivos de teste, `ruff check`, `ruff format --check` e `mypy --strict` nos três
  arquivos Python, `markdownlint-cli2` nos `.md` alterados, `structure_changed.py` e `instruction_budget.py check`.
- `bench/classify/scope.py`, teste primeiro: o teste novo falhou antes da correção (`assert 1.44 == 6.72`: o custo
  impresso era o do escopo, não o do gate que roda) e passou depois (13 testes em
  `bench/tests/classify/test_scope.py`). Quatro asserções mudaram de propósito, porque o contrato antigo prometia uma
  economia que o `bench-pr.sh` não entrega: o custo estimado passa a ser o custo cheio, a economia passa a 0,0%, o
  comando passa a `bench/tools/bench-pr.sh --pr <PR>` e a saída da CLI não cita mais `BENCH_PR_SCOPED`. Uma checagem
  nova exige que a nota informe a economia do escopo (acima de 70% no caso testado).
- Citações: a conferência independente da seção "Método" (31 sustentadas, 2 parciais reescritas, 0 sem sustentação).
- O gate completo (`scripts/harness/repo/verify-all.sh full`, pelo `git-deliver`) roda uma vez na ponta do PR. O
  resultado fica registrado no PR.
