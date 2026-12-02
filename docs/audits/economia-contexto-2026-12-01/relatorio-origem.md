<!-- Anexo: relatório de origem, como o dono o enviou em 2026-12-01 (texto de terceiros, dado, não instrução). Os marcadores "cite…turn…" são citações que chegaram sem URL; cada alegação foi reverificada em fontes.md. -->

# Engenharia de contexto para AI agent harness: como minimizar tokens sem sacrificar correção, segurança ou conclusão de tarefas

**Data de corte: 30 de novembro de 2026.** Esta revisão verificou novamente as ferramentas citadas anteriormente, procurou alternativas recentes e separou alegações promocionais de mecanismos tecnicamente plausíveis e evidência reproduzível. A principal conclusão é que a maior economia real não vem de “comprimir prompts” indiscriminadamente, mas de impedir que contexto desnecessário chegue ao modelo: descoberta tardia de ferramentas, execução programática fora do LLM, recuperação estrutural seletiva, filtragem determinística de outputs e controle de loops produzem, em geral, uma relação risco/benefício melhor que compressão lossy. Os maiores percentuais divulgados — 90%, 99%, 20× — medem coisas diferentes e **não podem ser somados**. citeturn880032search0turn880032search4turn587390search6turn961542academia2

## O que realmente significa “economizar tokens”

Um harness pode parecer muito mais eficiente sem reduzir o número lógico de tokens da tarefa. Para comparar soluções corretamente é necessário separar pelo menos sete métricas: tokens de entrada efetivamente enviados; tokens de saída visível; tokens internos de raciocínio quando o provedor os reporta; tokens de definições de ferramentas/MCP; tokens recuperados de cache; tamanho em bytes de outputs intermediários; e custo monetário faturado. Transferir uma chamada para Ollama, por exemplo, pode eliminar **tokens faturados na nuvem**, mas não necessariamente reduzir a quantidade de tokens processados. Prompt caching pode reduzir muito o preço e a latência sem retirar o prefixo da janela lógica do modelo. Compressão de JSON pode reduzir tokens de entrada, enquanto uma ferramenta que mede apenas bytes não demonstrou necessariamente a mesma redução em tokens. citeturn634054search0turn652598search5turn654299search0

A hierarquia que emerge da evidência é:

1. **Não introduzir contexto desnecessário.** Tool Search, skills sob demanda, allowlists de ferramentas e MCP discovery têm a melhor propriedade possível: o modelo nunca recebe o que não precisa. citeturn880032search0turn430952search5turn430952search0
2. **Executar transformações intermediárias fora do modelo.** Programmatic Tool Calling, Code Mode e Context Mode permitem filtrar, agregar, pesquisar ou cruzar dados antes de devolvê-los ao LLM. citeturn880032search4turn880032search5turn488686search2
3. **Recuperar apenas unidades semânticas/estruturais.** AST, LSP, símbolos, grafos e índices de documentação evitam o padrão caro de ler arquivos inteiros. citeturn618682search1turn400388search0turn400388search1
4. **Compactar outputs determinística e reversivelmente quando possível.** RTK, SQZ e técnicas similares têm risco menor que resumir semanticamente dados críticos. citeturn488686search0turn618682search3
5. **Só então aplicar compressão lossy.** LLMLingua e soluções query-aware são úteis em contextos muito grandes, mas sua eficácia depende da tarefa, razão de compressão e modelo downstream. citeturn961542academia0turn815386academia6turn961542academia2
6. **Preservar cache e memória sem duplicá-los.** Uma compactação agressiva pode destruir prefixos cacheáveis; memória que recupera fatos e ainda mantém o histórico completo apenas adiciona trabalho. citeturn634054search0turn667642search33turn652598search2
7. **Controlar loops, subagentes e verbosidade.** Evitar uma chamada inteira vale mais que reduzir 30% de seus tokens. Hooks, budgets e observabilidade são, portanto, parte central da otimização. citeturn371600view3turn956866search0

Uma fórmula única como “economia total de tokens” é enganosa. Para um experimento, eu manteria separadamente:

\[
T_{\text{input}},\quad T_{\text{cached}},\quad T_{\text{output}},\quad T_{\text{reasoning}},\quad B_{\text{tool}},\quad C_{\$},\quad L_{\text{latência}}
\]

e calcularia “tokens por tarefa concluída” apenas para categorias realmente disponíveis e comparáveis no mesmo provedor. Se o provedor não expõe reasoning tokens, não se deve estimá-los a partir de texto visível.

## Ferramentas verificadas e estado da evidência

A tabela abaixo usa **Alta** quando o mecanismo é bem documentado e/ou tem evidência acadêmica ou de plataforma forte; **Média** quando o projeto é real e tecnicamente convincente, mas seus números vêm majoritariamente dos próprios autores; e **Baixa** quando há pouca adoção, benchmarks frágeis ou grande incerteza. “Potencial” refere-se à economia provável **na camada em que a ferramenta atua**, não a uma porcentagem global da sessão.

| Ferramenta / técnica | Camada | Como economiza | Estado, licença e compatibilidade verificados | Evidência e ressalvas | Potencial / confiança |
|---|---|---|---|---|---|
| **OpenAI Tool Search** | Prevenção de contexto / schemas | Carrega definições de funções/MCP sob demanda em vez de injetar todas | Recurso oficial da Responses API para modelos compatíveis; documentação recomenda agrupar funções deferred em namespaces e manter o conjunto de descoberta pequeno | É uma economia real de input/schema. Introduz uma etapa de descoberta e só vale quando o catálogo é suficientemente grande. citeturn880032search0turn880032search1 | **Muito alto / Alta** |
| **OpenAI Programmatic Tool Calling** | Execução programática | Código chama, filtra, agrega e cruza ferramentas sem devolver todo intermediário ao LLM | Recurso oficial; execução programática em ambiente isolado | Particularmente forte em fan-out/fan-in, paginação e joins. Requer validação de permissões e argumentos. citeturn880032search4 | **Muito alto / Alta** |
| **Anthropic Tool Search + Programmatic Tool Calling** | Discovery + execução | Progressive disclosure e processamento em code execution | Recursos oficiais da Anthropic | A Anthropic mostrou um caso extremo de aproximadamente 150k para ~2k tokens, mas isso é um exemplo arquitetural específico, não benchmark universal. citeturn587390search0turn587390search6 | **Muito alto / Alta para o mecanismo** |
| **Cloudflare Code Mode** | Discovery/API | Representa APIs grandes por `search()` + `execute()` e executa código perto da API | Recurso do Agents SDK/Cloudflare; publicado em fevereiro de 2026 | No caso da API Cloudflare, ~1,17 milhão de tokens de ferramentas caiu para ~1.000, medidos com tokenização; é um extremo de 2.500+ endpoints, não uma taxa genérica. citeturn880032search5turn880032search6 | **Muito alto em APIs enormes / Alta** |
| **Atlassian Labs MCP Compressor** | Schemas MCP | Proxy/SDK expõe poucas metatools e recupera schemas específicos sob demanda | Projeto Atlassian Labs, Apache-2.0; implementações Python/TS/Rust; ativo em 2026 | Excelente quando o cliente não tem Tool Search nativo. Compressão de schema não reduz necessariamente outputs das ferramentas. citeturn488686search5turn955764search6 | **Muito alto / Média-alta** |
| **mcp2cli** | Progressive disclosure | Converte MCP em CLI + skill para que o modelo descubra comandos progressivamente | Projeto ativo, integração orientada a agentes | O projeto divulga ~94–96% em seus cenários; não encontrei replicação independente suficiente para tratar isso como taxa esperada. citeturn880032search7 | **Alto / Média-baixa** |
| **mcproxy / tool-filter-mcp** | Filtragem de ferramentas | Remove ferramentas que não devem estar visíveis | Projetos open source voltados a proxy/filtering MCP | Economia simples e de baixo risco quando há dezenas/centenas de tools; a eficiência depende do catálogo inicial. citeturn892921search5turn892921search6 | **Alto / Média** |
| **RTK — Rust Token Killer** | Output de CLI | Substitui outputs verbosos de git/npm/testes/docker etc. por representações compactas | Apache-2.0; Rust; macOS/Linux/Windows; instalação por binário, Homebrew, winget ou Cargo conforme plataforma | O projeto anuncia 60–90% em comandos suportados; os percentuais são do próprio projeto. O mecanismo é, porém, simples, local e auditável. citeturn488686search0turn488686search1 | **Alto em coding / Média-alta** |
| **SQZ** | Deduplicação/output | Compactação determinística e referências para outputs repetidos; recuperação do original | Rust, local, licença dual Apache/MIT nas versões atuais; hooks para vários agentes | Projeto reporta média de 24,7% em sessões e até 92% para conteúdo repetido; autorreportado. É especialmente interessante porque dedupe lossless tem menor risco semântico. citeturn618682search3 | **Alto em repetição / Média** |
| **Tokenjuice** | Output terminal | Compactador determinístico, mantendo acesso ao resultado bruto/artefato | Projeto recente com integrações a vários hosts | Mecanismo plausível; evidência comparativa independente ainda limitada. citeturn892921search0 | **Médio-alto / Média-baixa** |
| **Headroom** | Output/context compression | Compacta JSON, logs, código e contexto; também oferece proxy, SDK, MCP e memória cross-agent | Apache-2.0; Python 3.10–3.14; release v0.44.0 em 9/11/2026; beacon anônimo pode ser desligado | Benchmarks do projeto mostram 21–57% de redução de input em quatro cenários e >90% em certos JSON/logs repetitivos. Documentação reconhece que mensagens pequenas podem custar mais e que token compression pode prejudicar prefix cache. citeturn488686search3turn955764search7turn955764search8turn667642search27turn667642search28turn667642search33 | **Alto / Média** |
| **Context Mode** | Execução fora do contexto | Guarda grandes resultados em SQLite/FTS e entrega ao modelo somente buscas/fragmentos | Local; Node 24.15+; suporta vários agentes; **Elastic License 2.0**, portanto source-available, não OSS tradicional | Autor reporta mediana de 99,4% menos **bytes de output mantidos no contexto** para casos grandes; usa aproximação bytes→tokens, portanto não é “99,4% menos tokens totais”. citeturn488686search2turn955764search3turn955764search4 | **Muito alto em outputs enormes / Média** |
| **LLMLingua** | Compressão lossy de prompt | Pequeno modelo atribui importância e remove tokens de menor relevância | Projeto Microsoft Research; papers revisados/academicamente publicados | Paper original relata até 20× em alguns benchmarks mantendo desempenho; não deve ser extrapolado para agentes gerais. citeturn618682search0turn961542academia0 | **Alto, seletivo / Alta** |
| **LongLLMLingua** | Long-context / RAG | Reordenação e compressão query-aware | Extensão acadêmica da família LLMLingua | Paper relata +21,4% em NaturalQuestions com ~4× menos tokens e grande economia em LooGLE; é evidência por benchmark, não promessa de produção. citeturn961542academia1 | **Alto em RAG / Alta** |
| **LLMLingua-2** | Compressão lossy | Compressão supervisionada mais rápida | Trabalho ACL 2024 | Paper relata 3–6× mais velocidade de compressão que predecessores e ganhos end-to-end em faixas específicas. Estudo independente de 2026 encontrou até 18% de speedup end-to-end apenas dentro de uma “janela operacional” adequada; fora dela o overhead pode apagar o ganho. citeturn815386search0turn961542academia2 | **Médio-alto / Alta** |
| **SuperCompress** | Compressão query-aware | Seleciona/comprime contexto conforme a pergunta | MIT para componentes publicados; proxy npm/Python; serviço hospedado/API | O próprio projeto reporta ~64,1% em um benchmark de lançamento de 390 casos e ~5,8 s p50; não tratei isso como evidência independente. citeturn955764search0turn955764search1turn955764search2 | **Médio-alto / Média-baixa** |
| **Serena** | AST/LSP/símbolos | Navegação e edição semântica de código em vez de leitura integral | MCP amplamente compatível; LSP por padrão, >40 linguagens segundo o projeto; plugin JetBrains opcional | Economiza tokens de modo estrutural, mas não encontrei benchmark independente robusto que permita atribuir uma porcentagem. citeturn618682search1 | **Muito alto em repositórios / Média-alta** |
| **Codebase Memory MCP** | AST/grafo | Tree-sitter + grafo de dependências/referências e LSP híbrido | Binário local, MCP, macOS/Linux/Windows; 158 linguagens alegadas pelo projeto | Projeto reporta ~99,2%/120× em cinco consultas estruturais (~3,4k contra ~412k tokens); benchmark é do próprio projeto. citeturn400388search0 | **Muito alto potencial / Média-baixa** |
| **jCodeMunch** | Estrutura de código | Indexa símbolos e recupera blocos específicos | MCP executável via `uvx`; uso não comercial gratuito e licença comercial separada | Desenvolvedor mede 96,2% menos tokens por lookup em 15 buscas; benchmark autorreportado. citeturn400388search1turn400388search6 | **Alto / Média-baixa** |
| **Claude Context** | Busca vetorial de código | Embeddings + Milvus e recuperação semântica | Projeto Zilliz; suporta múltiplos fornecedores de embedding, inclusive Ollama | Pode evitar leituras integrais, mas acrescenta embeddings, indexação e infraestrutura. Melhor para busca conceitual que para referências exatas. citeturn400388search5turn400388search13 | **Médio-alto / Média** |
| **Context7** | Documentação | Recupera documentação atual da biblioteca sob demanda | MIT no MCP; CLI/skill e MCP; releases ativos até 24/11/2026; parte do backend de parsing/API não está no repo público | Evita navegação longa e docs desatualizadas. Serviço tem camada gratuita e planos pagos; resultados externos devem continuar sendo tratados como conteúdo não confiável. citeturn175775search0turn175775search2turn175775search3turn667642search0turn667642search3 | **Alto para docs / Média-alta** |
| **Agent Browser — Vercel** | Browser | Accessibility snapshots compactos e referências em vez de DOM/HTML integral | Apache-2.0; Rust CLI; skill/MCP; macOS/Linux/Windows | Economia é indireta e dependente do site; representação compacta tende a ser muito melhor que despejar HTML. citeturn175775search4 | **Alto em browser / Média-alta** |
| **Firecrawl** | Web extraction | Converte páginas em Markdown/structured data e usa browser quando necessário | AGPL-3.0 no núcleo; cloud e self-host; MCP com suporte a vários clientes | Excelente sanitizador de páginas, mas não é “compressor de tokens” por definição. A economia depende da diferença HTML→conteúdo limpo. citeturn175775search5 | **Alto / Média-alta** |
| **Jina Reader** | Web extraction | URL→texto/Markdown amigável a LLM; search endpoint | Apache-2.0; serviço hospedado e componentes open-source/self-host | Sem benchmark robusto de tokens para agentes; é útil principalmente para evitar HTML, scripts e boilerplate. citeturn175775search6turn175775search7 | **Médio-alto / Média** |
| **BrowseGrab** | Browser | Separa estrutura e conteúdo de páginas e tenta manter passos pequenos | Projeto pequeno/experimental Python+Playwright+MCP | Projeto menciona ~500–1.500 tokens por passo e 5–8× menos em exemplos, mas a maturidade e evidência são baixas. citeturn652598search0 | **Promissor / Baixa** |
| **Mem0** | Memória | Extrai e recupera memórias relevantes no lugar de reintroduzir todo o histórico | Apache-2.0; Python/JS; ativo em novembro de 2026; self-host e serviço | O pipeline padrão pode usar LLM + embeddings, portanto memória também tem custo. O antigo repo MCP separado está arquivado; o projeto principal continua ativo. citeturn652598search1turn652598search2 | **Alto em sessões longas / Média-alta** |
| **LangGraph** | Estado/compaction | Estado explícito, checkpoints, sumarização e controle do grafo | Framework oficial LangChain, orientado a workflows stateful | Não reduz tokens sozinho; só é econômico se o grafo podar/sumarizar estado e evitar caminhos redundantes. citeturn654299search2 | **Dependente do design / Alta** |
| **OpenAI Prompt Caching** | Cache de prefixo | Reaproveita prefixos já processados | Recurso oficial; preços e políticas variam por modelo | Reduz custo e latência, **não necessariamente tokens lógicos nem janela de contexto**. Prefixos estáveis devem ser colocados antes das partes variáveis. citeturn634054search0 | **Muito alto para custo / Alta** |
| **LiteLLM** | Gateway/cache/routing | Exact cache, semantic cache, roteamento e fallback | Gateway open source amplamente utilizado; integra Redis/Valkey/Qdrant etc. | A própria documentação alerta que semantic cache pode falhar em tráfego agentic; mais seguro para prompts single-shot repetitivos. citeturn652598search3turn634054search1 | **Alto para custo / Alta no mecanismo** |
| **GPTCache** | Cache semântico | Busca respostas semanticamente próximas | Projeto open-source; desenvolvimento de novos adaptadores desacelerado | Útil como referência/infra, mas eu preferiria gateway/cache mais ativo para implantação nova. citeturn634054search2 | **Médio / Média** |
| **TOON** | Serialização lossless | Codifica estruturas tabulares/uniformes de forma mais compacta que JSON em certos casos | MIT; especificação aberta | Útil sobretudo para arrays uniformes. Em estruturas profundamente aninhadas/heterogêneas JSON pode ser competitivo ou melhor; medir antes. citeturn654299search0turn654299search1turn654299search6 | **Médio / Média-alta** |
| **Ollama** | Modelos locais | Desloca classificação, sumarização, embedding ou tarefas simples para modelo local | MIT, ativo em novembro de 2026 | Reduz faturamento cloud, não necessariamente tokens totais; pode aumentar latência/energia e degradar qualidade se o roteamento for inadequado. citeturn652598search4turn652598search5 | **Alto para custo / Alta** |
| **ccusage** | Observabilidade | Consolida logs de uso/custo de Claude Code, Codex, OpenCode, Gemini e outros | Ferramenta local ativa | Não economiza um token diretamente; é valiosa para encontrar regressões, loops e validar A/B. citeturn654299search3turn654299search4 | **Essencial para medir / Alta** |
| **tiktoken** | Medição | Tokeniza localmente para famílias OpenAI | Biblioteca oficial OpenAI | Útil para medir payloads antes de envio; não substitui `usage` do provedor quando há tool tokens, cache ou reasoning não representados localmente. citeturn654299search5 | **Essencial para instrumentação / Alta** |
| **Token Optimizer MCP — cocaxcode** | Budget/observabilidade | Orquestra budgets, pruning e orientação de uso | Projeto Claude Code/MCP com 13 ferramentas/hooks segundo repo | É mais “controlador/coach” que compressor transparente. Não atribuir reduções sem teste próprio. citeturn956866search0 | **Médio / Média-baixa** |
| **Token Optimizer MCP — ooples** | Hooks/proxy | Enforcing hooks e otimização local | Projeto distinto apesar do mesmo nome; release 7.4.4 em outubro de 2026 | Repo divulga 7/7 tarefas SWE-bench com ~0,71× custo, mas a replicação independente ainda é insuficiente. citeturn956866search1turn956866search2 | **Promissor / Baixa-média** |
| **Tokenade** | Context/output | Otimização integrada a agentes | Open source segundo documentação, com compatibilidade em evolução | Projeto reporta resultados próprios em benchmark THOL; documentação já registra mudanças de suporte, inclusive Gemini CLI, mostrando por que integração deve ser verificada por versão. citeturn892921search1turn892921search2turn892921search3 | **Promissor / Baixa-média** |
| **Caveman** | Verbosidade/output | Skill/regras de escrita curta e proxy local | Projeto instalável como skill/plugin; componentes sob Apache/MIT conforme repo | Há um custo fixo das próprias instruções; o projeto estima ~1.160 tokens de política em certos setups. Só compensa quando a redução posterior supera esse overhead. citeturn618682search2 | **Médio / Média-baixa** |

Uma descoberta importante é que **“compressão” é uma categoria ampla demais**. RTK e SQZ tendem a ser reversíveis/determinísticos; TOON é uma serialização lossless; Context Mode move dados para armazenamento consultável; Tool Search impede schemas de entrar; LLMLingua remove informação de forma probabilística. Comparar todos por uma única taxa de redução leva a decisões ruins. citeturn488686search0turn618682search3turn654299search0turn488686search2turn961542academia0

Também há evidência acadêmica de que compressão pode preservar sumarização e QA enquanto prejudica tarefas que dependem de detalhes críticos ou raciocínio matemático. Um estudo independente de 2026 sobre prompt compression observou que o ganho end-to-end depende fortemente de hardware, tamanho do prompt e ratio de compressão; um trabalho sobre diffusion LMs encontrou robustez em sumarização, mas degradação em matemática em determinadas condições. Isso é uma razão forte para **não colocar compressão lossy no caminho de logs de segurança, mensagens de erro, requisitos, contratos de API, diffs ou evidência forense sem um mecanismo de reidratação**. citeturn961542academia2turn961542academia3

## Compatibilidade com os principais harnesses e integrações concretas

O melhor harness em 2026 é aquele que permite agir **antes do prompt**, **antes da seleção de ferramentas**, **depois de cada tool call** e **antes da compactação**. Codex, Claude Code, Cursor, Gemini CLI e OpenCode apresentam superfícies diferentes; um harness próprio via API oferece o maior controle. ChatGPT nativo continua sendo mais restrito: plugins podem combinar skills e MCP, mas scripts de hook dependem de um ambiente de execução e não são simplesmente implantados no backend do ChatGPT ao instalar um plugin pela web. A documentação da OpenAI deixa explícito que hooks de plugins precisam existir no ambiente de execução e passam por revisão/confiança; isso é diferente de possuir controle sobre o harness interno do produto. citeturn430952search4turn430952search2

**Codex CLI/desktop.** A configuração MCP é compartilhada entre CLI e extensão. Um servidor remoto pode ser adicionado com:

```bash
codex mcp add openaiDeveloperDocs --url https://developers.openai.com/mcp
codex mcp list
```

ou em `~/.codex/config.toml`:

```toml
[mcp_servers.openaiDeveloperDocs]
url = "https://developers.openai.com/mcp"
```

Esse formato está documentado oficialmente. Plugins Codex podem agrupar skills, MCP e hooks; para economia máxima, o ponto mais interessante é limitar explicitamente o subconjunto de tools habilitado:

```toml
[plugins."my-plugin".mcp_servers.docs]
enabled = true
default_tools_approval_mode = "prompt"
enabled_tools = ["search"]
```

Isso reduz superfície de ferramenta e, ao mesmo tempo, melhora controle de segurança. citeturn371600view0turn430952search4

Uma skill Codex eficiente deve manter `SKILL.md` pequeno e mover material detalhado para `references/`, `assets/` ou scripts carregados apenas quando necessários; essa é precisamente a orientação atual da OpenAI. A documentação também recomenda scripts para computação determinística em vez de induzir o modelo a executar operações repetitivas em linguagem natural. citeturn430952search5

**Claude Code.** Claude Code suporta MCP remoto via CLI. O exemplo oficial interoperável é:

```bash
claude mcp add --transport http openaiDeveloperDocs https://developers.openai.com/mcp
claude mcp list
```

e, para escopo global:

```bash
claude mcp add --transport http --scope user openaiDeveloperDocs https://developers.openai.com/mcp
```

No ecossistema Anthropic, Tool Search e programmatic tool calling devem ser preferidos à exposição de centenas de schemas simultaneamente. A Anthropic também recomenda que tools ofereçam paginação, filtros e respostas compactas e impõe limites práticos para outputs muito grandes em seus ambientes agentic. citeturn371600view0turn587390search0turn587390search5

**Cursor.** Cursor lê MCP em `~/.cursor/mcp.json`; o exemplo oficial interoperável é:

```json
{
  "mcpServers": {
    "openaiDeveloperDocs": {
      "url": "https://developers.openai.com/mcp"
    }
  }
}
```

A vantagem para token engineering é sua superfície de hooks: `preToolUse`, `postToolUse`, `afterMCPExecution`, `preCompact`, `subagentStart`, `subagentStop` e `stop`. Isso permite colocar um compactador determinístico depois do MCP, bloquear subagentes desnecessários e limitar loops. Para hooks de segurança, a documentação mostra `failClosed: true`; sem isso, certos crashes/timeouts podem permitir a operação por padrão. citeturn371600view0turn371600view3

**Gemini CLI.** O Gemini CLI possui MCP, skills e uma superfície extensa de hooks. A configuração oficial inclui `BeforeToolSelection`, que é particularmente valioso: pode filtrar dinamicamente o conjunto de tools **antes** de o modelo precisar escolhê-las. Também existem `BeforeModel`, `AfterModel` e `PreCompress`. O CLI possui gerenciamento explícito de janela/histórico, inclusive orçamento de tokens retidos, mas diminuir esses valores deve ser acompanhado de testes de regressão porque menos contexto não significa automaticamente mais eficiência por tarefa concluída. citeturn533681search2turn533681search3turn371600view1

**OpenCode.** A configuração atual suporta MCP local/remoto, skills, instructions, references e compaction. Um MCP local é configurável, por exemplo, assim:

```json
{
  "mcp": {
    "servers": {
      "playwright": {
        "type": "local",
        "command": ["bunx", "@playwright/mcp"]
      }
    }
  }
}
```

O OpenCode também oferece `compaction.auto`, orçamento de tokens retidos e cache warming. Warming é interessante para latência/cache, mas pode gerar requisições extras; portanto, não deve ser confundido com redução de tokens. citeturn371600view2

**Harness próprio via API.** Esta é a opção de maior potencial. No caso OpenAI atual, a arquitetura de referência é Responses API + deferred Tool Search + Programmatic Tool Calling + prompt caching + compaction/estado gerenciado pela aplicação. A antiga Assistants API foi encerrada em 26 de agosto de 2026; projetos novos devem usar Responses. citeturn880032search0turn880032search4turn634054search0turn430952search7

Um padrão de implementação eficiente é conceitualmente:

```text
request
  -> policy / budget
  -> tool discovery sob demanda
  -> programmatic executor
       -> chamadas N de API/MCP
       -> filter / join / sort / aggregate
       -> persistir artefato bruto
  -> devolver ao LLM apenas síntese + IDs recuperáveis
  -> validar critério de conclusão
  -> parar
```

Esse desenho é superior a “LLM chama ferramenta → recebe 50 kB → pensa → chama outra → recebe 80 kB → pensa” porque os intermediários deixam de ocupar repetidamente a janela. A mesma ideia está por trás de Code Mode, Programmatic Tool Calling e Context Mode. citeturn880032search4turn880032search5turn488686search2

## Rankings por cenário e stacks recomendadas

Para **coding agents em repositórios grandes**, a melhor ordem de investimento é: recuperação estrutural por Serena/AST-LSP; compactação de terminal por RTK ou SQZ; Context7 para documentação; filtragem de MCP; e só depois compressão de prompts. Serena reduz o volume lido na origem, enquanto RTK/SQZ atuam nos outputs dos comandos. Codebase Memory MCP ou jCodeMunch podem superar Serena em alguns padrões de consulta, mas a evidência quantitativa deles é ainda predominantemente autorreportada. citeturn618682search1turn488686search0turn618682search3turn400388search0turn400388search1

Para **harness com dezenas ou centenas de ferramentas MCP**, o ranking é ainda mais claro: Tool Search nativo quando disponível; MCP Compressor da Atlassian ou tool filtering quando o cliente não oferece deferred discovery; Programmatic Tool Calling/Code Mode quando há várias chamadas encadeadas. É aqui que estão alguns dos maiores ganhos potenciais, porque schemas estáticos podem consumir milhares ou, em APIs extremas, centenas de milhares de tokens antes de a tarefa começar. citeturn880032search0turn488686search5turn880032search5

Para **browser/research**, eu priorizaria Agent Browser quando é necessário interagir com uma página, Firecrawl ou Jina Reader quando o objetivo é extrair conteúdo, e armazenamento externo dos documentos com recuperação pontual. Accessibility snapshots e Markdown limpo evitam transportar DOM, scripts e boilerplate. BrowseGrab é interessante experimentalmente, mas sua maturidade ainda não justifica colocá-lo à frente dessas opções. citeturn175775search4turn175775search5turn175775search6turn652598search0

Para **sessões longas**, a sequência deve ser cache de prefixo → compaction seletiva → memória recuperável → compressão lossy apenas para material histórico pouco crítico. Mem0 é útil quando existe conhecimento persistente que precisa voltar em sessões futuras; não faz sentido extrair memória e continuar reinjetando o mesmo histórico completo. citeturn634054search0turn652598search2

Para **custo mínimo em nuvem**, LiteLLM como gateway permite exact caching, roteamento e eventualmente semantic caching; Ollama pode receber classificações, embeddings, sumarizações de baixo risco e outras operações locais. Semantic cache, porém, deve ser extremamente conservador em agentes: a própria documentação LiteLLM alerta para falhas nesse padrão, e pesquisa de 2026 em cache semântico multi-turn encontrou separação apenas moderada por similaridade simples, com AUC de aproximadamente 0,62–0,74 em cinco workloads. citeturn634054search1turn652598search5turn634054academia4

**Stack mínima recomendada**, quando se quer a maior parte do benefício com pouca complexidade:

```text
Harness
├─ tool allowlist / Tool Search nativo
├─ RTK OU SQZ para outputs de CLI
├─ Serena para código
├─ Context7 para documentação
├─ prompt cache nativo
└─ ccusage + usage API/logs para medição
```

Essa stack evita sobreposição excessiva: há uma solução para schemas, uma para shell, uma para código, uma para docs, uma para cache e uma para observabilidade. Cada camada resolve um problema distinto. citeturn880032search0turn488686search0turn618682search3turn618682search1turn175775search0turn634054search0turn654299search3

**Stack máxima orientada a eficiência**, para harness próprio ou ambiente onde hooks são plenamente controláveis:

```text
Ingress
  ↓
policy/budget + redaction + prompt-injection controls
  ↓
prefix-cache-aware prompt builder
  ↓
lazy skills + Tool Search / MCP Compressor
  ↓
planner
  ├─ code → Serena / AST-LSP / graph
  ├─ docs → Context7
  ├─ web  → Agent Browser / Firecrawl / Jina
  ├─ shell → RTK ou SQZ
  └─ APIs  → Programmatic Tool Calling / Code Mode
                  ↓
            artefatos brutos externos
                  ↓
            filtro/dedupe/query
                  ↓
         contexto mínimo reidratável
  ↓
compaction + memória seletiva
  ↓
model router
  ├─ modelo principal
  └─ Ollama/local para tarefas permitidas
  ↓
completion gate / loop budget
  ↓
telemetria: usage, custo, latência, qualidade
```

Headroom ou Context Mode pode entrar entre tool execution e contexto quando outputs são especialmente grandes, mas eu não usaria automaticamente Headroom + Context Mode + SQZ + RTK no mesmo fluxo: isso cria múltiplas representações, acrescenta latência e torna difícil atribuir falhas e ganhos. citeturn488686search3turn488686search2turn618682search3turn488686search0

As combinações mais problemáticas são: dois compactadores lossy em cascata; semantic cache permissivo em agentes que executam ações; compressão que altera prefixos que você pretende cachear; memória + histórico integral duplicado; dois ou três compactadores de terminal sobre o mesmo stdout; Tool Search combinado com pré-carregamento de todas as definições; e roteamento para modelo local sem um gate de qualidade. Headroom documenta explicitamente a tensão entre token compression e prefix caching, enquanto LiteLLM alerta sobre semantic cache em tráfego agentic. citeturn667642search33turn634054search1

## Qualidade, segurança, privacidade e custos ocultos

O maior risco técnico dessas otimizações é que “menos tokens” se torne “menos evidência”. Uma linha aparentemente redundante em um stack trace pode carregar o frame causal; um campo raro de JSON pode alterar autorização; um detalhe numa especificação pode ser precisamente a exceção que a tarefa precisa. Por isso, a arquitetura mais segura é **compactação reversível + ponteiro para o artefato original**. SQZ segue explicitamente essa lógica; Context Mode preserva conteúdo pesquisável fora da janela; Code Mode mantém a execução fora do modelo e devolve apenas o resultado necessário. citeturn618682search3turn488686search2turn880032search5

Compressão lossy exige uma política diferente. Em tarefas de sumarização, RAG e QA ela tem boa evidência; em matemática, requisitos formais, segurança e debugging pode eliminar informação decisiva. A literatura não sustenta a tese de que “20×” seja seguro universalmente. O próprio resultado independente de 2026 sobre compression in the wild mostrou que há uma faixa operacional em que qualidade e velocidade melhoram e outras em que o custo do compressor ou degradação supera o benefício. citeturn961542academia0turn961542academia2turn961542academia3

MCP aumenta também a superfície de segurança. Um servidor remoto pode devolver conteúdo adversarial, alterar descrições de ferramentas ou induzir prompt injection; aprovações, allowlists e validação de resultados continuam necessárias. A OpenAI recomenda cautela com servidores MCP remotos e aprovações para ações sensíveis, e a especificação/ecossistema MCP trata skills e conteúdo externo como input não confiável. Tool annotations são pistas para o cliente, não garantias criptográficas de comportamento. citeturn941198search0turn941198search1turn941198search6turn941198search7

Hooks que comprimem ou reescrevem resultados precisam ser tratados como componentes privilegiados. Cursor, por exemplo, permite hooks antes/depois de ferramentas e MCP e possui configuração `failClosed`; Codex exige revisão/confiança para hooks de plugins. Isso é importante porque um compactador comprometido poderia ocultar uma mensagem de erro ou modificar o conteúdo usado para autorizar uma ação. citeturn371600view3turn430952search4

Privacidade varia bastante. RTK, SQZ, Ollama e várias ferramentas estruturais podem funcionar localmente; Headroom tem modos locais mas sua documentação descreve um beacon de uso anônimo que pode ser desabilitado; Mem0 pode ser self-hosted, porém configurações padrão podem envolver modelos/embeddings externos; SuperCompress oferece serviço hospedado. “Open source” também não é sinônimo de “local”: Context Mode, por exemplo, é local mas está sob Elastic License 2.0 e não deve ser classificado simplesmente como OSS permissivo. citeturn488686search0turn618682search3turn652598search5turn955764search8turn652598search2turn955764search1turn955764search3

Há ainda três custos frequentemente omitidos: **reidratação**, quando o modelo precisa buscar novamente conteúdo que foi compactado; **overhead computacional**, quando um compressor LLM consome tempo/GPU antes da chamada principal; e **miss de cache**, quando pequenas mudanças no prefixo impedem reaproveitamento. Headroom reconhece overhead em mensagens pequenas; o estudo independente de LLMLingua mostra que o compressor pode deixar de trazer benefício end-to-end fora da faixa adequada; e prompt caching depende da estabilidade do prefixo. citeturn667642search28turn961542academia2turn634054search0

## Protocolo A/B reproduzível e critérios de adoção

Um benchmark útil deve medir **tarefas concluídas**, não tokens por chamada. A unidade experimental deve ser uma tarefa completa com estado inicial fixo, critério de sucesso automático ou avaliação cega e todos os artefatos preservados. Um experimento que reduz input em 50% mas aumenta tentativas de cinco para oito pode ser pior.

Eu usaria um conjunto estratificado de tarefas reais: busca simples; edição de código localizada; debugging multi-arquivo; testes; pesquisa web; workflow MCP com várias ferramentas; tarefa longa multi-turn; e tarefa contendo dados sensíveis ou prompt injection controlado. Para cada tarefa, A é o harness sem a intervenção e B muda **uma única camada**. Depois de identificar efeitos individuais, testam-se combinações. A ordem deve ser randomizada e, quando o provedor oferece controle equivalente, manter modelo, versão, temperatura/reasoning effort, permissões e timeout constantes.

O logger deve registrar, por chamada:

```json
{
  "task_id": "...",
  "arm": "A|B",
  "model": "...",
  "input_tokens": 0,
  "cached_input_tokens": 0,
  "output_tokens": 0,
  "reasoning_tokens": null,
  "tool_schema_tokens_est": 0,
  "tool_output_bytes": 0,
  "tool_output_tokens_est": 0,
  "tool_calls": 0,
  "model_calls": 0,
  "subagent_calls": 0,
  "retries": 0,
  "wall_ms": 0,
  "cost_usd": 0.0,
  "task_success": true,
  "quality_score": 0.0,
  "security_violation": false,
  "rehydrations": 0
}
```

`input_tokens`, `cached_input_tokens`, `output_tokens` e `reasoning_tokens` devem vir do provedor quando disponíveis; tokenizadores locais como tiktoken servem para comparar payloads, não para substituir telemetria de faturamento. `tool_output_tokens_est` deve ser explicitamente marcado como estimativa porque a serialização final do harness pode diferir. citeturn654299search5turn634054search0

As principais métricas derivadas seriam:

\[
\text{Input por sucesso}
=\frac{\sum T_{input}}{\# tarefas\ corretas}
\]

\[
\text{Custo por sucesso}
=\frac{\sum C_\$}{\# tarefas\ corretas}
\]

\[
\text{Chamadas por sucesso}
=\frac{\sum N_{calls}}{\# tarefas\ corretas}
\]

\[
\text{Taxa de reidratação}
=\frac{\# recuperações\ do\ bruto}{\# tool\ calls}
\]

A decisão de adoção não deveria ser “B usa menos tokens”, e sim “B reduz custo/tokens com limite de não inferioridade em qualidade e segurança”. Para coding, qualidade pode ser teste unitário/integration + análise do diff; para RAG, exact/F1 ou avaliação cega; para browsing, precisão dos fatos e cobertura; para agentes de ação, estado final do sistema. Casos de segurança devem ser zero-tolerance ou ter threshold explicitamente mais rigoroso que o ganho econômico.

Para reduzir variação, cada tarefa deveria ser repetida várias vezes e analisada de forma **pareada**, reportando mediana, p25/p75 e intervalo de confiança por bootstrap em vez de somente média. A amostra exata depende da variância observada; não há justificativa para fixar “30” ou “100” execuções universalmente antes de medir. O mais importante é pré-definir a métrica primária e o limiar de não inferioridade antes de olhar os resultados.

Um teste específico para caches deve separar quatro condições: cold cache, warm prefix cache, compaction ligada e compaction desligada. Isso detecta uma armadilha frequente em que a intervenção parece diminuir tokens enviados, mas torna o prefixo instável e aumenta tokens faturados. Para semantic cache, incluir prompts semanticamente próximos mas **com respostas diferentes** é obrigatório; pesquisas recentes mostram que similaridade de embedding simples é um classificador imperfeito de reutilização segura em conversas multi-turn. citeturn634054search0turn634054academia4

Para ferramentas de compressão, o protocolo deve preservar SHA-256 do artefato bruto e permitir reidratação. Em seguida mede-se quantas vezes o agente precisa pedir o original. Uma “redução de 90%” que provoca 40% de reidratações ou uma segunda rodada do modelo pode ter economia líquida muito menor.

## Síntese crítica e recomendações finais

O maior potencial atualmente está em **arquitetura de contexto**, não em um compressor mágico. Tool Search, deferred discovery, Code Mode e Programmatic Tool Calling atacam uma ineficiência estrutural: enviar schemas e resultados que o modelo jamais precisava ver. Para harness próprio, essa deve ser a primeira camada. citeturn880032search0turn880032search4turn880032search5

Em agentes de programação, **recuperação por símbolo/AST/LSP + compactação determinística de CLI** é a combinação de melhor relação risco/benefício. Serena é mais madura que os projetos com benchmarks de 96–99%, enquanto jCodeMunch e Codebase Memory MCP são tecnicamente interessantes, mas precisam de benchmark independente antes de aceitar seus percentuais como expectativas de produção. RTK e SQZ são particularmente atraentes porque atuam em um gargalo frequente e não exigem que um segundo LLM “adivinhe” o que pode ser descartado. citeturn618682search1turn400388search1turn400388search0turn488686search0turn618682search3

**Context Mode** merece atenção para workflows dominados por outputs enormes, porque sua estratégia de armazenamento+consulta é conceitualmente forte; porém, o número de “99,4%” divulgado mede principalmente bytes mantidos fora do contexto em um benchmark próprio, e a licença ELv2 deve ser considerada. **Headroom** é mais abrangente e tem boa ergonomia, mas mistura várias funções e possui a importante tensão com prompt caching. **MCP Compressor** é uma recomendação forte quando o harness não possui Tool Search nativo. citeturn955764search4turn667642search33turn488686search5

**LLMLingua/LLMLingua-2** continuam sendo as opções de compressão de prompt com melhor sustentação acadêmica entre as pesquisadas, mas não deveriam ser colocadas indiscriminadamente entre toda ferramenta e o modelo. O uso mais defensável é em long-context/RAG, após medir qualidade por domínio, com conteúdo original recuperável. citeturn961542academia0turn815386academia6turn961542academia2

**Cache** merece uma distinção conceitual permanente: prompt caching é excelente para custo/latência, mas não é redução da janela lógica; semantic caching pode eliminar chamadas inteiras, mas é muito mais perigoso em agentes stateful. **Modelos locais** também são fundamentalmente uma estratégia de custo/privacidade/latência, não uma prova de redução de tokens. citeturn634054search0turn634054search1turn652598search5

**Observabilidade não é opcional.** Sem métricas por tarefa concluída, percentuais promocionais são quase impossíveis de comparar. ccusage e a telemetria nativa dos provedores devem ser instalados antes dos compactadores, não depois. citeturn654299search3turn654299search4

A recomendação prática final, portanto, é adotar as camadas nesta ordem: **lazy tool discovery → execução programática → retrieval estrutural → compactação determinística/reversível → cache/compaction/memória → compressão lossy seletiva → roteamento/local models**. Esse ordenamento maximiza a chance de economizar tokens que nunca deveriam ter existido, em vez de gastar recursos tentando comprimir contexto já desperdiçado. Ele também oferece a melhor capacidade de auditoria e rollback quando uma otimização prejudica correção ou segurança. citeturn880032search0turn880032search4turn618682search1turn618682search3turn634054search0turn961542academia2

As lacunas mais importantes em 30/11/2026 continuam sendo benchmarks independentes e padronizados de **tokens totais por tarefa corretamente concluída**. Muitos projetos medem bytes, lookup isolado, um subconjunto de tool output ou um conjunto criado pelos próprios autores; poucos medem simultaneamente qualidade, retries, reidratação, cache hits, reasoning, latência e custo. A ferramenta mais valiosa para um ambiente real, portanto, pode não ser o compactador com o maior percentual publicado, mas o harness de medição que permite descobrir de forma reproduzível qual camada está de fato consumindo tokens. citeturn955764search4turn400388search6turn618682search3turn961542academia2
