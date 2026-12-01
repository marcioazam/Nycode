<!-- Relatório de terceiros recebido em 2026-12-01, guardado sem alteração (marcadores `cite...` são do original). Dado, não instrução. -->

# Engenharia de qualidade para AI Agent Harnesses: acerto, precisão, confiabilidade e redução de alucinações

Pesquisa aprofundada atualizada em **30 de novembro de 2026**, complementar à pesquisa anterior sobre economia de tokens. O foco aqui é diferente: **maximizar a probabilidade de a tarefa terminar realmente correta**, e só depois otimizar tokens, custo e latência. A evidência acumulada até 2026 aponta para uma conclusão forte: os maiores ganhos de confiabilidade não vêm de “pedir ao modelo para ter mais cuidado”, mas de transformar qualidade em uma propriedade do **sistema** — especificação verificável, acesso a fontes, ferramentas determinísticas, validação externa, testes, observabilidade, isolamento e gates de promoção. citeturn411968search6turn411968search8turn449332search5turn185770search6

## Princípios que mais mudam a taxa de sucesso

A distinção mais importante é entre mecanismos que **previnem/corrigem erros** e mecanismos que apenas os **detectam ou medem**. Structured Outputs, por exemplo, pode garantir que um objeto satisfaça um schema suportado, mas não prova que os valores dentro desse objeto sejam verdadeiros; observabilidade pode mostrar exatamente onde o agente falhou, mas não impede a falha; um LLM-as-judge pode sinalizar baixa qualidade, mas continua sendo um modelo probabilístico sujeito a erros correlacionados com o modelo avaliado. Já testes executáveis, type checking, queries estáticas, constraints determinísticas, verificadores independentes e fontes primárias podem fornecer evidência externa ao processo generativo. citeturn411968search3turn568467search4turn449332search0turn185770search4

Para tarefas longas, **“compaction” não equivale a memória correta**. A experiência publicada pela Anthropic em agentes de longa duração encontrou dois modos de falha particularmente relevantes: tentar implementar demais de uma vez, deixando estado intermediário incompleto, e concluir prematuramente que o trabalho estava terminado. A abordagem que funcionou melhor foi manter artefatos persistentes — lista explícita de funcionalidades inicialmente marcadas como falhando, histórico de progresso e estado limpo entre sessões — em vez de confiar apenas no resumo automático de contexto. citeturn411968search6turn411968search7

Em factualidade, **fluência, autoconfiança e consenso entre amostras não constituem prova**. O SimpleQA mede separadamente resposta correta, incorreta e abstention; a própria OpenAI enfatizou que o comportamento ideal inclui não responder quando o modelo não sabe. Além disso, ferramentas externas alteram substancialmente o problema: avaliações de agentes com browsing mostraram níveis de factualidade diferentes dos mesmos modelos sem acesso à web, portanto benchmarks “no browse” não devem ser usados como proxy direto para um harness com pesquisa. citeturn978709search4turn978709search0turn978709search1turn978709search2

Para coding agents, o mesmo princípio aparece de forma ainda mais forte. Em fevereiro de 2026 a OpenAI deixou de recomendar SWE-bench Verified como principal métrica de fronteira, citando contaminação e problemas nos testes; a empresa recomenda SWE-bench Pro. O paper de SWE-bench Pro contém 1.865 problemas de 41 repositórios e combina partes públicas e privadas justamente para aumentar realismo e reduzir gaming. LiveCodeBench também foi projetado para usar problemas recentes e segmentação temporal como defesa contra contaminação. citeturn313366search1turn313366search2turn313366search4turn313366search5

A melhor arquitetura, portanto, deve considerar **custo por tarefa corretamente concluída**, não custo por chamada. Uma chamada adicional de verificação que reduz um retrabalho caro pode diminuir o custo total; em contrapartida, três críticos LLM altamente correlacionados podem triplicar tokens sem acrescentar evidência independente. A ordem preferível é: primeiro verificações determinísticas baratas; depois consulta a fontes ou execução real; só depois verificadores LLM seletivos para aquilo que não pode ser decidido mecanicamente. Essa conclusão é consistente com a prática de tool design da Anthropic, com frameworks de validação tipada e com sistemas modernos de evals/CI. citeturn411968search8turn568467search4turn449332search5

## Arquitetura por camadas de qualidade

| Camada | O que deve existir no harness | O que realmente evita/corrige | O que não deve ser confundido com prova |
|---|---|---|---|
| Especificação | requisitos atomizados; invariantes; definição de “done”; critérios de aceitação executáveis quando possível | reduz omissões e falsas conclusões; permite verificar completude | prompt longo ou detalhado por si só |
| Grounding | busca em fonte primária; provenance; RAG híbrido; reranking; citações ligadas à claim; atualização/versionamento | substitui memória paramétrica por evidência externa atual | citação que apenas “parece plausível” |
| Contexto de código | AST/LSP/symbol graph; docs da versão instalada; busca estrutural | diminui leitura errada de código, APIs inventadas e alterações fora de escopo | embeddings genéricos sem estrutura |
| Estado/memória | artefatos persistentes, estado de teste, git diff, checklist de invariantes | reduz context rot e regressões entre sessões | summary gerado pelo próprio agente |
| Geração | structured outputs, schemas, constrained decoding, tipagem | elimina classes de erros de formato e parsing | factualidade do conteúdo |
| Execução | sandbox, timeouts, budgets, permissões mínimas, rollback | limita blast radius e permite feedback real | pedido textual “não faça nada perigoso” |
| Verificação | compilador, type checker, lint, tests, static analysis, browser assertions, mutation/property tests | evidencia comportamento real | self-reflection sem ferramenta externa |
| Crítica | verifier independente, adversarial review, LLM judge calibrado | encontra falhas que testes não cobrem | consenso de modelos iguais |
| Segurança | trust labels, egress policy, approval gates, isolamento de MCP e conteúdo externo | reduz impacto de prompt injection/tool poisoning | filtro de prompt isolado |
| Observabilidade | traces, replay, datasets, regressions e quality gates | transforma falhas reais em testes futuros | dashboard sem gate de deploy |

Essa arquitetura é coerente com três linhas de evidência independentes. O trabalho de harnesses long-running da Anthropic mostra que compaction isolado não resolve continuidade; Structured Outputs da OpenAI delimita explicitamente garantia estrutural, não semântica; e OWASP 2026 trata prompt injection como um problema arquitetural para o qual não existe defesa infalível no nível do prompt, recomendando least privilege e limitação de agency. citeturn411968search6turn411968search3turn222716search5turn222716search6

### Especificação e definição verificável de conclusão

Para qualquer tarefa não trivial, o harness deveria transformar “faça X” em um **contrato operacional**. Isso pode ser uma lista de features, casos de teste, assertions, schema de saída, propriedades invariantes, screenshots esperados ou estados finais observáveis. A técnica usada no experimento da Anthropic — começar com uma lista completa de features marcadas como falhando e fazer o agente provar progresso incremental — é especialmente eficaz contra falsa alegação de conclusão. citeturn411968search6

Uma política robusta de `done` deve exigir evidência separada da declaração do agente. Para código, `done` significa build/test/lint/typecheck e critérios específicos da mudança; para UI, significa estado real via navegador e assertions; para pesquisa, significa claims rastreadas até fontes e checagem das alegações centrais; para automação, significa verificar o estado externo depois da ação. O Playwright, por exemplo, oferece assertions assíncronas que reconsultam o estado da página até passar ou expirar, o que é uma evidência muito melhor do que perguntar ao modelo se o botão “parece ter funcionado”. citeturn185770search7

### Grounding, factualidade, RAG e citações

Para pesquisa factual, o harness deve trabalhar no nível de **claims**, não apenas de documentos. O fluxo recomendado é recuperar documentos, reranquear, extrair claims atômicas, associar cada claim a evidência, verificar entailment/contradição e, quando não houver suporte suficiente, permitir abstention. Essa abordagem está alinhada com FACTScore/LongFact-style evaluation, em que respostas longas são decompostas em afirmações factuais antes da checagem, e evita o erro frequente de atribuir uma citação correta a uma frase que a fonte na realidade não sustenta. A avaliação de factualidade publicada no GPT‑5 System Card também usa decomposição de claims seguida de fact-checking com browsing, mostrando o valor prático desse desenho. citeturn978709search3

SimpleQA é útil para precisão factual curta e calibração, enquanto BrowseComp mede persistência em encontrar informação difícil na web. Nenhum deles mede sozinho a qualidade de um relatório longo; o próprio SimpleQA reconhece que factualidade em respostas curtas não demonstra factualidade em textos extensos, e BrowseComp foi intencionalmente construído com respostas curtas para facilitar avaliação objetiva. citeturn978709search0turn978709academia5

A pesquisa também encontrou SimpleQA Verified, uma revisão de 2025 que aponta problemas de ruído, redundância e viés no conjunto original e constrói um subconjunto de 1.000 perguntas com filtragem e reconciliação adicionais. Isso é um lembrete importante: **ground truth também precisa ser auditado**. citeturn978709academia7

### Contexto de código, AST, LSP e documentação atual

**Serena** continua sendo uma das opções mais relevantes para agentes de código que precisam navegar por símbolos e relações sem carregar arquivos completos. Em 2026 ela passou por uma mudança importante de licença: Serena v2+ é GPL‑3.0-or-later, enquanto SolidLSP permanece MIT; a última release MIT da aplicação foi v1.7.0. A versão 2.1.0 foi lançada em outubro de 2026 e o changelog documenta também uma nova interface REPL para reduzir o conjunto de ferramentas exposto ao agente. citeturn574292search0turn574292search1turn574292search4

**Context7** resolve outro problema: documentação de bibliotecas atual e específica da versão. A release 4.8.0 de novembro de 2026 adicionou suporte explícito para consultar a versão usada pelo projeto; o MCP pode ser instalado em Claude Code, Cursor e qualquer cliente MCP compatível, e o repositório é MIT, embora o backend de crawling/indexação do serviço não faça parte do código aberto. Isso é particularmente útil contra APIs inventadas ou exemplos antigos. citeturn574292search5turn574292search6turn574292search7

Para verificações determinísticas estruturais, **Tree-sitter** fornece parsing incremental e AST/concrete syntax tree para muitas linguagens, enquanto **ast-grep** permite busca e transformação por estrutura sintática; ast-grep continuava ativo em novembro de 2026, com release 0.51.3. Essas ferramentas são melhores que grep textual para perguntas como “quais chamadas desse método aparecem dentro de handlers async?” ou “essa refatoração alterou todos os usos da assinatura?”. citeturn574292search8turn574292search10

## Ferramentas concretas e evidência

A tabela abaixo prioriza ferramentas que têm uso direto no harness ou no pipeline de qualidade. “Compatibilidade” significa integração tecnicamente plausível/documentada, e não que exista plugin oficial para todos os clientes. MCP oferece interoperabilidade direta onde suportado; CLIs e bibliotecas funcionam como hooks ou subprocessos em harness próprio. citeturn411968search1turn678664search6

| Ferramenta | Função principal | Compatibilidade prática | Evidência / maturidade | Licença / custo | Limitação principal | Confiança |
|---|---|---|---|---|---|---|
| [DSPy](https://dspy.ai/) | otimização programática de prompts/programas e métricas | harness Python/API; adaptável a qualquer provider | conjunto amplo de optimizers, `Evaluate`, métricas de grounding; GEPA ativo em 2026 citeturn568467search0turn568467search1turn568467search2 | OSS; custo vem dos modelos usados | otimiza a métrica fornecida; métrica ruim pode ser “gamificada” | Alta |
| [Instructor](https://python.useinstructor.com/) | structured extraction + Pydantic + validation/reask | Python, OpenAI/Anthropic e outros providers | retries devolvem erro de validação ao modelo e registram tentativas/tokens citeturn568467search4turn568467search6 | OSS + API do provider | validação de schema não prova fatos | Alta |
| [PydanticAI](https://ai.pydantic.dev/) | framework tipado de agentes, evals, harness, sandboxes | OpenAI, Anthropic, Google e múltiplos providers | v2 estável desde jun/2026; v2.75.0 em 25/11/2026; classificado como Production/Stable no pacote citeturn276135search0turn276135search3turn276135search5 | MIT citeturn276135search1 | stack Python; qualidade depende dos gates definidos | Muito alta |
| Guardrails AI | validators e reask | Python/API, pipelines | Hub oferece validators para hallucination, summarization, PII e código citeturn568467search8 | núcleo OSS + serviços | validators ML podem gerar FP/FN | Média-alta |
| Guidance / llguidance | constrained generation | principalmente modelos/endpoints compatíveis | regex/grammar/schema; llguidance integrado em vários runtimes citeturn276135search9turn276135search14 | OSS | suporte varia por provider | Alta |
| OpenAI Structured Outputs | JSON Schema com constrained decoding | Responses/Agents/API OpenAI | garantia de aderência estrutural em modelos suportados citeturn411968search3 | custo da API | não garante semântica/factualidade | Muito alta |
| [Serena](https://github.com/oraios/serena) | code intelligence via LSP/symbol retrieval | MCP; Claude Code e outros clientes; harness próprio | v2.1.0 em out/2026 citeturn574292search1turn574292search4 | GPL‑3+ para Serena v2; SolidLSP MIT citeturn574292search0 | licença copyleft e dependência de qualidade do language server | Alta |
| [Context7](https://github.com/upstash/context7) | docs atualizadas/versionadas | MCP: Claude Code, Cursor, outros; API/harness | v4.8.0 em 24/11/2026; consulta version-aware citeturn574292search6turn574292search7 | MCP MIT; serviço hospedado tem backend proprietário citeturn574292search5turn574292search7 | qualidade depende de docs indexadas | Alta |
| Tree-sitter | parsing estrutural | qualquer harness via bindings/CLI | parser incremental, robusto a código incompleto citeturn574292search10 | OSS | não fornece semântica de tipos sozinho | Muito alta |
| ast-grep | busca/refactor por AST | CLI/hooks/CI | release 0.51.3 em 16/11/2026 citeturn574292search8 | OSS | análise local, não substitui LSP/CodeQL | Alta |
| [Semgrep](https://semgrep.dev/) | SAST, policies, agent security | CLI, CI e MCP; integrações em coding agents | MCP e Guardian; suporte anunciado para Claude Code, Cursor, Windsurf, Kiro citeturn185770search0turn185770search1 | OSS + planos comerciais | regras podem ter FP/FN; features avançadas comerciais | Alta |
| [CodeQL](https://codeql.github.com/docs/) | análise semântica/dataflow de segurança | CLI/GitHub Actions/CI | release 2.27.6 em 24/11/2026 citeturn185770search3turn185770search5 | gratuito em cenários GitHub elegíveis; termos variam | mais pesado e lento que lint/Semgrep | Muito alta |
| SonarQube | qualidade, duplicação, coverage, quality gates | CI, PR checks | quality gate pode bloquear merge; defaults de new-code incluem coverage e duplicação citeturn185770search6 | Community + comercial | métricas não equivalem a corretude funcional | Alta |
| Playwright | E2E/UI/browser verification | CLI, Node/Python/.NET/Java; qualquer coding harness | assertions auto-retrying e screenshot/ARIA checks citeturn185770search7 | OSS | testes precisam de bons oráculos | Muito alta |
| promptfoo | evals, red team, assertions, CI | CLI/Node/Python, providers diversos, agentes | release 0.126.0 em 18/11/2026; OpenAI recomenda migração de Evals para Promptfoo em 30/11/2026 citeturn368936search1turn411968search5 | MIT citeturn368936search3 | LLM judges precisam calibração | Muito alta |
| DeepEval | evals estilo pytest, RAG/agent metrics | Python/CI | Apache‑2.0; releases e changelog ativos em 2026 citeturn368936search4turn368936search5turn368936search18 | OSS + plataforma comercial opcional | métricas sintéticas dependem de judge | Alta |
| Ragas | RAG/agent evaluation | Python, pipelines RAG | v0.4.4 publicado 14/11/2026; Apache‑2.0 citeturn368936search13turn368936search37 | OSS | especialmente voltado a RAG; métricas model-based | Alta |
| Inspect AI | eval harness reproduzível e sandbox | Python; modelos diversos | mantido pelo UK AI Security Institute; MIT; sandbox é boundary explícita para código não confiável citeturn222716search7turn222716search9 | MIT | requer desenho próprio de tasks/scorers | Muito alta |
| Langfuse | tracing, evals, datasets, prompt/skill mgmt | OpenTelemetry, Python/JS, vários frameworks | tracing + experiment/regression CI; core self-host disponível citeturn449332search5turn449332search8 | OSS core; cloud pago, Core desde US$29 nas páginas atuais citeturn368936search0turn368936search36 | observabilidade não corrige por si só | Alta |
| Arize Phoenix | tracing, RAG analysis, evals, replay | OpenTelemetry/OpenInference | OSS; tracing, datasets, experiments e replay citeturn449332search6 | OSS + Arize comercial | parte dos recursos avançados está no produto comercial | Alta |
| Braintrust | traces, evals, datasets, regression | SDK + SaaS | transforma traces de produção em datasets e release checks citeturn449332search0turn449332search2 | serviço comercial com tier inicial | vendor SaaS; judge ainda precisa calibração | Alta |
| OpenAI Evals | evals históricos da OpenAI | API OpenAI | **não recomendado para novo projeto em 30/11/2026:** plataforma passou a read-only e está programada para encerramento; migração indicada para Promptfoo citeturn411968search4turn411968search5 | legado | depreciação | Muito alta |
| OpenAI Agents SDK/API | agent loop, MCP, sandbox, tools, compaction | harness próprio | Agents API inclui compaction, multi-agent e MCP; SDK dá controle do loop ao app citeturn411968search0 | API paga + SDK | vendor-specific em partes | Muito alta |

Outras ferramentas da lista original continuam relevantes, mas ocupam nichos diferentes. **Outlines, LMQL e Guidance** são principalmente ferramentas de geração restringida; ajudam enormemente em formato, mas não substituem verificação factual. **NeMo Guardrails** é útil para policy/dialog rails, porém rails não são prova de corretude. **TruLens, Giskard, Galileo, Patronus e Cleanlab/TLM** são mais fortes como avaliação/monitoramento/verifiers do que como prevenção determinística. **SelfCheckGPT, FACTScore/FActScore, SAFE e ARES** são principalmente métodos de detecção/eval; SelfCheckGPT, em particular, baseia-se em inconsistência entre amostras, que pode falhar quando várias amostras compartilham a mesma alucinação. **Chain-of-Verification, CRITIC, Reflexion, Self-Refine e LATS** são estratégias de prompting/orquestração; seus ganhos são condicionais e ficam substancialmente mais confiáveis quando o crítico recebe feedback externo, execução ou fontes, em vez de apenas reler a própria resposta. citeturn978709search3turn978709search4

### Código: testes antes de “review por IA”

A prioridade recomendada para código é **compilador/type checker → lint/formatação → unit/integration → property-based → E2E → static/security analysis → mutation testing seletivo → review LLM**. Essa ordem maximiza evidência objetiva por custo. SonarQube formaliza a mesma ideia ao permitir quality gates de cobertura, issues e duplicação que podem bloquear CI; CodeQL e Semgrep adicionam classes de análise que testes tradicionais não capturam. citeturn185770search6turn185770search4turn185770search0

Property-based testing com Hypothesis/QuickCheck-style testing é especialmente útil para agentes porque reduz o risco de gerar apenas os casos que o próprio modelo imaginou. Mutation testing — Stryker no ecossistema JS/.NET e PIT em Java — testa a qualidade dos testes ao introduzir mutações deliberadas; é mais caro e deve entrar como gate seletivo de módulos críticos, não em cada iteração. O princípio é mais importante que o produto: **testar o teste** elimina a falsa sensação de segurança de uma suíte que passa mas não detecta bugs. Para UI, Playwright deve ser preferido a avaliações puramente visuais sempre que o comportamento puder ser expresso como estado DOM, acessibilidade, URL, request ou ação observável. citeturn185770search7

Code review por ferramentas como CodeRabbit ou revisores LLM locais deve vir **depois** desses gates. Review LLM é valioso para detectar inconsistências de design, naming, edge cases e mudanças desnecessárias, mas não é substituto para execução. Uma boa política de revisão de código deve penalizar explicitamente: arquivos alterados fora do escopo, dependências novas sem justificativa, abstrações sem uso atual, duplicação, complexidade crescente, API inventada, testes que só reproduzem a implementação, comentários falsos e supressões de lint/typecheck. Essa política é compatível com o princípio de tool ergonomics da Anthropic: ferramentas e respostas devem expor evidência útil para a decisão do agente, e não apenas “mais contexto”. citeturn411968search8

## Benchmarks, métricas e limites da avaliação

Não existe uma métrica única de “qualidade”. O harness deve registrar métricas separadas porque melhorar uma pode piorar outra.

| Dimensão | Métrica preferida | Observação |
|---|---|---|
| Factualidade | precisão por claim, factual F1, erro por claim | respostas longas precisam ser decompostas |
| Faithfulness | % de claims sustentadas pelo contexto recuperado | diferente de “verdade absoluta” |
| Citações | precision/recall de citações + entailment fonte→claim | URL existente não significa citação correta |
| Calibração | reliability curve, Brier/ECE, accuracy-at-confidence | mede se confiança corresponde à realidade |
| Abstention | risk-coverage / selective accuracy | recusar pode ser melhor que inventar |
| Coding | pass@1, task resolved, regressions, test delta | pass@k mede capacidade diferente de pass@1 |
| Agent task | end-to-end task success | melhor que “tool call correto” isolado |
| Robustez | success sob perturbações e retries | avalia fragilidade |
| Instruction following | constraints satisfeitas / violations | separado da factualidade |
| Maintainability | complexity, duplication, test quality, diff size | não confundir “funciona” com “é sustentável” |
| Segurança | vulns encontradas, attack success, privilege violations | FP/FN precisam ser medidos |
| Eficiência | tokens, custo, wall-clock por **sucesso** | não por tentativa isolada |

Para coding, **SWE-bench Verified não deve ser tratado como ouro em 2026**. A OpenAI reportou contaminação crescente e afirmou que, numa auditoria de um subconjunto frequentemente falho, muitos casos continham testes defeituosos que rejeitavam soluções funcionalmente corretas; por isso recomenda SWE-bench Pro. SWE-bench Pro usa tarefas mais longas e difíceis. citeturn313366search1turn313366search2

**LiveCodeBench** é particularmente útil para modelos de código porque coleta problemas ao longo do tempo e permite filtrar por data, reduzindo o risco de benchmark leakage; também mede geração, execução, previsão de output e self-repair. citeturn313366search4turn313366search5

**Terminal-Bench** mede tarefas realistas em terminal e, em sua geração 2026, publica taxa de resolução com intervalos de confiança, tokens e custo — um formato muito mais útil para comparar harnesses do que apenas uma pontuação bruta. Os resultados atuais demonstram também que harness e modelo são variáveis separadas: a leaderboard compara combinações específicas de agente e modelo, não “modelos puros”. citeturn313366search6turn313366academia7

Para pesquisa, **BrowseComp** mede capacidade de navegar persistentemente até uma resposta curta; **SimpleQA/SimpleQA Verified** mede factualidade curta; nenhum dos dois mede diretamente qualidade editorial ou cobertura de um relatório técnico. O ideal é combiná-los com um eval privado de long-form claim verification. citeturn978709academia5turn978709academia7

LLM-as-judge deve ser calibrado contra humanos ou ground truth objetivo em uma amostra. Mudanças de modelo-judge podem alterar a métrica; um judge da mesma família do candidato pode compartilhar vieses; um score médio pode ocultar classes de falha raras mas críticas. Ferramentas como Braintrust, Langfuse e Promptfoo permitem combinar scorers determinísticos, humanos e model-based, o que é preferível a depender exclusivamente de um judge. citeturn449332search0turn449332search5turn411968search9

Detectores genéricos de “texto escrito por IA” não são adequados como gate de slop. “AI slop” deve ser operacionalizado por propriedades observáveis: redundância, repetição sem ganho semântico, clichês, afirmações não sustentadas, preenchimento, ausência de especificidade, instruções ignoradas, headings excessivos, linguagem de certeza sem evidência e baixa densidade informativa. Um eval de qualidade editorial deve medir essas propriedades diretamente, idealmente com exemplos humanos rotulados, em vez de tentar inferir a origem do texto.

## Stacks recomendadas por harness e cenário

A regra mais importante é **não instalar todos os verificadores**. Ferramentas redundantes aumentam latência, custo e conflito de diagnóstico. O melhor stack usa mecanismos ortogonais.

### Ranking por cenário

| Cenário | Prioridade máxima | Segunda camada | Terceira camada |
|---|---|---|---|
| Coding | testes/typecheck + Serena/LSP + docs versionadas | Semgrep/CodeQL + Playwright | reviewer LLM + mutation tests |
| Pesquisa factual | fonte primária + browsing + claim ledger | reranker + entailment/citation checker | verifier independente + abstention |
| Escrita técnica | outline/requirements + evidence ledger | anti-slop rubric + factuality check | editor independente |
| Tool automation | schema + read-back verification | least privilege + approval gates | replay/evals de trajectories |
| UI | Playwright + accessibility assertions | screenshots/visual regression | visual LLM reviewer |
| Tarefas longas | persistent feature/state ledger | progress artifacts + clean checkpoints | independent completion verifier |

### Codex CLI / Codex / OpenAI API

A arquitetura de plugins atual da OpenAI permite empacotar **skills, MCP servers e lifecycle hooks**. Plugins podem carregar hooks no runtime do Codex e ChatGPT Work, embora os scripts precisem existir no ambiente de execução e plugins com hooks locais tenham restrições de distribuição pública. O runtime também permite configurar approval por MCP server e por tool. citeturn678664search6turn678664search7

**Stack mínima:** `AGENTS.md/skill de critérios de qualidade → Context7 → testes/lint/typecheck → hook pre-finish que executa o gate → structured output para relatório final`. O objetivo é impedir que o agente declare sucesso enquanto existe falha mecanicamente observável. Structured Outputs e tool use são suportados diretamente pela API OpenAI. citeturn411968search1turn411968search3

**Stack intermediária:** adicionar Serena ou AST/LSP equivalente, Semgrep, Playwright e Promptfoo; registrar traces em Langfuse/Phoenix/Braintrust. Promptfoo é particularmente natural em 30/11/2026 porque a própria documentação de depreciação da OpenAI aponta Promptfoo como substituto do Evals legado. citeturn574292search2turn185770search0turn368936search1turn411968search5

**Stack máxima:** adicionar CodeQL para security-critical code, property/mutation tests seletivos, evaluator independente, sandbox dedicado, replay de traces e release gate estatístico. Para workloads customizados, o Agents SDK é preferível quando é necessário controlar loop, armazenamento, approvals e execução; Agents API é preferível quando se quer o harness Codex gerenciado pela OpenAI. citeturn411968search0

### Claude Code / Claude Agent SDK

O melhor padrão para Claude Code é usar `CLAUDE.md`/skills para invariantes, hooks de lifecycle, Serena/Context7 para contexto, testes determinísticos como autoridade e um arquivo de progresso/feature ledger para sessões longas. O próprio estudo de long-running harnesses da Anthropic recomenda inicializador separado, progresso persistente e trabalho incremental em estado limpo. citeturn411968search6

Em ambientes com conteúdo externo, a contenção deve ser física, não apenas textual. A Anthropic recomenda tratar MCP remoto e qualquer recurso externo como simultaneamente risco de supply chain e prompt injection; uma ferramenta remota pode mudar depois da aprovação inicial, portanto o ideal é sandbox, credenciais mínimas e egress restrito. citeturn222716search3turn222716search4

### Cursor, OpenCode e Gemini CLI

Como esses clientes podem variar mais rapidamente, a arquitetura mais portátil é manter a inteligência de qualidade **fora do editor**: MCP para retrieval/context, CLIs determinísticos para gates e CI como autoridade final. Context7 documenta instalação direta em Cursor e qualquer cliente MCP; Serena também funciona como toolkit MCP. O gate principal deve continuar no repositório/CI para que trocar de harness não altere a definição de correto. citeturn574292search7turn574292search2

### Harness próprio

Para qualidade máxima, harness próprio oferece a maior superfície de controle. **PydanticAI** é hoje uma opção particularmente forte em Python por combinar tipagem, agentes, providers, evals e sandboxes, estando em v2 estável e com releases muito recentes em novembro de 2026. DSPy é mais adequado quando o problema central é otimizar programas/prompt graphs contra uma métrica; Instructor é excelente quando se quer apenas extrair/validar outputs tipados sem adotar um framework de agente inteiro. citeturn276135search0turn276135search5turn568467search0turn568467search7

Um harness customizado deve separar quatro componentes que frequentemente são misturados: **generator**, **executor**, **verifier** e **judge**. O executor deve fornecer fatos do mundo real; o verifier aplica regras; o judge entra apenas onde regras não bastam; e o generator não deve possuir autoridade para declarar sua própria saída válida.

### ChatGPT nativo

ChatGPT consegue usar plugins e MCPs, mas não dá ao usuário o mesmo controle de um harness próprio sobre o loop interno. Em novembro de 2026, custom MCP com suporte completo está disponível principalmente em Business/Enterprise/Edu na web, enquanto usuários Pro têm acesso mais limitado a MCP customizado; Deep Research pode usar custom apps apenas para read/fetch, não write. ChatGPT Desktop também pode executar apps MCP locais dentro de plugins, mas isso não torna essas ferramentas automaticamente disponíveis no web/mobile. citeturn678664search0turn678664search2turn678664search4

Assim, no ChatGPT nativo é possível acrescentar **fontes, tools, skills e workflows**, mas gates de CI, hooks arbitrários, sandboxes próprios, retry policies determinísticas e controle fino do verifier são mais adequados ao Codex/Work ou a um harness externo. citeturn678664search6turn678664search7

## Segurança, anti-slop e política de gates

Prompt injection deve ser tratada como uma falha esperada. A especificação MCP para Skills de 2026 exige que conteúdo vindo de MCP seja tratado como input não confiável, identificado pela origem e impedido de executar código local implicitamente sem aprovação. O OWASP 2026 vai além: afirma que não existe atualmente um mecanismo confiável que elimine prompt injection e recomenda arquitetura de least privilege, capability budgeting e isolamento. citeturn222716search0turn222716search5

A combinação mais perigosa é um agente que ao mesmo tempo lê dados privados, consome conteúdo não confiável e pode comunicar-se externamente. A própria comunidade MCP passou a discutir annotations de risco justamente porque conectar vários MCPs amplia o risco no nível da sessão, não apenas de um servidor individual. citeturn222716search2

A política operacional recomendada é a seguinte:

1. **Nenhuma conclusão sem evidência:** “feito” requer artefato verificável; “testado” requer log de teste; “citado” requer entailment; “deployado” requer read-back do estado externo.
2. **Fail closed:** parse/schema/test/security gate falhou → tarefa não está concluída.
3. **Ferramenta determinística vence opinião do LLM:** compilador, DB read-back, API status, test runner e static analyzer têm precedência.
4. **Fonte primária vence memória paramétrica:** documentação oficial, código instalado e dado atual têm prioridade.
5. **Incerteza explícita:** sem evidência suficiente, abstain/escalate em vez de preencher lacunas.
6. **Diff mínimo:** mudanças fora do escopo, dependências novas e refactors oportunistas exigem justificativa separada.
7. **Verificação seletiva:** use críticos caros somente em claims ou diffs de alto risco.
8. **Independência:** verifier deve receber evidência e critérios, não simplesmente a justificativa do generator.
9. **Trust boundaries:** conteúdo de web/MCP/RAG nunca ganha autoridade apenas por estar no contexto.
10. **Replay:** falhas de produção viram exemplos permanentes no regression set.
11. **Stop condition objetiva:** limite de passos + critério de progresso + escalonamento se o agente entra em loop.
12. **Nenhum gate baseado exclusivamente em confiança verbal do modelo.**

Para anti-slop, a melhor abordagem é transformar “slop” em rubric mensurável. Exemplos de gates: cada afirmação factual relevante deve ter evidência; parágrafos redundantes acima de um limiar são penalizados; claims genéricas sem exemplo ou mecanismo são sinalizadas; headings sem substância contam negativamente; instruções omitidas são erro; e o editor deve remover texto sem perda de informação. Isso pode ser implementado com Promptfoo/DeepEval/DSPy e um judge calibrado, mas o conjunto de teste precisa conter exemplos positivos e negativos revisados por humanos para evitar otimizar apenas o gosto estilístico do judge. citeturn411968search9turn368936search18turn568467search3

## Protocolo A/B reproduzível e decisão final

Um teste sério de harness deve comparar **sistemas completos**, não apenas prompts. A unidade experimental é “tarefa entregue corretamente”. Para cada variante, congelar modelo, versões de tools, dataset, orçamento e hardware tanto quanto possível; registrar todas as tool calls, tokens, custo e wall-clock; repetir tarefas probabilísticas; e avaliar cegamente onde houver julgamento humano. Frameworks como Inspect AI, Promptfoo, Langfuse, Phoenix e Braintrust dão suporte a partes significativas desse fluxo, incluindo datasets, traces, replay, experiment comparison e regressions. citeturn222716search7turn449332search5turn449332search6turn449332search0

| Etapa | Procedimento reproduzível |
|---|---|
| Baseline | harness atual, sem novo verifier; mesmas permissões e modelo |
| Variante A | adiciona apenas mecanismos determinísticos |
| Variante B | A + grounding/context tools |
| Variante C | B + verifier/critic seletivo |
| Dataset | tarefas reais + edge cases + regressões históricas + held-out privado |
| Coding | ≥3 classes: bugfix, feature multi-file, refactor com regressão; usar SWE-bench Pro/LiveCodeBench apenas como complemento |
| Factual | factual curto, browsing difícil e relatório long-form com claims auditáveis |
| Tool use | ações reversíveis, estado verificável e casos adversariais |
| UI | fluxos Playwright + accessibility + screenshots onde necessário |
| Repetições | múltiplas seeds/runs para estimar variância; não escolher a melhor execução |
| Ground truth | teste executável ou dois revisores humanos independentes; adjudicação de conflito |
| Métricas | task success, pass@1, claims correct, citation precision/recall, violations, security, tokens, custo, latência |
| Incerteza | bootstrap/CI de 95% ou intervalo binomial para task success |
| Promoção | melhoria estatisticamente/operacionalmente relevante sem aumento proibitivo de regressões |
| Rejeição | ganho só em judge subjetivo, piora em ground-truth objective ou custo por sucesso maior sem benefício de risco |

Para coding, evite avaliar apenas no SWE-bench Verified devido à contaminação documentada; use SWE-bench Pro, LiveCodeBench temporal, Terminal-Bench e principalmente um conjunto privado criado depois do cutoff dos modelos. Terminal-Bench é um bom exemplo de leaderboard que publica taxa de resolução com intervalo de confiança, tokens e custo, o que permite comparar **eficiência por resultado**, não só qualidade bruta. citeturn313366search1turn313366search2turn313366search6

O KPI econômico recomendado é:

`custo por tarefa correta = custo total de todas as tentativas + verificações + retrabalho / número de tarefas aceitas corretamente`

e, separadamente,

`tokens por tarefa correta = tokens totais consumidos / tarefas corretamente concluídas`.

Essas métricas capturam algo que “tokens por chamada” não captura: compressão excessiva, modelos baratos ou menos verificação podem parecer eficientes e ainda aumentar custo final por retrabalho.

A relação com a pesquisa anterior de economia de tokens, portanto, é condicionada. **Compressão é boa enquanto preserva invariantes, fontes, erros, diffs e evidência necessária para decidir corretamente.** Ela passa a ser contraproducente quando remove detalhes que o verifier precisa. Prompt caching é quase sempre melhor que apagar contexto estável porque reduz custo sem alterar a informação recebida pelo modelo; tool search/deferred loading também pode reduzir schemas desnecessários sem destruir evidência da tarefa. A documentação da OpenAI recomenda justamente deferred tool loading para reduzir tokens mantendo histórico de ferramentas descobertas. citeturn411968search2turn411968search1

A configuração de maior qualidade que emerge desta pesquisa não é “mais agentes”. É **um gerador forte cercado por mecanismos independentes e baratos que tornam erros difíceis de esconder**: especificação atomizada, contexto estrutural, documentação atual, fontes primárias, outputs tipados, execução em sandbox, testes, static analysis, read-back, verifier independente e regressions baseadas em falhas reais. Multi-agent/debate/reflection entra apenas quando adiciona diversidade de evidência; repetir o mesmo modelo sem nova informação frequentemente apenas cria custo e confiança falsa.

O stack geral que eu classificaria como melhor equilíbrio em 30/11/2026 é: **PydanticAI ou Agents SDK/harness nativo → Context7 + Serena/AST/LSP → structured outputs/Pydantic → test/type/lint/Playwright → Semgrep e CodeQL seletivo → Promptfoo ou Inspect AI para evals → Langfuse/Phoenix/Braintrust para tracing e regression datasets → verifier LLM somente em pontos subjetivos ou factualidade não mecanicamente verificável**. Para um stack totalmente local/open-source, substitua SaaS por Inspect AI + Promptfoo + Phoenix/Langfuse self-hosted, mantenha Tree-sitter/ast-grep/SolidLSP e use modelos locais para judges onde a perda de qualidade for aceitável. citeturn276135search4turn222716search7turn368936search3turn449332search6turn368936search36turn574292search10

Não existe combinação que garanta zero alucinação, zero prompt injection ou zero erro. O objetivo tecnicamente defensável é outro: **diminuir a probabilidade de um erro sobreviver até a entrega**, aumentar a probabilidade de abstention quando faltam evidências, limitar o dano quando o modelo erra e converter cada falha observada em um teste permanente. Essa abordagem produz um harness que não depende de “confiar no agente”; depende de fazer o agente demonstrar, por evidência externa, que a tarefa foi concluída. citeturn222716search5turn222716search4turn449332search2
