# Fontes da auditoria de qualidade

Conferidas em 2026-12-01. Cada linha diz quem leu e como: **principal** (thread principal, página lida),
**subagente** (retorno de `perplexity-scout` ou `web-scout`, página lida por eles), **trecho** (só trecho de busca ou
resumo extraído por modelo, sem leitura da página). Uma busca sem resultado é "não achado", nunca "falso".

Provedores: Perplexity falhou nas 4 chamadas (cookies inválidos); usados Keenable, Exa e Parallel, mais `gh api` e
`web_fetch` como leitores. O Keenable devolveu 429 em 2 leituras e limite de taxa em 2 buscas, refeitas com Exa.
Os dois subagentes não tinham ferramenta de escrita: a evidência deles está só no retorno, resumido aqui.

## 1. Repositórios das ferramentas (API do GitHub, 2026-12-01)

Comando: `gh api repos/<repo>` e `gh api repos/<repo>/releases/latest`. `NOASSERTION` quer dizer que o GitHub não
classificou a licença; onde isso muda uma decisão, o arquivo de licença foi lido (notas abaixo da tabela).

| repositório | licença (GitHub) | último push | última release | data da release |
|:-|:-|:-|:-|:-|
| `oraios/serena` | NOASSERTION | 2026-11-27 | v2.1.0 | 2026-10-19 |
| `upstash/context7` | MIT | 2026-12-01 | @upstash/context7-mcp@4.9.1 | 2026-11-27 |
| `promptfoo/promptfoo` | MIT | 2026-12-01 | code-scan-action-0.2.3 | 2026-11-18 |
| `ast-grep/ast-grep` | MIT | 2026-12-01 | 0.51.3 | 2026-11-16 |
| `github/codeql-cli-binaries` | NOASSERTION | 2026-11-24 | v2.27.6 | 2026-11-24 |
| `pydantic/pydantic-ai` | MIT | 2026-12-01 | v2.77.0 | 2026-11-27 |
| `vibrantlabsai/ragas` | Apache-2.0 | 2026-11-14 | v0.4.4 | 2026-11-14 |
| `confident-ai/deepeval` | Apache-2.0 | 2026-12-01 | python-v4.2.4 | 2026-09-22 |
| `UKGovernmentBEIS/inspect_ai` | MIT | 2026-12-01 | 0.3.292 | 2026-11-23 |
| `langfuse/langfuse` | NOASSERTION | 2026-12-01 | v4.90.0 | 2026-11-30 |
| `Arize-ai/phoenix` | NOASSERTION | 2026-12-01 | arize-phoenix-v22.1.0 | 2026-11-26 |
| `stanfordnlp/dspy` | MIT | 2026-11-29 | 3.5.0 | 2026-11-10 |
| `567-labs/instructor` | MIT | 2026-11-30 | v1.18.0 | 2026-11-26 |
| `guardrails-ai/guardrails` | Apache-2.0 | 2026-12-01 | v0.11.0 | 2026-08-14 |
| `guidance-ai/guidance` | MIT | 2026-05-21 | 0.3.2 | 2026-03-18 |
| `guidance-ai/llguidance` | MIT | 2026-11-18 | - | - |
| `tree-sitter/tree-sitter` | MIT | 2026-12-01 | v0.27.2 | 2026-11-07 |
| `semgrep/semgrep` | LGPL-2.1 | 2026-12-01 | v1.187.0 | 2026-11-24 |
| `microsoft/playwright` | Apache-2.0 | 2026-12-01 | v1.65.1 | 2026-11-13 |
| `stryker-mutator/stryker-js` | Apache-2.0 | 2026-11-30 | v10.1.1 | 2026-10-23 |
| `HypothesisWorks/hypothesis` | NOASSERTION | 2026-11-30 | v6.170.27 | 2026-11-30 |
| `NVIDIA-NeMo/Guardrails` | NOASSERTION | 2026-11-27 | v0.25.0 | 2026-11-19 |
| `dottxt-ai/outlines` | Apache-2.0 | 2026-11-25 | 1.3.3 | 2026-08-06 |
| `truera/trulens` | MIT | 2026-11-30 | trulens-2.16.0 | 2026-10-19 |
| `Giskard-AI/giskard-oss` | Apache-2.0 | 2026-11-30 | giskard-scan/v1.0.2 | 2026-11-16 |
| `openai/evals` | NOASSERTION | 2026-04-14 | - | - |
| `openai/simple-evals` | MIT | 2026-04-22 | - | - |
| `SonarSource/sonarqube` | LGPL-3.0 | 2026-11-30 | 26.11.0.134175 | 2026-11-04 |
| `harbor-framework/terminal-bench-1` | Apache-2.0 | 2026-07-11 | - | - |
| `scaleapi/SWE-bench_Pro-os` | MIT | 2026-11-25 | v2.0.0 | 2026-09-22 |
| `LiveCodeBench/LiveCodeBench` | MIT | 2025-07-16 | - | - |
| `hcoles/pitest` | Apache-2.0 | 2026-11-16 | 1.30.2 | 2026-11-05 |
| `eth-sri/lmql` | Apache-2.0 | 2025-05-22 | v0.7.3 | 2023-10-14 |
| `cleanlab/cleanlab` | Apache-2.0 | 2026-01-13 | v2.9.0 | 2026-01-13 |
| `openai/openai-agents-python` | MIT | 2026-12-01 | v0.26.1 | 2026-11-30 |
| `potsawee/selfcheckgpt` | MIT | 2024-06-26 | 0.1.7 | 2024-03-10 |
| `shmsw25/FActScore` | MIT | 2025-04-13 | v0.2.0 | 2023-10-14 |
| `google-deepmind/long-form-factuality` | NOASSERTION | 2026-06-18 | - | - |
| `stanford-futuredata/ARES` | Apache-2.0 | 2025-03-28 | - | - |
| `braintrustdata/autoevals` | MIT | 2026-11-30 | js-0.6.0 | 2026-11-27 |
| `harbor-framework/harbor` | Apache-2.0 | 2026-12-01 | v0.27.0 | 2026-11-21 |

Notas:

- **Serena:** arquivo `LICENSE` lido: "SolidLSP under the MIT License and the Serena application under
  GPL-3.0-or-later"; "Distributions combining both are as a whole subject to the GPL". Releases: v1.7.0 em
  2026-08-09, v2.0.0 em 2026-10-13, v2.1.0 em 2026-10-19.
- **promptfoo:** a "última release" do GitHub é de uma action; o pacote é 0.126.0 (2026-11-18), MIT (registro npm).
- **PydanticAI:** v2.0.0 em 2026-06-23; v2.75.0 em 2026-11-25; última v2.77.0 em 2026-11-27.
- **Context7:** `@upstash/context7-mcp` 4.8.0 em 2026-11-24, 4.9.0 em 2026-11-26, 4.9.1 em 2026-11-27.
- **CodeQL CLI:** `LICENSE.md` lido: uso permitido em código sob licença aprovada pela OSI, pesquisa acadêmica e
  teste de consultas abertas. O `main` do Nycode já o usa pelo GitHub Actions.
- **Repositórios que mudaram de nome:** `explodinggradients/ragas` responde como `vibrantlabsai/ragas`;
  `Giskard-AI/giskard` como `Giskard-AI/giskard-oss`; `NVIDIA/NeMo-Guardrails` como `NVIDIA-NeMo/Guardrails`;
  `laude-institute/terminal-bench` como `harbor-framework/terminal-bench-1`.
- **SWE-bench Pro V2:** release `v2.0.0` de `scaleapi/SWE-bench_Pro-os`, 2026-09-22: "642 tasks across 11
  repositories"; "731 -> 642 tasks: 89 dropped after review; 529 instructions rewritten"; "214 test patches and 38
  gold patches revised". A pasta `v2/tasks/` tem 642 entradas (lida pela API de árvores do Git).

## 2. Alegações de plataforma do relatório

| id | alegação | veredito | fonte | data | trecho | leitura |
|:-|:-|:-|:-|:-|:-|:-|
| W1 | harnesses longos: dois modos de falha, lista "falhando", arquivo de progresso | confirmado | <https://www.anthropic.com/research/effective-harnesses-for-long-running-agents> | 2025-11-26 | "the agent tended to try to do too much at once"; "compaction isn't sufficient"; "initially marked as 'failing'" | subagente |
| W2a | OpenAI deixou o SWE-bench Verified | confirmado | <https://openai.com/index/why-we-no-longer-evaluate-swe-bench-verified/> | 2026-02-23 | "OpenAI recommends reporting results for SWE-bench Pro." | subagente |
| W2b | OpenAI recomenda o SWE-bench Pro | **divergente** | <https://openai.com/index/separating-signal-from-noise-coding-evaluations/> | 2026-07-08 | "we retract our earlier recommendation to adopt SWE-Bench Pro"; "we estimate that ~30% of SWE-bench Pro tasks are broken" | principal |
| W2c | SWE-bench Pro: 1.865 problemas, 41 repositórios | confirmado; divisões são pública, reservada e comercial | <https://arxiv.org/abs/2509.16941> | 2025-09-21 | "1,865 problems sourced from a diverse set of 41 actively maintained repositories" | subagente |
| W2d | (não está no relatório) SWE-bench Pro V2 | confirmado | <https://github.com/scaleapi/SWE-bench_Pro-os/releases/tag/v2.0.0>; <https://arxiv.org/pdf/2610.24206> | 2026-09-22 | "731 -> 642 tasks: 89 dropped after review" | principal (release); trecho (artigo) |
| W3 | Structured Outputs garante forma, não verdade | confirmado | <https://developers.openai.com/api/docs/guides/structured-outputs> | sem data | "Structured Outputs can still contain mistakes." | subagente |
| W4 | OpenAI Evals encerrado; migrar para Promptfoo | confirmado; data de somente leitura não lida | <https://developers.openai.com/api/docs/deprecations> | aviso 2026-06-03 | linha da tabela: desligamento "Nov 30, 2026", substituto "Promptfoo" | principal |
| W5a | OWASP: sem defesa infalível contra injeção | confirmado | <https://genai.owasp.org/llmrisk/llm01-prompt-injection/> | LLM01:2025 | "it is unclear if there are fool-proof methods of prevention for prompt injection" | subagente |
| W5b | OWASP: limitar agência, privilégio mínimo | confirmado | <https://genai.owasp.org/llmrisk/llm062025-excessive-agency/> | LLM06:2025 | "Limit the permissions that LLM extensions are granted to other systems to the minimum necessary" | principal |
| W6a | MCP: anotações de ferramenta não confiáveis; validar resultado | confirmado | <https://modelcontextprotocol.io/specification/2025-11-25/server/tools> | 2025-11-25 | "clients MUST consider tool annotations to be untrusted unless they come from trusted servers"; "Validate tool results before passing to LLM" | principal |
| W6b | MCP "Skills": rótulo de origem, sem execução local implícita | parcial | <https://modelcontextprotocol.io/extensions/skills/overview> | 2026-11 | "SEP-2640 is Final"; "Hosts MUST preserve both server identity and URI" | subagente; o resto, trecho |
| W7a | Anthropic: MCP remoto é risco de cadeia e de injeção | confirmado em parte | <https://code.claude.com/docs/en/mcp> | sem data | "Verify you trust each server before connecting it. Servers that fetch external content can expose you to prompt injection risk" | principal |
| W7b | Anthropic: ferramenta remota muda depois da aprovação | **não achado** na Anthropic; achado no OWASP | <https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html> | sem data | "Rug Pull Attacks: A server changes its tool definitions after initial user approval"; "Pin reviewed tool definitions using cryptographic hashes and require review when they change" | principal |
| W7c | Claude Code ao receber `list_changed` | (contexto) | <https://code.claude.com/docs/en/mcp> | sem data | "Claude Code fetches the updated list from that server, so you don't need to reconnect it" | trecho (Exa) |
| W7d | Anthropic: sandbox, credencial mínima, rede restrita | confirmado só em trecho | <https://platform.claude.com/docs/en/managed-agents/secure-deployment-risks> | sem data | "Smallest tool set, untrusted input kept away from powerful tools, approvals for risky actions"; "Limited networking" | trecho (Exa) |
| W8 | resposta de ferramenta com informação de alto sinal | confirmado | <https://www.anthropic.com/engineering/writing-tools-for-agents> | 2025-09-11 | "tool implementations should take care to return only high signal information back to agents" | principal |
| W9 | Terminal-Bench publica intervalo, tokens e custo | confirmado | <https://www.tbench.ai/> | sem data | colunas com "71.2% ± 2.9%", Tokens e Cost por agente e modelo; versão 4.1 | subagente |
| W10 | LiveCodeBench: problemas ao longo do tempo; quatro capacidades | confirmado | <https://arxiv.org/abs/2403.07974> | 2024-03 | "continuously collects new problems over time"; "self-repair, code execution, and test output prediction, beyond just code generation" | principal |
| W11a | SimpleQA: correto, incorreto, não tentado | confirmado | <https://openai.com/index/introducing-simpleqa/> | 2024-10-30 | "correct", "incorrect", "not attempted"; 4.326 perguntas | subagente |
| W11b | SimpleQA Verified: 1.000 perguntas | confirmado | <https://arxiv.org/abs/2509.07968> | 2025-09-09 | "a 1,000-prompt benchmark"; "noisy and incorrect labels, topical biases, and question redundancy" | principal |
| W11c | BrowseComp: respostas curtas, informação difícil | confirmado | <https://arxiv.org/abs/2504.12516> | 2025-04-16 | "predicted answers are short and easily verifiable against reference answers" | principal |
| W12 | OpenAI recomenda carga tardia de ferramenta | confirmado | <https://developers.openai.com/api/docs/guides/tools-tool-search> | sem data | "may help reduce overall token usage and cost" | principal |
| W13 | Codex: hooks de ciclo de vida, hooks em plugin | confirmado; bloqueio pelo `Stop` não lido | <https://learn.chatgpt.com/docs/hooks> | sem data | eventos "PreToolUse, PermissionRequest, PostToolUse, ..., Stop"; "Enabled plugins can also supply bundled hooks" | principal |

Não buscados ou não achados: limites de MCP por plano do ChatGPT; GPT-5 System Card; Semgrep MCP e "Guardian";
padrões do quality gate do SonarQube; preço do Langfuse; Braintrust, Galileo, Patronus e CodeRabbit.

## 3. Métodos e evidência independente

"Independente" quer dizer: medido por quem não é autor do método.

| id | método do relatório | o que a fonte mediu | fonte | independente | leitura |
|:-|:-|:-|:-|:-|:-|
| A | autocrítica: CoVe, Self-Refine, Reflexion, CRITIC, LATS | sem sinal externo, não melhora e às vezes piora: "LLMs struggle to self-correct their responses without external feedback, and at times, their performance even degrades" | Huang et al., ICLR 2024, <https://arxiv.org/abs/2310.01798> | sim: Kamoi et al., TACL 2024 (<https://aclanthology.org/2024.tacl-1.78>); arXiv 2607.28576 (orçamento igual: perdem para amostragem repetida). Sem replicação achada para CoVe e LATS | principal (Huang, resumo); subagente (demais) |
| B | SelfCheckGPT | detecção em 238 passagens do GPT-3; o artigo não documenta a falha com alucinação estável | <https://arxiv.org/abs/2303.08896> | só secundária | subagente |
| C | FActScore, SAFE, ARES | precisão de fatos atômicos; SAFE concorda com humanos em 72%; ARES usa cerca de 150 anotações | <https://arxiv.org/abs/2305.14251>; <https://arxiv.org/abs/2403.18802> | não buscada | subagente |
| D | juiz LLM | autopreferência e viés de família; alinhamento com humanos abaixo do teto entre humanos | <https://arxiv.org/abs/2604.06996> | sim, vários grupos | subagente (resumo) |
| D2 | juiz LLM para falsa conclusão | "no configuration across 5 judges, 5 prompt strategies, and full task specifications exceeds AUROC 0.65"; "Judges rely on surface completion proxies" | Advani, <https://arxiv.org/abs/2606.09863>, 2026-06-01 | autor único; sem replicação buscada | principal (resumo) |
| E1 | falsa conclusão em agentes | "75.8% among AppWorld self-assessing coding-agent trajectories with explicit status claims"; "Among 435 work reports that we separately sample and annotate, 37.24% contain at least one unfaithful claim" | <https://arxiv.org/abs/2606.09863>; <https://arxiv.org/abs/2611.25760> | sim: dois grupos | principal (resumos) |
| E2 | trava de verificação antes de encerrar | type checker bloqueando a entrega: conclusão ruim aceita cai de 11 em 12 para 1 em 12 (12 defeitos sintéticos, uma semente); LangChain: 52,8 para 66,5 com um pacote de mudanças, sem ablação do checklist | <https://github.com/ianbarber/lsps-for-llms/blob/main/REPORT.md>; <https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering> | não: só os autores | subagente |
| F1 | debate entre agentes | "MAD often fail to outperform simple single-agent baselines such as Chain-of-Thought and Self-Consistency, even when consuming significantly more inference-time computation" | Zhang et al., <https://arxiv.org/abs/2502.08788> | sim: arXiv 2609.35875 e 2605.00914 (2 a 3,4 vezes os tokens), lidos no resumo por subagente | principal (resumo) |
| F2 | vários revisores de código | "Ensembles hurt F1"; "The models largely detect the same bugs" (Haiku sozinho F1 0,365; união com outro modelo 0,304 a 0,333; n=150). Tabela incoerente com a definição de união | <https://arxiv.org/html/2606.15689>, seção 4.7 | contrária: blog do GitHub de 2026-11-30 diz que revisores de modelos complementares ganham (61,3% para 66,2%), fonte de fornecedor | principal (texto); subagente (GitHub) |
| G | teste por propriedade e mutação com código de LLM | cobertura alta não implica teste forte; PBT agêntico: 56% dos relatos eram bugs válidos | <https://arxiv.org/abs/2510.09907>; <https://arxiv.org/abs/2611.15920> | parcial | subagente |
| H1 | defesa de injeção por delimitador ou instrução | "we bypass 12 recent defenses ... with attack success rate above 90% for most; importantly, the majority of defenses originally reported near-zero attack success rates" | Nasr et al., <https://arxiv.org/abs/2510.09023>, 2025-10-10 | sim (independente dos autores das defesas) | principal (resumo) |
| H2 | defesa por desenho | CaMeL resolve 77% das tarefas com garantia, contra 84% sem defesa, a cerca de 2,8 vezes os tokens; "trifeta letal" (Willison, 2025-06-16) | <https://arxiv.org/abs/2503.18813> | não buscada | subagente |
| H3 | resultado de ferramenta como dado | "Treat every tool response as untrusted data, including responses from approved servers"; "Use tag stripping and instruction-pattern detection only as additional filtering or alerting measures" | OWASP MCP Security Cheat Sheet | guia, não medição | principal |

## 4. Fontes internas usadas

- `docs/bench/sota-2026-11-25.md`: acerto e custo do Nycode contra as referências guardadas; saturação das suítes.
- `docs/bench/baseline-main-2026-11-30.md`: baseline e A/B das flags de classe B.
- `bench/metrics/README.md`: definição de falso sucesso, amostra rotulada à mão, regra de afirmação.
- `docs/bench/169-poder-cc-2026-11-24.md`: poder estatístico das suítes saturadas.
- `../economia-contexto-2026-12-01/README.md`: achado F-02 (sem suíte de sessão longa) e ação A3.
