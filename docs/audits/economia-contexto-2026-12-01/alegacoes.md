# Registro de alegações do relatório (T01 a T38)

Cada alegação factual que o relatório faz sobre uma ferramenta, com o resultado da verificação. Fontes e citações
literais em [fontes.md](fontes.md). Estados:

- **confirmado**: a fonte primária lida afirma o mesmo.
- **confirmado (autor)**: o número existe, mas quem mediu foi o próprio projeto.
- **divergente**: a fonte primária diz outra coisa; o valor certo está na linha.
- **contrariado**: uma medição de terceiros achou o contrário.

| ID | alegação do relatório | estado | fonte |
|:-|:-|:-|:-|
| T01 | Tool Search é recurso oficial da Responses API, com carga sob demanda | confirmado | developers.openai.com, guia `tools-tool-search` |
| T01 | a documentação recomenda namespaces | confirmado | mesma página: "we recommend using namespaces or MCP servers" |
| T02 | Programmatic Tool Calling é oficial e roda código em ambiente isolado | confirmado | developers.openai.com, guia `tools-programmatic-tool-calling` |
| T03 | Tool Search e PTC são recursos oficiais da Anthropic | confirmado | anthropic.com/research/advanced-tool-use; platform.claude.com |
| T03 | exemplo de ~150 mil para ~2 mil tokens | divergente | o post de 2025-11-24 traz 85% com Tool Search e 37% com PTC; o exemplo citado não está nele |
| T04 | Code Mode publicado em fevereiro de 2026; 1,17 milhão para ~1.000 tokens em 2.500+ endpoints | confirmado (autor) | blog.cloudflare.com/code-mode-mcp (2026-02-20); README de cloudflare/mcp: 1.170.523 tokens, 2.594 ferramentas |
| T05 | Apache-2.0; Python, TypeScript e Rust; ativo em 2026 | confirmado | GitHub: Apache-2.0, v0.40.2 em 2026-11-24 |
| T05 | poucas metatools e schema sob demanda | confirmado | README: `get_tool_schema`, `invoke_tool`, `list_tools` |
| T05 | (sem número no relatório) 70-97% divulgado pela Atlassian | confirmado (autor) | blog da Atlassian (2026-03-30): 17.600 → 3.900, 3.300, 2.200 e 500 tokens; terceiro (Pablo IB, 2026-06-07) aponta falta de benchmark reproduzível |
| T06 | o projeto divulga ~94-96% | divergente | README: "Save 96–99%" |
| T06 | sem replicação independente | confirmado | três provedores e Hacker News: há discussão de terceiros (Show HN, 96 comentários) pedindo prova de acerto, mas nenhuma medição |
| T07 | proxies que filtram ferramentas visíveis | confirmado | team-attention/mcproxy (MIT); respawn-app/tool-filter-mcp (MIT) |
| T08 | Apache-2.0; Rust; macOS, Linux e Windows | confirmado | GitHub: Apache-2.0, v1.3.0 em 2026-11-30 |
| T08 | 60-90% em comandos suportados | confirmado (autor) e contrariado no custo | descrição do repositório; JetBrains (+7,6% de custo), Quesma (sem diferença clara; +17% com DeepSeek), Dasein (+19% por tarefa resolvida) |
| T08 | mecanismo simples, local e auditável | confirmado | README: hook reescreve o comando; filtro que falha devolve o bruto |
| T09 | Rust, local, licença dual Apache/MIT | confirmado | GitHub: `LICENSE-APACHE` e `LICENSE-MIT`, v2.2.0 |
| T09 | média de 24,7% e até 92% em conteúdo repetido | confirmado (autor) | README: 3.003 compressões; página de benchmark do autor: 18,9% na sessão de exemplo |
| T09 | deduplicação sem perda | divergente | o modo padrão usa formatadores com perda; sem perda é `SQZ_LOSSLESS=1` |
| T09 | (o relatório diz "autorreportado") | confirmado | três provedores, Hacker News e o catálogo de estudos de terceiros de F. Bruniaux: nenhum estudo de quem não é o autor |
| T10 | determinístico, com acesso ao bruto | confirmado | README e `docs/spec.md`: `--raw`, `--store`; "output-fixture measurements, not conversation replay" |
| T10 | evidência independente limitada | confirmado | relato de contribuidor (PR #32: 69,5% numa execução; issue #31: ~40% das chamadas ficam sem compactação) e uma medição de concorrente (ooples PR #370: -13,9% contra o controle) |
| T11 | Apache-2.0; Python 3.10-3.14 | divergente | Apache-2.0 confirmado; `pyproject.toml`: `requires-python = ">=3.11"` (3.11 a 3.14) |
| T11 | release v0.44.0 em 2026-11-09 | divergente | v0.45.0 em 2026-11-22 |
| T11 | 21-57% em quatro cenários; mais de 90% em JSON e logs repetitivos | confirmado (autor) e contrariado no custo | README; Dasein +42% por tarefa resolvida; Vibecoding -2% (ruído); ritza -24,6% só na tarefa pesada |
| T11 | a compressão pode prejudicar o cache de prefixo | confirmado | README: `CacheAligner`; modo `cache` contra modo `token` |
| T12 | local; Node 24.15+; Elastic License 2.0 | confirmado | LICENSE e README |
| T12 | mediana de 99,4% menos bytes | confirmado (autor) e contrariado no uso | README: 36 linhas de bench; Vibecoding: zero chamadas em 12 execuções e 14.500 tokens a mais no início |
| T13 | até 20x em alguns benchmarks | confirmado | arXiv:2310.05736 |
| T14 | +21,4% em NaturalQuestions com ~4x menos tokens | confirmado | arXiv:2310.06839 (GPT-3.5-Turbo) |
| T15 | 3-6x mais rápido; ACL 2024 | confirmado | arXiv:2403.12968 |
| T15 | estudo independente de 2026: até 18% dentro de uma janela operacional | confirmado | arXiv:2604.02985 (modelos abertos em GPU própria) |
| T16 | MIT; proxy e serviço hospedado | confirmado | GitHub: MIT, v0.5.37 |
| T16 | ~64,1% num benchmark de 390 casos; ~5,8 s p50 | divergente | 64,1% é em 24 casos; nos 390 o corte médio é ~3,6%; 5,8 s confirmado |
| T17 | LSP, mais de 40 linguagens, plugin JetBrains | confirmado | README |
| T17 | sem benchmark independente robusto | confirmado | sovgrid (N de 3 a 5, modelos locais): +50% a +158% de tokens; dev.to (autor concorrente): 0,85 de acerto em tarefas difíceis |
| T17 | (omitido) licença | divergente | LICENSE: aplicação sob GPL-3.0-or-later |
| T18 | binário local, MCP, 158 linguagens | divergente | badge do README: 164 |
| T18 | ~99,2% ou 120x em cinco consultas | divergente | não consta do README atual; o preprint citado fala em 10x menos tokens |
| T19 | via `uvx`; grátis não comercial, licença comercial à parte | confirmado | LICENSE própria, versão 1.3 de 2026-11-23 |
| T19 | 96,2% menos tokens por busca em 15 buscas | divergente | README: 96,3% (autor) |
| T20 | Zilliz; embeddings e Milvus; aceita Ollama | confirmado | README: exige banco vetorial; fornecedores de embedding: OpenAI, VoyageAI, Ollama, Gemini |
| T21 | MIT; CLI, skill e MCP; backend fechado | confirmado | README: "API backend, parsing engine, and crawling engine — are private" |
| T21 | releases até 2026-11-24 | divergente | `@upstash/context7-mcp@4.9.1` em 2026-11-27 |
| T21 | camada gratuita e planos pagos | confirmado | context7.com/plans: 1.000 chamadas grátis por mês; Pro a US$ 10 por assento |
| T22 | Apache-2.0; CLI em Rust; skill e MCP | confirmado | GitHub: Apache-2.0, v0.45.0; `agent-browser mcp` |
| T23 | AGPL-3.0 no núcleo; cloud e self-host; MCP | confirmado | GitHub: AGPL-3.0, v2.11.0; `firecrawl-mcp-server` é MIT |
| T24 | Apache-2.0; hospedado e self-host | confirmado | GitHub; README: imagem Docker local |
| T24 | sem benchmark robusto | confirmado | nenhum achado; 20 requisições por minuto sem chave |
| T25 | pequeno e experimental; ~500-1.500 tokens por passo, 5-8x menos | confirmado (autor) | README; 8 estrelas, parado desde 2026-04; sem terceiros |
| T26 | Apache-2.0; ativo em novembro de 2026; repo MCP arquivado | confirmado | GitHub: push em 2026-11-27; `mem0-mcp` com `archived=true` |
| T26 | o pipeline usa LLM e embeddings | confirmado | README: "one LLM call"; entidades "embedded" |
| T27 | estado explícito, checkpoints e sumarização | confirmado | docs.langchain.com: aparar, apagar ou resumir mensagens |
| T28 | cache reduz custo e latência, não a janela lógica | confirmado | developers.openai.com, guia `prompt-caching` |
| T29 | a documentação alerta para cache semântico em tráfego agêntico | confirmado | docs.litellm.ai: "will replay stale responses" |
| T30 | desenvolvimento desacelerado | confirmado | última release 0.1.44 em 2024-08-01 |
| T31 | MIT; especificação aberta; JSON pode vencer em dados aninhados | confirmado | README: "compact JSON often wins outright" |
| T31 | (omitido) efeito no acerto | contrariado | improvingagents.com: acerto abaixo de JSON; 43,1% em dados aninhados |
| T32 | MIT; ativo em novembro de 2026 | confirmado | GitHub: v0.40.19 em 2026-11-26 |
| T33 | consolida uso de Claude Code, Codex, OpenCode, Gemini e outros | confirmado | README: também Amp e mais um agente |
| T34 | biblioteca oficial da OpenAI | confirmado | GitHub: MIT, 0.14.0 |
| T35 | 13 ferramentas e hooks | divergente | README: 14 ferramentas, 9 comandos, 4 hooks; 3 estrelas; sem terceiros |
| T36 | release 7.4.4 em outubro de 2026 | divergente | v7.11.0 em 2026-11-14 |
| T36 | 7 de 7 tarefas com ~0,71x do custo | confirmado (autor) | README; terceiros: ComputingForGeeks -23% de tokens numa tarefa (N=1); no THOL o modo `enforce` custou 1,471x o controle |
| T37 | open source; benchmark THOL próprio | confirmado | tokenade.net: "it is not independent"; leitura de terceiro confirma números e ressalva |
| T38 | skill e proxy; Apache/MIT | confirmado | README: "Apache-2.0, whole repo"; `LICENSE-MIT` cobre versões antigas; hoje também é um harness |
| T38 | ~1.160 tokens de regras | confirmado | README: "The rules cost about 1,160 tokens of input" |
| T38 | (omitido) efeito real em agentes | contrariado | JetBrains: -8,5% de saída; Vibecoding: +5% (ruído) |

Contagem: 67 alegações em 38 ferramentas. Por estado: confirmado: 44; divergente: 13; confirmado (autor): 5; confirmado (autor) e contrariado no custo: 2; contrariado: 2; confirmado (autor) e contrariado no uso: 1. Nenhuma ficou sem estado.
