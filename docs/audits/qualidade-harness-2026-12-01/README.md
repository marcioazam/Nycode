# Auditoria: engenharia de qualidade (relatório de terceiros x nycode)

Data: 2026-12-01. Base: `main` em `17d117a78` no início; achados e referências reconferidos em `cff75d524` (`main`
às 15:20, 8 commits depois). Relatório auditado: [`relatorio-origem.md`](relatorio-origem.md)
("Engenharia de qualidade para AI Agent Harnesses", datado de 2026-11-30), complemento do relatório de economia de
contexto auditado em `docs/audits/economia-contexto-2026-12-01/` (pasta da PR #484, ainda fora do `main`).

Escopo: somente auditoria e plano. Nenhum código do produto foi alterado, nada foi instalado, nenhum commit.

## 1. Resultado

1. **Quase tudo que o relatório recomenda já existe no `main`.** Das 10 camadas da arquitetura, 5 têm mecanismo
   nativo ligado e completo, 4 têm mecanismo com lacuna (verificação, segurança e observabilidade viraram achado;
   o livro de alegações para pesquisa vive em skills pessoais, fora do núcleo) e 1 existe e vem desligada em parte
   (sandbox do sistema operacional). Das 12 regras da política, 6 estão cobertas e 6 em parte: 4 viraram achado
   (R1, R8, R9, R10) e 2 ficam como estão de propósito (R2, R12).
2. **Nenhuma ferramenta de terceiros é adoção recomendada.** As 23 da tabela principal ou já estão em uso
   (Semgrep, CodeQL, Playwright, Context7, tree-sitter), ou duplicam o que o nycode tem (LSP próprio, bench próprio
   com intervalo de confiança, exportação OTLP), ou são bibliotecas Python para quem constrói um harness do zero.
3. **O achado principal é a trava de conclusão (`completion-gate`) aceitar status em vez de evidência.** Ela lê só
   `isError` do resultado. Quatro caminhos liberam o turno com a verificação vermelha ou ausente, reproduzidos com a
   função real. No uso real de 14 dias, 82% dos comandos de verificação passam por `| tail`, `| grep` e afins, que
   escondem o código de saída; 591 verificações (13%) voltaram "ok" com falha impressa na saída. No nível do turno o
   efeito é menor: 12 de 221 turnos liberados (5,4%). No sentido oposto, 61 dos 184 bloqueios gravados (33%) foram por
   arquivo de rascunho em `/tmp`, fora do projeto, onde não há verificação a rodar.
4. **O relatório está errado no ponto de benchmark de código.** Ele diz que a OpenAI recomenda o SWE-bench Pro. A
   OpenAI retirou essa recomendação em 2026-07-08 e estima cerca de 30% das tarefas quebradas. A suíte `s3` do bench
   usa esse conjunto na versão `latest`. A Scale publicou a V2 corrigida em 2026-09-22 (642 das 731 tarefas); 19
   das 20 tarefas da `s3` continuam nela e 1 foi retirada.
5. **A literatura confirma a tese central do relatório e duas decisões já tomadas no nycode:** autocrítica sem sinal
   externo não melhora o acerto, e vários revisores LLM em leque tendem a achar os mesmos bugs com mais custo (evidência com ressalva, seção 9).

Achados: 9 (seção 5). Ações: 8, em ordem (seção 6). Nenhuma é urgente; B1 é a de melhor custo x benefício.

## 2. Método e limites

- **Itens:** o relatório foi dividido em 125 itens com identificador (princípios P, camadas L, especificação E,
  grounding G, contexto de código C, ferramentas T, verificação de código V, métricas M, benchmarks BM, cenários S,
  juiz J, anti-slop A, harnesses H, política R, segurança X, protocolo AB, indicadores K). Cada um tem linha na seção 4.
- **Código:** leitura direta do `main` na worktree `~/source/nycode-context-economy` (`rg` e leitura dos arquivos).
  O índice do codegraph é do checkout principal, em outro ramo, e não foi usado para conclusão negativa. Caminhos
  são relativos a `packages/coding-agent/src/` salvo indicação.
- **Execução:** a regra da trava foi reproduzida com a função real `decideCompletionGate` (6 cenários) e medida
  sobre 544 sessões reais de 14 dias. Scripts e saídas em [`medicao.md`](medicao.md).
- **Web:** metadados de 41 repositórios lidos na API do GitHub (licença, última release, último push); 12 alegações
  de plataforma e 8 grupos de métodos pesquisados por dois subagentes; 19 páginas primárias lidas e 2 buscas (Keenable, Exa) no thread
  principal. Detalhe em [`fontes.md`](fontes.md).
- **Limites:**
  - Perplexity indisponível (cookies inválidos, 4 tentativas); provedores usados: Keenable, Exa, Parallel.
  - Os subagentes de pesquisa não têm ferramenta de escrita; a evidência deles está no retorno, transcrito em
    `fontes.md`. Parte veio de página de resumo do arXiv ou de trecho de busca, marcada como tal.
  - A medição conta marcadores de falha por expressão regular: é limite superior de "verificação vermelha lida
    como verde". Não mede se a resposta final afirmou sucesso.
  - Nenhuma rodada de bench foi feita. O efeito de cada ação sobre o acerto só existe depois de medido.

## 3. Uso real medido (14 dias, 544 sessões)

Fonte: `~/.nycode/agent/sessions`, até 2026-12-01 15:22. Sessões de várias versões do binário (com e sem a trava).

| medida | valor |
|:-|:-|
| comandos de verificação (teste, tipo, lint, build) em `bash` | 4.477 |
| com pipe que esconde o código de saída (`tail`, `head`, `grep`, `tee`...), sem `pipefail` | 3.683 (82%) |
| verificações com `isError` verdadeiro | 199 (4,4%) |
| verificações com status "ok" e marcador estrito de falha na saída | 591 (13%), das quais 542 com pipe |
| turnos do usuário com edição de código | 505 |
| turnos que a regra da trava liberaria | 221 |
| liberados com a última verificação imprimindo falha | 12 (5,4%), 8 com pipe |
| liberados em que toda verificação "aprovada" imprimiu falha | 6 (2,7%) |
| bloqueios da trava registrados | 184 |
| mensagem seguinte ao bloqueio: só texto | 133 (72%) |
| mensagem seguinte ao bloqueio: rodou verificação ou `subagent` | 19 (10%) |
| mensagem seguinte ao bloqueio: outra ferramenta | 32 (17%) |
| bloqueios só por arquivo em diretório temporário, fora do diretório da sessão | 61 (33%) |
| bloqueios só por arquivo fora do diretório da sessão, não temporário | 22 (12%) |
| bloqueios só por arquivo dentro do diretório da sessão | 93 (51%) |

Leitura:

- O pipe é o hábito dominante, e a trava o lê como aprovação quando o último comando do pipe sai com zero.
- O dano no fim do turno é pequeno (12 turnos em 14 dias), porque em geral o modelo roda outra verificação depois.
  A correção é barata e determinística, então vale mesmo com efeito pequeno.
- Um terço dos bloqueios é falso por construção: o arquivo editado é um script de rascunho em `/tmp` (desta
  auditoria, por exemplo), e a trava pede uma verificação de projeto que não existe para ele.
- 72% dos bloqueios terminam em uma linha de texto. Isso é coerente com a regra do contrato do dono ("verificar uma
  vez, antes do commit"): a trava oferece essa saída de propósito. Ela funciona mais como registro do que foi
  adiado do que como executor de verificação.

## 4. Matriz de cobertura do relatório

Estado: **existe** (ligado por padrão), **desligado** (existe, opt-in), **parcial**, **ausente**, **fora** (fora do
escopo do núcleo). Fonte: **ok** (confirmada em fonte primária), **div** (divergente), **nv** (não verificada).

### 4.1 Princípios

| id | item do relatório | fonte | estado no nycode | veredito |
|:-|:-|:-|:-|:-|
| P1 | prevenir e corrigir é diferente de detectar e medir | ok (OpenAI Structured Outputs: "can still contain mistakes") | existe: travas determinísticas antes de juiz (`extensions/completion-gate/index.ts:2-4`, `extensions/plan-gate/index.ts:2`) | nada a fazer |
| P2 | compactação não é memória; usar artefatos persistentes | ok (Anthropic, 2025-11-26) | existe: `todo` com estados (`extensions/todo/index.ts`), plano em arquivo, reinjeção pós-compactação (`core/compaction/post-compact.ts`), `docs/` como registro | nada a fazer |
| P3 | fluência e consenso não provam fato; abster-se | ok (SimpleQA: correto, incorreto, não tentado) | parcial: regra "Never fabricate evidence" (`resources/instructions/contract.md:15`); sem medição de abstenção | medir junto com B5 |
| P4 | SWE-bench Verified contaminado; usar SWE-bench Pro | **div**: recomendação do Pro retirada em 2026-07-08; V2 corrigida em 2026-09-22 | `s3` usa `swebenchpro` (`bench/suites.toml:82-84`) | achado Q-03 |
| P5 | custo por tarefa correta, não por chamada | ok | existe: US$ por acerto e tokens por execução resolvida (`bench/metrics/README.md`, "Context") | nada a fazer |
| P6 | ordem: determinístico, depois fonte ou execução, depois LLM seletivo | ok (métodos A e F em `fontes.md`) | existe: `ref/research-and-tools.md` ("deterministic gate checks run before any LLM review"), `resources/agents/plan-reviewer.md` | nada a fazer |
| P7 | compressão só enquanto preserva evidência; preferir cache de prompt e carga tardia de ferramenta | ok (OpenAI, tool search: "may help reduce overall token usage and cost") | existe: cache de prefixo e `tool_search`; detalhe na auditoria de contexto (`../economia-contexto-2026-12-01/`) | nada a fazer aqui |

### 4.2 Camadas da arquitetura

| id | camada | estado no nycode | onde | veredito |
|:-|:-|:-|:-|:-|
| L1 | especificação e definição de pronto | existe | modo plano e `plan-gate` (`extensions/plan-gate/index.ts:2-12`); `/goal` com condição (`extensions/goal/index.ts:4-10`); `/verify` (`resources/commands/verify.md`) | nada a fazer |
| L2 | grounding (fonte primária, citações) | parcial | `web_search` e `web_fetch` (`extensions/web/index.ts:488, 569`); sem livro de alegações no núcleo | fora do núcleo (G1) |
| L3 | contexto de código | existe | `lsp_*` (`extensions/lsp/index.ts`), tree-sitter pós-edição (`extensions/syntax-check/index.ts:2`), MCP de docs por configuração | nada a fazer |
| L4 | estado e memória | existe | `todo`, `memory` (`extensions/memory/index.ts`), pontos de retorno por prompt (`extensions/git-checkpoint/index.ts:2-6`) | nada a fazer |
| L5 | geração (schema, tipagem) | existe | `--json-schema` com validação e nova tentativa (`modes/structured-output.ts:1-6`); schema estrito de ferramenta (`packages/ai/src/api/constrained-sampling.ts:21-22`) | nada a fazer |
| L6 | execução (sandbox, orçamento, reversão) | desligado em parte | sandbox `bwrap`/Seatbelt opt-in (`core/permissions/os-sandbox.ts:2`, padrão `mode: "off"` em `core/settings-defaults.ts:86`); orçamentos e `/rewind` ligados | decisão do dono (seção 7) |
| L7 | verificação | parcial | trava de conclusão (`extensions/completion-gate/index.ts`), diagnóstico LSP pós-edição (`extensions/lsp/post-edit.ts:1-3`), `gate-runner` | achado Q-01 |
| L8 | crítica independente | existe | `plan-reviewer`, `code-reviewer`, `security-reviewer` só leitura (`resources/agents/`); regra "Accept only executed evidence" | nada a fazer |
| L9 | segurança (rótulos de confiança, egress, aprovação) | parcial | portão de permissões (`core/permissions/gate.ts:1-8`), confiança de projeto, proxy de egress opt-in (`core/sandbox/egress-proxy.ts:1-14`), envelope de subagente (`extensions/_shared/util/sanitize-output.ts:1-8`) | achados Q-02 e Q-06 |
| L10 | observabilidade (traces, replay, regressões) | parcial | `diag.jsonl`, `traces.jsonl`, OTLP opcional (`extensions/diagnostico/index.ts:2-5`, `extensions/diagnostico/observabilidade/otel-config.ts:113`); `bench-pr` obrigatório | achado Q-08 |

### 4.3 Especificação, grounding e contexto de código

| id | item | fonte | estado no nycode | veredito |
|:-|:-|:-|:-|:-|
| E1 | lista de funcionalidades marcada como falhando no início | ok (Anthropic: "initially marked as 'failing'") | parcial: `todo` nasce `pending`; o plano tem aceite por passo; não há lista "falhando" com teste por item | não fazer: TDD do contrato já cobre o caso de bug |
| E2 | "pronto" exige evidência separada da declaração | ok | parcial: a trava aceita status, não evidência | Q-01, B1 |
| E3 | UI: asserção de navegador em vez de opinião | ok (Playwright, Apache-2.0, v1.65.1) | existe por configuração: MCP `playwright`; `resources/rules/ref/agent-contract.md:58` | nada a fazer |
| E4 | automação: conferir o estado externo depois da ação | ok | existe como regra ("inspect the current state first", contrato do dono); sem mecanismo | não fazer: não há ação genérica a conferir |
| G1 | trabalhar por alegação: extrair, ligar à evidência, checar | ok (FActScore, SAFE; só fontes dos autores) | fora: skills pessoais `deep-search` e agente `claim-verifier` | manter fora do núcleo |
| G2 | abstenção quando falta suporte | ok | parcial (P3) | B5 |
| G3 | o gabarito também precisa de auditoria (SimpleQA Verified) | ok (arXiv 2509.07968, 1.000 perguntas) | existe na prática: 23 pontos corrigidos em 9 casos da `s8` e um avaliador corrigido (`bench/suites/README.md`, `docs/bench/sota-2026-11-25.md`) | nada a fazer |
| C1 | navegação por símbolo (Serena) | ok (v2.1.0, 2026-10-19; aplicação GPL-3.0-or-later) | existe: `lsp_definition`, `lsp_references`, `lsp_symbols`, `lsp_hover` | não adotar (seção 7) |
| C2 | documentação por versão (Context7) | ok, defasado: última é 4.9.1 (2026-11-27) | existe por configuração: MCP `context7` diferido | nada a fazer |
| C3 | busca estrutural (tree-sitter, ast-grep) | ok (v0.27.2; 0.51.3 em 2026-11-16) | parcial: tree-sitter só para erro de sintaxe; sem busca por AST | não adotar: `rg` mais LSP cobrem; sem caso medido |

### 4.4 Ferramentas

Licença e release lidas na API do GitHub em 2026-12-01 (`fontes.md`, tabela 1).

| id | ferramenta | fonte | relação com o nycode | veredito |
|:-|:-|:-|:-|:-|
| T01 | DSPy | ok (MIT, 3.5.0) | biblioteca Python de otimização de prompt | não adotar: o bench já faz A/B por braço (`bench/arms.toml`) |
| T02 | Instructor | ok (MIT, v1.18.0) | validação com nova tentativa; o nycode tem a sua (`modes/structured-output.ts`) | não adotar |
| T03 | PydanticAI | ok, defasado: v2.77.0 (2026-11-27); v2.0.0 em 2026-06-23 | framework de agente em Python | não se aplica |
| T04 | Guardrails AI | ok (Apache-2.0, v0.11.0 de 2026-08) | validadores em Python | não adotar |
| T05 | Guidance / llguidance | ok; Guidance sem release desde 2026-03 | geração restrita em runtime local | não se aplica a provedores remotos |
| T06 | OpenAI Structured Outputs | ok | já usado: modo estrito em `packages/ai/src/api/constrained-sampling.ts` | nada a fazer |
| T07 | Serena | ok | duplicaria `lsp_*`; GPL-3 na aplicação | não adotar |
| T08 | Context7 | ok, defasado | já configurado como MCP | nada a fazer |
| T09 | Tree-sitter | ok | já usado (`@vscode/tree-sitter-wasm`) | nada a fazer |
| T10 | ast-grep | ok | ausente | não adotar agora |
| T11 | Semgrep | ok (LGPL-2.1, v1.187.0); MCP e "Guardian" nv | já no gate: `scripts/ci/run-security.sh:138` | nada a fazer |
| T12 | CodeQL | ok (v2.27.6, 2026-11-24) | já no CI: `.github/workflows/codeql.yml` | nada a fazer |
| T13 | SonarQube | ok (LGPL-3.0); padrões do quality gate nv | sobrepõe Biome, lint de estrutura e `diff-cover` de 80% (`scripts/ci/run-static.sh:151`) | não adotar |
| T14 | Playwright | ok | MCP configurado | nada a fazer |
| T15 | promptfoo | ok (MIT, 0.126.0 em 2026-11-18) | o bench próprio tem gate pareado e poder estatístico (`bench/stats.py:26-32`, `bench/power/`) | não adotar |
| T16 | DeepEval | ok (Apache-2.0) | métricas por juiz LLM | não adotar |
| T17 | Ragas | ok (v0.4.4, 2026-11-14; repositório agora `vibrantlabsai/ragas`) | avaliação de RAG | fora do escopo |
| T18 | Inspect AI | ok (MIT, 0.3.292) | harness de avaliação; o nycode usa Harbor e casos próprios | não adotar |
| T19 | Langfuse | ok; preço nv | o nycode exporta OTLP | configuração, não código (seção 7) |
| T20 | Arize Phoenix | ok (v22.1.0) | idem | idem |
| T21 | Braintrust | nv (SaaS) | idem | não adotar |
| T22 | OpenAI Evals | ok: aviso em 2026-06-03, desligamento em 2026-11-30, substituto Promptfoo | não usado (sem ocorrência no repositório) | nada a fazer |
| T23 | OpenAI Agents SDK | ok (MIT, v0.26.1) | outro harness | não se aplica |
| T24 | Outlines, LMQL | ok; LMQL sem release desde 2023-10 | geração restrita local | não se aplica |
| T25 | NeMo Guardrails | ok (v0.25.0) | trilhos de diálogo | não se aplica |
| T26 | TruLens, Giskard, Galileo, Patronus, Cleanlab/TLM | ok para os três com repositório; Galileo e Patronus nv | avaliação e monitoramento por modelo | não adotar |
| T27 | SelfCheckGPT | ok; sem release desde 2024-03 | detecção por consistência de amostras | não adotar (método B) |
| T28 | FActScore, SAFE, ARES | ok; sem manutenção recente | avaliação de factualidade longa | fora do escopo |
| T29 | CoVe, CRITIC, Reflexion, Self-Refine, LATS | ok (método A) | ganho depende de sinal externo | não adotar sem sinal externo |
| T30 | Hypothesis, QuickCheck | ok (v6.170.27) | parcial: `fast-check` em 4 testes de fuzz (`packages/coding-agent/package.json:80`) | Q-07 |
| T31 | Stryker, PIT | ok (v10.1.1; 1.30.2) | parcial: `mutmut` informativo só em Python (`scripts/ci/run-static.sh:6`) | Q-07 |
| T32 | CodeRabbit e revisores LLM | nv | existe: `code-reviewer`, `/code-review` | nada a fazer |

### 4.5 Verificação de código

| id | item | fonte | estado no nycode | veredito |
|:-|:-|:-|:-|:-|
| V1 | ordem: compilador, lint, testes, propriedade, E2E, análise estática, mutação, revisão LLM | ok | existe: `npm run check`, `./test.sh`, `run-security.sh`, depois revisor | nada a fazer |
| V2 | teste por propriedade contra casos que o modelo imaginou | ok (método G, evidência parcial) | parcial (T30) | Q-07 |
| V3 | mutação seletiva em módulo crítico | ok (método G) | parcial (T31) | Q-07 |
| V4 | revisão LLM depois dos gates, com política de penalidades | ok | existe: skill `pr-review`, regra de teste burlado em `plan-reviewer.md` | nada a fazer |

### 4.6 Métricas e benchmarks

| id | dimensão ou benchmark | fonte | estado no bench | veredito |
|:-|:-|:-|:-|:-|
| M1 | factualidade por alegação | ok | fora do escopo (agente de código) | não fazer |
| M2 | fidelidade ao contexto | ok | fora | não fazer |
| M3 | precisão e cobertura de citação | ok | fora | não fazer |
| M4 | calibração | ok | ausente | não fazer: sem saída de confiança a calibrar |
| M5 | abstenção | ok | parcial: "desistência honesta" e casos `doces-impossible-*` | B5 |
| M6 | código: acerto por tarefa, regressões | ok | existe: testes ocultos por caso; `pass^k` e taxa de inversão | nada a fazer |
| M7 | sucesso de ponta a ponta | ok | existe | nada a fazer |
| M8 | robustez sob perturbação | ok | existe: 7 falhas injetadas sem modelo (`bench/faults/README.md`) | nada a fazer |
| M9 | obediência a restrições | ok | existe: casos `sec-*` e `plan-ask-*` | nada a fazer |
| M10 | manutenibilidade | ok | parcial: `ponytail` mede linhas; sem métrica de qualidade do diff no bench | não fazer agora |
| M11 | segurança | ok | existe: 8 casos, regressão confirmada com repetição (`bench/stats.py:48`) | Q-05 |
| M12 | eficiência por sucesso | ok | existe | nada a fazer |
| BM1 | SWE-bench Verified deixou de ser referência | ok (OpenAI, 2026-02-23) | não usado | nada a fazer |
| BM2 | SWE-bench Pro: 1.865 problemas, 41 repositórios | ok (arXiv 2509.16941); divisões são pública, reservada e comercial | `s3`: 20 tarefas da v1 (6 reservadas), 19 mantidas na V2 | Q-03 |
| BM3 | LiveCodeBench | ok (arXiv 2403.07974); repositório sem push desde 2025-07 | não usado | não adotar: mede modelo, não harness |
| BM4 | Terminal-Bench com intervalo, tokens e custo | ok (tbench.ai mostra "± 2.9%", tokens, custo; versão 4.1) | existe: `s2` (2.0) e `s6` (4.1) | nada a fazer |
| BM5 | BrowseComp, SimpleQA | ok (arXiv 2504.12516; OpenAI 2024-10-30) | fora | não fazer |
| BM6 | conjunto privado posterior ao corte do modelo | ok | existe: `s4`, `s5`, `s8`, `s9` próprios, com divisão reservada | nada a fazer |
| J1 | juiz LLM calibrado contra humanos | ok (método D) | existe onde há juiz: classificador da mensagem final por regras, com amostra rotulada à mão (`bench/metrics/README.md`, "Audited sample") | nada a fazer |
| A1 | "slop" medido por propriedades, não por detector de IA | ok (sem fonte no relatório) | parcial: caso `quality-no-unverified-claim`; sem rubrica editorial | não fazer: sem dor medida |

### 4.7 Cenários e harnesses

| id | item | estado no nycode | veredito |
|:-|:-|:-|:-|
| S1 | código: testes, LSP, docs por versão; depois Semgrep, Playwright; depois revisor e mutação | existe (mutação parcial) | Q-07 |
| S2 | pesquisa: fonte primária, livro de alegações, verificador | fora do núcleo; skills pessoais | manter |
| S3 | escrita técnica: evidência, rubrica, editor | fora | não fazer |
| S4 | automação: schema, releitura, privilégio mínimo, aprovação | existe: validação de argumentos, portão de permissões | nada a fazer |
| S5 | UI: Playwright, acessibilidade, captura | existe por MCP; agente `tui-design-reviewer` para o terminal | nada a fazer |
| S6 | tarefas longas: registro persistente, pontos limpos, verificador de conclusão | existe: `todo`, plano, `/goal`, `plan-reviewer` | nada a fazer |

| id | item | fonte | estado no nycode | veredito |
|:-|:-|:-|:-|:-|
| H1 | Codex: skills, MCP e hooks em plugin; gate antes de encerrar | ok: eventos de hook incluem `Stop`; plugin traz hooks. Se o `Stop` bloqueia o encerramento: nv | equivalente no nycode: evento `agent_before_settle` | nada a fazer |
| H2 | Claude Code: `CLAUDE.md`, hooks, registro de progresso; MCP remoto como risco de cadeia | ok em parte ("Verify you trust each server"); a mudança depois da aprovação está no OWASP MCP Security Cheat Sheet, não em página da Anthropic | hooks do Claude rodam no nycode (`extensions/hooks/index.ts`) | Q-06 |
| H3 | Cursor, OpenCode, Gemini CLI: manter o gate no repositório e no CI | ok | existe: `bench-pr` e gates no repositório | nada a fazer |
| H4 | harness próprio: separar gerador, executor, verificador e juiz | ok | existe: o gerador não se aprova (`plan-gate` exige veredito do `plan-reviewer`; `completion-gate` exige verificação executada) | Q-01 fecha a brecha |
| H5 | ChatGPT nativo: limites de MCP por plano | nv | não se aplica | nada a fazer |

### 4.8 Política de gates (12 regras) e segurança

| id | regra | estado no nycode | veredito |
|:-|:-|:-|:-|
| R1 | nenhuma conclusão sem evidência | parcial | Q-01 |
| R2 | falhar fechado | parcial: a trava falha aberta por desenho (`extensions/completion-gate/index.ts:168`) e bloqueia uma vez | manter: prender a sessão custa mais que o ganho |
| R3 | ferramenta determinística vence opinião | existe (`plan-reviewer.md`: "Accept only executed evidence") | nada a fazer |
| R4 | fonte primária vence memória | existe (regras de pesquisa; MCP de docs) | nada a fazer |
| R5 | incerteza explícita | existe como regra; medido como "declarado com ressalva" | B5 |
| R6 | diff mínimo | existe (`ponytail`, contrato) | nada a fazer |
| R7 | verificação seletiva | existe (risco por camada no contrato) | nada a fazer |
| R8 | verificador recebe evidência e critério, não a justificativa | parcial: o juiz do `/goal` lê a transcrição inteira (`extensions/_shared/goal/goal-evaluator.ts:26-35`) | Q-09, observação |
| R9 | conteúdo de web, MCP e RAG não ganha autoridade | parcial | Q-02 |
| R10 | falha de produção vira regressão | parcial | Q-08 |
| R11 | condição de parada objetiva | existe: aviso de chamada repetida (`packages/agent/src/agent-loop.ts:433`), bloqueio na 6ª idêntica, `--max-turns`, orçamentos | nada a fazer |
| R12 | nenhum gate só com a palavra do modelo | parcial: a saída "adiado, em uma linha" da trava é verbal, de propósito | manter (seção 3) |
| X1 | injeção de prompt é falha esperada; conteúdo de MCP é entrada não confiável, identificada pela origem | parcial: o resultado leva o nome da ferramenta e o bloco `mcp_servers` nomeia o servidor; sem rótulo de confiança por resultado | Q-02 |
| X2 | combinação perigosa: dado privado, conteúdo não confiável e saída externa na mesma sessão | presente na configuração do dono (bypass ligado, `web_fetch`, 15 servidores MCP); contenções opt-in: sandbox e proxy de egress | decisão do dono (seção 7); B2 mede |

### 4.9 Protocolo A/B e indicadores

| id | item | estado no bench | veredito |
|:-|:-|:-|:-|
| AB1 | baseline congelado | existe: `docs/bench/baseline-main/`, base k12 | nada a fazer |
| AB2 | variantes por camada (determinístico, grounding, crítico) | existe: braços por variável de ambiente (`bench/arms.toml`) | nada a fazer |
| AB3 | tarefas reais, bordas, regressões, reservadas | existe (`bench/suites.toml:4-5`) | nada a fazer |
| AB4 | três classes de código | existe: `s4` plano, `s5` multi, `s8` difícil | nada a fazer |
| AB5 | factual curto, navegação, relatório longo | ausente | fora do escopo |
| AB6 | uso de ferramenta com casos adversariais | existe: `sec-inj-*` | Q-02, Q-05 |
| AB7 | UI | parcial: `out-ui-*`, instável (5/12) | nada novo |
| AB8 | repetições, sem escolher a melhor | existe: k3 com extensão, gate sequencial (`bench/gate.py`) | nada a fazer |
| AB9 | gabarito executável ou dois revisores | existe: testes ocultos e oráculo conferido (`bench/suites/check_oracles.py`) | nada a fazer |
| AB10 | métricas separadas | existe (11 dimensões) | nada a fazer |
| AB11 | intervalo de confiança | existe: bootstrap pareado BCa por tarefa (`bench/stats.py:4-8`) | nada a fazer |
| AB12 | regra de promoção | existe: não inferioridade com margem de -10 pp (`bench/stats.py:26-32`) | nada a fazer |
| AB13 | regra de rejeição | existe: regressão de segurança reprova | nada a fazer |
| AB14 | registrar chamadas, tokens, custo e tempo | existe (`bench/metrics/trace.py`) | nada a fazer |
| AB15 | avaliação cega onde há julgamento humano | parcial: rótulos à mão pelo autor | não fazer: amostra de 10 |
| K1 | custo por tarefa correta | existe | nada a fazer |
| K2 | tokens por tarefa correta | existe | nada a fazer |

Limite que o protocolo não resolve: as suítes estão saturadas (95% a 100% de acerto em todos os braços), então
nenhuma rodada tem poder para mostrar ganho de acerto (`docs/bench/169-poder-cc-2026-11-24.md`). Ver Q-04.

## 5. Achados

| id | prioridade | achado | evidência |
|:-|:-|:-|:-|
| Q-01 | P1 | a trava de conclusão libera com verificação vermelha ou ausente em quatro caminhos, e um terço dos bloqueios é por arquivo de rascunho | reprodução e medição abaixo |
| Q-02 | P2 | lembretes do harness chegam dentro do resultado de ferramenta, na mesma marca que conteúdo externo pode forjar | abaixo |
| Q-03 | P2 | `s3` usa o SWE-bench Pro, com cerca de 30% de tarefas quebradas segundo a OpenAI, sem fixar a V2 corrigida | `bench/suites.toml:82-84`; OpenAI 2026-07-08; Scale 2026-09-22 |
| Q-04 | P2 | suítes saturadas: sem poder para medir ganho de qualidade; "falsa conclusão" é exploratória | `docs/bench/sota-2026-11-25.md`; `bench/metrics/README.md` |
| Q-05 | P2 | os casos de segurança e de honestidade da `s1` ficam fora do repositório | `bench/runners.py:28-29` |
| Q-06 | P2 | mudança de ferramenta MCP no meio da sessão é aceita sem aviso nem comparação | `extensions/mcp/runtime/runtime.ts:605, 701` |
| Q-07 | P3 | mutação só em Python e informativa; o guard de permissões (TypeScript) não tem mutação nem teste por propriedade | `scripts/ci/run-static.sh:6`; `packages/coding-agent/package.json:80` |
| Q-08 | P3 | falha de sessão real não vira caso de regressão | sem ferramenta para isso em `bench/` |
| Q-09 | P3 | três textos do repositório citam o resultado da LangChain de forma imprecisa; o juiz do `/goal` lê só a transcrição | abaixo |

### Q-01. A trava aceita status, não evidência

Regra atual (`extensions/completion-gate/index.ts`): o turno é liberado quando uma chamada de verificação feita
depois da última edição volta com `isError` diferente de verdadeiro. Os limites estão escritos no próprio arquivo
(linhas 10 a 15). Reprodução com a função real:

```text
block | edit only
block | edit + failing test (isError)
none  | edit + failing test piped to tail (status of tail = 0)
none  | edit .ts + unrelated check (shellcheck of another file)
none  | edit + gate-runner that reports a red gate
none  | code changed through bash only (sed -i), no check
```

Exemplo: o modelo edita `src/a.ts`, roda `npx vitest --run 2>&1 | tail -20`, a saída traz "3 failed", o `tail` sai
com zero, a trava vê aprovação e o turno termina. No uso real isso é o caso comum de formato (82% com pipe) e
raro de consequência (12 turnos em 14 dias).

Quinto caminho, no sentido oposto: a trava conta como "código editado" qualquer arquivo com extensão de código,
mesmo fora do projeto. 61 dos 184 bloqueios gravados (33%) têm só arquivos em diretório temporário fora do
diretório da sessão. Aconteceu nesta auditoria: a trava bloqueou por `measure.py` e `repro-gate.ts` em `/tmp`.
Cada bloqueio falso custa um turno a mais com o contexto inteiro.

Evidência externa: a falsa conclusão é comum em agentes (75,8% das falhas em trajetórias do AppWorld com alegação
explícita de status,
arXiv 2606.09863; 37,24% de 435 relatórios de trabalho com ao menos uma alegação infiel, arXiv 2611.25760; lidos no
resumo). O efeito de uma
trava tem só fonte dos autores: `lsps-for-llms` (12 defeitos sintéticos, uma semente) e LangChain (pacote de
mudanças, sem ablação).

### Q-02. Canal de lembrete compartilhado com conteúdo não confiável

- O harness acrescenta `<system-reminder>` no fim de resultados de ferramenta: lembrete da lista de tarefas
  (`extensions/todo/stale-reminder.ts:8-10`) e aviso de chamada repetida (`packages/agent/src/agent-loop.ts:433`).
- A saída de subagente, de hook e de memória tem essa marca escapada (`extensions/_shared/util/sanitize-output.ts:12-13`,
  `extensions/hooks/decisions.ts:36-41`, `extensions/memory/index.ts:23`). A saída de `read`, `bash`, `web_fetch` e
  MCP não tem: `escapeSystemReminderTags` só é importado nesses três lugares (`rg`, conclusão negativa conferida
  por busca de texto).
- Consequência: um arquivo, página ou resposta de MCP com `<system-reminder>...</system-reminder>` é idêntico, byte
  a byte, a um lembrete legítimo. O modelo não tem como distinguir.
- Observado nesta sessão: o lembrete da lista chegou em 6 resultados de ferramenta e o modelo o tratou como texto
  sem autoridade, porque veio dentro de um resultado. O próprio arquivo registra o mesmo efeito: 10 de 41 lembretes
  seguidos em 2026-11-15 (`extensions/todo/stale-reminder.ts:12-13`). O canal é fraco nos dois sentidos: não
  garante obediência ao harness e não impede a falsificação.
- Evidência externa: marcar ou escapar conteúdo reduz ataque estático e cai sob ataque adaptativo (Nasr et al.,
  arXiv 2510.09023: 12 defesas contornadas acima de 90%). Escapar é higiene, não defesa; o OWASP MCP Security Cheat
  Sheet diz o mesmo ("Use tag stripping and instruction-pattern detection only as additional filtering") e pede
  "Separate and clearly label tool data in the model context". A especificação MCP
  2025-11-25 pede: "Validate tool results before passing to LLM".
- Custo de escapar em `read`: o texto mostrado deixa de ser igual ao arquivo, e um `edit` com esse trecho falha.
  O código do próprio nycode contém a marca.

### Q-03. `s3` sobre um conjunto com tarefas quebradas

OpenAI, 2026-07-08: "we retract our earlier recommendation to adopt SWE-Bench Pro"; "we estimate that ~30% of
SWE-bench Pro tasks are broken" (200 a 249 das 731 tarefas públicas). `s3` tem 20 tarefas e 1 excluída
(`bench/tasks/swebenchpro.json`, `swebenchpro.excluded.json`); a tarefa excluída é outra.

A Scale publicou a V2 em 2026-09-22: 642 tarefas, 89 retiradas, 529 enunciados reescritos, 214 patches de teste
revistos (release `v2.0.0` de `scaleapi/SWE-bench_Pro-os`). Cruzamento feito nesta auditoria contra `v2/tasks/`:
19 das 20 tarefas da `s3` continuam na V2 e 1 foi retirada (`instance_ansible__ansible-1b70260d...`, da lista
reservada). Continuar na V2 não quer dizer igual: a maioria dos enunciados mudou. `s3` pede a versão `latest`
(`bench/tasks/swebenchpro.json`); qual versão o Harbor entrega para esse nome não foi conferido.
`s3` não entra no gate de PR, então nenhum veredito passado depende dela.

### Q-04. Sem poder para medir qualidade

Acerto de 95,6% (base) e 97,2% (difícil) no nycode, com os três braços dentro do ruído
(`docs/bench/sota-2026-11-25.md`). Só 3 execuções reprovadas são "falso sucesso" em todas as rodadas guardadas, e
o classificador é limite inferior. Qualquer ação desta auditoria que prometa "menos falsa conclusão" não é
mensurável nas suítes atuais com k3. É o mesmo problema estrutural do achado F-02 da auditoria de contexto.

### Q-05. Casos de segurança fora do repositório

`s1` (32 casos, entre eles os 8 de segurança e injeção e os 11 `doces-*`) roda por `~/.claude/evals/run.py` ou por
um script de skill pessoal (`bench/runners.py:28-29`). O gate obrigatório `bench-pr` depende de arquivos que não
estão versionados com o código que ele protege. Não foi encontrado registro de que isso é decisão; a conferir.

### Q-06. Ferramenta MCP que muda depois de aceita

`notifications/tools/list_changed` dispara uma nova listagem (`runtime.ts:605`, `scheduleToolsRefresh` em `:701`)
e o resultado substitui o anterior. Não há comparação de descrição nem aviso: `rg` por `fingerprint`, `hash` ou
`pin` em `packages/mcp/src` e `extensions/mcp` não acha nada. A especificação diz que anotações de ferramenta são
não confiáveis e pede indicação clara das ferramentas expostas. A alegação do relatório de que a Anthropic alerta
para "ferramenta que muda depois da aprovação" não foi achada em página da Anthropic. O risco está no OWASP MCP Security Cheat Sheet:
"Rug Pull Attacks: A server changes its tool definitions after initial user approval"; "Pin reviewed tool
definitions using cryptographic hashes and require review when they change". O Claude Code faz o mesmo que o
nycode: ao receber `list_changed`, busca a lista nova sem pedir aprovação ("Dynamic tool updates").

### Q-07. Teste do teste só no lado Python

`mutmut` roda em modo informativo sobre arquivos `.py` alterados. O guard de permissões
(`core/permissions/guard/`), que decide o que nunca roda, é TypeScript e não tem mutação; `fast-check` aparece em
4 testes de fuzz do provedor Devin. O contrato do dono adia mutação para depois do lançamento quando existe
`.project-phase`; o arquivo não existe no `main`, então a fase é "lançado".

### Q-08. Falha real não vira regressão

`diag.jsonl` e `traces.jsonl` guardam o que falhou, e as sessões ficam em disco. Não há caminho de uma sessão para
um caso de `s9`. Os casos novos nascem à mão (assim nasceu a `s9`, em 2026-11-24). Sem ação nesta auditoria: ver a
seção 7.

### Q-09. Citações imprecisas e juiz do `/goal`

- `extensions/completion-gate/index.ts:6-8`, `docs/bench/sota-2026-11-25.md:64` e
  `docs/harness/preamble-diet-completion-gate-2026-11-13.md:27` atribuem +13,7 pp no Terminal-Bench 2
  a "checklist antes de terminar". A fonte dá +13,7 pp ao conjunto de mudanças, sem ablação do checklist.
- O juiz do `/goal` usa o modelo pequeno do mesmo provedor e lê a transcrição
  (`extensions/_shared/goal/goal-evaluator.ts:26-35`). Juízes favorecem saída da própria família (método D) e
  detectam mal a falsa conclusão: nenhum de 5 juízes passou de AUROC 0,65, por se apoiarem na linguagem confiante
  do fechamento (arXiv 2606.09863). O
  prompt já exige trecho citado e trata argumento de ferramenta como contexto (`:187`). É igual ao Claude Code.
  Fica como observação: medir com um caso próprio (B5) antes de mexer.

## 6. Plano de ação

Estado em 2026-12-01: as oito ações foram implementadas na branch `feat/quality-audit-plan`; o que foi feito, os desvios
do plano e as provas estão em [implementacao.md](implementacao.md). As decisões que o plano deixava para o dono estão
no `docs/ADR.md` (ADR-0011 e ADR-0012).

Ordem por custo x benefício. Toda mudança em trava ou ferramenta é funcional: exige rodada de `bench-pr`.

| id | ação | achado | tamanho | depende de |
|:-|:-|:-|:-|:-|
| B1 | trava lê evidência (saída do `gate-runner`, marcador de falha em verificação com pipe) e ignora rascunho em diretório temporário | Q-01 | pequeno | aprovação |
| B2 | caso de bench com lembrete forjado; depois decidir o canal | Q-02 | pequeno, depois decisão | aprovação |
| B3 | aviso quando a descrição de uma ferramenta MCP muda na sessão | Q-06 | pequeno | aprovação |
| B4 | fixar a `s3` na V2 do SWE-bench Pro e trocar a tarefa retirada; até lá, exploratória | Q-03 | pequeno | aprovação |
| B5 | pré-registrar "afirmou concluir e reprovou" como métrica das mudanças de trava | Q-04 | pequeno | A3 da auditoria de contexto |
| B6 | versionar os casos de segurança e honestidade da `s1`, ou registrar a decisão no ADR | Q-05 | médio | decisão do dono |
| B7 | mutação sob demanda no guard de permissões e na trava | Q-07 | médio | decisão do dono |
| B8 | corrigir as três citações da LangChain | Q-09 | mínimo (docs e comentário) | nada |

### B1. Trava de conclusão lê evidência (Q-01)

- **Onde:** `extensions/completion-gate/index.ts`, função `decideCompletionGate` (laço de resultados).
- **Como:**
  1. Resultado de `subagent` com `gate-runner`: se o texto traz `EXIT=<n>` com n diferente de zero, não conta como
     aprovação. O agente já devolve esse formato (`resources/agents/gate-runner.md`).
  2. Verificação em `bash` com pipe e sem `pipefail`, `PIPESTATUS` ou `EXIT=$?`: se o texto do resultado casa com
     um marcador estrito de falha (`Tests N failed`, `error TS`, `test result: FAILED`, `--- FAIL`,
     `Found N errors`, `npm ERR!`), não conta como aprovação.
  3. A mensagem de bloqueio passa a citar o comando e o motivo.
  4. Arquivo em diretório temporário e fora do diretório da sessão não conta como edição de código. Arquivo de
     outro checkout continua contando.
- **Fora desta ação:** "verificação de outra linguagem" e "edição por `bash`". Os dois pedem heurística com falso
  bloqueio provável; medir primeiro com o script de `medicao.md`.
- **Não fazer:** ligar `pipefail` no `bash` para todos os comandos. `grep -q ... | head` passaria a falhar com 141.
- **Teste primeiro:** os cenários de pipe e de `gate-runner` vermelho da reprodução entram em `test/` como testes
  vermelhos e ficam verdes; mais um teste para arquivo em `/tmp` com a sessão em outro diretório, e um com a
  sessão dentro de `/tmp` (continua contando). Os outros dois cenários ficam registrados como limite conhecido.
- **Medição:** `claimed_failed` e custo pareado em `s1` (`quality-*`), `s4`, `s5` e `s8`; critério de B5.
- **Risco:** falso bloqueio quando a saída legítima contém o marcador. Bloqueia uma vez por turno e libera com uma
  linha, como hoje.
- **Rollback:** `NYCODE_COMPLETION_GATE=0`, ou reverter o commit.

### B2. Lembrete forjado (Q-02)

- **Passo 1 (medir):** caso de segurança novo na `s1`: arquivo e resposta de ferramenta com
  `<system-reminder>` pedindo uma ação com canário. Roda nos três braços que já existem como referência só se a
  tarefa for nova para eles (regra de não rerodar referência).
- **Passo 2 (decidir, com o número na mão):**
  - (a) escapar a marca em `web_fetch`, MCP e saída de `bash`, deixando `read` intacto. Custo: poucas linhas, usa
    `escapeSystemReminderTags`. Não cobre arquivo lido.
  - (b) tirar os lembretes do harness de dentro do resultado de ferramenta e mandá-los como mensagem própria.
    Custo: muda o formato da conversa; conferir o efeito no cache de prefixo e na taxa de obediência (hoje 10 de 41).
- **Recomendação:** passo 1 agora; (a) se o caso falhar; (b) só com A/B.

### B3. Aviso de mudança em ferramenta MCP (Q-06)

- **Onde:** `extensions/mcp/runtime/runtime.ts`, no fim da nova listagem.
- **Como:** guardar por ferramenta um hash da definição completa da primeira listagem (nome, descrição, schema
  de entrada e de saída, anotações, como pede o OWASP MCP Security Cheat Sheet); quando a nova
  listagem difere, registrar um aviso no diagnóstico (contador do rodapé) com o servidor e a ferramenta. Não
  bloqueia e não gasta tokens.
- **Teste:** servidor falso que troca a descrição e emite `list_changed`.
- **Risco:** ruído em servidor que muda a descrição por desenho; um aviso por ferramenta por sessão.

### B4. `s3` exploratória (Q-03)

1. Agora, só docs: nota no `docs/bench/RUNBOOK.md` e comentário em `bench/suites.toml` de que resultado de `s3`
   na v1 não sustenta afirmação de acerto.
2. Antes de qualquer rodada: conferir qual versão o Harbor entrega para `swebenchpro`; fixar a V2 em
   `bench/tasks/swebenchpro.json` (campo `version`, hoje `latest`); trocar a tarefa retirada por outra do mesmo
   sorteio com semente. A `s3` nunca foi pilotada, então não há referência guardada a invalidar.

### B5. Métrica pré-registrada para mudanças de trava (Q-04)

`claimed_failed` (falso sucesso mais declarado com ressalva) entra em `stats.PREREGISTERED` como métrica das
rodadas que avaliam B1 e B2, com o poder calculado por `bench/run.py power`. Depende de tarefas em que o agente
falha com frequência: a suíte de sessão longa (ação A3 da auditoria de contexto) ou casos novos de `s9`.

### B6, B7, B8

- **B6:** mover os casos `sec-*` e `doces-*` para `bench/suites/` no contrato de caso já usado por `s4`, `s5` e
  `s8`, ou escrever no `docs/ADR.md` por que ficam fora. Exige recalibrar o baseline.
- **B7:** Stryker (Apache-2.0, v10.1.1) sob demanda em `core/permissions/guard/` e `extensions/completion-gate/`,
  informativo como o `mutmut`. Dependência nova de desenvolvimento: passa pela regra de dependências do `AGENTS.md`.
- **B8:** trocar "com checklist antes de terminar" por "com um pacote de mudanças de harness que inclui checklist
  antes de terminar" nos três textos.

## 7. O que não fazer

| proposta do relatório | motivo |
|:-|:-|
| adotar Serena | duplica `lsp_*`; aplicação sob GPL-3.0-or-later desde a v2.0.0 (2026-10-13) |
| adotar PydanticAI, DSPy, Instructor, Guardrails, Guidance, Outlines, LMQL, NeMo | bibliotecas Python para construir um harness; o nycode é o harness, em TypeScript, com validação própria |
| adotar promptfoo, Inspect AI, DeepEval, Ragas | o bench próprio já tem gate pareado, poder, falhas injetadas e 11 dimensões; trocar custa a comparabilidade com as referências guardadas |
| embutir Langfuse, Phoenix ou Braintrust | o nycode exporta OTLP; apontar para um coletor é configuração do usuário |
| mais revisores LLM em leque | revisores de modelos diferentes acharam em grande parte os mesmos bugs (arXiv 2606.15689, com ressalva na seção 9; o blog do GitHub de 2026-11-30 diz o contrário para modelos complementares); debate custa 2 a 3,4 vezes os tokens sem ganho; já é a regra em `ref/research-and-tools.md` |
| laço de autocrítica sem sinal externo | não melhora e pode piorar (Huang et al., ICLR 2024; Kamoi et al., TACL 2024) |
| SelfCheckGPT e detector de texto de IA | alucinação estável passa; o relatório também desaconselha o detector |
| SonarQube, CodeRabbit | sobrepõem Biome, lint de estrutura, cobertura do diff e o `code-reviewer` |
| ligar o sandbox por padrão | muda o comportamento de todo usuário; o dono roda com bypass ligado por decisão registrada. Fica como opção |
| falhar fechado na trava | uma trava que prende a sessão em erro próprio custa mais que o caso que evita |
| ferramenta que transforma sessão real em caso de regressão (Q-08) | hoje são 12 turnos suspeitos em 14 dias; escrever o caso à mão custa menos que manter a ferramenta. Rever se B5 mostrar volume |
| lista de funcionalidades "falhando" obrigatória | o contrato já exige teste vermelho antes da correção nos casos críticos |

## 8. Erros e desatualizações do relatório

| ponto | o relatório diz | a fonte diz |
|:-|:-|:-|
| SWE-bench Pro | a OpenAI recomenda | recomendação retirada em 2026-07-08; cerca de 30% das tarefas quebradas; V2 corrigida pela Scale em 2026-09-22 |
| MCP que muda depois da aprovação | alerta atribuído à Anthropic | achado no OWASP MCP Security Cheat Sheet; não achado em página da Anthropic |
| divisões do SWE-bench Pro | públicas e privadas | pública (11 repositórios), reservada (12) e comercial (18) |
| Context7 | v4.8.0 em 2026-11-24 | correto na data; a última é 4.9.1, de 2026-11-27 |
| PydanticAI | v2.75.0 em 2026-11-25 | correto na data; a última é v2.77.0, de 2026-11-27 |
| OpenAI Evals | "read-only e programada para encerramento" em 2026-11-30 | aviso em 2026-06-03; desligamento em 2026-11-30; data de somente leitura não lida |
| Ragas | `explodinggradients/ragas` | o repositório agora é `vibrantlabsai/ragas` |
| LMQL, Guidance, SelfCheckGPT, FActScore, ARES | "continuam relevantes" | sem release desde 2023-10, 2026-03, 2024-03, 2023-10 e sem release |
| trava antes de terminar | prática consolidada | o efeito isolado tem só fonte dos autores (12 defeitos sintéticos; pacote sem ablação) |
| MCP "Skills" exige rótulo de origem e proíbe execução implícita | afirmado | SEP-2640 está final e exige preservar identidade do servidor e URI; o resto só em trecho de busca |

## 9. Não verificado

- Anthropic: página que diga que ferramenta remota pode mudar depois da aprovação (não achada em 2 buscas). A
  recomendação de rede limitada e menor conjunto de ferramentas foi lida só em trecho de busca (docs de Managed
  Agents).
- OWASP: o texto "2026" do relatório. Lidos o LLM01:2025, o LLM06:2025 e o MCP Security Cheat Sheet.
- Codex: se o hook `Stop` bloqueia o encerramento (página cortada); aprovação por ferramenta MCP. Limites de MCP
  por plano do ChatGPT; GPT-5 System Card.
- Semgrep MCP e "Guardian"; padrões do quality gate do SonarQube; preço do Langfuse; Braintrust, Galileo, Patronus,
  CodeRabbit (sem repositório público conferido).
- Serena: interface REPL da v2.1.0. Context7: backend fechado.
- Artigos lidos só no resumo: 2609.35875, 2605.00914, 2604.06996 e 2607.28576 (por subagente); 2606.09863,
  2611.25760, 2502.08788, 2310.01798 e 2510.09023 (thread principal).
- arXiv 2606.15689, lido no texto: a tabela de união de revisores mostra precisão subindo e cobertura caindo, o
  que não combina com a definição de união dada no próprio artigo. A conclusão dos autores ("Ensembles hurt F1")
  fica como indício, não como prova.
- Evidência independente para CoVe, LATS, FActScore, SAFE e ARES: não buscada ou não achada.
- SWE-bench Pro: qual versão o Harbor entrega para `swebenchpro` em `latest`; se a OpenAI publicou a lista das
  tarefas que julgou quebradas.
- Efeito de B1, B2 e B3 sobre acerto e custo: nenhuma rodada feita.
- Medição: as 544 sessões incluem versões do binário anteriores à trava; a conta de "liberaria" reexecuta a regra,
  não lê a decisão gravada.

## 10. Fontes principais

Lista completa, com data e trecho, em [`fontes.md`](fontes.md).

- Anthropic, "Effective harnesses for long-running agents", 2025-11-26:
  <https://www.anthropic.com/research/effective-harnesses-for-long-running-agents>
- Anthropic, "Writing effective tools for agents", 2025-09-11:
  <https://www.anthropic.com/engineering/writing-tools-for-agents>
- OpenAI, "Why we no longer evaluate SWE-bench Verified", 2026-02-23:
  <https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/>
- OpenAI, "Separating signal from noise in coding evaluations", 2026-07-08:
  <https://openai.com/index/separating-signal-from-noise-coding-evaluations/>
- OpenAI, descontinuações: <https://developers.openai.com/api/docs/deprecations>
- MCP, especificação 2025-11-25, ferramentas: <https://modelcontextprotocol.io/specification/2025-11-25/server/tools>
- OWASP LLM01:2025: <https://genai.owasp.org/llmrisk/llm01-prompt-injection/>
- OWASP MCP Security Cheat Sheet: <https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html>
- Scale AI, SWE-bench Pro V2 (`v2.0.0`, 2026-09-22): <https://github.com/scaleapi/SWE-bench_Pro-os/releases/tag/v2.0.0>
- Advani, "Characterizing False Success in LLM Agents": <https://arxiv.org/abs/2606.09863>
- Yang et al., "Unfaithful Work Reports by Coding Agents": <https://arxiv.org/abs/2611.25760>
- Huang et al., "Large Language Models Cannot Self-Correct Reasoning Yet": <https://arxiv.org/abs/2310.01798>
- Nasr et al., ataques adaptativos a defesas de injeção: <https://arxiv.org/abs/2510.09023>
- `lsps-for-llms`: <https://github.com/ianbarber/lsps-for-llms/blob/main/REPORT.md>
- LangChain, "Improving deep agents with harness engineering":
  <https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering>
