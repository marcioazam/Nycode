# Auditoria: economia de contexto (relatório de terceiros x nycode)

Data: 2026-12-01. Código auditado: `main` em `17d117a78` (worktree `feat/context-economy`). Relatório auditado:
[relatorio-origem.md](relatorio-origem.md). Evidência: [fontes.md](fontes.md) (web), [medicao.md](medicao.md) (uso real) e
[mapa-codigo.md](mapa-codigo.md) (código por camada e verificações por execução) e [alegacoes.md](alegacoes.md) (as 67
alegações do relatório sobre as 38 ferramentas, cada uma com estado e fonte).
Escopo deste arquivo: auditoria e plano, escritos sobre `17d117a78`. O que foi implementado depois, o que ficou de
fora e o achado F-08 estão em [implementacao.md](implementacao.md).

## 1. Resultado

1. **O relatório acerta a ordem das camadas, mas quase nada dele é novo para o nycode.** O `main` já tem, nativo, o
   equivalente de cada camada: descoberta tardia de ferramentas, execução programática (`codemode`), LSP, limite e
   arquivo bruto para saídas, poda de resultados antigos, compactação, cache de prefixo, orçamentos e telemetria.
2. **O que falta é avaliar e ligar, não implementar.** Dezenove mecanismos de contexto estão no `main` desligados
   "até eval", quase todos vindos dos PRs #455, #460 e #465 (2026-11-29/30). O binário em uso (`2.0.3`) só contém
   um deles (`NYCODE_MCP_TOOL_SEARCH`); os outros dezoito não aparecem no executável.
3. **O bench atual não consegue avaliá-los.** As suítes custam US$ 0,07 a 0,19 por tarefa; 88% do custo real está em
   turnos com prompt acima de 100 mil tokens e 62% em 35 sessões com mais de 500 turnos. Sem uma suíte de sessão
   longa, as flags ficam desligadas para sempre (achado F-02).
4. **O custo real vem do contexto relido a cada turno e das quebras de cache, não de saídas grandes.** Leitura de
   cache 48%, escrita de cache 28% (metade dela causada por 1.063 quebras de cache), saída 21%. Fora das mensagens há
   mais US$ 860: subagentes 403, resumos de compactação 322 (com cache quase nulo) e aquecimento de cache 135.
5. **Há uma regressão pronta no `main`:** o orçamento de 8.000 caracteres do catálogo de skills corta 32 das 48
   skills do dono para "só nome" e sem caminho, embora a carga seja pela ferramenta `read` (achado F-01, reproduzido
   executando a função do `main` sobre o catálogo real).
6. **Nenhuma ferramenta de terceiros do relatório deve ser adotada.** Todas têm equivalente nativo, licença
   incompatível com embutir (Context Mode ELv2, Serena GPL-3.0, jCodeMunch não comercial, Firecrawl AGPL-3.0) ou
   evidência só do autor. Quatro avaliações independentes (JetBrains, Quesma, Vibecoding, Dasein) mediram RTK, Headroom
   e Context Mode sem economia de custo ou com custo maior. Servem como referência de desenho e braço de comparação.

7. **O gate do `main` está vermelho hoje** por duas causas com PR aberto: testes que usam um modelo aposentado
   (PR #479, que verifiquei deixar `check` e `test.sh` verdes) e um alerta crítico em `cross-spawn` (PR #478, ainda
   incompleto). São o pré-requisito A0 do plano (seção 6).

Ordem de execução recomendada: A0 (integrar os PRs #479 e #478) → A1 (corrigir F-01) → A2 (medição nativa) → A3 (suíte de sessão longa) → A4 (reuso de
cache no resumo) → A5 (unificar a poda) → A6 (quebras de cache) → A7 (teto de compactação) → A8 a A11. Detalhe na seção 6.

## 2. Método e limites

- **Relatório**: 100% dos itens inventariados e numerados (P, T01-T38, H, S, Q, M); cada um tem linha na seção 4.
- **Web**: cada ferramenta, método e número foi conferido em fonte primária, e cada ferramenta teve busca por
  avaliação independente. Repositórios pela API do GitHub (licença do arquivo `LICENSE`, última release, README).
  Documentação, papers e avaliações por Keenable, Exa e Brave, lendo a página; a documentação e o changelog do Claude
  Code foram lidos em texto bruto.
- **Código**: leitura direta do `main` com `rg`; cada `arquivo:linha` citado foi conferido contra o conteúdo da linha.
  As cinco auditorias anteriores (`docs/audits/{zcode,ohmypi,dsh,claudecode,codex}-vs-nycode`) foram cruzadas.
- **Execução**: F-01 e F-03 foram reproduzidos com o código real do `main`; as flags de poda foram reexecutadas sobre
  as sessões gravadas; `npm run check`, `./test.sh` e os testes das áreas dos achados foram rodados na worktree
  (saídas em [mapa-codigo.md](mapa-codigo.md) e [medicao.md](medicao.md)).
- **Uso real**: 541 sessões de `~/.nycode/agent/sessions` dos últimos 14 dias, somente leitura.
- **Limites**: custo é preço de tabela gravado pelo nycode (a conta do dono é assinatura); resultados de ferramenta
  medidos em caracteres/4; a decomposição por componente explica 59% dos token-turnos (o resto é erro de atribuição:
  mensagens recentes mantidas após compactação e tokenização); as sessões medidas rodaram em binários 2.0.0 a 2.0.3,
  anteriores às flags do `main`; o uso de subagentes vem do resumo gravado no resultado da ferramenta, e execuções
  em segundo plano podem estar fora dele.

As dez lanes planejadas rodaram no thread principal. Os subagentes foram tentados três vezes e a conta recusou o
cliente nas três; o Perplexity foi tentado quatro vezes e a sessão estava expirada nas quatro. A regra de pesquisa
pede dois provedores independentes por busca; foram usados três (Keenable, Exa e Brave), mais o Hacker News e a
leitura direta das fontes primárias:

| lane | escopo | estado | onde está |
|:-|:-|:-|:-|
| W1 | plataforma: OpenAI, Anthropic, Cloudflare, cache, MCP | completa | [fontes.md](fontes.md), "W1" e "Rodada 2" |
| W2 | redutores de schema MCP e compactadores de saída | completa, com avaliações independentes | [fontes.md](fontes.md) |
| W3 | compressão com perda, TOON, cache semântico, contexto longo | completa | [fontes.md](fontes.md), "W3" |
| W4 | recuperação de código, docs, browser, extração web | completa | [fontes.md](fontes.md) |
| W5 | memória, gateway, modelos locais, medição, verbosidade | completa | [fontes.md](fontes.md) |
| W6 | harnesses pares: configuração e gestão de contexto | completa, salvo dois pontos da seção 9 | [fontes.md](fontes.md), "W6" |
| C1 | prefixo fixo, índices, schemas, descoberta de ferramentas | completa | [mapa-codigo.md](mapa-codigo.md) |
| C2 | saídas de ferramenta | completa | [mapa-codigo.md](mapa-codigo.md) |
| C3 | compactação, poda, cache, memória | completa | [mapa-codigo.md](mapa-codigo.md) |
| C4 | laços, orçamentos, subagentes, medição, roteamento, verbosidade | completa | [mapa-codigo.md](mapa-codigo.md) |

## 3. Uso real medido (14 dias)

| medida | valor |
|:-|:-|
| sessões / turnos do modelo | 541 / 63.861 |
| custo a preço de tabela | US$ 4.970: mensagens 4.110, subagentes 403 (1.376 execuções), resumos de compactação 322, aquecimento de cache 135 (3.188 refrescos) |
| divisão do custo das mensagens | leitura de cache 48%, escrita de cache 28%, saída 21%, entrada sem cache 3% |
| por modelo | Opus 5.5 67%, Fable 5.2 21%, GPT-6.2 Sol 3% |
| prompt por turno | mediana 163.371 tokens, p90 254.245, máximo 999.851 |
| custo por tamanho do prompt | 88% em turnos acima de 100 mil tokens |
| custo por tamanho da sessão | 35 sessões com mais de 500 turnos = 62%; 71 sessões de 101 a 500 turnos = 32% |
| primeira requisição | mediana 22.763 tokens |
| compactações | 386 em 97 sessões; mediana de 251 mil tokens antes; 47,5 M tokens de entrada sem cache nos resumos |
| quebras de cache | 1.063; ~147 M tokens reescritos, metade de toda escrita de cache mais entrada sem cache |
| causa das quebras (tokens) | pausa de 5 a 60 min 46%; em uso ativo 27%; pausa acima de 60 min 14%; troca de modelo 13% |
| quebras por duração da pausa (mesmo modelo) | até 5 min: 360 (39,3 M tokens); 5 a 15 min: 293 (43,2 M); 15 a 30 min: 63 (9,7 M); 30 a 60 min: 98 (15,1 M); 60 min ou mais: 138 (21,3 M) |
| chamadas de ferramenta por turno | exatamente uma em 81% dos turnos; duas ou mais em 8% |
| releitura idêntica de arquivo | 199 de 5.529 leituras (4%), 146 mil caracteres |

Composição do prompt em token-turnos (cada token contado uma vez por requisição que o carregou):

| componente | parcela |
|:-|:-|
| prefixo fixo (system, índices, schemas) | 19,8% |
| resultados de ferramenta | 19,9% (`bash` 12,9%, `read` 4,6%, `subagent` 0,7%, MCP 0,6%) |
| argumentos de chamadas (`bash` 4,5%, `subagent` 1,3%, `write` 1,2%, `edit` 0,5%) | 7,7% |
| raciocínio do assistente | 3,8% |
| resumos de compactação | 2,5% |
| mensagens de subagente em segundo plano | 1,7% |
| mensagens de sistema posteriores | 1,4% |
| não atribuído | ~41% |

Onde está o dinheiro (14 dias, preço de tabela, total US$ 4.970) e o teto de cada ação:

| parcela | US$ | % | ação que a ataca | teto estimado da ação |
|:-|:-|:-|:-|:-|
| leitura de cache | 1.976 | 40% | A7 (teto de compactação), A5 (poda), A9 (prefixo) | A7: até um terço dessa parcela nas sessões longas, menos o custo de mais resumos; A9: o prefixo responde por ~US$ 390 |
| escrita de cache | 1.161 | 23% | A6 (quebras de cache) | ~US$ 600: metade da escrita vem das 1.063 quebras |
| saída | 860 | 17% | nenhuma nova (`ponytail` já ligado) | |
| subagentes | 403 | 8% | fora do escopo do relatório | |
| resumos de compactação | 322 | 6,5% | A4 (reuso de cache) | ~US$ 200 |
| aquecimento de cache | 135 | 2,7% | A6.1 (limiar do aquecedor) | troca: cada refresco evita uma reescrita 25 vezes mais cara |
| entrada sem cache | 113 | 2,3% | A11 (retenção da OpenAI) | parte dos modelos `openai-codex` |

A poda de resultados antigos (A5) aparece em duas linhas: ~US$ 180 se feita só com cache frio, e até US$ 301 a mais
com cache quente, antes de descontar a reescrita.

Efeito das flags do `main`, reexecutando as funções reais sobre as 387 compactações que de fato ocorreram (o que
cada uma removeria logo antes da chamada de resumo; a reconstrução enxerga cerca de um terço do contexto registrado,
então são pisos):

| mecanismo do `main` | mediana removida | p90 | parcela mediana do contexto | pontos com 20 mil tokens ou mais |
|:-|:-|:-|:-|:-|
| `NYCODE_MICROCOMPACT` (`planMicrocompact`) | 19.627 tokens | 58.063 | 6,9% | 190 de 387 |
| `NYCODE_SHAKE` (`findShakeTargets`) | 6.186 tokens | 39.003 | 2,4% | 88 de 387 |
| `experimental.pruneToolResults` | 2.151 tokens | 25.627 | 0,8% | 46 de 387 |

Nos 658 momentos de cache frio em que o `planMicrocompact` teria trabalho, ele limparia 8,3 milhões de tokens sem
custo de reescrita. Nenhum dos três adia muito o resumo: no limiar, o contexto não é feito de resultados antigos
grandes.

Leituras que mudam a prioridade:

- Resultados de ferramenta com mais de 5 resultados mais novos à frente somam 18,8% dos token-turnos; restritos aos
  de 2.000 tokens ou mais, 6,7%. A massa está em muitas saídas pequenas de `bash`, não em poucas saídas enormes.
  Um minimizador de saída grande (estilo RTK) alcança no máximo esses 6,7%; apagar resultados antigos alcança 18,8%.
- O prefixo fixo pesa tanto quanto todos os resultados de ferramenta. Cada 1.000 tokens de prefixo custam ~0,9% dos
  token-turnos.
- Releitura idêntica é rara (4%). `NYCODE_READ_DEDUP` e `NYCODE_READ_SUPERSEDE` têm ganho baixo aqui.
- Em uso ativo, o que mais precede uma quebra de cache é mensagem de sistema posterior (26% das 359), mensagem de
  subagente em segundo plano (21%), entrada de plan-mode (14%) e de git-checkpoint (10%). `tool_search` precede 9%.
- O aquecimento de cache já está ligado (`cacheWarming: "idle"`) e fez 3.188 refrescos, mas ainda houve 356 quebras
  em pausas de 5 a 30 minutos. O aquecedor só refresca quando a economia esperada passa do limiar e para aos 30
  minutos; sessão fechada não é aquecida. A medição não separa esses três casos (ação A2).
- Os subagentes somam 16.160 turnos com prompt médio de 74 mil tokens: menos da metade do prompt da sessão principal.

## 4. Matriz de cobertura do relatório

Vereditos: **tem** (existe e está ligado), **tem-off** (existe no `main`, desligado até eval), **não adotar**,
**n/a** (não se aplica a um harness de código local), **ação** (vira item da seção 6).

### 4.1 Princípios

| ID | afirmação do relatório | verificação | nycode | veredito |
|:-|:-|:-|:-|:-|
| P1 | separar 7 métricas (entrada, saída, raciocínio, schemas, cache, bytes de saída, custo) | conceito; coerente com a doc de cache da Anthropic e da OpenAI | `usage` grava `input`, `output`, `cacheRead`, `cacheWrite`, `reasoning`, `cost` por mensagem; faltam bytes por ferramenta e tokens de schema agregados | ação A2 |
| P2.1 | não introduzir contexto desnecessário | Anthropic: -85% com Tool Search; Gloaguen: arquivos de contexto +20% de custo sem ganho | MCP diferido, `headless-lean`, `docs-pointer`, ADR-0003; prefixo ainda é 19,8% dos token-turnos | ação A1, A9 |
| P2.2 | transformar intermediários fora do modelo | Anthropic PTC -37%; mas +8% de custo em chamadas sequenciais únicas | `packages/codemode`, padrão para MCP (`core/mcp-servers.ts:173`) | tem |
| P2.3 | recuperar unidades estruturais | evidência mista: grafo deixa 80% mais contexto residente (README do codegraph) | `lsp_*` nativo | tem |
| P2.4 | compactar saídas de forma determinística e reversível | Complexity Trap: mascarar observação antiga corta custo pela metade sem perder acerto | `bash-minimizer`, `shake`, microcompact, pruner | tem-off; ação A5 |
| P2.5 | compressão com perda só depois | LLMLingua: evidência em QA e sumarização, não em agentes de código | só o resumo da compactação | não adotar |
| P2.6 | preservar cache e memória | Anthropic: mudar tools invalida todo o cache; limpar resultado invalida o prefixo | transcript append-only, `prefix-cache-1h`, `cacheWarming: "idle"` | tem; ação A6 |
| P2.7 | controlar loops, subagentes e verbosidade | JetBrains: concisão corta 8,5% da saída em agentes | `completion-gate`, orçamentos de subagente, `ponytail` | tem |
| P3 | não há fórmula única de economia | conceito | `bench/metrics` reporta métricas separadas | tem |

### 4.2 Ferramentas

| ID | item | fonte verificada | divergência do relatório | estado no nycode | veredito |
|:-|:-|:-|:-|:-|:-|
| T01 | OpenAI Tool Search | doc oficial: `tool_search`, `defer_loading`, só `gpt-5.4` ou posterior | nenhuma | `extensions/tool-search/tool.ts` (BM25); `exposure: deferred`; carga tardia nativa do provedor em `packages/ai/src/api/openai-responses-shared.ts:253` e `anthropic-messages.ts:363` | tem |
| T02 | OpenAI Programmatic Tool Calling | doc oficial: JavaScript em runtime hospedado, `allowed_callers` | sem número publicado | `codemode` (QuickJS em worker) | tem |
| T03 | Anthropic Tool Search + PTC | post de 2025-11-24: -85% e 49%→74%; PTC -37%; doc: +8% em chamadas únicas | "150k→2k" não é desse post | idem T01/T02; híbrido `NYCODE_MCP_TOOL_SEARCH` | tem-off; ação A10 |
| T04 | Cloudflare Code Mode | blog 2026-02-20: 1.170.523 → ~1.000 tokens, 2.594 endpoints | nenhuma | mesmo padrão do `codemode` | tem |
| T05 | Atlassian MCP Compressor | Apache-2.0, v0.40.2 (2026-11-24), 146 estrelas; blog da Atlassian: 17.600 → 500 a 3.900 tokens num servidor de 94 ferramentas; terceiro (Pablo IB) aponta que os 70-97% não têm benchmark reproduzível | nenhuma | exposição diferida e teto de schema de 5.000 bytes (`packages/mcp/src/input-schema.ts:3`) | não adotar |
| T06 | mcp2cli | MIT; README diz 96-99% | relatório dizia 94-96% | idem T05 | não adotar |
| T07 | mcproxy, tool-filter-mcp | MIT; 19 e 37 estrelas | nenhuma | `toolExposure` por ferramenta, com `hidden` (`core/mcp-servers.ts:85-88`) | tem |
| T08 | RTK | Apache-2.0, v1.3.0 (2026-11-30); "60-90%" é do autor; independentes: JetBrains +7,6% de custo e +13,8% de turnos, Quesma sem diferença clara e +17% com DeepSeek, Dasein +19% por tarefa resolvida | o relatório não cita nenhuma medição independente | `core/bash-minimizer.ts` (`NYCODE_BASH_MINIMIZE`), bruto em disco | tem-off; teto de 6,7% |
| T09 | SQZ | Apache-2.0 ou MIT, v2.2.0; 24,7% médio, 92% em repetição; o próprio autor escreve que releitura idêntica de arquivo é rara | modo padrão tem perda; sem perda é `SQZ_LOSSLESS=1` | `NYCODE_READ_DEDUP`, `NYCODE_READ_SUPERSEDE` | tem-off; ganho baixo (4%) |
| T10 | Tokenjuice | MIT, v0.11.2; `--raw`, `--store`; a especificação diz que os números são de fixtures, não de sessão nem de fatura; único relato de fora é de um contribuidor (69,5% numa execução; ~40% das chamadas sem compactação) | nenhuma | idem T08 | não adotar |
| T11 | Headroom | Apache-2.0, v0.45.0 (2026-11-22); Python 3.11 a 3.14; 21-57% (autor); independentes: Dasein +42% por tarefa resolvida, Vibecoding -2% (ruído), ritza -24,6% só na tarefa pesada | relatório citava v0.44.0 | proxy Python sobreposto; ideia do CacheAligner já existe em `core/cache-stats.ts` | não adotar |
| T12 | Context Mode | Elastic License 2.0, v2.2.4; 99,4% de bytes em 36 linhas de bench; independente (Vibecoding): o agente não chamou as ferramentas em 12 execuções e a sessão começou 14.500 tokens maior | nenhuma | `shake` grava o resultado antigo em disco e deixa ponteiro; já rejeitado na lista de comandos em `docs/harness/` (linha 34) | não adotar |
| T13 | LLMLingua | arXiv:2310.05736: até 20x em GSM8K, BBH, ShareGPT, Arxiv | última release em 2024-04 | nenhum | não adotar |
| T14 | LongLLMLingua | arXiv:2310.06839: +21,4% em NaturalQuestions com GPT-3.5 | nenhuma | nenhum | não adotar |
| T15 | LLMLingua-2 | arXiv:2403.12968: 3-6x mais rápido; arXiv:2604.02985: até 18% em GPU própria | o estudo usa modelos abertos, não APIs | nenhum | não adotar |
| T16 | SuperCompress | MIT, v0.5.37; 64,1% em 24 casos; ~3,6% nos 390; p50 5,8 s hospedado | relatório atribuía 64,1% aos 390 casos | nenhum | não adotar |
| T17 | Serena | LICENSE: aplicação GPL-3.0-or-later; v2.1.0 | relatório omitia a licença | rejeitada no estudo de grafo e laço de 2026-11-13 em `docs/harness/` (linha 80); `lsp_*` nativo | não adotar |
| T18 | Codebase Memory MCP | MIT, v0.12.1; 164 linguagens; preprint: 10x menos tokens | "158" e "99,2%/120x" não estão no README atual | codegraph no harness pessoal | não adotar |
| T19 | jCodeMunch | licença própria, grátis só não comercial; 96,3% em 15 buscas (autor) | relatório dizia 96,2% | nenhum | não adotar |
| T20 | Claude Context | MIT; exige banco vetorial e chave de embedding | nenhuma | nenhum | não adotar |
| T21 | Context7 | MIT, release de 2026-11-27; backend privado; grátis até 1.000 chamadas por mês, Pro a US$ 10 por assento | relatório parava em 24/11 | MCP diferido no harness pessoal | tem (pessoal) |
| T22 | Agent Browser | Apache-2.0, v0.45.0; CLI, skill e `agent-browser mcp` | nenhuma | fora do produto | n/a |
| T23 | Firecrawl | AGPL-3.0, v2.11.0; MCP MIT | nenhuma | `web_fetch` nativo com teto de 30.000 caracteres (`extensions/web/index.ts:47`) | tem |
| T24 | Jina Reader | Apache-2.0; sem release; último push 2026-05-22; 20 requisições por minuto sem chave, 500 com chave gratuita | menos ativo do que o relatório sugere | idem T23 | tem |
| T25 | BrowseGrab | MIT, v0.1.2, 8 estrelas, parado desde 2026-04 | nenhuma | nenhum | não adotar |
| T26 | Mem0 | Apache-2.0; uma chamada de LLM por extração; repo MCP arquivado; independente (arXiv:2610.29823): só vence o contexto completo com modelo fraco | nenhuma | `extensions/memory` com índice de 200 linhas ou 25 KB (`index.ts:39,48`) | tem |
| T27 | LangGraph | MIT, ativo | nenhuma | estado e compactação próprios | n/a |
| T28 | OpenAI Prompt Caching | doc: mínimo 1.024 tokens; `24h` é padrão em gpt-5.5 e posteriores | relatório não citava o padrão de 24h | `packages/ai/src/api/openai-responses.ts:79-87` usa "short" salvo `NYCODE_CACHE_RETENTION=long` | ação A11 |
| T29 | LiteLLM | doc: cache semântico "will replay stale responses" em tráfego agêntico | nenhuma | nenhum | não adotar |
| T30 | GPTCache | última release 2024-08-01 | nenhuma | nenhum | não adotar |
| T31 | TOON | MIT, v4.4.0; README admite que JSON compacto vence em dados aninhados; independentes: acerto abaixo de JSON e 43,1% em dados aninhados | o relatório não cita a perda de acerto | nenhum | não adotar |
| T32 | Ollama | MIT, v0.40.19; roteamento para modelo barato tem evidência de pesquisa (arXiv:2611.24324: -16,4% de custo no SWE-bench Verified) | nenhuma | extensão `llama`; modelo rápido para tarefas auxiliares (`_shared/model/fast-model.ts:5`) | tem |
| T33 | ccusage | MIT, v20.1.2; lê Claude Code, Codex, OpenCode, Amp, Gemini e outro agente | nenhuma | sem relatório agregado nativo | ação A2 |
| T34 | tiktoken | MIT, 0.14.0 | nenhuma | o `usage` do provedor é a fonte | tem |
| T35 | Token Optimizer MCP (cocaxcode) | MIT, v0.1.0, 3 estrelas, parado desde 2026-05; 14 ferramentas | relatório dizia 13 | nenhum | não adotar |
| T36 | Token Optimizer MCP (ooples) | MIT, v7.11.0 (2026-11-14); 0,71x em 7 tarefas (autor) | relatório citava 7.4.4 | nenhum | não adotar |
| T37 | Tokenade | Apache-2.0, v2.0.13; benchmark THOL é do autor, que declara não ser independente; sem reprodução de terceiros | nenhuma | nenhum | não adotar |
| T38 | Caveman | Apache-2.0, v5.1.0; regras custam ~1.160 tokens; JetBrains: -8,5% de saída; Vibecoding: +5% (ruído), e o único que economizou foi o Ponytail | hoje também é um harness | `ponytail` embutido, já medido | tem |

### 4.3 Harnesses

| ID | afirmação | verificação | relevância para o nycode |
|:-|:-|:-|:-|
| H1 | hooks de plugin do ChatGPT dependem do ambiente de execução | verificado: "Hook scripts must exist in the execution environment"; hooks não gerenciados exigem revisão | nenhuma |
| H2 | Codex: `codex mcp add --url`, `[mcp_servers.x]`, config compartilhada | verificado, incluindo `enabled_tools` e `default_tools_approval_mode` em plugins | referência: `tool_output_token_limit = 12000`, compactação a 80% da janela útil |
| H3 | Claude Code: `claude mcp add --transport http` | verificado, com `--scope user`; o changelog oficial registra que o aviso de "arquivo inalterado" na releitura foi removido | referência: bash 30.000 caracteres (nycode 50 KB), MCP 25.000 tokens, skills em 1% da janela, auto-compactação em ~967 mil tokens em modelos de 1M |
| H4 | Cursor: lista de hooks e `failClosed` | verificado; padrão é falhar aberto | nenhuma ação |
| H5 | Gemini CLI: `BeforeToolSelection`, `PreCompress` | verificado; `PreCompress` é só consultivo | nenhuma ação |
| H6 | OpenCode: `mcp.servers`, `compaction.auto` | verificado; `tool_output` 2.000 linhas e 51.200 bytes; `prune` desligado por padrão e sem efeito na v2 | os limites do nycode são iguais aos do OpenCode |
| H7 | harness próprio: Responses API; Assistants encerrada em 2026-08-26 | verificado | o nycode já usa Responses |
| H8 | pipeline de referência (descoberta → executor → bruto externo → síntese com ID) | conceito | corresponde a `tool_search` + `codemode` + arquivo de saída completo |

### 4.4 Stacks e combinações

| ID | recomendação | nycode | veredito |
|:-|:-|:-|:-|
| S1 | código: estrutural, depois terminal, depois docs | `lsp_*`, `bash-minimizer`, context7 pessoal | tem |
| S2 | MCP: Tool Search, depois compressor, depois PTC | diferido + `codemode` | tem |
| S3 | browser: snapshot de acessibilidade ou Markdown limpo | `web_fetch` converte e limita | tem |
| S4 | sessão longa: cache, compactação seletiva, memória, perda por último | tudo existe; a parte seletiva está desligada | ação A4, A5, A7 |
| S5 | custo: gateway, cache exato, modelo local | modelo rápido para auxiliares; sem gateway | n/a |
| S6 | stack mínima | coberta, salvo a medição agregada | ação A2 |
| S7 | stack máxima | coberta pela arquitetura | tem |
| S8.1 | dois compactadores com perda em cascata | o `main` tem cinco podas de resultado antigo que podem encadear | ação A5 (F-04) |
| S8.2 | cache semântico em agentes | ausente | tem |
| S8.3 | compressão que altera prefixo cacheável | microcompact e pruner reescrevem o sufixo; há guarda de TTL em `tool-result-pruning.ts:47-61` | ação A5 |
| S8.4 | memória mais histórico duplicado | índice de memória limitado | tem |
| S8.5 | vários compactadores de terminal no mesmo stdout | só um nativo | tem |
| S8.6 | Tool Search com pré-carga de tudo | o diferido não pré-carrega | tem |
| S8.7 | modelo local sem gate de qualidade | modelo rápido só em resumo de página e título | tem |

### 4.5 Riscos

| ID | risco | nycode | veredito |
|:-|:-|:-|:-|
| Q1 | compactar com ponteiro para o bruto | `bash` e MCP gravam a saída completa e citam o caminho; `shake` também. O microcompact e o pruner **não** deixam ponteiro: o marcador manda reexecutar | ação A5 |
| Q2 | perda só em material não crítico | só o resumo de compactação tem perda | tem |
| Q3 | MCP como superfície de ataque | spec: anotações de ferramenta são não confiáveis; nycode tem confiança por digest e teto de schema | tem |
| Q4 | hooks que reescrevem saída são privilegiados | hooks de projeto só carregam com o projeto confiável (confiança por digest, auditoria zcode, achado 04); hash por hook foi rejeitado (auditoria codex, R-26) | tem |
| Q5 | privacidade | tudo nativo e local | tem |
| Q6 | custos ocultos: reidratação, overhead, perda de cache | perda de cache medida (147 M tokens); reidratação não é medida | ação A2, A3 |

### 4.6 Protocolo A/B

| ID | requisito | bench do nycode | veredito |
|:-|:-|:-|:-|
| M1 | unidade é a tarefa concluída | sim (`bench/metrics/README.md`) | tem |
| M2 | tarefas estratificadas, incluindo longa multi-turno e MCP | não há sessão longa nem tarefa que chame MCP | ação A3 (F-02) |
| M3 | registro por chamada | `usage` completo por mensagem; faltam bytes por ferramenta e reidratações | ação A2 |
| M4 | entrada, custo e chamadas por sucesso | "tokens per solved run", custo e chamadas existem | tem |
| M5 | não inferioridade em qualidade e segurança | regra P ≥ 0,80 e margem do gate | tem |
| M6 | análise pareada com bootstrap | BCa 90% pareado por tarefa | tem |
| M7 | quatro condições de cache | não há | ação A3 |
| M8 | pares adversariais para cache semântico | sem cache semântico | n/a |
| M9 | hash do bruto e taxa de reidratação | bruto em disco sem hash; taxa não medida | ação A3 |

### 4.7 Síntese do relatório

A ordem final do relatório (descoberta tardia → execução programática → recuperação estrutural → compactação
determinística → cache e memória → perda seletiva → roteamento) está sustentada pelas fontes. Para o nycode as três
primeiras camadas estão ligadas; o trabalho está na quarta e na quinta, e na medição que o relatório chama de
"não opcional".

## 5. Achados

Defeitos e lacunas verificados no `main`. Uma linha de causa por achado.

| ID | prio | achado | evidência | onde |
|:-|:-|:-|:-|:-|
| F-01 | P0 | O catálogo de skills passa de 8.000 caracteres e as entradas finais viram "só nome", sem `<location>`, com `read` como carregador: a skill fica impossível de abrir | reproduzido com a função do `main` sobre as 48 skills do dono (18.416 caracteres): 32 saem sem descrição e sem `<location>`, 16 completas, sem nenhuma flag ligada; a auditoria codex registra esse orçamento como parte de `NYCODE_CONTEXT_BUDGET`, mas o código o aplica sempre; mudança do PR #465, ausente do binário 2.0.3 | `core/skills.ts:589-624` (linha 619: `renderSkillEntry(..., undefined, false)`), chamada em `core/system-prompt.ts:201` |
| F-02 | P0 | Nenhuma suíte do bench chega a 100 mil tokens de contexto nem chama MCP, então 19 flags de contexto não têm eval possível | tarefas de US$ 0,07 a 0,19; 88% do custo real acima de 100 mil tokens | `bench/suites.toml`, `bench/arms.toml:29-56` |
| F-03 | P1 | A compactação em pausa usa 50% da janela do modelo (`computeIdleCompactionThreshold`); em modelo de 1M o limiar é 500 mil e nunca é atingido sob o teto de 250 mil. Reproduzido de ponta a ponta com as funções reais: teto de compactação resolvido em 250.000, janela do Opus 5.5 no catálogo em 1.000.000, limiar de pausa em 500.000 (inalcançável); com janela de 200 mil o mesmo controlador dispara | 138 quebras após pausa de 60 min ou mais (21,3 M tokens); Opus 5.5 é 67% do custo e teve prompts de até 999.851 tokens | `core/compaction/idle.ts` (`DEFAULT_IDLE_COMPACT_THRESHOLD_RATIO`), `core/agent-session.ts:716` |
| F-04 | P1 | Cinco mecanismos podam resultado antigo de formas diferentes e podem encadear: plano escalonado, `NYCODE_MICROCOMPACT`, `pruneToolResults`, `NYCODE_SHAKE`, `NYCODE_READ_SUPERSEDE`, além do `context_management` do servidor. Só o `shake` deixa ponteiro para o bruto | o próprio cabeçalho diz "until they are unified" | `core/compaction/microcompact.ts:1-8`, `tool-result-pruner.ts`, `tool-result-pruning.ts`, `core/agent-session.ts:1115,1158,1377,1396,4965` |
| F-05 | P1 | Quebras de cache custam metade de toda a escrita de cache e não há relatório agregado da causa | 1.063 quebras, ~147 M tokens em 14 dias; 356 delas em pausas de 5 a 30 min apesar de 3.188 refrescos do aquecedor; o classificador existe só por sessão | `core/cache-stats.ts:14-20`, `modes/interactive/mode-actions/commands.ts:401` |
| F-06 | P1 | O resumo da compactação reenvia o histórico sem cache | 386 resumos, 47,5 M tokens de entrada, 0,27 M lidos de cache, US$ 322 | `core/compaction/summary-recovery.ts:1-17` (`NYCODE_COMPACT_CACHE_REUSE`, desligado) |
| F-07 | P3 | `budgetFraction` multiplica tokens e compara com caracteres; nenhum chamador passa `contextWindowTokens`, então está latente | leitura do código | `core/skills.ts:590-594` |
| F-08 | P1 | Achado na implementação: `compaction.maxContextTokens` (250 mil) só é aplicado quando a sessão para; entre os turnos de uma execução vale a janela do modelo menos a reserva (~984 mil em modelo de 1M), contra o que a documentação da chave diz | prompts de até 999.851 tokens na medição; teste vermelho antes da correção | `core/agent-session.ts` (`_compactAtThreshold`, `_checkCompaction`); corrigido, ver [implementacao.md](implementacao.md) |
| F-09 | P2 | Achado no piloto de A4: quando o resumo com reuso de cache (`NYCODE_COMPACT_CACHE_REUSE`) falha, o código cai no resumo textual sem evento, sem motivo registrado e sem contabilizar a tentativa | uma de duas execuções do piloto caiu no resumo textual; leitura do código | `core/agent-session.ts` (`_runDefaultCompaction`), `core/compaction/summary-recovery.ts`; corrigido, ver [implementacao.md](implementacao.md) |

Notas (não são defeitos):

- Preço no catálogo de modelos para o Opus 5.5: entrada 4, saída 20, leitura de cache 0,2 e escrita de cache 5
  dólares por milhão. Ler do cache custa 0,05x da entrada e escrever custa 1,25x: reescrever um token custa o mesmo
  que relê-lo 25 vezes. O comentário de `extensions/prefix-cache-1h/index.ts:4` ("0.05x") está certo para essa família;
  a página geral da Anthropic cita 0,1x.
- `NYCODE_BASH_MINIMIZE` cobre cinco famílias (`test-runner`, `cargo`, `package-install`, `build`, `git`) em
  `core/bash-minimizer.ts:17-60`; o RTK cobre mais de 100 comandos. A medição não justifica ampliar.
- O codegraph declara no próprio README que deixa ~80% mais contexto residente (67 mil contra 18 mil tokens) em
  sessões multi-turno. Em sessão longa isso pesa no custo medido aqui.

## 6. Plano de ação

Cada item: o quê, onde, como, aceite, risco e rollback. Ganhos estimados são tetos derivados da seção 3.

Pré-requisito (A0): o gate do `main` está vermelho por duas causas conhecidas, cada uma com PR aberto.

- **A0a, testes com modelo aposentado.** Sobre `17d117a78` mais estes documentos, `npm run check` sai com 65 erros de
  tipo, todos de identificador de modelo aposentado em testes (`claude-sonnet-4-5`, `gemini-2.5-flash`,
  `qwen/qwen3.6-27b`), e `./test.sh` para no primeiro teste de `scripts/` (S09R0-5). O CI remoto do `main` mostra o
  mesmo (`build-check`, `test (coding-agent)` e `test (other)` em falha). A correção é o PR #479 (46 arquivos, já
  contém o `main`). **Verificado nesta auditoria**: numa worktree descartável em `9bd2bab39` (`main` + PR #479),
  `npm run check` sai com zero erros e `./test.sh` sai com código 0: 1.620 arquivos e 28.597 testes do vitest
  aprovados, 213 testes de `node:test` aprovados, nenhuma falha.
- **A0b, alerta de dependência.** O `ci-security` falha no `main` e também no PR #479. Reproduzido com o
  `osv-scanner` sobre o `package-lock.json` do `main`: um grupo crítico, `cross-spawn@7.0.6`
  (GHSA-ghv9-86vm-4v8m, nota 9,2). O PR #478 sobe para 7.1.2 no lockfile da raiz, mas
  `packages/coding-agent/install-lock/package-lock.json` continua em 7.0.6, e por isso o `ci-security` segue
  vermelho nele. Falta regenerar o install-lock (`node scripts/generate-coding-agent-install-lock.mjs`).

Nada disso vem dos documentos (o `git status` só mostra a pasta da auditoria; o markdownlint do repositório passa
nos sete arquivos). Toda ação abaixo pressupõe A0a e A0b integrados, porque o aceite de cada uma depende do gate
verde.

Dependências: A1 e A6.3 são correções independentes e podem sair primeiro. A2 vem antes de A3. A3 vem antes de A4,
A5, A7, A8 e A10, porque todos dependem da suíte longa. A4 vem antes de A7. A9 e A11 não dependem de nada.

Regras de entrega que valem para todos (do `AGENTS.md` do repositório):

- Correção de defeito (A1, A6.3) é com teste primeiro: vermelho com a correção revertida, depois verde.
- Antes do commit: `npm run check` e `./test.sh`; arquivos próprios com 80% de cobertura no diff.
- Mudança que altera prompt, ferramenta ou laço (A1, A4, A5, A6, A7, A10, A11) é funcional: exige rodada `bench-pr`.
- Padrão que muda de valor (A4, A5, A7, A11) ganha entrada no `docs/ADR.md` e no `CHANGELOG.md` do pacote.
- Uma flag por braço na `s10`; nunca ligar duas flags novas no mesmo braço antes de medir cada uma.
- Rodada paga acima de US$ 15 espera o "aprovo" do dono; braços de referência já rodados não são repetidos.

### A1. Corrigir o catálogo de skills (F-01, F-07)

- **O quê**: uma skill visível sempre mantém o caminho quando o carregador é `read`, `bash` ou `indirect`.
- **Onde**: `packages/coding-agent/src/core/skills.ts:614-624` (linha 619); teste em
  `test/harness/skills-compat/extended/skill-tool-and-nested.test.ts`.
- **Como**: na degradação, passar `includeLocation` em vez de `false`; se ainda estourar, cortar a descrição antes de
  cortar o caminho. Corrigir a unidade de `budgetFraction` (tokens x 4 caracteres) ou remover a opção sem chamador.
- **Aceite**: teste novo com 48 skills e carregador `read`: toda entrada tem `<location>`; vermelho antes da correção
  (hoje a mesma entrada dá 32 sem caminho, ver [mapa-codigo.md](mapa-codigo.md)).
- **Risco**: catálogo maior que 8.000 caracteres para quem tem muitas skills. **Rollback**: reverter o commit.
- **Antes de o dono atualizar o binário**: sem isto, a atualização esconde 32 das 48 skills.

### A2. Medição nativa (F-05, P1, M3, T33)

- **O quê**: os relatórios de sessão que já existem passam a mostrar composição em token-turnos, quebras de cache
  por causa, custo dos resumos de compactação, uso fora das mensagens e releituras.
- **Onde**: estender o que já existe em vez de criar outro: `scripts/stats.ts` (uso e custo por dia e provedor),
  `scripts/session-context-stats.mjs` (contexto máximo e taxa de compactação por sessão) e `scripts/tool-stats.ts`
  (tokens por ferramenta), com os testes `scripts/*.test.*` que o `./test.sh` já roda. Para rodadas do bench,
  `bench/metrics/trace.py` e `summary.py`. A causa da perda de cache reusa `core/cache-stats.ts`.
- **Como**: portar a lógica dos scripts temporários descrita em [medicao.md](medicao.md); somar o `usage` das entradas
  `compaction` e `usage` (`cache_warm`, `subagent`), hoje fora do total do `scripts/stats.ts`.
- **Aceite**: sobre as mesmas sessões, reproduz os números da seção 3 com diferença abaixo de 1%. O parser desta
  auditoria já bate com o `scripts/stats.ts` do repositório em 0,16% (US$ 149,68 contra US$ 149,44 no mesmo diretório
  e período).
- **Risco**: nenhum para o produto (somente leitura). **Rollback**: remover os arquivos.

### A3. Suíte de sessão longa (F-02, M2, M7, M9)

- **O quê**: suíte `s10` com tarefas que levam o contexto além de 150 mil tokens, mais uma tarefa que chama MCP.
- **Onde**: `bench/suites.toml`, `bench/tasks/`, braços em `bench/arms.toml` no formato de `env` já usado.
- **Como**: 6 a 10 tarefas de várias etapas em repositório grande, k ≥ 3, um braço por flag contra o controle.
  Métricas pré-registradas: acerto (não inferioridade), custo por tarefa resolvida, token-turnos, acerto de cache e
  reidratação (leitura ou reexecução logo após um marcador de conteúdo removido).
- **Aceite**: o braço de controle atinge mediana de prompt acima de 100 mil tokens; a tabela pareada sai com P e IC90.
- **Risco**: custo da rodada acima de US$ 15 exige o "aprovo" do dono. **Rollback**: a suíte é sob demanda.

### A4. Reuso de cache no resumo da compactação (F-06)

- **O quê**: avaliar `NYCODE_COMPACT_CACHE_REUSE=1` e torná-lo padrão se não piorar o acerto.
- **Onde**: `core/compaction/summary-recovery.ts`; padrão em `core/settings-defaults.ts`.
- **Como**: braço na `s10`. O resumo passa a ler o histórico do cache em vez de reenviar ~123 mil tokens por evento.
- **Aceite**: entrada sem cache nos resumos cai mais de 80% e o acerto pós-compactação não é inferior.
- **Ganho**: até ~US$ 200 em 14 dias (4 a 5% do total). **Rollback**: voltar o padrão; a flag continua.

### A5. Unificar a poda de resultados antigos (F-04, Q1, S8.1, S8.3)

- **O quê**: um único mecanismo determinístico, com ponteiro para o bruto, antes do resumo por modelo.
- **Onde**: `core/compaction/microcompact.ts`, `tool-result-pruner.ts`, `tool-result-pruning.ts`; chamadas em
  `core/agent-session.ts:1115-1160, 1377-1400, 4965`.
- **Como**: manter o desenho do `shake` (grava em disco e deixa o caminho) com os parâmetros do microcompact
  (gatilho de 100 mil tokens, manter os 5 usos mais recentes, mínimo de 20 mil tokens economizados, espera de 4
  turnos). Podar só quando o cache de 5 minutos expirou ou quando a economia supera a reescrita do sufixo, regra que
  `shouldPruneReads` já aplica. Medir também o modo do servidor (`contextManagement`, estratégia
  `clear_tool_uses_20250919`) como braço separado. Remover os caminhos redundantes depois do eval, com aprovação do
  dono.
- **Evidência**: The Complexity Trap (mascarar observações antigas corta o custo pela metade no SWE-bench Verified
  com acerto igual ao do resumo); o padrão da Anthropic é gatilho de 100 mil e manter 3; a Anthropic avisa que limpar
  invalida o prefixo; uma análise do código do Claude Code (issue anthropics/claude-code#42542, fonte secundária)
  descreve poda por tempo e poda por edição de cache no servidor; o OpenCode tem `prune` desligado por padrão.
- **Aceite**: na `s10`, token-turnos de resultado de ferramenta caem e a taxa de reidratação fica abaixo do limiar
  pré-registrado; acerto não inferior.
- **Ganho**: em dólares é menor do que os 18,8% de token-turnos sugerem, porque reler é barato e reescrever é caro.
  Simulação sobre as sessões medidas, a preço do Opus 5.5: podar só nos 918 momentos em que o cache já estava
  frio economiza ~US$ 180 em 14 dias (53 de reescrita e 127 de releitura), 3,6% do total, e alcança 29% da massa
  antiga. A poda com cache quente tem teto de US$ 301 antes de pagar a reescrita, e só compensa quando
  `turnos restantes > 25 x sufixo / tokens podados`.
- **Risco**: reescrita de cache a cada poda feita com cache quente. **Rollback**: flag desligada.

### A6. Atacar as quebras de cache (F-05, F-03)

- **O quê**: reduzir as 1.063 quebras, pela ordem do peso medido.
- **Onde e como**:
  1. Pausa de 5 a 60 min (46%): o aquecedor já reenvia a requisição inteira (`core/cache-warmer.ts:123-160`), mas
     só quando a economia esperada passa do limiar e por no máximo 30 minutos (`core/cache-warmer.ts:194-197`).
     Primeiro separar, com A2, as 356 quebras de 5 a 30 min em três casos: aquecedor decidiu não refrescar, sessão
     fechada e reaberta, requisição não repetível. Só então ajustar o limiar. As 98 quebras de 30 a 60 min caem
     depois do limite de 30 minutos: avaliar estender o limite contra o custo de 135 dólares que o aquecimento já tem.
  2. Em uso ativo (27%): investigar por que mensagens de sistema posteriores, mensagens de subagente em segundo
     plano e entradas de plan-mode e git-checkpoint precedem quebras (`packages/ai/src/utils/transcript.ts:105-120,
     228-262`); o teste `test/suite/prefix-continuity.*` é o lugar da regressão.
  3. Pausa de 60 min ou mais (14%): corrigir F-03 usando o menor entre a janela do modelo e
     `compaction.maxContextTokens` como base do limiar (`core/compaction/idle.ts`, `core/agent-session.ts:716`).
  4. Troca de modelo (13%): custo inerente; só relatar.
- **Aceite**: teste unitário com janela de 1M e teto de 250 mil dispara a compactação em pausa a 125 mil; o relatório
  de A2 mostra menos tokens reescritos por causa.
- **Ganho**: as quebras respondem por cerca de metade da escrita de cache (escrita = 28% do custo).
- **Rollback**: cada correção é um commit isolado.

### A7. Testar um teto de compactação menor

- **O quê**: A/B de `compaction.maxContextTokens` em 250 mil contra 150 mil, depois de A4.
- **Onde**: `core/settings-defaults.ts:19-24`; por modelo em `compaction.modelThresholds`.
- **Como**: braço com `NYCODE_COMPACT_AT=150000` na `s10`.
- **Evidência**: contexto longo degrada acerto (Chroma; arXiv:2607.17937); o Codex compacta a 80% da janela útil; o
  Claude Code compacta só em ~967 mil em modelos de 1M, então 250 mil já é conservador.
- **Aceite**: custo por tarefa resolvida menor, com acerto não inferior.
- **Ganho**: prompt médio cai cerca de um terço. **Risco**: o dobro de resumos, por isso A4 vem antes.
  **Rollback**: voltar o valor.

### A8. Minimizador de `bash` e leitura deduplicada: adiar

- `NYCODE_BASH_MINIMIZE`: teto de 6,7% dos token-turnos, e A5 já cobre a massa de saídas pequenas e antigas.
  Avaliar na `s10` depois de A5, sem ampliar os filtros. As medições independentes do RTK, que faz o mesmo, não
  acharam economia: JetBrains mediu +7,6% de custo e +13,8% de turnos, porque o modelo gasta turnos reagindo à
  saída comprimida, e calculou um teto de ~3% dos tokens de entrada antes de rodar.
- `NYCODE_READ_DEDUP` e `NYCODE_READ_SUPERSEDE`: releitura idêntica é 4%. Manter desligados; reavaliar só se A2
  mostrar mudança. O Claude Code teve o mesmo aviso de "arquivo inalterado" e o removeu (changelog oficial); o autor
  do SQZ também escreve que releitura idêntica é rara.
- **Onde**: `core/bash-minimizer.ts:17-60`, `core/tools/bash.ts:46-60`, `core/tools/read.ts:153`,
  `core/compaction/tool-result-pruning.ts:13-61`.
- **Aceite**: decisão registrada no `docs/ADR.md` com os números de A2; o minimizador só vira padrão se, na `s10`,
  reduzir o custo por tarefa resolvida com acerto não inferior e sem erro escondido (a saída de um comando que falha
  continua com a linha de diagnóstico).
- **Risco**: nenhum enquanto desligado. **Rollback**: não há mudança a desfazer.

### A9. Prefixo fixo

- **O quê**: reduzir os 22,8 mil tokens da primeira requisição, que pesam 19,8% dos token-turnos.
- **Onde**: o maior bloco é do harness pessoal do dono (`project_context` 34,6 mil caracteres, `skills` 27,6 mil,
  `subagents` 7,8 mil), não do produto. No produto: orçamento do índice de subagentes, no molde do de skills.
- **Evidência**: Gloaguen et al. (arquivos de contexto: +20% de custo sem ganho de acerto); arXiv:2610.11647 (skills
  parecidas instaladas juntas tiram uma em cada cinco execuções da skill certa); SkillsBench (skills curadas ajudam,
  +4,5 pontos em engenharia de software; geradas pelo modelo não ajudam).
- **Aceite**: primeira requisição mediana abaixo de 18 mil tokens sem perda nas suítes de comportamento.
- **Risco**: skills menos descobertas (ver A1). **Rollback**: restaurar os arquivos.

### A10. Modo híbrido de MCP

- **O quê**: manter a decisão de 2026-11-25 (`NYCODE_MCP_TOOL_SEARCH`, braço `nycode-mcp-hybrid`), agora com a
  tarefa MCP da `s10`.
- **Evidência**: Anthropic: chamadas únicas em sequência custam ~8% a mais via execução programática; cadeias ganham.
- **Onde**: `extensions/mcp/config.ts:29-32, 302` (`autoEnableToolSearch`), braço em `bench/arms.toml:49-56`.
- **Aceite**: empate ou ganho em acerto e custo, a regra já registrada.
- **Risco**: `tool_search` precede 9% das quebras de cache em uso ativo; medir com A2 antes de ligar.
  **Rollback**: `autoEnableToolSearch` volta a `false`.

### A11. Retenção de cache da OpenAI

- **O quê**: conferir se os modelos `openai-codex` em uso aceitam e já recebem retenção de 24h.
- **Onde**: `packages/ai/src/api/openai-responses.ts:79-87`, `openai-completions.ts:308`.
- **Evidência**: doc da OpenAI: `24h` é o padrão em gpt-5.5 e posteriores; medição: 5 a 9% de entrada sem cache
  nesses modelos contra 0% nos da Anthropic.
- **Como**: ler a resposta de uma sessão `openai-codex` e conferir o campo de retenção; se o modelo aceitar `24h`
  e o padrão do nycode ainda mandar "short", trocar o padrão para esses modelos.
- **Aceite**: entrada sem cache abaixo de 3% nas sessões `openai-codex`.
- **Risco**: a retenção longa guarda o prefixo por até 24h no provedor (política de retenção de dados).
  **Rollback**: voltar a "short".

## 7. O que não fazer

| proposta do relatório | motivo |
|:-|:-|
| instalar RTK, SQZ, Tokenjuice, Headroom, Context Mode ou similares | há equivalente nativo; empilhar cria a cascata que o próprio relatório condena; intake de terceiros exige aprovação item a item; medições independentes não acharam economia de custo (JetBrains, Quesma, Vibecoding, Dasein) |
| Serena, Codebase Memory MCP, jCodeMunch, Claude Context | licença (GPL-3.0, não comercial) ou infraestrutura extra; números só do autor; grafo aumenta contexto residente |
| LLMLingua, LLMLingua-2, SuperCompress | sem evidência em agentes de código com APIs de fronteira; latência extra; perda em erros, diffs e contratos |
| cache semântico (LiteLLM, GPTCache) | a doc do LiteLLM diz que repete respostas velhas em tráfego agêntico; AUC 0,62 a 0,74 em multi-turno |
| TOON | as saídas de ferramenta do nycode não são tabelas uniformes; avaliações independentes mostram acerto menor que JSON |
| Mem0 | a memória nativa já é limitada e não custa chamada de modelo; com modelo forte a memória externa não vence o contexto completo (arXiv:2610.29823) |
| regras de concisão extras (Caveman) | saída é 21% do custo e o `ponytail` já foi medido; JetBrains mediu -8,5% |
| ampliar os filtros do `bash-minimizer` | teto de 6,7% |

## 8. Erros e desatualizações do relatório

1. SuperCompress: 64,1% vale para 24 casos de agente; nos 390 casos o corte médio é ~3,6%.
2. Serena: a aplicação é GPL-3.0-or-later; o relatório não cita a licença.
3. SQZ: o modo padrão tem formatadores com perda; "sem perda" é opção.
4. Headroom v0.45.0 (não v0.44.0) e Python a partir de 3.11 (não 3.10); Token Optimizer (ooples) v7.11.0 (não
   7.4.4); Context7 com release em 27/11.
5. mcp2cli anuncia 96-99% (não 94-96%); jCodeMunch 96,3% (não 96,2%); cocaxcode tem 14 ferramentas (não 13).
6. Codebase Memory MCP: 164 linguagens; "99,2%/120x" não consta do README atual.
7. Caveman hoje é também um harness; as regras custam ~1.160 tokens (confirmado).
8. Gemini CLI: `PreCompress` é só consultivo, não altera a compressão.
9. Claude Code compacta em ~967 mil tokens em modelos de 1M: "compactar cedo" não é o padrão do mercado.
10. As citações chegaram como marcadores sem URL; nenhuma pôde ser seguida.
11. RTK, Headroom e Context Mode aparecem com potencial "alto" ou "muito alto"; as avaliações independentes de 2026
    mediram custo igual ou maior. O relatório não cita nenhuma delas.
12. TOON aparece como serialização "sem perda"; não perde dados, mas avaliações independentes mediram acerto menor.

## 9. Pendências fechadas e limites que restam

Fechado na segunda rodada (fontes em [fontes.md](fontes.md), "Rodada 2"):

| pendência | resultado |
|:-|:-|
| TOON, avaliação independente | achada: acerto abaixo de JSON; 43,1% em dados aninhados |
| plugins do Codex (`enabled_tools`, `default_tools_approval_mode`) | confirmado na documentação |
| hooks de plugin do ChatGPT | confirmado: o script precisa existir no ambiente de execução e passa por revisão |
| `claude mcp add --transport http` e `--scope user` | confirmado |
| preços do Context7 | 1.000 chamadas grátis por mês; Pro a US$ 10 por assento |
| limite do Jina Reader | 20 requisições por minuto sem chave, 500 com chave gratuita |
| "Writing effective tools for agents" | confirmado: 25.000 tokens por resposta de ferramenta no Claude Code; resposta concisa 72 contra 206 tokens |
| chamadas paralelas | evidência de mecanismo (arXiv:2609.29251); sem estudo em agente de código de fronteira |
| leitura de arquivo no Claude Code | 25.000 tokens por chamada, recusa arquivo inteiro acima de 256 KB (nycode: 2.000 linhas ou 50 KB) |
| Tokenade | o autor declara que o THOL não é independente; leitura de terceiro confirma os números e a ressalva |
| `cacheWarming: "idle"` | aquece a requisição inteira, por até 30 minutos, quando a economia esperada compensa |
| raciocínio antigo | a Anthropic mantém ou remove conforme o modelo; o nycode devolve os blocos com assinatura e só limpa com `contextManagement` |
| `tool_search` nativo | o nycode usa `defer_loading` nativo da OpenAI e da Anthropic onde o modelo aceita |
| principal x subagente | subagentes em primeiro plano somam US$ 403; a sessão do filho fica em diretório temporário |
| F-01 e F-03 | reproduzidos por execução |

O que resta, com o motivo:

- **Medições de terceiros por ferramenta** (três provedores, Hacker News e o catálogo de estudos de F. Bruniaux):
  RTK, Headroom, Context Mode, Caveman, Ponytail, squeez, Tokenjuice e Token Optimizer (ooples) têm ao menos uma
  medição de quem não é o autor, registrada em [fontes.md](fontes.md), "Rodada 5". Para mcp2cli há discussão de
  terceiros sem medição. Para SQZ, BrowseGrab e cocaxcode não existe estudo de terceiros publicado; o próprio
  relatório já os marcava como autorreportados, e o veredito de não adotar não usa esses números.
- **Poda de resultados antigos no Claude Code**: confirmada na documentação oficial (página de custos: "by compaction
  or by clearing old tool results from context", contada como "expected rebuild" do cache). A documentação não
  publica o gatilho nem a quantidade; esses detalhes vêm da análise de código de um usuário (issue #42542). O
  changelog oficial confirma ainda que resultados acima de 50 mil caracteres vão para disco e que o aviso de
  "arquivo inalterado" na releitura existiu e foi removido.
- **Subagentes em segundo plano**: o binário 2.0.3 não grava o uso deles (o `main` passa a gravar, em
  `extensions/subagent/index.ts:455-456, 704-708`). Estimativa a partir do que está gravado: 547 chamadas lançaram
  1.501 tarefas; ao custo médio medido de US$ 0,292 por execução em primeiro plano, são cerca de US$ 438 a mais. Com
  isso o total de 14 dias fica perto de US$ 5.400, e subagentes perto de US$ 840.
- **Efeito das flags do `main`**: o efeito em tokens foi medido reexecutando as funções reais do `main` sobre as
  sessões gravadas (seção 3 e [medicao.md](medicao.md), passo 9). O efeito no acerto só se mede com a suíte de A3,
  que é uma rodada paga e espera aprovação.
- **Decisões do dono**: aprovar A1, o custo de A3 e a remoção de código redundante em A5.

## 10. Fontes principais

Lista completa com citações literais em [fontes.md](fontes.md).

- Anthropic, advanced tool use: <https://www.anthropic.com/research/advanced-tool-use>
- Anthropic, programmatic tool calling: <https://platform.claude.com/docs/en/agents-and-tools/tool-use/programmatic-tool-calling>
- Anthropic, context editing: <https://platform.claude.com/docs/en/build-with-claude/context-editing>
- Anthropic, prompt caching: <https://platform.claude.com/docs/en/build-with-claude/prompt-caching>
- Anthropic, context management: <https://anthropic.com/news/context-management>
- OpenAI, tool search: <https://developers.openai.com/api/docs/guides/tools-tool-search>
- OpenAI, programmatic tool calling: <https://developers.openai.com/api/docs/guides/tools-programmatic-tool-calling>
- OpenAI, prompt caching: <https://developers.openai.com/api/docs/guides/prompt-caching>
- OpenAI, Assistants: <https://developers.openai.com/api/docs/assistants/migration>
- Cloudflare, Code Mode: <https://blog.cloudflare.com/code-mode-mcp>
- Claude Code: <https://code.claude.com/docs/en/model-config>, <https://code.claude.com/docs/en/env-vars>,
  <https://code.claude.com/docs/en/mcp>, <https://code.claude.com/docs/en/skills>
- Codex: <https://developers.openai.com/codex/config-file/config-sample.md>
- OpenCode: <https://docs.opencode.ai/docs/config>, <https://v2.opencode.ai/compaction>
- Gemini CLI: <https://github.com/google-gemini/gemini-cli/blob/main/docs/hooks/reference.md>
- MCP: <https://modelcontextprotocol.io/specification/2025-11-25/server/tools.md>
- LiteLLM: <https://docs.litellm.ai/docs/proxy/caching_semantic.md>
- JetBrains, Caveman: <https://blog.jetbrains.com/ai/2026/07/speak-to-ai-agents-like-cavemen-tosave-tokens>
- JetBrains, RTK: <https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/>
- Quesma, RTK: <https://quesma.com/blog/does-rtk-make-ai-coding-cheaper/>
- Vibecoding, cinco complementos: <https://www.vibecoding.cz/en/add-ons-that-promise-cheaper-claude-code-measured-on-84-runs/>
- Dasein, bench de compressão: <https://github.com/daseinlabs/code-compression-bench>
- Anthropic, writing tools: <https://www.anthropic.com/research/writing-tools-for-agents>
- Codex, plugins e hooks: <https://developers.openai.com/codex/plugins/build>, <https://developers.openai.com/codex/hooks>
- TOON, independente: <https://improvingagents.com/blog/toon-benchmarks>
- Papers: arXiv:2310.05736, 2310.06839, 2403.12968, 2604.02985, 2605.17932, 2611.01077, 2508.21433, 2602.11988,
  2607.17937, 2602.12670, 2610.11647, 2608.13568, 2609.29251, 2610.29823, 2611.24324, 2603.03306; Chroma,
  <https://research.trychroma.com/context-rot>
