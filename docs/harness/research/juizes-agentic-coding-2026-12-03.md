<!-- markdownlint-disable -->

# Juízes imparciais sobre os três relatórios de agentic coding (2026-12-03)

Plano: `~/.nycode/agent/plans/2026-12-03-01a239b7.md`. Rascunho e evidências brutas: `/tmp/juizes-agentic/`.

Artefatos avaliados:

- `relatorio-sota-agentic-coding-2026-12-03.md`: Gemini Deep Research, 348 entradas (fonte `gemini`).
- `agentic-coding-350-links-2026-12-02.md`: curadoria de 350 links (fonte `links350`).
- `relatorio-agentic-coding-3de3-2026-12-03.md`: "Relatório 3/3", 120 itens nos blocos CSV mais 2 alertas (fonte `r3`).

## Progresso

- [x] 1. Salvar o 3/3 e extrair as 818 entradas
- [x] 2. Checar links, estrelas e licenças
- [x] 3. Cruzar com vereditos e inventário
- [x] 4. Classificar técnica e dono dos restantes
- [x] 5. Clonar e escanear a lista curta
- [x] 6. Painéis R e Q: afirmações dos relatórios
- [x] 7. Painel T: amostra da triagem do autor
- [x] 8. Painéis C: lotes da lista curta
- [x] 9. Escrever o relatório e as propostas
- [x] 10. Revisão do plano executado
- [x] 11. Capturar lição no IA-Brain

## Surpresas

- Tarefa 1: o 3/3 traz 2 linhas de alerta (Roo Code, Continue) fora dos blocos CSV. Elas foram extraídas como fonte `r3-alerta` para a checagem de contradições e não entram na contagem de 120.
- Tarefa 1: 12 entradas do Gemini (Frente 7, receitas 11 a 22) não têm URL. São prompts escritos na própria tabela e ficam fora da checagem de links.
- Tarefa 2: na primeira passada, a extração leu `74.944★` como 74 (ponto como separador de milhar) e tratou `github.com/mcp/...` e `github.com/orgs/...` como repositórios. Corrigi os dois casos e rodei de novo, reaproveitando as respostas da API (`checar.py`).
- Tarefa 2: o GitHub devolve `license: null` ou `NOASSERTION` para 11 repositórios cuja licença o Gemini declara. Contei esses casos como indeterminados, não como divergência.
- Tarefa 2: 5 das 6 entradas com estrelas fora da margem não são erro do relatório. Em 4 delas o número declarado é de outro repositório citado na mesma linha: gemini-1-42 ("Core 4,8k★"), gemini-3-39 (`browser-use/browser-use`, 122 657★ na API), gemini-3-47 (MarkItDown) e gemini-4-47 (i-have-adhd). Na quinta, r3-4-16 (agentmemory), a URL aponta para um guia, então não há o que comparar. Sobra 1 erro real: gemini-1-23.
- Tarefa 7: o Painel T achou erro em 2 de 8 decisões das lanes. A T2 (`mcp-health-check.js` do ECC) foi marcada como COBERTO, mas a técnica não existe no inventário. A T5 (`agent-skills.instructions.md` do awesome-copilot) foi marcada como FORA_ESCOPO.
- Tarefa 8: o juiz3 do lote-04 devolveu um array JSON com um objeto dentro, em vez de um objeto. O `veredito.py` aceitou a cédula e contou os votos. O `tabelas.py` desembrulha o array ao citar.
- Tarefa 6: os três votos de Q4 ficaram sem evidência conferida pelo `veredito.py`, embora dois juízes citem a mesma subpágina. O critério ficou INCONCLUSIVE por falta de citação que o script consiga conferir, não por divergência entre os juízes.
- Tarefas 6 a 8: os juízes Sonnet fizeram de 0 a 11 buscas, contra um orçamento de 15 a 25.

## Log de decisões

- Tarefa 1: o 3/3 foi salvo verbatim, a partir da mensagem do dono, com nota de proveniência (A8). A URL com `∶` (U+2236) na linha 7 do CSV de prompts foi mantida. A extração a marca como `malformada`.
- Tarefa 5: o plano diz "caminho de uso" sem defini-lo. Defini como o primeiro comando de instalação do README. Ocorrências de `curl|sh` em scripts de CI, de teste ou em seções secundárias não disparam AC4. Por isso o `rtk-ai/rtk` passa: o primeiro comando dele é `brew install rtk` (README.md:74), e o `curl|sh` aparece só na l. 86. Telemetria ligada por padrão com opt-out documentado não dispara AC4. Ela fica para o K1 dos juízes (caso do headroom, README.md:668-676). Telemetria desligada por padrão também não dispara (authsome: `analytics_enabled` exige `env == prod` e chave PostHog, `server/config.py:84-86`).
- Tarefa 4: eram 441 itens RESTANTE, mais que os ~200 previstos pelo plano (4 lanes de ~50). Fiz duas mudanças:
  - Troquei as lanes `Explore` por 4 lanes `swarm-worker` (Sonnet, effort limitado a medium) de cerca de 105 itens cada. Cada lane grava sua linha em `t4/lane-N.jsonl` e devolve só contagens, o que mantém o contexto da sessão principal enxuto.
  - As lanes leram trechos locais (`meta/`, README ou o arquivo, até 3 500 caracteres, baixados por `meta.py`) sem acesso à rede.
  - Os 23 exemplos do pi foram classificados por código: o arquivo existe em `packages/coding-agent/examples/extensions/`, então são COBERTO.
- Tarefa 3: nenhum item ficou EM_JULGAMENTO. A rodada de frontend terminou antes desta etapa e seus vereditos estão em `~/.nycode/agent/docs/records/2026-12-03-juizes-frontend.md`, que entrou como registro anterior. Os ids de candidato foram mapeados para repositório por `/tmp/juizes-frontend/candidatos.json`.
- Tarefa 3: um item só herda veredito (JA_JULGADO) quando o repositório aparece numa linha de tabela de veredito. Citações em prosa ou em listas de fontes não contam. Para caminhos dentro de um repositório, a linha também precisa conter o nome do caminho como token. Os registros `superpowers-2026-12-02.md` e `2026-12-02-agent-browser-intake.md` valem para o repositório inteiro.
- Tarefa 3: NO_INVENTARIO compara o nome do item com as entradas de primeiro nível das raízes do inventário e de seus diretórios contêiner (`agents`, `skills`, `commands`, `rules`, `instructions`, `prompts`, `extensions`). Nomes genéricos como `hooks`, `rules` e `reference` ficam de fora.
- Tarefa 3: o item único é a URL principal de cada entrada, ou o `owner/repo` declarado no nome quando a URL principal está fora do GitHub (por exemplo, Claude HUD aponta para um diretório de terceiros). Repositórios renomeados foram unificados pelo `full_name` da API.
- Tarefa 2: o `curl` leva um User-Agent de navegador para que um bloqueio simples de bot não vire MORTO. Uma entrada só conta como viva quando todas as suas URLs respondem.
- Tarefa 8: agrupei os 16 candidatos em 4 lotes por tema (5, 5, 3 e 3) em vez de lotes fixos de 5. Os critérios usam os ids `K1_<id>` a `K5_<id>`, e cada candidato tem seu `CRITERIOS-<id>.json` para o veredito individual (D2).
- Tarefa 9: os destinos propostos são estes:
  - gateguard-fact-force: HARNESS oculto, fixado no SHA, opt-in, com A/B próprio.
  - ast-grep: HARNESS com binário de versão fixa e nota de roteamento numa skill existente.
  - attester: nenhum destino.
  - hookify e context-mode: ficam só como IDEIA, na opinião rotulada.

## Resultados

### Tarefa 1: extração

`/tmp/juizes-agentic/extrair.py` gerou `entradas.json`: gemini=348, links350=350, r3=120 e r3-alerta=2, num total de 820. Isso dá 717 chaves de URL distintas: 266 repositórios GitHub e 80 URLs fora do GitHub. Há estrelas declaradas em 129 entradas do Gemini e 30 do 3/3, e licença declarada em 137 do Gemini.

### Tarefa 2: checagem determinística

`checar.py` fez 663 consultas à API do GitHub (270 repositórios e 393 caminhos) e 100 `curl`. O resultado está em `checagem.json`, e as listas completas em `/tmp/juizes-agentic/resumo_checagem.md`. São 868 URLs: 855 vivas, 3 mortas, 6 com caminho morto, 1 malformada, 2 bloqueadas e 1 com erro de DNS ou timeout.

| fonte | entradas com URL | todas vivas | alguma morta | estrelas na margem ±25% (após ajuste) | licença igual (API determinada) | "verificado: sim" vivas | "verificado: não" vivas |
|---|---|---|---|---|---|---|---|
| gemini | 336 | 332 (99%) | 3 | 123/124 (99%) | 122/123 (99%) | n/a | n/a |
| links350 | 350 | 347 (99%) | 3 | n/a | n/a | n/a | n/a |
| r3 | 120 | 114 (95%) | 4 | 27/27 (100%) | n/a | 91/95 (96%) | 23/25 (92%) |

Por frente, as piores taxas de entradas vivas são r3 Prompts (21/24) e links350 Extensões (47/50). As demais frentes ficam entre 92% e 100%.

URLs mortas:

- gemini-5-8 (l. 304): `AnswerDotAI/llms-txt/blob/main/nbs/index.qmd` (caminho).
- gemini-6-38 (l. 390): `managoat/fountain/issues/1196`. O repositório agora se chama `managoat/managoat` e a issue dá 404.
- gemini-7-42 (l. 472): `ONSdigital/awesome-copilot-ons/.../breakdown-test.prompt.md` (404).
- links350-3-11 (l. 122): marketplace `Codium.codium` (404).
- links350-3-42 e 3-45 (l. 153, 156): dois exemplos em `earendil-works/pi/.../examples/extensions/` (caminhos).
- r3-2-16 (l. 123): `ulukaya/pawl` (404). O próprio 3/3 marcava como "não" verificado.
- r3-7-6 e 7-8 (l. 336, 338): `anomalyco/opencode/tree/dev/.../session/prompt` (o caminho não existe em `dev`).
- r3-7-7 (l. 337): URL malformada (`https∶//`). A URL da tabela, no SHA `c5db39f`, existe (`beast.txt`).

Licença: a única divergência real é gemini-3-5, `Kilo-Org/kilocode`, com Apache-2.0 declarada e MIT na API.

Estrelas: a única divergência real é gemini-1-23, `open-gsd/gsd-core`. O relatório declara ~64,1k★, mas a API mostra 12 022. O número corresponde ao `gsd-build/get-shit-done` (64 093★), que está arquivado.

Repositórios arquivados que os relatórios tratam como ativos:

| repositório | último push | citado em | leitura |
|---|---|---|---|
| `RooCodeInc/Roo-Code` | 2026-05-15 | gemini-3-6 (l. 176, ativo), r3 alerta (encerrado) | a API confirma o 3/3; o Gemini erra |
| `gsd-build/get-shit-done` | 2026-05-31 | r3-4-11, r3-7-20 (tier A/B, ativo) | o 3/3 erra; o Gemini aponta o sucessor `open-gsd/gsd-core` |
| `microsoft/vscode-copilot-chat` | 2026-05-20 | gemini-3-3 | repositório arquivado; a extensão pode seguir viva no marketplace |
| `daytonaio/daytona` | 2026-07-24 | links350-4-20 | arquivado |
| `hex/claude-guard` | 2026-11-08 | gemini-2-5 | arquivado |

Contradição que a API não decide: `continuedev/continue`. O 3/3 diz "descontinuado em jun/2026", e o Gemini (l. 177) lista como ativo. Na API o repositório não está arquivado, teve push em 2026-12-03 e se descreve como "open-source coding agent". Pode ter havido uma mudança de produto que a API não mostra, então a contradição fica em aberto.

### Tarefa 3: triagem determinística

`triagem.py` reduziu as 820 entradas a 678 itens únicos. Desses, 70 aparecem em mais de uma fonte.

| status | itens | gemini | links350 | r3 | em 2+ fontes |
|---|---|---|---|---|---|
| MORTO | 7 | 2 | 3 | 2 | 0 |
| BLOQUEADO | 2 | 0 | 0 | 2 | 0 |
| ARQUIVADO | 5 | 2 | 1 | 1 | 1 |
| SEM_LICENCA | 23 | 7 | 13 | 2 | 1 |
| INATIVO | 76 | 22 | 40 | 4 | 10 |
| JA_JULGADO | 40 | 13 | 17 | 1 | 9 |
| EM_JULGAMENTO | 0 | | | | |
| NO_INVENTARIO | 10 | 2 | 5 | 3 | 0 |
| FONTE | 74 | 45 | 10 | 16 | 3 |
| RESTANTE | 441 | 158 | 210 | 27 | 46 |

Os itens que contam em 2+ fontes estão só na coluna "em 2+ fontes", não nas colunas por fonte.

Achados:

- SEM_LICENCA inclui `trailofbits/claude-code-config`, a base de 9 dos 120 itens do 3/3 e da afirmação Q3 do Painel Q. A API não detecta licença nele (Shell). Copiar não é permitido, mas ideias ainda podem ser aproveitadas.
- SEM_LICENCA também pega `anthropics/skills` e `vercel-labs/agent-skills`, que têm licença por subdiretório e nenhuma na raiz. Para a API, nenhum dos dois tem licença.
- NO_INVENTARIO acerta peças que o Nycode já tem:
  - `ralph-loop`: `packages/coding-agent/resources/ralph-loop`.
  - `code-review`: `resources/commands/code-review.md`.
  - output styles: `src/extensions/output-styles`.
  - `browser-harness`: skill pessoal.
  - `semgrep`.
  - quatro exemplos do pi (`claude-rules`, `git-checkpoint`, `plan-mode`, `subagent`).
- Os 23 caminhos `earendil-works/pi/.../examples/extensions/*` que sobraram como RESTANTE existem no Nycode com o mesmo nome em `packages/coding-agent/examples/extensions/`, porque o Nycode deriva do pi. Eles ficam para a tarefa 4.

### Tarefa 4: classificação dos restantes

Dos 441 itens RESTANTE, 209 ficaram COBERTO, 212 FORA_ESCOPO e 20 LISTA_CURTA. Com 20, a lista curta não precisou de corte, e nenhum item foi para FILA. Os 186 `dono` atribuídos pelas lanes são `arquivo:linha` reais: um script conferiu que o arquivo existe e que a linha cabe nele.

Limites que as próprias lanes declararam, e que o Painel T existe para medir:

- os 80 itens `wshobson/agents` foram classificados pelo nome e pela descrição;
- muitos `dono` apontam para a linha `description:` da peça, não para o trecho da técnica;
- na lane 3, 11 dos 12 itens LISTA_CURTA tiveram menos de 2 termos de busca no inventário.

| item | técnica (lane) | tema | medição no trecho | estrelas | entradas |
|---|---|---|---|---|---|
| `affaan-m/ecc/scripts/hooks/gateguard-fact-force.js` | gate que força investigar fatos antes da primeira edição | verificação | - | 315 585 (repo) | links350-2-8 |
| `affaan-m/ecc/scripts/hooks/governance-capture.js` | captura eventos de governança (segredo, violação) | segurança | - | idem | links350-2-18 |
| `affaan-m/ecc/scripts/hooks/post-edit-format.js` | formata o arquivo após a edição | verificação | - | idem | links350-2-6 |
| `affaan-m/ecc/scripts/hooks/session-activity-tracker.js` | métricas de atividade por ferramenta | outro | - | idem | links350-2-30 |
| `affaan-m/ecc/scripts/hooks/skill-run-tracker.js` | telemetria de execuções de skill | outro | - | idem | links350-2-29 |
| `agentrhq/authsome` | gateway de credenciais; o agente nunca vê o segredo | segurança | - | 109 | gemini-4-41 |
| `ai-openshell/openshell` | runtime sandbox para agentes | segurança | - | 22 165 | gemini-4-34 |
| `anthropics/claude-plugins-official/plugins/claude-code-setup` | recomenda hooks, skills e MCP escaneando o repo | outro | - | 49 040 (repo) | r3-1-8 |
| `anthropics/claude-plugins-official/plugins/hookify` | regras de hook em markdown criadas a partir da conversa | segurança | - | idem | r3-1-5, r3-2-5 |
| `anthropics/sandbox-runtime` | sandbox de runtime com limites de fs e rede | segurança | - | 7 384 | gemini-4-35 |
| `ast-grep/ast-grep` | busca e reescrita estrutural por AST | outro | - | 16 840 | gemini-4-25, links350-4-32 |
| `containers/bubblewrap` | sandbox sem privilégios via namespaces | segurança | - | 9 720 | links350-4-23 |
| `gastownhall/beads` | issues em grafo como memória do agente | memória | - | 29 343 | gemini-4-22 |
| `github/awesome-copilot/instructions/attester-verify-packages.instructions.md` | verificar nomes de pacote contra oráculo antes de instalar | verificação | - | 41 802 (repo) | links350-5-43 |
| `headroomlabs-ai/headroom` | comprime saídas de ferramentas e logs antes do LLM | contexto | 20% menos tokens em agentes de código | 81 425 | gemini-1-31 |
| `kenn-io/agentsview` | busca e analytics de sessões e custo | memória | - | 6 597 | gemini-4-13 |
| `mksglu/context-mode` | saída de ferramentas fora do contexto com busca FTS5 | contexto | 99% menos bytes | 34 711 | gemini-1-32 |
| `rtk-ai/rtk` | hook que comprime a saída de comandos | contexto | 60-90% menos tokens | 88 644 | gemini-2-41 |
| `superradcompany/microsandbox` | microVM sandbox para código de agentes | segurança | - | 9 302 | gemini-4-37 |
| `vaporif/parry-guard` | scanner de prompt injection em ferramentas | segurança | - | 46 | gemini-2-3 |

### Tarefa 5: clone e scan da lista curta

`scan.py` fez `git clone --depth 1` dos 15 repositórios em `/tmp/juizes-agentic/src/` e rodou o `grego.py --json` mais os `rg` de risco em cada alvo, sem executar nada dos clones. O resultado está em `scan.json`, com uma entrada e o SHA por item.

SHAs: affaan-m/ECC `4adeee6732`, agentrhq/authsome `0d756011a6`, ai-openshell/openshell `d8da57ba0a`, anthropics/claude-plugins-official `e599fbcef8`, anthropics/sandbox-runtime `0bbebed0aa`, ast-grep/ast-grep `6af5cdc473`, containers/bubblewrap `10041dc38b`, gastownhall/beads `c9d5848a9f`, github/awesome-copilot `248b8a4c25`, headroomlabs-ai/headroom `fd5e1f5c83`, kenn-io/agentsview `9aa608f6e9`, mksglu/context-mode `a0c478e002`, rtk-ai/rtk `c089965bb4`, superradcompany/microsandbox `c34ad34577`, vaporif/parry-guard `0ef73df234`.

NÃO VALE por AC4, sem juízes:

| item | achado |
|---|---|
| `ai-openshell/openshell` | README.md:40: a instalação principal é `curl -LsSf .../main/install.sh \| sh` (branch `main`, sem pin) |
| `gastownhall/beads` | README.md:31: o primeiro comando de instalação é `curl -fsSL .../main/scripts/install.sh \| bash`. README.md:195 usa `go install ...@latest`, e o grego acusa remote-exec em `npm-package/scripts/postinstall.js:303` |
| `kenn-io/agentsview` | README.md:34: `curl -fsSL https://agentsview.io/install.sh \| bash`. README.md:40: `irm ... \| iex` |
| `superradcompany/microsandbox` | README.md:67: `curl -fsSL https://install.microsandbox.dev \| sh`. README.md:462: `npx -y microsandbox-mcp` sem versão |

Os outros 16 seguem para os Painéis C.

- Os 5 hooks do ECC, hookify, claude-code-setup, attester-verify-packages e bubblewrap tiveram 0 achado alto do grego.
- Os achados altos dos demais estão fora do caminho de uso: `npm-lifecycle-script` em `package.json` (sandbox-runtime, ast-grep, headroom `docs/`) e `remote-exec` em `scripts/check-installation.sh` e numa skill interna (rtk).
- Os números brutos de `api_key_env` e `telemetry` (centenas nos repositórios grandes) vêm de nomes de variáveis e de código de teste. A telemetria real foi lida à mão:
  - headroom: beacon anônimo ligado por padrão, com opt-out por `HEADROOM_TELEMETRY=off` e `DO_NOT_TRACK=1` (README.md:668-676).
  - rtk: desligada por padrão, com opt-in (README.md:286).
  - context-mode: "zero telemetry" (README.md:26).
  - ECC `skill-run-tracker.js`: grava localmente, conforme o comentário da l. 5.

Redirecionamentos: 13 repositórios citados foram renomeados ou transferidos. Exemplos: `affaan-m/everything-claude-code` virou `affaan-m/ECC`, `kenryu42/claude-code-safety-net` virou `kenryu42/cc-safety-net` e `vectorize-io/hindsight` virou `hindsightai/hindsight`. Há também 26 repositórios inativos, sem push há mais de 180 dias. A lista completa está em `resumo_checagem.md`.

## Relatório final (tarefa 9)

### Resultado em uma tela

- **Confiabilidade.** Os três relatórios acertam a existência dos links em 95% a 99% dos casos. Os números que eles citam vão de bons a frágeis:
  - Gemini: 2 das 7 afirmações checadas caíram no Painel R (Veredito geral: FAIL). R1 (queda de ~3%) só vale para a v1 do arXiv 2602.11988. R5 (~70k úteis de 200k) não tem fonte primária.
  - 3/3: 3 das 4 afirmações passaram (Veredito geral: INCONCLUSIVE). Q4 (pr-review-toolkit ~2.033 tokens) ficou INCONCLUSIVE porque os votos não tiveram evidência conferida, embora dois juízes tenham achado a página.
  - links350: não teve painel de afirmações. Só a checagem determinística (tarefa 2) o avalia.
- **Triagem.** 678 itens únicos viraram 16 candidatos julgados, e 4 caíram antes por AC4. O Painel T achou erro em 2 de 8 decisões amostradas (Veredito geral: FAIL), então a taxa de erro da triagem das lanes fica perto de 25% (IC largo, n=8).
- **O que vale.** Dos 16 candidatos, 2 passaram em todos os critérios críticos, 1 ficou INCONCLUSIVE e 13 levaram NÃO VALE:
  - PASS: `gateguard-fact-force` (ECC) e `ast-grep`;
  - INCONCLUSIVE: `attester-verify-packages`.
- **Nada foi instalado, copiado nem commitado.** Os destinos abaixo são propostas que esperam "aprovo <ids>".

### Confiabilidade de cada fonte

A tabela da tarefa 2 (acima) dá links, estrelas e licenças, e os painéis checam afirmações:

| fonte | links vivos | estrelas e licença | afirmações julgadas | contradições |
|---|---|---|---|---|
| Gemini | 332/336 (99%) | 123/124 e 122/123 | Painel R: 5 PASS, 2 FAIL (R1, R5) | errou Roo Code (arquivado) e Continue (aberto) |
| links350 | 347/350 (99%) | não declara | sem painel | 2 caminhos de exemplo do pi mortos |
| 3/3 | 114/120 (95%) | 27/27 estrelas | Painel Q: 3 PASS, 1 INCONCLUSIVE (Q4) | errou `gsd-build/get-shit-done` (arquivado) como tier A/B |

### Funil da triagem

O estado final está em `triagem.json`:

| status | itens |
|---|---|
| MORTO | 7 |
| BLOQUEADO | 2 |
| ARQUIVADO | 5 |
| SEM_LICENCA | 23 |
| INATIVO | 76 |
| JA_JULGADO | 40 |
| NO_INVENTARIO | 10 |
| FONTE | 74 |
| COBERTO | 209 |
| FORA_ESCOPO | 212 |
| NÃO VALE por AC4 (sem juízes) | 4 |
| julgados nos Painéis C | 16 |
| FILA | 0 |

### Candidatos

O status abaixo é o `veredito.py` por candidato (`lote-NN/veredito-<id>.txt`), copiado sem reinterpretação:

| candidato | status | critérios (K1 K2 K3 K4 K5) | evidência decisiva | destino proposto |
|---|---|---|---|---|
| gateguard-fact-force (ECC `4adeee6732`) | VALE (PASS) | PASS PASS PASS PASS PASS | K3: README do upstream zunoworks/gateguard, A/B 8.7 vs 6.7 (N=3, autoavaliado) | HARNESS oculto fixado no SHA, opt-in, com A/B próprio antes de qualquer CORE |
| ast-grep (`6af5cdc473`) | VALE (PASS) | PASS PASS PASS PASS PASS | K3: blog do ast-grep, `outline` cortou o custo mediano em 35/55/40%; K5: Lemma mede perda de acerto (0.92) em impacto | HARNESS: binário com versão fixa (0.51.3) e nota de roteamento numa skill existente (`codegraph` ou `context-economy`), sem MCP |
| attester-verify-packages | INCONCLUSIVO | PASS PASS INC PASS INC | K3: os números publicados medem a taxa de alucinação, não o ganho do oráculo | nenhum até haver medição |
| governance-capture | NÃO VALE | PASS PASS FAIL PASS FAIL | K3: nenhuma medição de ganho (juiz2) | - |
| post-edit-format | NÃO VALE | FAIL PASS FAIL PASS INC | K1: fallback `npx` sem versão (`resolve-formatter.js:144`) | - |
| session-activity-tracker | NÃO VALE | PASS FAIL FAIL PASS FAIL | K2: `diagnostico/observabilidade/trilha.ts` e `claude-compat/runbooks/usage.ts` já cobrem | - |
| skill-run-tracker | NÃO VALE | PASS PASS FAIL PASS FAIL | K3: só coleta dados, sem medição de ganho | - |
| hookify | NÃO VALE | PASS PASS FAIL FAIL PASS | K3: "Token cost: No published figure" (diylabhub); K4 (juiz3): depende do Claude Code pago | IDEIA (ver opinião) |
| claude-code-setup | NÃO VALE | PASS PASS FAIL PASS PASS | K3: nenhuma avaliação com números | - |
| parry-guard | NÃO VALE | FAIL FAIL FAIL PASS PASS | K1: `uvx parry-guard hook` sem versão e cópia do HF token; K2: `hooks/internal/core-notes.ts` | - |
| authsome | NÃO VALE | FAIL PASS FAIL PASS PASS | K1: guarda credenciais por design e `uvx authsome@latest` | - |
| sandbox-runtime | NÃO VALE | FAIL FAIL FAIL PASS PASS | K2: `security-audit/references/full-audit/WORKFLOW.md:39` (bwrap); K1 (juiz1): `npx` sem versão no README | - |
| bubblewrap | NÃO VALE | PASS FAIL FAIL PASS PASS | K2: o mesmo `WORKFLOW.md:39` já usa bwrap | - |
| headroom | NÃO VALE | FAIL PASS PASS PASS PASS | K1: lê o token OAuth do Claude (`subscription/client.py:10`) e o do Copilot | - |
| context-mode | NÃO VALE | FAIL FAIL PASS PASS PASS | K1 (juiz1): `npx -y` e `@latest` no upgrade; K2 (juiz3): `codemode/tool.ts:10` | IDEIA (ver opinião) |
| rtk | NÃO VALE | FAIL FAIL FAIL PASS PASS | K1: `curl\|sh` de `master` (README.md:86); K2: `context-economy/SKILL.md:8` já cita rtk; K3: JetBrains +7,6% de custo | - |
| openshell, beads, agentsview, microsandbox | NÃO VALE (AC4) | sem juízes | instalação principal por `curl\|sh` (tarefa 5) | - |

### Inconclusivos

- `attester-verify-packages`:
  - K3: falta uma medição antes/depois do oráculo. Hoje há só a taxa de alucinação do USENIX 2025 e um pipeline de terceiros (arXiv 2608.23897) sem baseline lido.
  - K5: falta fonte independente. A única achada (mcpmetrics) mostra 0% de disponibilidade.
- Painel Q, Q4: os três votos ficaram sem evidência conferida pelo `veredito.py`. Dois juízes citam a subpágina `developertoolkit.ai/en/ecosystem/plugins/anthropic-dev-plugins.md` com "~2,033". Falta uma citação que o script consiga conferir.

### Custo

| etapa | execuções | modelos | US$ |
|---|---|---|---|
| tarefa 4 (lanes) | 4 | sonnet | 1,584 |
| Painel R | 3 | 2 sonnet, 1 haiku | 0,664 |
| Painel Q | 3 | 2 sonnet, 1 haiku | 0,508 |
| Painel T | 3 | 2 sonnet, 1 haiku | 0,416 |
| Painéis C (4 lotes) | 12 | 8 sonnet, 4 haiku | 4,290 |
| total | 25 | | 7,462 |

Buscas por juiz estão no fim de cada painel, abaixo. Não houve 429 nem resume (AC7 não disparou). As abstenções contadas pelo `veredito.py` são votos `inconclusive` ou sem evidência conferida.

### Limites

- Painel T: juiz1 e juiz2 fizeram 0 buscas. Os PASS deles contam no `veredito.py`, mas não foram desafiados por busca de refutação. Nos T1, T3, T4, T7 e T8, só o juiz3 (8 buscas) buscou.
- Os juízes Sonnet buscaram pouco: de 0 a 11 buscas de um orçamento de 15 a 25. Isso confirma a lição registrada no IA-Brain.
- O Painel T amostrou 8 de 421 decisões das lanes. O IC da taxa de erro (2/8) é largo.
- K2 sempre foi checado por `rg` no inventário. Uma peça equivalente com outro nome pode ter escapado, e o índice do codegraph estava stale.
- Nenhum candidato foi executado. K1 e K4 vêm de leitura e `rg`.
- O links350 não teve painel de afirmações.
- Os 21 juízes rodaram com effort `medium`, porque a política de roteamento limitou o `high` pedido (`*.meta`). Isso pode explicar parte das poucas buscas.

### Painéis: tabelas critério × juiz

Gerado por `/tmp/juizes-agentic/tabelas.py` a partir dos `veredito.txt` e das cédulas literais.

#### painel-R

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 3.


| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| R1 | FAIL | fail | pass | fail (inválido: sem evidência conferida) |
| R2 | PASS | pass | pass | pass |
| R3 | PASS | pass | pass | pass |
| R4 | PASS | pass | pass | pass |
| R5 | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | fail |
| R6 | PASS | pass | pass (inválido: sem evidência conferida) | pass |
| R7 | PASS | pass | pass | pass |

Citação decisiva dos FAIL e dos votos divididos:

- R1 · juiz1 fail: The >20% cost increase is correct. The paper (v3, current) does not report a ~3% success-rate drop for LLM-generated files: it gives 0.5% on SWE-bench and 2% on CTXbench, and says these are not significant (p-values 87%… — «the average resolution rate is reduced by 0.5% and 2% on average on SWE-bench and CTXbench, respectively» (https://arxiv.org/html/2602.11988v3)
- R1 · juiz2 pass: The v1 text of arXiv 2602.11988 says LLM-generated context files cause a 3% average decrease in success. The abstract says inference cost rises by over 20%. The report's ~3% and >20% figures match v1. The v3 abstract is… — «LLM-generated context files have a small negative effect on agent performance (a decrease of 3% on average)» (https://arxiv.org/pdf/2602.11988v1)
- R1 · juiz3 fail: The ETH Zurich paper does report over 20% higher inference cost, but the "~3%" success-rate drop comes only from arXiv v1. The current version says context files "do not significantly affect performance" (averages of 0.… — «while LLM-generated context files have a small negative effect on agent performance (a decrease of 3% on average)» (https://arxiv.org/abs/2602.11988v1)
- R5 · juiz1 inconclusive: I searched twice and found no primary source stating that more than 10 MCP servers or more than 80 tools leave about 70k of a 200k window. The closest are secondary blogs: five servers with 58 tools cost about 55K token…
- R5 · juiz2 fail: The only source for '>10 MCPs / >80 tools leaves ~70k' is a rule of thumb in a community repo (everything-claude-code) with no measurement. It says 'potentially reducing it to ~70k'. Measured data contradicts it: 116 to… — «Each MCP tool description consumes tokens from your 200k window, potentially reducing it to ~70k.» (https://github.com/StrongKingWang/everything-claude-code)
- R5 · juiz3 fail: The only primary sources found (Anthropic's tool-use post) give about 72K to 77K tokens consumed by 50+ tools before work starts, which is tokens used, not about 70k useful tokens left of 200k. The 10-server or 80-tool … — «All tool definitions loaded upfront (~72K tokens for 50+ MCP tools)» (https://www.anthropic.com/research/advanced-tool-use)

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.261, 6 buscas; juiz2 claude-sonnet-5-5 US$0.324, 8 buscas; juiz3 claude-haiku-5-5 US$0.079, 10 buscas; total US$0.664.

#### painel-Q

Veredito geral: **INCONCLUSIVE** (`veredito.py` EXIT=2), abstenções 4.


| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| Q1 | PASS | pass | pass | pass |
| Q2 | PASS | pass | pass (inválido: sem evidência conferida) | pass |
| Q3 | PASS | pass | pass | pass |
| Q4 | INCONCLUSIVE | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | pass (inválido: sem evidência conferida) | pass (inválido: sem evidência conferida) |

Citação decisiva dos FAIL e dos votos divididos:

- Q4 · juiz1 inconclusive: The report cites developertoolkit.ai (26/09/2026). The pages I opened (anthropic-dev-plugins, top-plugins, code-review-skills, agent-pr-review, cost-per-context) never mention pr-review-toolkit with a token count, and I…
- Q4 · juiz2 pass: Abri a página developertoolkit.ai (publicada em 26/09/2026), onde a tabela dá ~2,033 tokens sempre ativos para o pr-review-toolkit, medidos com `claude plugin details`. A afirmação do relatório é só que "uma fonte publi… — «\| 18 \| `pr-review-toolkit` \| `/pr-review-toolkit:review-pr` and six review subagents \| 114,856 \| ~2,033 \| Unrestricted Bash, read tools and subagents \|» (https://developertoolkit.ai/en/ecosystem/plugins/top-plugins.md)
- Q4 · juiz3 pass: A página do developertoolkit sobre os plugins da Anthropic (publicada em 2026-09-26) traz pr-review-toolkit com cerca de 2.033 tokens sempre ativos, medidos com `claude plugin details` no Claude Code 2.1.283. Essa págin… — «\| `pr-review-toolkit` \| `/pr-review-toolkit:review-pr` and six review agents \| 114,856 \| ~2,033 \|» (https://developertoolkit.ai/en/ecosystem/plugins/anthropic-dev-plugins.md)

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.233, 4 buscas; juiz2 claude-sonnet-5-5 US$0.225, 5 buscas; juiz3 claude-haiku-5-5 US$0.050, 6 buscas; total US$0.508.

#### painel-T

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 1.


| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| T1 | PASS | pass | pass | pass |
| T2 | FAIL | fail | fail | fail |
| T3 | PASS | pass | pass | pass |
| T4 | PASS | pass | pass | pass |
| T5 | FAIL | pass | fail | fail |
| T6 | PASS | pass (inválido: sem evidência conferida) | pass | pass |
| T7 | PASS | pass | pass | pass |
| T8 | PASS | pass | pass | pass |

Citação decisiva dos FAIL e dos votos divididos:

- T2 · juiz1 fail: The item is a PreToolUse hook that probes MCP server health before each tool call and persists health state across compaction. The local mcp extension has no pre-call probe: runtime.ts withClient only reconnects lazily … — «PreToolUse: probe MCP server health before MCP tool execution» (https://github.com/affaan-m/ECC/blob/main/scripts/hooks/mcp-health-check.js)
- T2 · juiz2 fail: The ECC hook probes server health before each MCP tool call. It checks HTTP reachability or spawns the stdio server, caches the result with a TTL and backoff, and blocks the call when the probe fails. The nycode MCP ext… — «PreToolUse: probe MCP server health before MCP tool execution» (https://raw.githubusercontent.com/affaan-m/ECC/main/scripts/hooks/mcp-health-check.js)
- T2 · juiz3 fail: O item faz uma sonda de saúde do servidor MCP antes de cada chamada (PreToolUse), marca o servidor como indisponível e tenta reconectar. No harness, index.ts só relata falhas no startup e espera a prontidão das conexões… — «Problems found at startup (config errors, failed connections, servers that need a sign-in) are» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/mcp/index.ts:23)
- T5 · juiz1 pass: The page is Copilot-targeted guidance for SKILL.md authoring: frontmatter, description wording, a 500-line limit. The harness already has skills, and nothing in the page is a terminal-agent mechanism. The stated reason … — «Agent Skills File Guidelines» (https://github.com/github/awesome-copilot/blob/main/instructions/agent-skills.instructions.md)
- T5 · juiz2 fail: The file is written for Copilot, but its content is general guidance on authoring Agent Skills, a format the harness itself uses. It describes progressive loading in three levels, a description-as-trigger rule, Gotchas … — «Skills use three-level loading for efficiency:» (https://raw.githubusercontent.com/github/awesome-copilot/main/instructions/agent-skills.instructions.md)
- T5 · juiz3 fail: A triagem diz "sem mecanismo de harness", mas o item descreve o formato de skills (pastas com SKILL.md, scripts e recursos), que o harness já usa (107 pastas em ~/.nycode/agent/skills). A página de especificação do agen… — «Agent Skills are self-contained folders with instructions and bundled resources that teach AI agents specialized capabilities.» (https://github.com/github/awesome-copilot/blob/main/instructions/agent-skills.instructions.md)

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.103, 0 buscas; juiz2 claude-sonnet-5-5 US$0.221, 0 buscas; juiz3 claude-haiku-5-5 US$0.091, 8 buscas; total US$0.416.

#### lote-01

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 19.

- gateguard-fact-force: **PASS** (EXIT=0)
- governance-capture: **FAIL** (EXIT=1)
- post-edit-format: **FAIL** (EXIT=1)
- session-activity-tracker: **FAIL** (EXIT=1)
- skill-run-tracker: **FAIL** (EXIT=1)

| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| K1_gateguard-fact-force | PASS | pass | pass | pass |
| K2_gateguard-fact-force | PASS | pass | pass | pass |
| K3_gateguard-fact-force | PASS | pass | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | pass |
| K4_gateguard-fact-force | PASS | pass | pass | pass |
| K5_gateguard-fact-force | PASS | pass | pass (inválido: sem evidência conferida) | pass |
| K1_governance-capture | PASS | pass | pass | pass |
| K2_governance-capture | PASS | pass | pass | pass |
| K3_governance-capture | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_governance-capture | PASS | pass | pass | pass |
| K5_governance-capture | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K1_post-edit-format | FAIL | fail | fail | fail |
| K2_post-edit-format | PASS | pass | pass | pass |
| K3_post-edit-format | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_post-edit-format | PASS | pass | pass | pass |
| K5_post-edit-format | INCONCLUSIVE | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | pass (inválido: sem evidência conferida) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K1_session-activity-tracker | PASS | pass | pass | pass |
| K2_session-activity-tracker | FAIL | fail | fail | pass |
| K3_session-activity-tracker | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_session-activity-tracker | PASS | pass | pass | pass |
| K5_session-activity-tracker | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K1_skill-run-tracker | PASS | pass | pass | pass |
| K2_skill-run-tracker | PASS | pass | pass | pass |
| K3_skill-run-tracker | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_skill-run-tracker | PASS | pass | pass | pass |
| K5_skill-run-tracker | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |

Citação decisiva dos FAIL e dos votos divididos:

- K3_gateguard-fact-force · juiz1 pass: The project's own README publishes an A/B test with numbers: an average of 8.7 with the gate against 6.7 without, a gap of +2.0. It is weak evidence (N=3 tasks, self-scored), and PainBench on claude-opus-5 shows only +1… — «N=3 tasks, self-scored (potential bias).» (https://github.com/zunoworks/gateguard)
- K3_gateguard-fact-force · juiz2 inconclusive: A published A/B exists: 8.7 vs 6.7 on a 10-point design-quality rubric, with the SKILL.md citing +2.25 on two tasks. It is self-scored on N=3 tasks, not re-measured on the current version, and the same README says both … — «5. **Limitations**: N=3 tasks, self-scored (potential bias).» (https://pypi.org/project/gateguard-ai)
- K3_gateguard-fact-force · juiz3 pass: The upstream README publishes an A/B table with numbers (8.7 vs 6.7, average gap +2.0) on a 10-point quality rubric. The rubric covers edge cases and pattern compliance, which I read as correctness. Caveats: N=3, self-s… — «\| **Average** \| **8.7** \| **6.7** \| **+2.0** \|» (https://github.com/zunoworks/gateguard)
- K3_governance-capture · juiz1 inconclusive: I found no published benchmark of token or accuracy gain for this hook. Perplexity says it is a safety and audit control with no token figures. Not finding one does not prove none exists.
- K3_governance-capture · juiz2 fail: My searches (governance-capture, ECC_GOVERNANCE_CAPTURE) returned only commits, hooks.json entries and an issue. None gave any benchmark or numbers on tokens or accuracy. The hook is a logger that writes to stderr, so a… — «process.stderr.write(`[governance] ${JSON.stringify(event)}» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/governance-capture.js:163)
- K3_governance-capture · juiz3 inconclusive: One search found no published measurement of token cost or accuracy gains from governance capture. The results were descriptions and feature issues. Missing evidence is not a fail, so this stays open.
- K5_governance-capture · juiz1 inconclusive: The only outside source found is a review of PR #688, which sits inside the ECC repository and points out a gap, not quality. I did not find an independent article, review or directory entry that vouches for this hook.
- K5_governance-capture · juiz2 fail: The searches found only affaan-m/ecc commits, issues and hooks.json mirrors, plus a forked repo. The greenlitbooks safety note and the Medium article do not mention governance-capture. I found no external source on its … — «Enable: Set ECC_GOVERNANCE_CAPTURE=1» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/governance-capture.js:15)
- K5_governance-capture · juiz3 inconclusive: The sources found only describe the hook (a Japanese guide and a DeepWiki index). None attests use or quality of governance-capture. Those pages were not opened and are not cited.
- K1_post-edit-format · juiz1 fail: When there is no local node_modules/.bin binary, the hook falls back to a package-manager runner with an unpinned package name. The runner is npx, pnpm dlx, yarn dlx or bunx, and the package is @biomejs/biome or prettie… — «const result = { bin: runner.bin, prefix: [...runner.prefix, pkg.pkgName] };» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/lib/resolve-formatter.js:177)
- K1_post-edit-format · juiz2 fail: When no local node_modules/.bin formatter exists, resolveFormatterBin falls back to the package manager's exec command (npx, pnpm dlx, yarn dlx or bunx) with the bare package name @biomejs/biome or prettier. No version … — «const result = { bin: runner.bin, prefix: [...runner.prefix, pkg.pkgName] };» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/lib/resolve-formatter.js:182)
- K1_post-edit-format · juiz3 fail: When no local biome or prettier binary exists, the code runs the runner from execCmd, which defaults to npx, on an unversioned package name. The call runs with piped stdio, so the non-TTY npm default assumes --yes and i… — «const execCmd = pm?.config?.execCmd \|\| 'npx';» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/lib/resolve-formatter.js:144)
- K3_post-edit-format · juiz1 inconclusive: Perplexity reports no controlled benchmark of an auto-format hook, only reasoning that it removes formatting turns. I read none of the pages behind that claim as measurement. The absence of a study is not proven.
- K3_post-edit-format · juiz2 fail: I found no published numbers showing a token or accuracy gain from post-edit formatting. A third-party post only measures formatter speed (Biome vs Prettier). ECC's own PR #746 reports the per-edit hook adding up to 7.5… — «Prefers the local node_modules/.bin binary over npx to skip» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/post-edit-format.js:14)
- K3_post-edit-format · juiz3 inconclusive: The one measurement found runs against this technique and shows added cost (1.32x to 2.12x on three pairs), not a gain. No published measurement shows a token or accuracy gain. Absence of a gain is not proof of a fail, … — «One extra turn in every pair. 1.32x to 2.12x the cost.» (https://www.devventa.com/ai-coding-assistants/claude-code-posttooluse-hook)
- K5_post-edit-format · juiz1 inconclusive: I found only generic tutorials on PostToolUse auto-formatting, nothing that attests this specific hook's use or quality.
- K5_post-edit-format · juiz2 pass: An independent Medium article (2026-03-08) reviews post-edit-format.js and describes what it does. It also criticises the overlap and race-condition risk with quality-gate.js, so it attests use and gives a qualified ass… — «The synchronous sibling to `quality-gate.js`, focused entirely on auto-formatting.» (https://medium.com/@ashutoshsaratheofficial20/the-repo-that-beat-everyone-at-the-claude-code-hackathon-has-a-secret-i-went-looking-for-it-c23754fa8e39)
- K5_post-edit-format · juiz3 inconclusive: The sources found describe generic format-on-edit hooks, not ECC's post-edit-format. None attests ECC's hook use or quality, so the criterion is not settled.
- K2_session-activity-tracker · juiz1 fail: The inventory already has a similar piece. The diagnostico extension (src/extensions/diagnostico/observabilidade/trilha.ts and exportar.ts) keeps a trail of spans with duration, attributes and errors. Its tool-hang and … — «Trilha de spans: puro (sem nycode), ids W3C, anel de spans fechados e eventos, resumo de tokens; detector de avisos derivados.» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/diagnostico/observabilidade/trilha.ts:1)
- K2_session-activity-tracker · juiz2 fail: The core technique is per-tool usage metrics in JSONL. The harness already has a usage reporter (claude-compat/runbooks/usage.ts, shipped as resources/bin/usage.mjs) that counts tool calls, MCP, models and commands from… — «else bump(u.tools, safeKey(b.name), L.maxKeys);» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/claude-compat/runbooks/usage.ts:331)
- K2_session-activity-tracker · juiz3 pass: The inventory has run-level tracking for subagents (fleet tracker), not a per-tool activity log. rg for tool-usage, activity log and jsonl found no writer of per-tool rows. The fleet tracker is a different technique. — «Per-run tracker: turns a child's JSON event stream into the fleet's RunRecord and» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/subagent/fleet/tracker.ts:1)
- K3_session-activity-tracker · juiz1 inconclusive: Perplexity says this hook only produces observability data and does not itself reduce tokens. I found no published measurement of gain from it, and a missing source does not prove absence.
- K3_session-activity-tracker · juiz2 fail: I searched for effects of tool-usage and activity tracking. I found only logging tools and dashboards, with no measured token-cost or accuracy gain. The tracker itself only feeds ECC2 metric sync. — «~/.claude/metrics/tool-usage.jsonl for ECC2 metric sync.» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/session-activity-tracker.js:6)
- K3_session-activity-tracker · juiz3 inconclusive: No published measurement of token cost or accuracy gains from this activity tracker was found. The search returned only architecture descriptions.
- K5_session-activity-tracker · juiz1 inconclusive: No external source found that attests this hook's use or quality. Only DeepWiki pages, which are generated from the ECC repository itself.
- K5_session-activity-tracker · juiz2 fail: My searches turned up generic third-party trackers and the ECC repo's own pages. The DataCamp tutorial mentions only ~/.claude/metrics and does not name this hook. The Medium article and greenlitbooks do not mention it.… — «Session Activity Tracker Hook» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/session-activity-tracker.js:4)
- K5_session-activity-tracker · juiz3 inconclusive: No external source found attests use or quality of this specific hook. Search results were general ECC overviews.
- K3_skill-run-tracker · juiz1 inconclusive: The tracker only collects data. I found no published measurement showing a gain in tokens or accuracy from it, and a missing source does not prove absence.
- K3_skill-run-tracker · juiz2 fail: I found no published benchmark of token or accuracy gain from skill-run tracking. A DeepWiki page and commit messages describe the dashboard only. The tracker is observability, and the ECC fix commit claims no measured … — «// Telemetry is best-effort; never block tool execution on a failure here.» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/skill-run-tracker.js:178)
- K3_skill-run-tracker · juiz3 inconclusive: No published measurement of token or accuracy gains from skill-run telemetry was found. The one search returned nothing on this hook.
- K5_skill-run-tracker · juiz1 inconclusive: The reviewramble.com review only describes where hooks write skill-run telemetry. It does not vouch for quality, and no source I found attests use or quality of this specific hook.
- K5_skill-run-tracker · juiz2 fail: The external pages I found (a DeepWiki page, the skill-health command mirrors) cover the skill-evolution library and dashboard, not this hook. They are mirrors or auto-generated wiki pages. I found no independent articl… — «recordSkillExecution() had zero production callers» (/tmp/juizes-agentic/src/affaan-m_ecc/scripts/hooks/skill-run-tracker.js:7)
- K5_skill-run-tracker · juiz3 inconclusive: No external source found attests use or quality of skill-run-tracker. The search results were not about this hook.

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.349, 4 buscas; juiz2 claude-sonnet-5-5 US$0.532, 7 buscas; juiz3 claude-haiku-5-5 US$0.298, 8 buscas; total US$1.179.

#### lote-02

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 15.

- attester-verify-packages: **INCONCLUSIVE** (EXIT=2)
- authsome: **FAIL** (EXIT=1)
- claude-code-setup: **FAIL** (EXIT=1)
- hookify: **FAIL** (EXIT=1)
- parry-guard: **FAIL** (EXIT=1)

| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| K1_hookify | PASS | pass | pass | pass |
| K2_hookify | PASS | pass | pass | pass |
| K3_hookify | FAIL | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_hookify | FAIL | pass | pass | fail |
| K5_hookify | PASS | pass | pass | pass |
| K1_claude-code-setup | PASS | pass | pass | pass |
| K2_claude-code-setup | PASS | pass | pass | pass |
| K3_claude-code-setup | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_claude-code-setup | PASS | pass | pass | fail (inválido: sem evidência conferida) |
| K5_claude-code-setup | PASS | pass | pass | pass |
| K1_attester-verify-packages | PASS | pass | pass | pass |
| K2_attester-verify-packages | PASS | pass | pass | pass |
| K3_attester-verify-packages | INCONCLUSIVE | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_attester-verify-packages | PASS | pass | pass | pass |
| K5_attester-verify-packages | INCONCLUSIVE | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K1_parry-guard | FAIL | fail | fail | fail |
| K2_parry-guard | FAIL | fail | fail | pass |
| K3_parry-guard | FAIL | fail | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_parry-guard | PASS | pass | pass | pass |
| K5_parry-guard | PASS | pass | pass | pass |
| K1_authsome | FAIL | fail | fail | fail |
| K2_authsome | PASS | pass | pass | pass |
| K3_authsome | FAIL | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_authsome | PASS | pass | pass | pass |
| K5_authsome | PASS | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | pass | pass |

Citação decisiva dos FAIL e dos votos divididos:

- K3_hookify · juiz1 fail: I found no published measurement showing token or accuracy gain from hookify. An independent review states that no token-cost figure is published and that the code is unreliable. The Exa search returned only a different… — «Token cost \| No published figure; run `claude plugin details hookify`.» (https://diylabhub.com/hookify-claude-code-plugin-review/)
- K3_hookify · juiz2 inconclusive: I found no measurement of the official hookify plugin. The nearest numbers are indirect. A DecimalAI eval covers a different skill (affaan-m's rule-writing guidance, run on gemini). The agent-rules-bench benchmark cover… — «As a lint rule checked on every edit, it was broken in none, and the work cost **14% less (95% interval 5% to 22% less)**» (https://github.com/clirimajeti/agent-rules-bench)
- K3_hookify · juiz3 inconclusive: Não achei medição publicada com números de ganho de custo ou acerto para hookify. Uma busca (exa) trouxe um benchmark de terceiros (Lelu, 7/10 contra 10/10) e um post com 0 regras medidas, mas não abri essas páginas, en…
- K4_hookify · juiz1 pass: The core function is local Python regex matching over markdown rule files, using only the standard library, with no API call in the hooks. The independent review calls the plugin free. — «Hookify is a free Anthropic plugin that turns a plain-language request» (https://diylabhub.com/hookify-claude-code-plugin-review/)
- K4_hookify · juiz2 pass: hookify is local Python that evaluates regex rules. It needs no paid account or API of its own, and a review confirms it uses only the standard library. — «Requires Python 3.7 or newer, with no dependencies beyond the standard library.» (https://extensionlog.com/claude-code-hookify-plugin-review/)
- K4_hookify · juiz3 fail: hookify roda dentro do Claude Code, e a página oficial de planos mostra que Claude Code não está no plano Free (coluna Free = No) e que o plano pago custa $20 por mês. A função principal depende desse host pago ou de cr… — «\| Claude Code \| No \| Yes \| Yes \| Yes \|» (https://claude.com/pricing)
- K3_claude-code-setup · juiz1 inconclusive: The one search I ran found only qualitative reviews of claude-code-setup and no benchmark with token or accuracy numbers. A single search is not enough to call the absence proven.
- K3_claude-code-setup · juiz2 fail: I searched for an evaluation or benchmark of the recommender and found none. The most detailed review states that no token-cost figure is published. Its only numbers are the author's own estimate. The blog posts I saw a… — «Token cost \| No published figure. Our estimate: about 100 tokens always on» (https://diylabhub.com/claude-code-setup-claude-code-plugin-review/)
- K3_claude-code-setup · juiz3 inconclusive: A única avaliação encontrada (uma review em alemão) é qualitativa, com nota 7 de 10 e sem números de tokens ou acerto. Não achei benchmark com ganho medido, e a busca não prova que não exista.
- K4_claude-code-setup · juiz1 pass: It is a prompt-only skill, and the plugin is free. A review says it needs no extra account beyond Claude Code itself. The model call is whatever the host agent already uses. — «Account needed? \| No extra account, only Claude Code itself» (https://aiparabellum.com/claude-code-setup-plugin-recommend-hooks-skills/)
- K4_claude-code-setup · juiz2 pass: The plugin is only instructions plus read-only shell commands, with no paid dependency of its own. A review calls it free. It runs on whatever model the agent uses, which is a cost of the harness and not of the plugin. — «claude-code-setup is a free Anthropic plugin with one read-only skill» (https://diylabhub.com/claude-code-setup-claude-code-plugin-review/)
- K4_claude-code-setup · juiz3 fail: O skill precisa rodar dentro do Claude Code, e a página oficial de planos mostra Claude Code apenas em planos pagos (coluna Free = No). Assim a função principal não funciona sem conta paga ou API paga. — «\| Claude Code \| No \| Yes \| Yes \| Yes \|» (https://claude.com/pricing)
- K1_parry-guard · juiz1 fail: The tool handles credentials: it accepts a HuggingFace token and copies it to a file on disk. The README also installs the hook through `uvx parry-guard hook` with no version pinned, so uvx resolves the latest release o… — «With `HF_TOKEN` or a token file, the hook copies the token to `~/.parry-guard/.hf-token` (mode 0600) so the daemon can read it.» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md)
- K1_parry-guard · juiz2 fail: The hook copies the user's HuggingFace token to disk, and HF_TOKEN_COMMAND is run through `sh -c`. The documented Claude Code setup also runs `uvx parry-guard hook` without a pinned version, so every invocation can pull… — «the hook copies the token to `~/.parry-guard/.hf-token` (mode 0600) so the daemon can read it.» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md:178)
- K1_parry-guard · juiz3 fail: O caminho de uso documentado para o Claude Code executa 'uvx parry-guard hook', que busca a versão mais nova do pacote no PyPI sem versão fixa a cada hook. Isso se encaixa no que o critério proíbe (execução de código re… — «"PreToolUse": [{ "command": "uvx parry-guard hook", "timeout": 1000 }],» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md:32)
- K2_parry-guard · juiz1 fail: The harness already has an internal hook that scans tool output for prompt-injection phrasing and adds an untrusted-data note. It is weaker than parry-guard's ML, secret and exfiltration scanning, but it is the same fun… — «tool output that reads like a prompt injection, a missing MCP launcher check, and a test-edit justification request.» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/hooks/internal/core-notes.ts)
- K2_parry-guard · juiz2 fail: The harness already has an internal PostToolUse hook that flags tool output reading like a prompt injection. It uses regexes, not an ML model, and it only notes, never blocks. The permissions guard and bash-main-guard a… — «tool output that reads like a prompt injection» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/hooks/internal/core-notes.ts:2)
- K2_parry-guard · juiz3 pass: A técnica principal é um classificador ML local (DeBERTa v3) mais camadas de segredos e exfiltração em hooks. rg no inventário por deberta, onnx, candle e classifier só achou provedores LLM (llama/provider.ts) e avaliad… — «ML classification: a DeBERTa v3 model.» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md:227)
- K3_parry-guard · juiz1 fail: The README's published measurements are latency only. Perplexity reported no independent benchmark or security review. There is no number on detection accuracy or token cost. — «> Early development: expect bugs and false positives.» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md)
- K3_parry-guard · juiz2 fail: The project's own published numbers are latency only. An independent evaluation of fifteen prompt-injection detectors, including DeBERTa ones, shows poor transfer to agent tool outputs, so there is no published gain for… — «Apple Silicon, release build, `fast` mode (DeBERTa v3 only).» (/tmp/juizes-agentic/src/vaporif_parry-guard/README.md:319)
- K3_parry-guard · juiz3 inconclusive: A única medição no README é latência (ms por chunk, cold start, cache), não custo em tokens nem acerto. Não achei avaliação de detecção com números; a busca não prova ausência.
- K1_authsome · juiz1 fail: A credential gateway collects and stores OAuth and API-key credentials by design. The skill also suggests the unpinned `uvx authsome@latest` as a fallback. Telemetry through PostHog can be disabled with `AUTHSOME_DO_NOT… — «Authsome stores credentials securely and injects them via an HTTP proxy.» (/tmp/juizes-agentic/src/agentrhq_authsome/README.md)
- K1_authsome · juiz2 fail: A credential gateway collects and stores OAuth tokens and API keys by design. The skill also lists `uvx authsome@latest` as an install fallback. Telemetry (PostHog) exists. It is opt-out by default via AUTHSOME_DO_NOT_T… — «Authsome stores credentials securely and injects them via an HTTP proxy.» (/tmp/juizes-agentic/src/agentrhq_authsome/README.md:38)
- K1_authsome · juiz3 fail: A documentação de instalação recomenda que cada comando funcione como 'uvx authsome@latest', executando a última versão do PyPI sem versão fixa no caminho de uso, o que o critério proíbe. A telemetria PostHog tem deslig… — «Every command shown in the rest of the docs as `authsome <subcommand>` works as `uvx authsome@latest <subcommand>` here.» (/tmp/juizes-agentic/src/agentrhq_authsome/docs/site/installation.mdx:55)
- K3_authsome · juiz1 fail: The README's comparison table is qualitative check marks, with no benchmark, token figure or accuracy figure. Perplexity reported no substantial independent reviews or measurements. — «\| Automatic token refresh \| ✅ \| ❌ \| build it \|» (/tmp/juizes-agentic/src/agentrhq_authsome/README.md)
- K3_authsome · juiz2 inconclusive: I found no benchmark or experiment with token-cost or accuracy numbers for authsome. Its documentation and the review I read are qualitative. A metric of that kind may not apply to a credential gateway, and I ran only o…
- K3_authsome · juiz3 inconclusive: Não achei medição publicada de ganho de custo em tokens ou de acerto com o authsome. Os textos encontrados descrevem operação, sem números comparativos; a busca não prova ausência.
- K5_authsome · juiz1 inconclusive: A directory (FastPedia) lists authsome but describes it wrongly, as an agent orchestration harness, and has 0 reviews. The other sources are the project's own site and a Perplexity summary. I found no reliable independe… — «Authsome is an open-source agent orchestration harness and management platform developed by agentrhq.» (https://fastpedia.io/cli-agent/authsome/)
- K5_authsome · juiz2 pass: An independent author wrote a month-long hands-on review of authsome and listed its frictions. Other directories also list it. — «I’m not going to argue you should switch.» (https://zriyansh.medium.com/running-agents-without-losing-my-keys-a-month-with-authsome-039690fe5e6f)
- K5_authsome · juiz3 pass: Há um relato de uso de um mês por um usuário fora do repositório (Medium, 2026-05-12) que atesta uso e qualidade com veredito positivo, apontando também falhas de onboarding. Abri a página e o trecho citado está no text… — «Net positive. Probably staying.» (https://zriyansh.medium.com/running-agents-without-losing-my-keys-a-month-with-authsome-039690fe5e6f)

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.476, 6 buscas; juiz2 claude-sonnet-5-5 US$0.529, 11 buscas; juiz3 claude-haiku-5-5 US$0.185, 8 buscas; total US$1.190.

#### lote-03

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 5.

- ast-grep: **PASS** (EXIT=0)
- bubblewrap: **FAIL** (EXIT=1)
- sandbox-runtime: **FAIL** (EXIT=1)

| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| K1_sandbox-runtime | FAIL | fail | pass | pass |
| K2_sandbox-runtime | FAIL | fail | fail | fail |
| K3_sandbox-runtime | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_sandbox-runtime | PASS | pass | pass | pass |
| K5_sandbox-runtime | PASS | pass | pass | pass |
| K1_bubblewrap | PASS | pass | pass | pass |
| K2_bubblewrap | FAIL | fail | fail | fail |
| K3_bubblewrap | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) |
| K4_bubblewrap | PASS | pass | pass | pass |
| K5_bubblewrap | PASS | pass | pass | pass |
| K1_ast-grep | PASS | pass | pass | pass |
| K2_ast-grep | PASS | pass | pass | pass |
| K3_ast-grep | PASS | pass | pass | pass |
| K4_ast-grep | PASS | pass | pass (inválido: sem evidência conferida) | pass |
| K5_ast-grep | PASS | pass | pass | pass |

Citação decisiva dos FAIL e dos votos divididos:

- K1_sandbox-runtime · juiz1 fail: O código não tem telemetria nem coleta de credenciais; as entradas de credenciais são só regras de bloqueio. O README, porém, manda rodar pacote npm sem versão fixa (`npx @anthropic-ai/sandbox-runtime windows-install`) … — «npx @anthropic-ai/sandbox-runtime windows-install» (/tmp/juizes-agentic/src/anthropics_sandbox-runtime/README.md:749)
- K1_sandbox-runtime · juiz2 pass: Em src, vendor e README não achei telemetria, `curl\|sh` nem `@latest` no caminho de uso. O `npx -y` do README aparece só como exemplo de servidor MCP na configuração do usuário. O código de credenciais mascara valores … — «Structured credential extraction, shared by file masking» (/tmp/juizes-agentic/src/anthropics_sandbox-runtime/src/sandbox/credential-extract.ts:2)
- K1_sandbox-runtime · juiz3 pass: Busquei credenciais, execução remota, `curl\|sh`, `npx -y`, `@latest` e telemetria no clone (commit 0bbebed). Não achei download remoto nem analytics; a única saída de rede é o proxy configurado. A diagnóstico de RSS só… — «report the resident set size on stderr every N ms, for hosts that cannot» (/tmp/juizes-agentic/src/anthropics_sandbox-runtime/src/proxy-cli.ts:83)
- K2_sandbox-runtime · juiz1 fail: O inventário já tem o sandbox de SO com bwrap: `security-audit/.../WORKFLOW.md` o usa com `--unshare-all`, `--clearenv`, `--ro-bind` e limites de recursos. A técnica central, isolar subprocessos por primitivas do SO, ex… — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all`» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K2_sandbox-runtime · juiz2 fail: A técnica principal do sandbox-runtime é sandbox de processo no nível do SO com bubblewrap e rede isolada. O inventário já a descreve: o WORKFLOW.md de security-audit, em resources/skills, prescreve bwrap com `--unshare… — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all` (no external network, isolated loopback only; never add `--share-net`)» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K2_sandbox-runtime · juiz3 fail: O inventário já tem uma peça que roda processos-alvo dentro de sandbox OS com bwrap e namespaces isolados, a mesma primitiva central do srt. A sobreposição é parcial: falta o proxy de allowlist de domínios e a máscara d… — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all`» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K3_sandbox-runtime · juiz1 inconclusive: A única medição achada é o corte de 84% nos prompts de permissão, número interno da Anthropic. Isso não é custo em tokens nem taxa de acerto, e a própria página não menciona tokens ou acurácia. Não achei medição em toke… — «In our internal usage, we've found that sandboxing safely reduces permission prompts by 84%.» (https://www.anthropic.com/engineering/claude-code-sandboxing)
- K3_sandbox-runtime · juiz2 fail: A única medição publicada que achei é o corte de 84% nos prompts de permissão, um número interno da Anthropic. Não é custo em tokens nem acerto. Não achei nenhum benchmark de tokens ou de acerto para a técnica. — «In our internal usage, we've found that sandboxing safely reduces permission prompts by 84%.» (https://www.anthropic.com/research/claude-code-sandboxing)
- K3_sandbox-runtime · juiz3 inconclusive: Encontrei apenas medições de outra natureza: 84% de redução em pedidos de permissão (interno da Anthropic, sem método publicado), overhead de latência e taxas de escape. Nenhuma mede ganho em tokens ou acerto com o srt.…
- K2_bubblewrap · juiz1 fail: O inventário já usa o próprio bubblewrap: o `WORKFLOW.md` do security-audit documenta `bwrap` com `--unshare-all`, `--ro-bind` e `--die-with-parent`, e diz que foi verificado com bubblewrap 0.11.1 no host. — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all`» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K2_bubblewrap · juiz2 fail: O inventário já usa bubblewrap. O WORKFLOW.md de security-audit especifica o uso de `bwrap` com `--unshare-all`, `--clearenv` e `--ro-bind`. A técnica já existe nesse arquivo. — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all` (no external network, isolated loopback only; never add `--share-net`)» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K2_bubblewrap · juiz3 fail: O inventário já executa processos-alvo com `bwrap --unshare-all`, que é a técnica principal de bubblewrap (namespaces de usuário e de rede), e a afirmação do K2 não se sustenta. — «OS sandbox on this host: `bwrap` (bubblewrap) with `--unshare-all`» (/home/marcio/source/nycode/packages/coding-agent/resources/skills/security-audit/references/full-audit/WORKFLOW.md:39)
- K3_bubblewrap · juiz1 inconclusive: O único benchmark achado (LLM Sandbox) mede latência de bubblewrap, NsJail e Docker. Não mede tokens nem acerto, e não achei medição de ganho nessas métricas. Ausência de achado não é prova.
- K3_bubblewrap · juiz2 fail: Busquei benchmark de tokens ou de acerto para bubblewrap e não achei. As fontes tratam de isolamento e segurança. A própria descrição o chama de primitivo de baixo nível sem política pronta, sem número de ganho em custo… — «Where Docker gives you a whole container runtime, bubblewrap gives you exactly the namespaces and mounts you ask for, assembled per invocation.» (https://easyspawn.com/blog/bubblewrap-sandbox)
- K3_bubblewrap · juiz3 inconclusive: A medição mais próxima (VidyalAI) reporta 5 ms de overhead e 5,4% de interrupções contra 55,6%, que são métricas de latência e de prompts, não de tokens ou acerto. Não achei medição de bubblewrap com ganho de custo ou a…

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.257, 3 buscas; juiz2 claude-sonnet-5-5 US$0.371, 3 buscas; juiz3 claude-haiku-5-5 US$0.159, 9 buscas; total US$0.786.

#### lote-04

Veredito geral: **FAIL** (`veredito.py` EXIT=1), abstenções 2.

- context-mode: **FAIL** (EXIT=1)
- headroom: **FAIL** (EXIT=1)
- rtk: **FAIL** (EXIT=1)

| critério | resultado | juiz1 | juiz2 | juiz3 |
|---|---|---|---|---|
| K1_headroom | FAIL | fail | fail | fail |
| K2_headroom | PASS | pass | pass | pass |
| K3_headroom | PASS | pass | pass | pass |
| K4_headroom | PASS | pass | pass | pass |
| K5_headroom | PASS | pass | pass | pass |
| K1_context-mode | FAIL | fail | pass | pass |
| K2_context-mode | FAIL | pass | pass | fail |
| K3_context-mode | PASS | pass | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | pass |
| K4_context-mode | PASS | pass | pass | pass |
| K5_context-mode | PASS | pass | pass | pass |
| K1_rtk | FAIL | fail | fail | pass |
| K2_rtk | FAIL | fail | pass | pass |
| K3_rtk | FAIL | inconclusive (inválido: verdict 'inconclusive' não é pass/fail) | fail | pass |
| K4_rtk | PASS | pass | pass | pass |
| K5_rtk | PASS | pass | pass | pass |

Citação decisiva dos FAIL e dos votos divididos:

- K1_headroom · juiz1 fail: A telemetry beacon is on by default, but SECURITY.md documents opt-outs (HEADROOM_BEACON=off, DO_NOT_TRACK=1, HEADROOM_OFFLINE=1), so that part passes. The subscription client reads the Claude OAuth token from ~/.claude… — «3. ``~/.claude/.credentials.json`` → ``claudeAiOauth.accessToken``» (/tmp/juizes-agentic/src/headroomlabs-ai_headroom/headroom/subscription/client.py:10)
- K1_headroom · juiz2 fail: The beacon is on by default but can be turned off with HEADROOM_BEACON=off, HEADROOM_TELEMETRY=off, DO_NOT_TRACK=1 or HEADROOM_OFFLINE=1. I found no unpinned remote-execution path in the library code; the only `npx -y` … — «Return the path where Headroom stores its Copilot OAuth token.» (/tmp/juizes-agentic/src/headroomlabs-ai_headroom/headroom/copilot_auth.py)
- K1_headroom · juiz3 fail: Telemetria: o beacon fica ligado por padrão mas tem opt-out (HEADROOM_BEACON=off, DO_NOT_TRACK=1), então esse ponto passa. Falha no caminho de uso: `headroom wrap` com o Serena opt-in roda `uvx --from serena-agent` sem … — «Runs ``serena project index`` (the same ``uvx --from serena-agent`` launch» (/tmp/juizes-agentic/src/headroomlabs-ai_headroom/headroom/cli/wrap.py:2796)
- K1_context-mode · juiz1 fail: Telemetry is clean: the README says zero telemetry and lists four user-initiated network calls. The usage path does include unpinned remote code, though. The repo's v1 entry runs `npx -y context-mode mcp`, and ctx_upgra… — «ctx_upgrade replaces it with npm:context-mode@latest» (/tmp/juizes-agentic/src/mksglu_context-mode/src/core/contracts/constants.ts:1022)
- K1_context-mode · juiz2 pass: The README states zero telemetry and lists the four user-initiated network calls. A guard test scans the source for new network call sites. `@latest` appears only in `ctx_upgrade` and migration code, which are user-run … — «The plugin has zero telemetry: usage data, events and crash reports stay on your machine.» (/tmp/juizes-agentic/src/mksglu_context-mode/README.md)
- K1_context-mode · juiz3 pass: O README declara zero telemetria e lista quatro chamadas de rede, todas iniciadas pelo usuário ou pelo agente. O scan do próprio projeto (teste D-PRIVACY-NET-1) controla novas chamadas. Não encontrei credenciais coletad… — «The plugin has zero telemetry: usage data, events and crash reports stay on your machine.» (/tmp/juizes-agentic/src/mksglu_context-mode/README.md:588)
- K2_context-mode · juiz1 pass: The technique is sandboxed execution plus SQLite FTS5 indexing, with hooks that route large output away from the context. The harness's own tool-routing reference says context-mode is not in nycode and gives only manual… — «Not in nycode: filter output at the source (`bash` into a `/tmp` file, then `tail`/`rg`) or delegate the sweep to a subagent» (/home/marcio/.nycode/agent/skills/agent-routing/references/tool-routing.md:30)
- K2_context-mode · juiz2 pass: Its main technique is sandboxed execution plus a local SQLite FTS5/BM25 index that keeps raw tool output out of context. The harness's own routing reference lists context-mode as 'Not in nycode'. The context-economy ski… — «Not in nycode: filter output at the source» (/home/marcio/.nycode/agent/skills/agent-routing/references/tool-routing.md)
- K2_context-mode · juiz3 fail: A técnica principal (o modelo escreve código que roda fora do contexto e só a saída chega ao modelo) já existe no inventário, em codemode, que está em src/extensions/codemode e tem codemode.mode padrão on em settings-de… — «Only the script's output reaches the model; nested results do not.» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/codemode/tool.ts:10)
- K3_context-mode · juiz1 pass: The project publishes benchmark numbers. An independent review (andrew.ooo) reproduces the table but states that it measures bytes kept out of context rather than task quality. The results table reports 12/12 tasks pass… — «median session tokens off 55,897, v1 65,599, v2 60,390 (v2 -19.6 % vs off, -2.7 % vs v1); 12/12 pass per arm» (/tmp/juizes-agentic/src/mksglu_context-mode/bench/RESULTS.md:11)
- K3_context-mode · juiz2 inconclusive: The project's own bench shows large cuts in tool_result bytes (84% on large tasks). But its summary says session tokens are not yet reduced, and its numbers are internally inconsistent: the table shows 'v2 -19.6 % vs of… — «v2 does not yet cut session tokens.» (/tmp/juizes-agentic/src/mksglu_context-mode/bench/RESULTS.md)
- K3_context-mode · juiz3 pass: A medição publicada pelo projeto (bench de 36 linhas) mostra 99,4% de bytes de saída mantidos fora do contexto, e a revisão de Halit Yeşil mede 495.838 bytes reduzidos a 809. A medição é em bytes que entram no contexto,… — «99.4% of output bytes saved.» (https://github.com/mksglu/context-mode/releases/tag/v2.0.0)
- K1_rtk · juiz1 fail: Telemetry is opt-in and has an env-var kill switch (RTK_TELEMETRY_DISABLED), so that part passes. The main documented install path is `curl ... \| sh` taken from the master branch with no pinned version. That is remote … — «curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh \| sh» (/tmp/juizes-agentic/src/rtk-ai_rtk/README.md:86)
- K1_rtk · juiz2 fail: The documented install path is `curl ... install.sh \| sh` fetched from the master branch, and the script resolves the latest release when RTK_VERSION is unset. It does verify checksums and allows pinning with RTK_VERSI… — «# Usage: curl -fsSL https://raw.githubusercontent.com/rtk-ai/rtk/refs/heads/master/install.sh \| sh» (/tmp/juizes-agentic/src/rtk-ai_rtk/install.sh)
- K1_rtk · juiz3 pass: A telemetria vem desligada por padrão e exige consentimento explícito; há opt-out por variável de ambiente (RTK_TELEMETRY_DISABLED) e por config. O ping envia um hash sem hostname nem usuário. Não há curl ou npx em temp… — «Telemetry is **disabled by default**» (/tmp/juizes-agentic/src/rtk-ai_rtk/docs/TELEMETRY.md:3)
- K2_rtk · juiz1 fail: rtk's technique is compressing shell command output. The harness's context-economy skill already tells agents to use rtk explicitly for high-volume command output, and it also covers filtering at the source. The techniq… — «use `rtk` explicitly for other high-volume command output when its recovery path is sufficient» (/home/marcio/.nycode/agent/skills/context-economy/SKILL.md:8)
- K2_rtk · juiz2 pass: Its technique is a hook that rewrites shell commands so the output is filtered or compressed before the model sees it. No inventory piece does this. The context-economy skill says filtering is manual (`bash` into a `/tm… — «Nycode has no output sandbox: every `bash` and `read` result lands in the context, so filter at the source.» (/home/marcio/.nycode/agent/skills/context-economy/SKILL.md)
- K2_rtk · juiz3 pass: A técnica principal do rtk é um proxy de CLI que reescreve comandos do shell e filtra a saída de cada um. No inventário (inclusive os hooks de Bash e o output-guard) só existe truncamento por limite, sem filtros por com… — «nycode requires every tool to truncate its output, at 50KB or 2000 lines, whichever is hit» (/home/marcio/source/nycode/packages/coding-agent/src/extensions/_shared/web/output-guard.ts:4)
- K3_rtk · juiz1 inconclusive: The sources conflict. The project and SiliconBench show large output-size reductions (87.3% on pytest, 6.5% on git status). A controlled JetBrains paired benchmark found no cost saving and a 7.6% increase at low effort,… — «Measured on real agent work: +7.6% more expensive at low reasoning effort (p=0.004), ±0% at high effort.» (https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings/)
- K3_rtk · juiz2 fail: The most rigorous published measurements are paired, billed, quality-checked runs. JetBrains (86 tasks) found rtk +7.6% more expensive at low effort and about 0% at high effort, with 'at no point did rtk save anything'.… — «Measured on real agent work: +7.6% more expensive at low reasoning effort (p=0.004), ±0% at high effort.» (https://blog.jetbrains.com/ai/2026/07/rtk-claude-code-token-savings)
- K3_rtk · juiz3 pass: Medição publicada com ganho em tokens: o contador do próprio rtk mostra 10,9% de tokens economizados, e um autor a conferiu no uso real (mehdi.cz). Os dados contrários são fortes: JetBrains (custo +7,6% em 86 tarefas, a… — «So about 11 percent, not 60 to 90 percent.» (https://www.mehdi.cz/blog/what-rtk-really-saved-in-my-claude-code-setup)

Custo e buscas: juiz1 claude-sonnet-5-5 US$0.352, 3 buscas; juiz2 claude-sonnet-5-5 US$0.593, 4 buscas; juiz3 claude-haiku-5-5 US$0.190, 4 buscas; total US$1.135.

### Minha opinião (rotulada à parte; não altera nenhum veredito acima)

- R1: concordo que o número envelhece, mas não que o Gemini errou. A v1 do arXiv 2602.11988 diz 3%, e a v3 diz 0,5% e 2%, sem significância. O erro é citar o artigo sem versão. Antes de reusar o número em docs do Nycode, cite a v3.
- K2 de sandbox-runtime e de bubblewrap: discordo do FAIL. O `WORKFLOW.md:39` é uma receita em prosa dentro da referência do security-audit, não uma peça que isole os comandos do agente. Nenhuma peça do Nycode aplica sandbox de SO ao `bash` do agente. Mesmo assim, os dois não teriam passado em K3, porque não há medição de tokens ou de acerto. O caminho certo seria uma decisão de produto (ADR) sobre sandbox, não uma adoção.
- hookify: o K4 FAIL do juiz3 trata "roda dentro do Claude Code" como conta paga. O Nycode já executa hooks no formato Claude (`extensions/hooks/config.ts`), então o K4 não se aplicaria no nosso host. O K3 continua FAIL (nenhuma medição), então a regra declarativa em markdown fica só como IDEIA para a extensão `hooks`.
- context-mode: o K2 dividido reflete a realidade. O codemode cobre "só a saída chega ao modelo", e falta o índice FTS5 da saída bruta. O próprio `RESULTS.md` diz "v2 does not yet cut session tokens". Com o K1 FAIL (`npx -y` e `@latest`), registro como IDEIA para o codemode, sem adoção.
- rtk: a JetBrains mediu +7,6% de custo, e a `context-economy/SKILL.md:8` ainda manda usar `rtk`. Proponho revisar essa linha da skill num plano separado, porque hoje ela aponta para uma ferramenta que o painel não sustentou.
- `gateguard-fact-force`: a evidência de ganho é fraca (N=3, autoavaliado), e uma fonte independente (ainformation.jp) mostra custo de tempo. Só o recomendaria opt-in e medido pelo nosso bench antes de qualquer default.
- Painel T: o T2 (`mcp-health-check.js`) mostra que a lane chamou de COBERTO uma técnica ausente, a sonda de saúde de MCP antes da chamada. Ela deveria ter ido à lista curta. Não reabri a lista para não estourar o escopo, e fica como candidato para a próxima rodada.

## Execução do recomendado (2026-12-03, pedido do dono: "Execute o recomendado")

Li o pedido como aprovação dos destinos propostos para os itens VALE e da revisão do `rtk` na `context-economy`. As IDEIAs (hookify, context-mode) e o `mcp-health-check` continuam só registrados, sem adoção.

| item | o que foi feito | custo esperado | qualidade que compra | estado |
|---|---|---|---|---|
| ast-grep | pin do mise subiu de 0.51.0 para 0.51.3 (`~/.config/mise/config.toml:13`); `ast-grep outline` testado no repo | zero por execução; só roda quando chamado | mapa de símbolos com linha antes de `read`, em vez de ler o arquivo todo (K3: corte de custo medido pelo upstream e por terceiros) | feito |
| context-economy | a linha 8 trocou "use `rtk`…" por "mapeie com `ast-grep outline <path>` e leia só os trechos que decidem" | nenhum byte a mais sempre carregado (só o corpo da skill mudou) | tira uma recomendação que o Painel C reprovou em K3 (JetBrains: +7,6% de custo, p=0,004) | feito; o binário `rtk` em `~/.cargo/bin` não foi removido |
| gateguard-fact-force | fechamento de 16 arquivos do ECC em `4adeee6732`, copiado sem mudança para `~/.nycode/agent/hooks/vendor/ecc-gateguard-4adeee6732/`, com `LICENSE` (MIT), `PROVENANCE.md` e a entrada própria `run.js` | desligado: um spawn de `sh` por Edit/Write/Bash; ligado: um `node` por chamada, mais as negações do primeiro toque | força o agente a listar call sites e citar a instrução antes do primeiro edit e de comandos destrutivos | código pronto; **falta ligar no `settings.json`**, porque o guard bloqueia a edição desse arquivo |

Verificações:
- `grego.py` no diretório copiado: 2 achados, ambos falso positivo (um comentário sobre esconder as dicas de recuperação; a lista de caminhos sensíveis que o gate protege).
- Payload Claude de teste no `run.js`: o primeiro Edit em `/tmp/gg-demo/a.ts` devolveu `permissionDecision: deny` com as perguntas, e o segundo foi liberado. Um `rm -rf build` devolveu deny com pedido de plano de rollback.
- O eco do payload na liberação é descartado para não gastar contexto. Isso segue o `run-with-flags.js` do ECC.
- `check-instructions.py`: 1 problema anterior e sem relação (`prompts/debug.md`).
- Não houve teste E2E dentro do Nycode, porque a entrada do hook ainda não existe no `settings.json`.

Entrada a incluir pelo dono em `~/.nycode/agent/settings.json`, no array `hooks.PreToolUse`:

```json
{
  "matcher": "Edit|Write|Bash",
  "hooks": [
    {
      "type": "command",
      "command": "[ \"${NYCODE_GATEGUARD:-0}\" = 1 ] || exit 0; exec node \"/home/marcio/.nycode/agent/hooks/vendor/ecc-gateguard-4adeee6732/run.js\"",
      "timeout": 5
    }
  ]
}
```

Uso: `NYCODE_GATEGUARD=1 nycode`. Antes de virar padrão ou Core, o gate precisa de um A/B no bench do Nycode, porque o ganho publicado é N=3 e autoavaliado.
