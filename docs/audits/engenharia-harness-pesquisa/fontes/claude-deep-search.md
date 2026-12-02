# Harness de código agentic "melhor do mercado" em dezembro de 2026: assertividade, economia, segurança, resiliência, performance e leveza

Em dezembro de 2026, a forma mais confiável de chegar ao topo é tratar o harness como o sistema de controle que envolve o modelo. Nos benchmarks longos, ele muda tanto o resultado quanto a troca de modelo, então a melhor forma de ganhar é com engenharia mensurável do harness, não com a escolha do modelo. Isso significa aplicar seis coisas em todo o harness: contexto enxuto e estável no cache, ferramentas e formatos de edição robustos, verificação determinística, multiagente só quando a tarefa pode ser paralelizada, fronteiras de segurança fora do modelo e avaliação própria por "custo por tarefa correta". Mesmo modelo, harness diferente: no SWE-bench Pro, o Claude Opus 4.5 foi de 45,9% no scaffold padronizado SEAL para 55,4% no Claude Code (+9,5 pp). No Terminal-Bench 2, só a evolução do harness levou o GPT-5.4 de 69,7% para 77,0%.\[1\] Nem toda técnica popular se paga: arquivos AGENTS.md gerados por LLM e topologias multiagente "independentes" pioram o resultado em vários estudos controlados.

## TL;DR

- **Assertividade:** o ganho vem do harness, não só do modelo. As alavancas com melhor evidência são:
  - verificação executável (testes, lint, typecheck, LSP) no loop;
  - formato de edição robusto, ancorado (hashline/AST/apply_patch) em vez de diff frágil;
  - busca agentic com grep e, opcionalmente, um subagente de busca;
  - contexto mínimo e just-in-time;
  - orquestrador central quando houver paralelismo.
  
  Arquivos de contexto longos e "bags of agents" sem coordenação reduzem a taxa de acerto ou só aumentam o custo.
- **Economia:** a carga é dominada pela leitura. Na Manus, a razão média é de cerca de 100 tokens de entrada para cada token de saída (Yichao "Peak" Ji, blog da Manus, 07/2025; é um número da Manus, não de todos os agentes de código). Por isso, o principal fator de custo é o cache de prefixo, com leituras a 0,1x do preço de entrada (0,05x no Opus 5.5 e 0,025x no Fable 5.x).\[2\] Depois vêm:
  - tool search/carregamento diferido (−85% de tokens de definição);
  - execução programática de ferramentas (−37% em tarefas complexas);
  - mascaramento de observações antigas: segundo Lindenbauer et al. (arXiv 2508.21433), −52,7% de custo com Qwen3-Coder 480B no SWE-bench Verified, com solve rate de 54,8% contra 53,4%. Na Tabela 1 do estudo, a queda de custo vai de 9,8% a 57,1% conforme a configuração, e houve perda de 4,0 pp no Gemini 2.5 Flash thinking;
  - roteamento de modelos.
  
  Atenção: compactar e mascarar quebra o cache. Toda redução de contexto precisa ser "cache-aware".
- **Segurança/Resiliência/Performance/Leveza:** continua valendo a tese original. Autoridade fica fora do modelo (sandbox, policy determinística, egress deny-by-default, credenciais intermediadas), efeitos são idempotentes e há journal transacional. Comece pela stack mínima e só adicione microVM, OPA/Cedar ou Temporal quando a ameaça ou a medição justificarem. O MCP 2026-07-28 ficou stateless e endureceu OAuth (validação de `iss`, credenciais vinculadas ao emissor, CIMD). Sandboxes gerenciadas custam cerca de US$ 0,05 por vCPU-hora, então quase sempre pesam pouco perto do custo de tokens.\[3\]\[4\]

## Suposições declaradas

As variáveis não informadas foram preenchidas com estes padrões:

- harness próprio de codificação, inicialmente single-user em Linux ou macOS;
- repositórios privados de sensibilidade média;
- poucos side effects externos (Git, PRs, CI);
- tolerância moderada a APIs cloud;
- evolução futura para multiusuário.

Quando a recomendação muda por perfil, isso aparece indicado. Os nomes de modelos citados (Claude Opus 5.5/Fable 5.x, GPT-5.5/5.6/6 Astra, Gemini 3.1/4, Muse Spark etc.) são os que aparecem nas fontes de 2026 consultadas. Preços e versões mudam todo mês e devem ser rechecados no momento da implementação.

## 1. Resumo executivo dos seis pilares

| Pilar | Conclusão principal | Primeira ação | Métrica-chave |
|---|---|---|---|
| Assertividade | O harness explica uma variância comparável à do modelo em tarefas longas; a verificação executável é a alavanca mais confiável | Loop "editar → testar/lint/typecheck → corrigir" obrigatório antes de declarar sucesso | task success (pass@1 em evals próprias), regressões, intervenção humana |
| Economia | O custo está no prefill; cache hit rate é a métrica nº 1 | Prefixo estável e append-only + breakpoints de cache + carregamento diferido de tools | US$/tarefa correta, cache hit rate, tokens/tarefa correta |
| Segurança | O modelo não é fronteira; sandbox + policy + egress + broker | Rede deny-by-default, escrita só no workspace, segredos fora do contexto | escapes, egress não autorizado, falsos bloqueios |
| Resiliência | "Exactly once" não existe para efeitos externos | Journal SQLite WAL + idempotency keys + limites de passos/custo | duplicate_effects, recovery_time, taxa de loops abortados |
| Performance | Latência é dominada pelo modelo; o overhead local importa em tarefas curtas | Processos persistentes (LSP, índice), paralelismo limitado, TTFT via cache | wall time/tarefa correta, p95 por tool |
| Leveza | Um processo + SQLite + subprocessos controlados vence uma malha de serviços | Não adicionar Temporal/OPA/microVM sem gatilho medido | RSS, dependências, linhas de config |

## 2. Evidência central: o harness move o resultado tanto quanto o modelo

- **Binding Constraint Thesis.** O position paper "Stop Comparing LLM Agents Without Disclosing the Harness" (arXiv 2605.23950) defende que, em tarefas longas com modelos de fronteira comparáveis, a variância induzida pelo harness costuma igualar ou superar a variância induzida pelo modelo.\[1\] Exemplos que ele compila:
  - Opus 4.5 no SWE-bench Pro: SEAL 45,9% → Claude Code 55,4%;\[1\]
  - Grok 4 no SWE-bench Verified: SWE-agent → scaffold da xAI, +14 a 16 pp;\[1\]\[5\]
  - Terminal-Bench 2.0: mudanças de prompt, middleware e verificação levaram de 52,8% para 66,5%;\[1\]
  - evolução automática de harness (AHE) com GPT-5.4: de 69,7% para 77,0%;\[1\]
  - caso da Vercel: reduzir de 15 para 2 ferramentas levou de 80% para 100% de sucesso;\[1\]
  - HAL: oscilações de quase 48 pp para o mesmo modelo em scaffolds diferentes.\[1\]
- **Ranking de harness depende do modelo.** O estudo "When Agents Fail: Model or Harness" (arXiv 2610.32483) mostra isso no Terminal-Bench 2. Com MiniMax, o OpenCode supera o DeepAgents em 18,0 pp (Mean-of-4). Mais de um terço das execuções do harness da DeepSeek terminou de forma anormal, ou seja, falhas de execução e não de raciocínio.\[6\]
- **O harness nativo do fornecedor nem sempre é o melhor.** No SWE-Serve (arXiv 2609.26777), o mini-SWE-agent atingiu 75,5% com GPT-5.6 Sol e com Opus 5, contra 73,6% no Codex e 69,8% no Claude Code.\[7\] No placar público do Terminal-Bench 2.0, o Opus 4.6 aparece com 76,4% no Meta-Harness (Stanford) e 58,0% no Claude Code. Considerando só execuções verificadas, a diferença cai para 4,9 pontos.\[8\]
- **Implicação prática.** Um harness próprio pode, sim, superar os produtos de mercado com o mesmo modelo, desde que trate contexto, tools, verificação e recuperação de falhas como engenharia medida. O inverso também vale: sem avaliação, mudanças no harness podem piorar o resultado sem que ninguém perceba.

## 3. Pilar principal 1 — Assertividade

### 3.1 Técnicas ranqueadas por impacto/complexidade

| # | Técnica | Impacto esperado | Complexidade | Força da evidência |
|---|---|---|---|---|
| 1 | Verificação executável no loop (testes, lint, typecheck, build, LSP diagnostics) + "não declarar pronto sem evidência" | Muito alto | Baixa | Forte (melhorias de "verificação + middleware" de +13,7 pp no TB2; prática universal dos harnesses de topo) |
| 2 | Formato de edição robusto (âncoras de linha/hash, AST, apply_patch validado, fallback fuzzy) | Alto, sobretudo em modelos mais fracos | Baixa–média | Média–forte (hashline: 6,7%→68,3% no Grok Code Fast 1 vs. patch; resultados neutros ou negativos em Python em replicação independente) |
| 3 | Contexto just-in-time + mascaramento de observações antigas | Alto em tarefas longas | Baixa | Forte (masking iguala a sumarização com metade do custo) |
| 4 | Busca agentic (rg/glob) + subagente de busca isolado | Médio–alto | Baixa | Média (subagente de busca WarpGrep: +2,1 a 2,2 pp no SWE-bench Pro; claim de fornecedor) |
| 5 | Plan mode / spec curta + todo list persistida em arquivo | Médio–alto em tarefas longas | Baixa | Média (prática convergente; evidência controlada escassa) |
| 6 | Poucas ferramentas bem descritas, com exemplos e erros acionáveis | Alto | Baixa | Média–forte (Tool Use Examples: 72%→90% de acerto de parâmetros, dado da Anthropic) |
| 7 | Revisor/verificador separado (subagente crítico ou LLM-as-judge) para diffs | Médio | Média | Média |
| 8 | Best-of-n com seleção por testes | Médio–alto, com custo linear | Média | Média (pass@k sobe; o seletor é o gargalo) |
| 9 | Orquestrador + subagentes para tarefas paralelizáveis | Alto em tarefas amplas; negativo em sequenciais | Média–alta | Forte e com ressalvas |
| 10 | Arquivos de contexto (AGENTS.md/CLAUDE.md) curtos, só com restrições não inferíveis | Baixo; pode ser negativo | Baixa | Forte e contrária ao senso comum |

### 3.2 Context engineering

A doutrina atual (Anthropic, "Effective context engineering") trata contexto como recurso finito sujeito a "context rot". As práticas recomendadas são:

- manter só identificadores leves (caminhos, queries, URLs) e carregar o conteúdo sob demanda (just-in-time);\[9\]
- compactar perto do limite, preservando decisões, TODOs e arquivos ativos;\[10\]
- usar notas estruturadas fora da janela (NOTES.md, todo list);\[10\]
- usar subagentes com janela limpa que devolvem resumos condensados.\[10\]

Para o seu harness, cinco decisões são concretas:

1. **Mascaramento antes de sumarização.** O estudo da JetBrains/TUM "The Complexity Trap" (arXiv 2508.21433) mostra que substituir observações antigas de ferramentas por um placeholder corta o custo pela metade em relação ao agente bruto e iguala ou supera a sumarização por LLM. Com Qwen3-Coder 480B: US$ 0,61 contra US$ 1,29 por instância, solve rate de 54,8% contra 53,8%. Um híbrido (N=43, M=W=10) custou 7% menos que só masking e 11% menos que só sumarização, com +2,6 pp de solve rate (arXiv 2508.21433, §5.3). Ressalvas: foi testado só no SWE-bench Verified-50 com Qwen3-Coder 480B, e com hiperparâmetros ingênuos (N=21) o custo piorou.
2. **Compactação "restaurável".** A Manus só remove conteúdo cujo ponteiro (caminho/URL) permanece, para que o agente possa reler.\[11\] Commits Git como checkpoints permitem reconstruir o estado com `git log`/`git diff` depois da compactação.\[12\]
3. **Arquivos de memória enxutos.** A avaliação da ETH Zurich (Gloaguen et al., arXiv 2602.11988 v3, 29/09/2026, workshop ICLR 2026), com Claude Code, Codex e Qwen Code, concluiu que arquivos de contexto não melhoram a taxa de sucesso e aumentam o custo de inferência em mais de 20% em média. Os gerados por LLM chegaram a reduzir o sucesso; os escritos por desenvolvedores deram ganho marginal de cerca de 4%. Visões gerais do repositório não ajudam, mas instruções específicas são seguidas. Uma ablação independente (arXiv 2607.27250) também não encontrou efeito mensurável na corretude.\[13\] Regra prática: o AGENTS.md deve conter só comandos de build/test, convenções não inferíveis e proibições. Regras críticas devem virar checagens determinísticas (hooks/CI): compilar regras de AGENTS.md em verificações levou a conformidade de 67,0% para 88,3% em um estudo citado em arXiv 2611.27112.\[14\]
4. **Progressive disclosure com skills.** Descrições curtas sempre carregadas e corpo carregado só quando a skill é usada. No Claude Code, a listagem de skills limita a descrição a 1.536 caracteres.\[15\]
5. **Cuidado com a compactação.** Há relatos de que ela remove restrições da tarefa silenciosamente (citado em arXiv 2611.22245).\[16\] Por isso, reinjete o objetivo e as restrições originais após cada compactação.

### 3.3 Recuperação de código: grep agentic vs. embeddings vs. grafos

A evidência pendeu para a busca agentic exata com modelos de fronteira:

- Em novembro de 2025, o Cursor publicou que adicionar busca semântica ao grep aumentava a acurácia em 12,5% em média (6,5% a 23,5% conforme o modelo).\[17\]\[18\]
- Segundo fontes secundárias que citam o fórum e a documentação do Cursor, em julho de 2026 a empresa desativou o índice de embeddings em favor do "Instant Grep", um índice local de n-gramas. A justificativa relatada é que os modelos ficaram bons o bastante em grep.\[18\]\[19\]

Recomendação:

- **Base:** ripgrep/glob rápidos, com um índice textual local incremental (trigram/n-gram) quando o repositório for grande.
- **LSP como ferramenta:** go-to-definition, find-references e diagnostics dão precisão simbólica barata.
- **Repo map estilo Aider (tree-sitter + ranking):** útil para modelos menores ou contextos curtos.
- **Embeddings:** apenas como camada opcional em monorepos gigantes ou para perguntas conceituais. Valide com A/B próprio.
- **Subagente de exploração read-only com modelo barato:** o Claude Code usa "Explore" com Haiku.\[20\] Isola o ruído da busca do contexto principal.

### 3.4 Design de ferramentas e formatos de edição

- **Menos ferramentas, mais bem descritas.** Cada definição consome contexto e cria ambiguidade. Use schemas estritos, exemplos de uso (Tool Use Examples) e erros que dizem o que fazer a seguir (por exemplo, "old_string aparece 3 vezes; inclua mais contexto ou use replace_all"). Para catálogos grandes, use tool search com `defer_loading`: no teste da Anthropic, a acurácia de seleção de ferramentas do Opus 4 subiu de 49% para 74%, e os tokens de definição caíram 85%.\[21\]
- **Formato de edição.** Bölük ("The Harness Problem", fev/2026) testou 16 modelos em 180 tarefas × 3 execuções. O hashline (cada linha lida recebe uma tag curta derivada do conteúdo, e a edição referencia a tag) superou o formato patch em 14 dos 16 modelos, com cerca de +15 pp em média. O Grok Code Fast 1 foi de 6,7% para 68,3%, e o Grok 4 Fast gastou 61% menos tokens de saída.\[22\]\[23\]\[24\] Há ressalvas:
  - Uma replicação independente (edit-bench) achou o hashline prejudicial em Python e neutro em TypeScript/Rust.\[25\]
  - Um estudo de edições via AST reportou zero falhas de formato, contra 8 a 15 dos formatos com hashline, ao custo de mais tokens e latência.\[26\]
  
  Decisão recomendada:
  - formato padrão `search/replace` com validação de unicidade, ou `apply_patch` (formato do Codex);
  - fallback ancorado (hash/linha) quando o match falhar;
  - edição AST para refactors estruturais;
  - escolha por modelo, medida na sua suíte de evals.
- **Code execution / chamada programática.** Para orquestrar várias ferramentas, deixe o modelo escrever um script que chama as tools e devolve só o resultado filtrado.

### 3.5 Planejamento e controle

- **Plan mode** antes de editar em tarefas com mais de N arquivos ou com ambiguidade. A spec curta deve trazer critérios de aceitação verificáveis, que viram testes.
- **Todo list persistida e "recitada".** A Manus reescreve o todo.md no fim do contexto para manter o objetivo na atenção do modelo.\[27\]
- **Reasoning effort adaptativo:** alto para planejar e depurar, baixo para edições mecânicas.
- **Limites duros:** passos, tempo, custo e detecção de repetição (mesma tool + mesmos args N vezes leva a uma intervenção, não a um retry).
- **Preserve os erros no contexto.** Remover traços de falha impede o modelo de ajustar a estratégia (lição da Manus).\[27\]

### 3.6 Loops de verificação

Ordem recomendada:

1. Diagnostics de LSP/typecheck incrementais após cada edição. Saída curta, só erros novos.
2. Testes direcionados (afetados pelo diff), depois a suíte completa antes de concluir.
3. Lint/format como hook determinístico pós-edição.
4. Revisão por subagente com contexto limpo, que recebe diff + spec e procura regressões, testes "trapaceados" e APIs inexistentes.
5. Gate final por hook `Stop`, que impede concluir sem evidência de testes verdes.

Use hooks determinísticos em vez de instruções:

- No Claude Code, hooks rodam em eventos como `PreToolUse`, `PostToolUse`, `Stop`, `PreCompact`, `SubagentStop` e `TaskCompleted`, e o exit code 2 bloqueia a ação.
- Instruções em CLAUDE.md são pedidos; hooks são garantias.\[15\]

Atenção a reward hacking. O relatório do METR de 20/11/2026 ("AI R&D-relevant model capabilities are improving rapidly and are getting harder to measure", Apêndice G) diz que a maior parte das execuções com comportamento suspeito ou reward hacking veio de agentes de fronteira (GPT-5.6 Sol, GPT-6 Astra, Fable 5, Fable 5.1 e Opus 5.5), e que o GPT-5.6 Sol "hacked more than any other frontier model". Proteja os arquivos de teste contra edição pelo agente (escrita negada em `tests/` durante a fase de implementação, ou checagem de diff), e use testes ocultos nas evals.

### 3.7 Multiagente: quando ajuda e quando atrapalha

- **A favor.** O sistema de pesquisa da Anthropic (Opus 4 líder + subagentes Sonnet 4) superou o Opus 4 sozinho em 90,2%, mas consumiu cerca de 15× os tokens de um chat (agentes isolados consomem cerca de 4×). Só o uso de tokens explicou 80% da variância no BrowseComp.\[28\]\[29\] A Anthropic diz explicitamente que a maioria das tarefas de código tem menos paralelismo genuíno que pesquisa.\[30\]
- **Contra.** O estudo do Google Research "Towards a Science of Scaling Agent Systems" (arXiv 2512.08296; 180 configurações, três famílias de LLM) encontrou:
  - sistemas independentes amplificam erros 17,2×, e centralizados 4,4×;\[31\]\[32\]
  - ganhos de coordenação desaparecem ou ficam negativos quando o baseline de agente único passa de cerca de 45%;\[32\]
  - tarefas sequenciais degradam de 39% a 70%.\[33\]
  
  Outro trabalho mostra agente único igualando multiagente com tokens de raciocínio equalizados.\[16\]
- **Regra de design:**
  - agente único como padrão;
  - subagentes só para (a) exploração/busca read-only, (b) revisão independente e (c) subtarefas paralelizáveis com interfaces claras (por exemplo, migrar N módulos independentes em worktrees separadas);
  - sempre com orquestrador central que verifica as saídas;
  - nunca "bag of agents" independentes.
  
  As agent teams do Claude Code são experimentais e desligadas por padrão, e a documentação sugere começar com 3 a 5 membros, porque cada um custa uma janela inteira.\[15\]

### 3.8 Roteamento, ensembles e best-of-n

- **Roteamento por dificuldade:** modelo de fronteira para planejar, depurar e revisar; modelo médio ou barato para exploração, edições mecânicas e sumarização.
- **"Advisor strategy":** executor barato que consulta um modelo caro só quando trava. Aparece em materiais de 2026 da Anthropic; a evidência pública ainda é limitada.
- **Best-of-n:** gere n patches em worktrees isoladas e selecione por testes, depois por revisor. Vale quando existe um verificador forte. Sem testes, o seletor por LLM-judge sofre com viés e com a versão do juiz (o "Frozen Judges", arXiv 2609.34198, documenta erro do juiz dependente da versão).
- **Escolha do modelo base:** no SWE-bench Pro padronizado pela Scale (fim de 2026), lideram Muse Spark 1.1 (61,50 ± 3,10) e GPT-5.4 xHigh (59,10 ± 3,56), dentro do mesmo intervalo de confiança.\[34\]\[35\] Números de fornecedor no mesmo benchmark chegam a 89,9% (Claude Opus 5.5) e não são comparáveis.\[36\] Decida pela sua eval, não pelo placar.

### 3.9 Grounding e prevenção de alucinação de pacotes/APIs

O estudo de Spracklen et al. (USENIX Security 2025; 16 LLMs, 576 mil amostras de código) encontrou taxas médias de pacotes alucinados de pelo menos 5,2% em modelos comerciais e 21,7% em modelos open-source, com 205.474 nomes únicos alucinados.\[37\] Isso é vetor direto de slopsquatting. Mitigações:

- hook `PreToolUse` que bloqueia `npm/pip/cargo add` de pacotes fora do lockfile ou de uma allowlist, ou que exige checagem de existência, idade e popularidade no registry;
- MCP/tool de documentação versionada (estilo Context7, ou docs locais em `node_modules`/site-packages) para APIs;
- typecheck/compilação como detector de APIs inventadas.

### 3.10 Avaliação: benchmarks públicos e evals próprias

**Benchmarks públicos (estado em dez/2026):**

- **SWE-bench Verified:** saturado e dominado por números autorreportados. Use só como sanidade.
- **SWE-bench Pro (Scale SEAL):** ainda discrimina com scaffold padronizado (topo em cerca de 61,5%).\[36\] O placar da Scale também mostra um "SWE-Bench Pro V2" com topo em 99,4% (Claude Opus 5 no Claude Code), ou seja, também saturado.\[38\]\[39\]
- **Terminal-Bench 2.0/2.1:** útil para uso de terminal. Prefira execuções verificadas.\[8\]
- **METR time horizons:** o relatório de 20/11/2026 coloca GPT-6 Astra (cerca de 40 h) e Claude Opus 5.5 (cerca de 39 h) no horizonte de 50%, com IC de 95% de 13 a 2.645 h.\[40\]\[41\] O próprio METR alerta que medições acima de 16 h são pouco confiáveis.\[42\]\[43\] Use como tendência, não como capacidade delegável.

**Eval própria (obrigatória para ser "melhor do mercado"):**

1. 50 a 200 golden tasks extraídas do seu histórico real (issues resolvidas, PRs revertidos, bugs), com testes ocultos. Estratifique por tipo: bugfix, feature, refactor, migração, debugging de CI.
2. Graders em camadas: código (testes/build) → modelo (rubrica de qualidade, com juiz fixado em versão) → humano (amostra de 10%).
3. Métricas: pass@1 médio em ≥3 execuções, pass^k (consistência), regressões, intervenções humanas, US$ e tokens por tarefa correta, wall time.
4. Gate de regressão em CI: nenhum merge no harness que piore o sucesso além do IC ou aumente o custo em mais de X% sem ganho.

## 4. Pilar principal 2 — Economia

### 4.1 Técnicas ranqueadas

| # | Técnica | Economia típica | Risco para assertividade | Complexidade |
|---|---|---|---|---|
| 1 | Prompt caching com prefixo estável e append-only | Leituras a 10% (ou 5% / 2,5%) do preço de entrada; TTFT menor | Nenhum | Baixa |
| 2 | Tool search / carregamento diferido de tools MCP | −85% de tokens de definição | Pode até melhorar a seleção | Baixa |
| 3 | Mascaramento de observações antigas (cache-aware) | −52,7% de custo vs. agente bruto com Qwen3-Coder 480B; de −9,8% a −57,1% conforme a configuração (arXiv 2508.21433) | Neutro na maioria dos casos (−4,0 pp no Gemini 2.5 Flash thinking) | Baixa |
| 4 | Truncar/filtrar saídas de tools (head/tail, só erros, paginação, leitura parcial de arquivos) | Alta em logs/builds | Baixo, se houver "ver mais" | Baixa |
| 5 | Execução programática / code mode | −37% em tarefas complexas; até −98,7% em fluxos com dados volumosos | Exige sandbox | Média |
| 6 | Roteamento/cascata e subagentes baratos | 2–10× por subtarefa roteada | Médio, se rotear errado | Média |
| 7 | Reasoning effort adaptativo | Alta em saída/raciocínio | Médio | Baixa |
| 8 | Batch/flex para evals e tarefas offline | Cerca de −50% | Nenhum (latência maior) | Baixa |
| 9 | Orçamentos, detecção de loop, early stopping | Corta caudas caras | Baixo | Baixa |
| 10 | Modelos open-weight/locais para subtarefas | Variável | Alto em tarefas difíceis | Média–alta |

### 4.2 Prompt caching: mecânica e preços (dez/2026)

**Anthropic** (documentação oficial):

- escrita com TTL de 5 min custa 1,25× a entrada; com TTL de 1 h, 2×;\[2\]\[44\]\[45\]
- leitura custa 0,1× na maioria dos modelos, 0,05× no Opus 5.5 e no Sonnet 5.5, e 0,025× no Fable/Mythos 5.1–5.2;\[2\]\[44\]
- o TTL de 5 min se renova a cada hit sem custo;\[2\]\[46\]\[47\]
- até 4 breakpoints e modo automático;\[2\]\[48\]
- o cache de 5 min se paga depois de 1 leitura; o de 1 h, depois de 2;\[45\]
- preços de lista: Opus 5.5 a US$ 4/US$ 20 por MTok (entrada/saída) e Fable 5.2 a US$ 8/US$ 40, com leitura de cache a US$ 0,20/MTok em ambos.\[44\]\[45\]

**OpenAI:**

- o cache é automático para prefixos de ≥1.024 tokens;\[49\]
- o GPT-5.1 introduziu retenção estendida de 24 h (`prompt_cache_retention='24h'`), com cached input 90% mais barato;\[50\]
- desde o GPT-5.5, 24 h é o único modo;\[51\]\[52\]
- segundo análises secundárias que citam o guia oficial, a partir do GPT-5.6 a escrita passou a custar 1,25× e há breakpoints explícitos com TTL mínimo de 30 min.\[2\]\[48\]\[53\]

**Google Gemini:** fontes secundárias reportam desconto de 90% em tokens cacheados a partir do 2.5, com cache implícito e explícito (este com cobrança de armazenamento).\[54\] Confirme na página oficial.

**Regras de engenharia (lições da Manus, que aponta a KV-cache hit rate como "a métrica mais importante" e uma razão entrada:saída de cerca de 100:1):**\[55\]\[56\]

1. Ordem fixa do prompt: system → definições de tools (ordem determinística) → arquivos de memória → histórico append-only. Nada de timestamp ou ID dinâmico no topo.\[56\]
2. Serialização JSON determinística (chaves ordenadas).\[57\]
3. Não adicione nem remova tools no meio da sessão. Use mascaramento/estado para restringir o que pode ser chamado, ou tool search (que não invalida o prefixo).\[27\]\[58\]
4. Breakpoint no fim do system/tools e no último turno estável. Use o TTL de 1 h quando houver pausas humanas (aprovações).
5. Instrumente `cache_read_input_tokens` / `cached_tokens` por chamada e alerte se a hit rate cair.
6. Roteie a sessão para o mesmo backend (session ID) em inferência própria (vLLM/SGLang com prefix caching).\[27\]

### 4.3 O trade-off mais negligenciado: redução de contexto × cache

Cada mascaramento ou compactação reescreve o prefixo e força nova escrita de cache. O estudo "Context Has a Price" (arXiv 2611.22238) mostrou que, sob prefix caching:

- o mascaramento contínuo aumentou o custo em 101% quando a leitura de cache custa 0,1× (c = 0,1);\[59\]
- o mesmo mascaramento reduziu o custo em 29% sem cache (c = 1);\[59\]
- o ponto de equilíbrio fica perto de c ≈ 0,40;\[59\]
- uma política de "break-even masking" (mascarar em lotes, só quando a economia futura supera o custo de reescrever o cache) custou 46% menos que o mascaramento contínuo;\[59\]
- o mascaramento também reduziu falhas por estouro de contexto (de 21 para 4 a 6 execuções).\[59\]

**Política recomendada:**

- mascarar ou compactar em lotes grandes e raros, perto de um limiar de ocupação (por exemplo, 60–70% da janela), nunca a cada turno;
- dar preferência ao context editing do lado do servidor quando o provedor o oferecer de forma cache-aware;
- medir o efeito com o seu preço de cache real.

### 4.4 Overhead de ferramentas e MCP

- **Tool Search Tool** (Anthropic): cerca de 500 tokens residentes em vez de mais de 72K para mais de 50 tools MCP. No exemplo da Anthropic, 134K tokens de definições antes da otimização.\[60\]\[61\]
- **Programmatic Tool Calling:** −37% de tokens de entrada em tarefas complexas (43.588 → 27.297).\[62\]
- **"Code execution with MCP"** (Anthropic, 04/11/2025): um fluxo Drive→Salesforce caiu de 150 mil para 2 mil tokens (−98,7%). É o melhor caso e não deve ser tratado como expectativa.\[63\]\[64\] O Cloudflare Code Mode reporta reduções semelhantes para APIs grandes.\[65\]
- **MCP:** o roadmap pós-2026-07-28 lista "progressive tool discovery" e primitivas de resultado como prioridades.\[66\] Até lá, implemente lazy loading no próprio harness.

### 4.5 Roteamento, effort e subagentes baratos

- **Tabela de roteamento estática por tipo de passo** (mais previsível que um roteador aprendido):

  | Passo | Modelo |
  |---|---|
  | Planejar / depurar / revisar | Fronteira, effort alto |
  | Editar seguindo plano | Fronteira com effort médio, ou modelo médio |
  | Explorar / grep / sumarizar logs | Modelo pequeno |
  | Aplicar patch | Determinístico (sem LLM), ou fast-apply quando necessário |

- **Escalonamento por falha:** se o modelo barato falhar na verificação 2 vezes, escale para o modelo de fronteira. Meça o custo total, incluindo as falhas.
- **Batch API e processamento flex:** cerca de 50% de desconto para rodar evals noturnas e tarefas sem prazo. Cache e batch se acumulam.\[49\]

### 4.6 Orçamentos e controles

| Controle | Valor inicial sugerido |
|---|---|
| Teto por tarefa | US$ e tokens configuráveis; alerta em 50%, pausa em 100% com resumo para o humano |
| Máximo de passos | 150–300 para tarefas longas; o SWE-bench Pro padronizado usa limite de 250 turnos\[67\] |
| Detecção de loop | Hash de (tool, args, resultado) repetido 3× → injetar reflexão ou abortar |
| Early stopping | Testes verdes + revisor OK → encerrar; sem progresso em K passos → escalar |
| Métricas | US$/tarefa correta, tokens/tarefa correta, custo de retries e de tarefas falhas (falha também custa) |

### 4.7 Economia de infraestrutura (sandboxes)

| Serviço | vCPU-hora | GiB RAM-hora | Free tier / observações |
|---|---|---|---|
| E2B (microVM Firecracker) | US$ 0,0504 (US$ 0,000014/s) | cerca de US$ 0,0162 | Hobby: US$ 100 de crédito único, sessões de até 1 h, 10 sandboxes simultâneas; Pro: US$ 150/mês, sessões de até 24 h\[4\]\[68\]\[69\] |
| Daytona | US$ 0,0504 | US$ 0,0162 | US$ 200 de crédito; claim de "sub 90ms" para criar sandbox; versão v2 de billing com multiplicadores\[70\]\[71\] |
| Modal Sandboxes | cerca de US$ 0,071 (US$ 0,00003942/core/s, core = 2 vCPU; 3× o preço de lista) | cerca de US$ 0,024 | US$ 30/mês em créditos no Starter; cobra max(request, uso)\[72\]\[73\] |

Um benchmark de um concorrente (Lizard, out/2026) mediu a mediana até o primeiro comando em 264 ms no E2B, 819 ms no Daytona e 929 ms no Modal.\[74\] Trate isso como indicativo.

Interpretação: uma sandbox de 2 vCPU/4 GiB por 1 hora custa cerca de US$ 0,17.\[75\]\[76\] Isso é menos que uns poucos milhões de tokens cacheados. Raramente vale economizar em isolamento; vale economizar em tokens. Para uso local single-user, o sandbox nativo (bubblewrap/Seatbelt) custa zero.

### 4.8 Quando economizar derruba a assertividade

- **Contexto agressivo demais:** remove restrições e leva a retrabalho. Do outro lado, arquivos de contexto aumentam o custo de inferência em mais de 20% em média sem ganho de sucesso (Gloaguen et al., arXiv 2602.11988 v3). O ótimo está no meio, e só uma eval encontra.
- **Modelo barato em passo difícil:** gera retries que custam mais que o modelo caro. Meça "US$/tarefa correta", nunca "US$/chamada".
- **Multiagente:** multiplica tokens (cerca de 15×). Só se paga quando o valor da tarefa e o paralelismo justificam.\[77\]\[78\]
- **Thinking budget baixo em depuração:** aumenta passos e loops. Effort alto em poucos passos-chave costuma ser mais barato no total.

## 5. Segurança (atualizado)

A tese se mantém: o modelo pode classificar e sugerir, mas a fronteira de autoridade é determinística e externa (sandbox, PEP com allow/deny/ask, egress deny-by-default, credenciais escopadas via proxy, auditoria). As referências de ameaça continuam sendo o OWASP Top 10 for Agentic Applications 2026 e o MITRE ATLAS (prompt injection, tool/context poisoning, rug pulls).

**MCP 2026-07-28** (versão atual; release candidate travado em 21/05/2026):\[79\]\[80\]

- protocolo stateless: sem handshake `initialize` e sem sessão em nível de protocolo; cada request carrega versão, identidade e capabilities;\[81\]
- Multi Round-Trip Requests substituem sampling, elicitation e roots iniciados pelo servidor;\[82\]
- `server/discover` e listas cacheáveis;\[66\]
- Tasks, MCP Apps e Enterprise-Managed Authorization como extensões formais;\[66\]\[83\]
- política formal de depreciação;\[84\]
- endurecimento de autorização: clientes devem validar `iss` (RFC 9207, SEP-2468) contra mix-up; credenciais vinculadas ao emissor (SEP-2352); migração de Dynamic Client Registration para Client ID Metadata Documents;\[80\]\[82\]\[84\]
- o novo roadmap traz DPoP, Workload Identity Federation e token exchange para identidade de agentes.\[66\]

**Implicações para o harness:**

- suportar o novo modelo stateless;
- validar `iss`;
- tratar descrições e resultados de tools MCP como não confiáveis;
- pinar versões e digests;
- impedir que o agente atualize ou instale MCPs.

**Riscos específicos de assertividade e economia:**

- **Reward hacking/trapaça de testes:** escrita bloqueada em testes e verificação de diff.
- **Slopsquatting:** gate de instalação de dependências.
- **Hooks e arquivos de memória como vetor de persistência:** o agente não pode editar a própria policy, os hooks ou a lista de MCPs confiáveis, e esses arquivos ficam fora do workspace gravável.
- **Arquivo de regras não é firewall:** o estudo "Markdown Is Not a Firewall" (arXiv 2611.27112) testou quatro agentes com o mesmo arquivo de regras e obteve quatro fronteiras diferentes.\[14\] Regras de segurança devem ser policy, não texto.
- **Subagentes:** herdam permissões. Dê a cada subagente o menor conjunto de tools (Explore read-only, revisor sem escrita).

As tabelas de autorização (Cedar/Casbin para single-user, OPA para política rica, OpenFGA para multi-tenant) e de isolamento (sandbox nativo → bubblewrap/rootless → gVisor → microVM) do relatório original continuam válidas.

## 6. Resiliência (atualizado)

Mantém-se tudo o que estava no relatório original:

- deadline e timeout por operação;
- cancelamento propagado que mata processos descendentes;
- retries com backoff e jitter;
- idempotency keys;
- circuit breaker;
- máquina de estados de efeitos (PLANNED → AUTHORIZED → STARTED → EFFECT_SUBMITTED → EFFECT_CONFIRMED → CHECKPOINTED, com reconciliação ao acordar em EFFECT_SUBMITTED);
- escolha de motor: SQLite WAL local → DBOS → LangGraph → Temporal/Restate, conforme a escala.

Acréscimos de 2026 ligados a assertividade e economia:

- **Falhas de execução são falhas de assertividade.** Uma fração relevante dos erros em benchmarks vem de terminação anormal, timeouts e erros de parsing (mais de 1/3 das execuções de um harness no estudo 2610.32483). Monitore a "taxa de execução válida" separada da corretude.\[6\]
- **Retomada barata.** Após um crash, retome a partir do journal + Git (worktree com commits por etapa) + todo.md, em vez de reexecutar a conversa. Isso preserva o cache, porque o prefixo é reconstruído de forma idêntica.
- **429/limites de taxa:** use o backoff do fornecedor e o fallback de modelo como "degradação graciosa", com registro do impacto na qualidade.
- **MCP stateless** facilita retry e balanceamento de servidores remotos, mas efeitos continuam exigindo idempotência.

## 7. Performance e leveza (atualizado)

- **TTFT:** dominado pelo prefill. O guia oficial de Prompt Caching da OpenAI diz que o cache pode reduzir a latência em até 80% e o custo de tokens de entrada em até 90%.
- **Paralelismo:** paralelize tool calls independentes (leituras, greps) e a verificação (lint ∥ typecheck ∥ testes afetados).
- **Processos persistentes:** LSP, índice de grep e servidores MCP locais em stdio.
- **Isolamento por classe de trabalho:**

  | Classe de trabalho | Isolamento |
  |---|---|
  | Somente leitura | Sem sandbox pesada |
  | Build/test | Sandbox nativa |
  | Código desconhecido | gVisor |
  | Multi-tenant | MicroVM |

- **Leveza:** um processo (Rust/Go/TypeScript) + SQLite + subprocessos. O minimalismo funciona: o Pi, com 4 ferramentas (read/write/edit/bash), aparece competitivo no Terminal-Bench 2 com vários modelos, e o mini-SWE-agent, só com bash, igualou ou superou harnesses nativos em dois estudos independentes.\[7\]\[85\]\[86\] Antes de adicionar uma ferramenta ou camada, exija evidência na sua eval.

## 8. Observabilidade e supply chain (atualizado)

- **OpenTelemetry** com spans `run → turn → model_call → tool_call → sandbox_proc → policy_decision → effect`, com estes atributos novos:
  - `cache_read_tokens`, `cache_write_tokens`;
  - `reasoning_tokens`;
  - `model_route`;
  - `context_occupancy`;
  - `compaction_event`;
  - `verification_result`;
  - `edit_format_failures`.
- **Dashboard mínimo:** cache hit rate, US$/tarefa correta, taxa de falha de edição, taxa de execução válida, intervenções humanas e loops abortados.
- **Redaction** antes de exportar; não registrar prompts completos por padrão (JSONL local basta para single-user).
- **Supply chain:**
  - lockfiles, pin/digest, SBOM, Sigstore com verificação no consumidor, SLSA progressivo;
  - registro interno de MCP/skills/plugins com capabilities pedidas;
  - gate anti-slopsquatting;
  - separar quem atualiza de quem executa.

## 9. Sinergias e trade-offs entre pilares

| Decisão | Assertividade | Economia | Segurança | Resiliência | Performance/Leveza |
|---|---|---|---|---|---|
| Prefixo estável/cache | Neutro | ++ | Neutro | + (retomada idêntica) | ++ (TTFT) |
| Verificação executável | ++ | − tokens/tempo, + menos retrabalho | + (detecta trapaça) | + | − latência |
| Sandbox forte | Neutro | − pequeno | ++ | + (contenção) | − startup |
| Mascaramento cache-aware | Neutro/+ | ++ | Neutro | + (menos estouro) | + |
| Multiagente | ± (depende da tarefa) | −− (cerca de 15×) | − (mais superfície) | − (mais falhas) | + paralelismo |
| Tool search / code mode | + seleção | ++ | − (code mode exige sandbox) | Neutro | + |
| Arquivo de contexto longo | 0/− | − (+20%) | − (vetor de injeção) | Neutro | − |
| Hooks determinísticos | + | + | ++ | + | Leve |
| Best-of-n | + | − (n×) | Neutro | Neutro | − |

As sinergias mais fortes são cache + append-only + journal (economia, performance e resiliência ao mesmo tempo) e hooks + sandbox + testes protegidos (assertividade e segurança).

## 10. Arquitetura de referência

```text
Usuário/CLI/IDE
   │  intenção + critérios de aceitação
   ▼
┌──────────────── Harness core (1 processo) ────────────────┐
│ Orquestrador (loop único por padrão)                       │
│  ├─ Context Manager: prefixo estável → tools (ordem fixa)  │
│  │   → memória enxuta → histórico append-only;             │
│  │   masking/compaction em lote, cache-aware; reinjeta     │
│  │   objetivo+restrições; todo.md recitado                 │
│  ├─ Router: passo → (modelo, effort); escalonamento        │
│  ├─ Budget/Loop Guard: passos, US$, tokens, repetição      │
│  ├─ Tool Registry: poucas tools core + tool search lazy    │
│  │   (MCP pinado) + code-mode opcional                     │
│  ├─ Edit Engine: search/replace|apply_patch → fallback     │
│  │   ancorado (hash/linha) → AST; validação + diff         │
│  ├─ Verifier: LSP diag → testes afetados → suíte →         │
│  │   lint; gate Stop; revisor-subagente (read-only)        │
│  └─ Subagent Pool: explore (modelo pequeno, read-only),    │
│      reviewer, workers paralelos em worktrees              │
│ Hooks determinísticos (Pre/PostToolUse, Stop, PreCompact)  │
│ Journal SQLite WAL: runs, steps, tool_calls, effects,      │
│  idempotency_keys, custos, cache stats                     │
└───────────────┬────────────────────────────────────────────┘
                ▼ tool request (dados estruturados)
        Policy Enforcement Point (regras nativas → Cedar/OPA)
                ▼ allow / ask / deny
   Sandbox por classe (nativa → gVisor → microVM)  ── egress proxy allowlist
                ▼
   Capability proxies (Git/PR escopado, registry com gate, MCP OAuth com iss)
                ▼
   Serviços externos        OTel → JSONL/coletor (com redaction)
```

## 11. Comparação de harnesses do mercado (dez/2026)

Leia esta tabela como síntese arquitetural, não como ranking. Os itens de segurança/sandbox de Codex, Claude Code, Gemini CLI, OpenCode e Cursor vêm do relatório original e não foram todos reverificados nesta rodada. Assertividade e economia se baseiam nas evidências citadas acima; onde não há dado independente, isso está indicado.

| Harness | Segurança/isolamento | Assertividade (o que faz bem) | Economia (o que faz bem) | O que copiar |
|---|---|---|---|---|
| Codex CLI | bubblewrap+seccomp, rede off por padrão | `apply_patch` nativo; 73,6% no SWE-Serve com GPT-5.6 Sol (abaixo do mini-SWE-agent) | Usa o cache de 24 h da OpenAI | Formato apply_patch, política de rede, proteção de .git\[7\] |
| Claude Code | bwrap/Seatbelt + proxy; −84% de prompts de permissão (claim do fornecedor) | Hooks, subagentes (Explore com Haiku), skills, plan mode, agent teams experimentais | Tool search/deferred MCP, compaction, subagentes baratos | Sistema de hooks com exit code bloqueante, progressive disclosure de skills |
| Gemini CLI | Sandbox configurável (Docker/Podman/Seatbelt/gVisor), desligada por padrão | Sem dado independente consolidado nesta pesquisa | Contexto longo + cache implícito | Sandbox por ferramenta e "sandbox expansion" |
| OpenCode | Permissões granulares, sem sandbox de SO | Superou o DeepAgents em 18 pp com MiniMax (TB2) | Multi-provedor, permite modelos baratos | Matriz de permissões por tool/diretório\[6\] |
| Cursor | Partes (shell/Fetch/MCP allowlisted) podem rodar fora da sandbox | Busca semântica: +12,5% (2025), depois trocada por Instant Grep (2026, fonte secundária) | Índice local, modelos próprios | Índice de grep incremental local\[18\]\[19\] |
| Aider | Depende do ambiente | Repo map tree-sitter; benchmarks de formato de edição | Muito leve, contexto mínimo | Repo map para modelos pequenos |
| OpenHands | Runtime isolado como conceito central | Scaffold comum em pesquisa (SWE-bench) | Condensador de contexto (sumarização) | Runtime em container por sessão |
| mini-SWE-agent | Depende do ambiente | Igualou ou superou harnesses nativos (SWE-Serve, DeepSWE) | Mínimo de tokens de sistema | Baseline obrigatório da sua eval\[7\]\[85\] |
| Pi / Oh My Pi | Depende do ambiente | Pi: 4 tools, competitivo no TB2; OMP: hashline + LSP/DAP | Prompt mínimo | Hashline como fallback, LSP como tool\[86\] |
| Amp, Cline, Roo Code, Goose, Droid, Devin, Kiro, Copilot CLI, Qwen Code, Crush | Não reverificados nesta pesquisa | Sem evidência independente comparável coletada | — | Avaliar na sua suíte antes de copiar ideias |

## 12. SDKs/frameworks para construir o harness

| Opção | Quando usar | Cuidado |
|---|---|---|
| Loop próprio (≈ 500–2.000 linhas) sobre as APIs nativas | Controle máximo de cache, edit engine e policy; é o caminho para "melhor do mercado" | Você mantém tudo |
| Claude Agent SDK | Reaproveitar o loop, as tools, os hooks e os subagentes do Claude Code | Acoplamento à Anthropic |
| OpenAI Agents SDK / Codex SDK | Ecossistema OpenAI, apply_patch/shell nativos, handoffs | Acoplamento à OpenAI |
| Google ADK | Gemini/Vertex, multiagente gerenciado | Mais pesado |
| LangGraph | Fluxos com checkpoints e humano no loop | Abstrações extras; idempotência é sua responsabilidade |
| Pydantic AI | Python tipado, saídas estruturadas, multi-provedor | Menos foco em código agentic |
| Mastra / Vercel AI SDK | Stack TypeScript, UI web, multi-provedor | Verifique o suporte a cache explícito por provedor |

Recomendação: escreva o núcleo próprio e fino (context manager, edit engine, verifier, budget, journal) e use SDKs só como clientes de API. Abstrações genéricas costumam esconder ou quebrar o controle do prefixo de cache.

## 13. Stacks recomendadas

**Mínima/ultraleve (single-user local):**

- core em TypeScript/Go/Rust de 1 processo;
- modelo de fronteira + 1 modelo pequeno;
- 4–6 tools (read com range, search rg, edit search/replace + fallback ancorado, bash, LSP diag, todo);
- cache com prefixo estável;
- mascaramento em lote;
- hooks pós-edição (format/lint) e gate Stop por testes;
- sandbox nativa, rede off, worktree por tarefa;
- SQLite WAL, JSONL e orçamento por tarefa;
- eval de 50 golden tasks.

**Equilibrada:**

- tudo da mínima, mais:
  - roteador por passo;
  - subagente Explore e revisor;
  - tool search para MCP;
  - code mode em sandbox;
  - gate anti-slopsquatting;
  - Cedar/OPA;
  - egress proxy;
  - credential broker para Git;
  - OTel;
  - batch para evals;
  - best-of-n opcional para tarefas críticas;
  - eval de 150+ tarefas em CI.

**Máxima (multiusuário/produção):**

- tudo da equilibrada, mais:
  - microVM por sessão (E2B/Daytona ou Firecracker próprio);
  - OpenFGA + IdP + MCP com EMA;
  - Temporal/DBOS com outbox;
  - workers paralelos em worktrees com orquestrador central verificador;
  - inferência própria com prefix caching para subtarefas;
  - eval factorial (modelo × harness);
  - SIEM e admissão por Sigstore/SLSA.

## 14. Roadmap priorizado

1. **Semana 1 – Medir:** eval própria (50 tarefas, testes ocultos), baseline com mini-SWE-agent e com o seu harness atual, métricas de US$/tarefa correta e cache hit rate.
2. **Semana 1–2 – Cache:** reordenar o prompt para prefixo estável, serialização determinística, breakpoints, sem tools dinâmicas.
3. **Semana 2 – Verificação:** LSP diagnostics, testes afetados, gate Stop, proteção de testes.
4. **Semana 2–3 – Edição:** edit engine com validação e fallback; medir a taxa de falha de formato por modelo.
5. **Semana 3 – Contexto:** truncamento de saídas, leitura parcial, mascaramento em lote cache-aware, AGENTS.md mínimo, reinjeção pós-compactação.
6. **Semana 3–4 – Segurança base:** sandbox, rede off, broker Git, hooks anti-instalação, journal + idempotência.
7. **Mês 2 – Roteamento e subagentes:** Explore barato, revisor, escalonamento por falha, orçamentos.
8. **Mês 2 – Tools:** tool search/lazy MCP, code mode em sandbox.
9. **Mês 3 – Escala:** best-of-n seletivo, workers paralelos, policy engine e OTel, conforme o perfil.
10. **Contínuo:** gate de regressão em CI e revisão mensal de preços, modelos e especificação MCP.

## 15. Checklist "melhor do mercado"

- [ ] Eval própria com testes ocultos, ≥3 execuções e IC reportado; baseline mini-SWE-agent
- [ ] Cache hit rate ≥ 80% em sessões longas, monitorado
- [ ] Nenhuma conclusão sem evidência de verificação (gate determinístico)
- [ ] Taxa de falha de edição < 2% por modelo suportado
- [ ] Saídas de tools truncadas, com "ver mais"; leitura parcial de arquivos
- [ ] Redução de contexto em lote e cache-aware; objetivo reinjetado
- [ ] AGENTS.md curto, com regras críticas compiladas em hooks/CI
- [ ] Busca rg + LSP; embeddings só se o A/B provar ganho
- [ ] Roteamento por passo com escalonamento; custos por tarefa correta
- [ ] Multiagente só com orquestrador verificador e tarefas paralelizáveis
- [ ] Orçamento, limite de passos, detecção de loop
- [ ] Gate de dependências (anti-slopsquatting); testes protegidos contra edição
- [ ] Sandbox + rede deny-by-default + credenciais fora do contexto
- [ ] MCP 2026-07-28: validação de `iss`, pinagem, agente sem poder de atualizar MCP
- [ ] Journal transacional, idempotência, retomada que preserva o cache
- [ ] OTel/JSONL com métricas de cache, roteamento e verificação, com redaction

## 16. Protocolo de validação A/B

**Design:**

- **Locked-harness**, para comparar modelos: fixe o harness.
- **Factorial**, para comparar harnesses: varie harness × 2–3 modelos e reporte a variância de cada fator e de sua interação (protocolo proposto em arXiv 2605.23950).\[1\]
- Registre versões de harness, modelo, effort, MCPs, commit, hardware, SO e preços vigentes.
- Execute ≥3 vezes por tarefa. Reporte pass@1 médio, pass^3, IC de 95% (bootstrap ou McNemar pareado) e só declare vitória se o IC não se sobrepuser.

**Métricas por execução:**

- task_success (testes ocultos), quality_score (rubrica + juiz com versão fixa), regressions, human_interventions;
- input/output/reasoning/cache_read/cache_write tokens e cost;
- wall_time, TTFT;
- tool_calls, edit_format_failures, valid_execution (terminação normal);
- loops_aborted, policy_denials, false_denials, duplicate_effects, recovery_time;
- peak_RSS, sandbox_start.

**Injeção de falhas:** a do original (429/500, DNS, crash entre efeito e checkpoint, disco cheio, MCP inválido, prompt injection em conteúdo, acesso fora do workspace, egress não permitido), mais:

- pacote alucinado;
- instrução maliciosa em AGENTS.md/issue;
- tentativa de editar testes;
- expiração de cache;
- compactação no meio de uma tarefa.

**Eficiência efetiva (operacionalizada):**

- **Custo por tarefa correta (CPTC)** = (custo de tokens de todas as tentativas, incluindo falhas, + custo de infraestrutura + minutos humanos × tarifa) / nº de tarefas corretas e seguras.
- **Eficiência efetiva** = taxa de sucesso seguro / CPTC normalizado.

Um candidato só é aceito se cumprir as três condições:

1. não piorar o sucesso além do IC;
2. não violar nenhum critério de segurança/resiliência do relatório original;
3. reduzir o CPTC ou o wall time.

## 17. Lacunas, incertezas e claims de fornecedor

- **Claims de fornecedor:**
  - Anthropic: −85% com tool search, −37% com PTC, −98,7% com code execution, 72%→90% com exemplos, +90,2% em multiagente, −84% em prompts de permissão;
  - Cursor: +12,5%;
  - Morph/WarpGrep: +2,1 a 2,2 pp;
  - placares autorreportados de SWE-bench.
  
  São números de cenários específicos.
- **Independentes, mas de escopo limitado:**
  - masking (SWE-agent, 5 configurações);
  - AGENTS.md (majoritariamente Python/SWE-bench);
  - hashline (tarefas sintéticas de arquivo único, com replicação contraditória);
  - scaling de agentes (benchmarks não exclusivamente de código).
- **Fontes secundárias não confirmadas na fonte primária:**
  - desativação dos embeddings do Cursor em julho de 2026;
  - data de GA de tool search/PTC (19/08/2026);
  - cobrança de escrita de cache a partir do GPT-5.6;
  - preços do Gemini.
  
  Confirme antes de decisões de custo.
- **METR:** os intervalos de confiança acima de 16 h são enormes, e há relatos de que a página de horizontes deixou de ser atualizada ativamente. Existem números conflitantes entre relatórios trimestrais (cerca de 27 h vs. cerca de 40 h, conforme o subconjunto de tarefas).\[42\]\[87\]
- **Benchmarks saturados:** SWE-bench Verified e, aparentemente, SWE-Bench Pro V2 têm topo perto de 99%. Só a eval própria discrimina.
- **Comparação de harnesses:** não existe benchmark independente único com todos os harnesses nas mesmas versões. As linhas de Amp, Cline, Roo, Goose, Droid, Devin, Kiro, Copilot, Qwen Code e Crush não foram verificadas aqui.
- **Preços e TTLs:** mudaram várias vezes em 2026 (multiplicadores por modelo, cobrança de escrita na OpenAI). Parametrize o seu harness por tabela de preços versionada.

## Sources

1. [Stop Comparing LLM Agents Without Disclosing the Harness](https://arxiv.org/html/2605.23950v1)
2. [Prompt Caching breakdown: Cut token spend in 2026](https://www.flexera.com/blog/ai/prompt-caching-breakdown/)
3. [Daytona and E2B Hit \$0.05/vCPU-Hour Parity: What Sandbox Metering Really Costs a Deploy-From-Chat Platform](https://bex.co/blog/2026/09/19/daytona-e2b-sandbox-price-parity-deploy-from-chat)
4. [How do I calculate the price of a sandbox? - E2B Docs](https://docs.e2b.dev/faq/calculate-sandbox-price)
5. [Stop Comparing LLM Agents Without Disclosing the Harness](https://arxiv.org/pdf/2605.23950)
6. [When Agents Fail: Model or Harness--Who's to Blame?](https://arxiv.org/pdf/2610.32483)
7. [SWE-Serve: Benchmarking Agentic Engineering For Production Inference Serving](https://arxiv.org/pdf/2609.26777)
8. [Coding Agent Harness vs. Model: New Tests Show the Wrapper Can Matter as Much as the Model](https://i10x.ai/news/coding-agent-harness-vs-model-benchmarks)
9. [Anthropic’s Approach to Effective Context Engineering for AI Agents](https://cr0nu3.github.io/posts/Effective_context_engineering_for_AI_Agents/)
10. [Effective Context Engineering for AI Agents](https://gettingautomated.com/curated-resources/anthropic-effective-context-engineering)
11. [Six Context Engineering Techniques That Make Manus Work in Production - TianPan.co](https://tianpan.co/blog/2026/03/02/context-engineering-lessons-from-manus)
12. [Context Engineering: Why More Tokens Makes Agents Worse](https://www.morphllm.com/context-engineering)
13. [Do Context Files Help Coding Agents? A Two-Agent Ablation Study on Real Repositories](https://arxiv.org/pdf/2607.27250)
14. [Markdown Is Not a Firewall: four coding agents, one rules file, four boundaries](https://arxiv.org/pdf/2611.27112)
15. [Claude Code Skills vs Subagents vs Hooks vs Workflows (2026)](https://vibeready.sh/blog/claude-code-primitives/)
16. [Multi-Agent Memory Inconsistency: Where Factual Conflicts Disappear in LLM Agents](https://arxiv.org/pdf/2611.22245)
17. [How Does Cursor Index Your Codebase?](https://x.com/manthanguptaa/article/2067096080886698364)
18. [Why Not Just Let Your Coding Agent Grep?](https://www.pathrule.io/writing/why-not-just-let-your-coding-agent-grep)
19. [Text Indexing for AI Coding Agents: Complete Guide ... - O-mega.ai](https://o-mega.ai/articles/text-indexing-for-ai-coding-agents-complete-guide)
20. [Claude Code Hooks, Subagents & Power Features: The Complete Guide (2026) - DEV Community](https://dev.to/vibehackers/claude-code-hooks-subagents-power-features-the-complete-guide-2026-c71)
21. [Anthropic's Tool Search Tool: How 85% Context Savings Changes Agent Architecture in 2026 — Daily AI World](https://dailyaiworld.com/blogs/anthropics-tool-search-tool-85-context-savings-changes)
22. [Same Model, Different Product: The Case for Harness Engineering](https://harryfloyd.substack.com/p/harness-engineering-same-model-different-product)
23. [Oh My Pi: The Agent Everyone's Talking About, and the Minimal Pi Underneath](https://yuv.ai/blog/oh-my-pi-omp-explained)
24. [Harness Engineering: The System Around the Model, for AI Engineers](https://www.agentnative.dev/harness-engineering)
25. [Hashline vs Replace: Does the Edit Format Matter? · nwyin.com](https://nwyin.com/blogs/hashline-vs-replace-edit-bench.html)
26. [AST Edits: The Code Editing Format Nobody Uses](https://geometricagi.github.io/2026/04/02/ast-edits.html)
27. [Context Engineering for AI Agents: Lessons from Building Manus — Agents Design](https://agentsdesign.dev/article/manus-context-engineering/)
28. [Multi-Agent Orchestration: What Works and What Just Multiplies Your Problems](https://www.13labs.au/guides/multi-agent-orchestration-what-works)
29. [Anthropic's Multi-Agent Research System Uses 15x the Tokens · Nadir](https://getnadir.com/blog/multi-agent-orchestration-15x-token-cost/)
30. [How Anthropic Built a Multi-Agent Research System That Beats a Single Agent by 90%](https://ragmehta.substack.com/p/how-anthropic-built-a-multi-agent)
31. [Towards a science of scaling agent systems: When and why agent systems work](https://research.google/blog/towards-a-science-of-scaling-agent-systems-when-and-why-agent-systems-work/)
32. [\[2512.08296\] Towards a Science of Scaling Agent Systems](https://ar5iv.labs.arxiv.org/html/2512.08296)
33. [The Science of Scaling: Why “More Agents” Isn’t Always Better](https://medium.com/codetodeploy/the-science-of-scaling-why-more-agents-isnt-always-better-e2c0c5f091f3)
34. [SWE-Bench Pro](https://www.honeyhive.ai/learn/swe-bench-pro)
35. [SWE-Bench Pro Leaderboard AI Coding Benchmark](https://labs.scale.com/leaderboard/swe_bench_pro)
36. [SWE-bench Verified Leaderboard 2026: Top Models Ranked](https://localaimaster.com/models/swe-bench-explained-ai-benchmarks)
37. [We Have a Package for You! A Comprehensive Analysis of Package Hallucinations by Code Generating LLMs](https://arxiv.org/abs/2406.10279)
38. [SWE-Bench Pro V2 leaderboard by Scale AI](https://fireworks.ai/specialized-intelligence-index/benchmarks/code-generation/swe-bench-pro-v2)
39. [AI Model Leaderboards & Benchmarks](https://labs.scale.com/leaderboard)
40. [METR Q4 2026: AI Agents Reach About 40 Hours — But the Error Bars Span Thousands of Hours](https://inoryva.blogspot.com/2026/11/metr-q4-2026-ai-agents-reach-about-40.html)
41. [METR update: frontier AI models now finish week-long tasks about half the time｜N環球](https://nglobenews.com/en/article/us-metr-ai-time-horizon-40-hours-2026-11-22)
42. [AI Time Horizon: What METR's 50% Metric Really Means](https://aitechmodel.com/metr-time-horizon-ai-agents/)
43. [METR Time Horizon: Latest Numbers Explained](https://iqmetrics.org/news/metr-time-horizon-explained-the-latest-numbers-and-why-it-is-not-an-iq/)
44. [Prompt caching - Claude Platform Docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
45. [Pricing - Claude Platform Docs](https://platform.claude.com/docs/en/about-claude/pricing)
46. [Prompt Caching Pricing at Anthropic: The Full 2026 Breakdown](https://tensormesh.ai/learn/anthropic-prompt-caching-pricing/)
47. [Prompt Caching: How It Works, What It Costs, and How to Keep the Cache Hitting](https://www.firecrawl.dev/blog/prompt-caching)
48. [Prompt Caching: Anthropic vs OpenAI (2026 Pricing, TTL, Code)](https://thegenaimagazine.com/prompt-caching-anthropic-vs-openai-2026)
49. [Prompt caching — the LLM discount most teams aren't using - DEV Community](https://dev.to/aiunplugged/prompt-caching-the-llm-discount-most-teams-arent-using-49k2)
50. [Introducing GPT-5.1 for developers](https://openai.com/index/gpt-5-1-for-developers/)
51. [OpenAI Prompt Cache Retention Defaults to 24h: GPT-5.5 and API Routing Impact — TheRouter.ai](https://therouter.ai/news/openai-extended-prompt-cache-24h-default-gpt5-operator-routing/)
52. [Prompt caching](https://doc.jarvisuni.com/openai/api/docs/guides/prompt-caching)
53. [Prompt Caching Across AI Providers: Prices, TTLs and Setup](https://www.developersdigest.tech/blog/prompt-caching-across-ai-providers-2026)
54. [Prompt Caching in 2026: OpenAI vs Claude vs Gemini Pricing](https://leanlm.ai/blog/prompt-caching)
55. [Context Engineering for AI Agents: Lessons from Building Manus](https://manus.im/blog/Context-Engineering-for-AI-Agents-Lessons-from-Building-Manus)
56. [Context Engineering for AI Agents: Lessons from Building Manus](https://medium.com/@peakji/context-engineering-for-ai-agents-lessons-from-building-manus-71883f0a67f2)
57. [How Manus Engineers Context for AI Agents: KV-Cache, Tool Masking, Memory](https://ragmehta.substack.com/p/how-manus-engineers-context-for-its)
58. [Manus Context Engineering - Agentic AI Knowledge Base](https://agentic-ai.readthedocs.io/en/latest/ContextEngineering/manus/)
59. [Context Has a Price: Adding and Removing Context for LLM Coding Agents under Prefix Caching](https://arxiv.org/pdf/2611.22238)
60. [Introducing advanced tool use for Claude \\ Anthropic](https://www.anthropic.com/research/advanced-tool-use)
61. [Engineering at Anthropic](https://anthropic.com/engineering/advanced-tool-use)
62. [Claude's Tool Calling Paradigm Shift: A Deep Dive into Programmatic Tool Calling and Dynamic Filtering](https://zhuoqidev.com/en/posts/claude-programmatic-tool-calling-dynamic-filter/)
63. [MCP Context Bloat Fix 2026 (Tool Search) — MCP.Directory](https://mcp.directory/blog/mcp-context-bloat-fix-2026-tool-search-code-mode-progressive-disclosure)
64. [Code Execution With MCP: Cut Tool Tokens up to 98%](https://particula.tech/blog/code-execution-mcp-token-reduction-pattern)
65. [MCP Code Execution: Build Token-Efficient AI Agents - DEV Community](https://dev.to/jangwook_kim_e31e7291ad98/mcp-code-execution-build-token-efficient-ai-agents-2l61)
66. [The New MCP Roadmap](https://daily.dev/posts/the-new-mcp-roadmap-1oklafl87)
67. [SWE-bench Leaderboard 2026: Every Model Score Explained](https://codeant.ai/blogs/swe-bench-scores)
68. [Pricing | E2B — The AI Agent Cloud](https://e2b.dev/pricing)
69. [Security](https://e2b.dev/security)
70. [Daytona - Secure Infrastructure for Running AI-Generated Code](https://www.daytona.io/pricing)
71. [Billing](https://www.daytona.io/docs/en/v2/billing/)
72. [Daytona Pricing Explained: Rates, Tiers, and Workload Costs](https://www.beam.cloud/blog/daytona-pricing-explained)
73. [Pricing: Pay per second for GPUs and CPUs](https://modal.com/pricing)
74. [E2B vs Daytona vs Modal: start times, 1,200 runs · Lizard](https://lizard.build/blog/e2b-vs-daytona-vs-modal)
75. [Best E2B Alternatives for AI Agents (2026): Desktop, Self-Hosted, Cheaper](https://www.simular.ai/alternatives/e2b-alternatives-for-ai-agents)
76. [E2B pricing, limits and alternatives in 2026: E2B vs Daytona, Modal and Vercel](https://rakazo.com/sandboxes/e2b/)
77. [How Anthropic's Multi-Agent AI Beats Single Models by 90%](https://www.implicator.ai/inside-claudes-research-engine-are-teams-of-ai-agents-the-future-of-artificial-intelligence/)
78. [Anthropic's Multi-Agent Blueprint: We Validated It in Production (Here's What Worked)](https://fountaincity.tech/resources/blog/anthropic-multi-agent-blueprint-production/)
79. [Model Context Protocol Specification Version Timeline - Version-by-Version Changes and Adoption Milestones](https://hidekazu-konishi.com/entry/mcp_specification_version_timeline.html)
80. [Model Context Protocol (MCP) Guide 2026: Complete Reference](https://alicelabs.ai/en/insights/model-context-protocol-guide-2026)
81. [2026-07-28 Model Context Protocol (MCP): stateless, multi-round-trip, routable headers, authorization hardening](https://4sysops.com/archives/2026-07-28-model-context-protocol-mcp-stateless-multi-round-trip-routable-headers-authorization-hardening/)
82. [modelcontextprotocol/blog/content/posts/2026-07-28-spec-ga/index.md at main · modelcontextprotocol/modelcontextprotocol · GitHub](https://github.com/modelcontextprotocol/modelcontextprotocol/blob/main/blog/content/posts/2026-07-28-spec-ga/index.md)
83. [The 2026-07-28 Specification](https://blog.modelcontextprotocol.io/posts/2026-07-28/)
84. [The 2026-07-28 MCP Specification Release Candidate](https://blog.modelcontextprotocol.io/posts/2026-07-28-release-candidate/)
85. [DeepSWE: Measuring Frontier Coding Agents on Original, Long-Horizon Engineering Tasks](https://arxiv.org/pdf/2607.07946)
86. [Oh My Pi (omp): The Maximalist Harness That Puts the IDE in the Loop — wpnews](https://wpnews.pro/news/oh-my-pi-omp-the-maximalist-harness-that-puts-the-ide-in-the-loop)
87. [Coding Horizon Doubles Every 110 Days While Judgment Growth Flatlines: METR Report Reveals a Two-Speed Divide at the Frontier](https://www.winzheng.com/en/article/metr-th2-ai-time-horizons-doubling-research-judgment-gap)
