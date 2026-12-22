# 0002: sessão sem interface (`pi -p`, modo JSON)

Estado: implementado (2026-11-14); medição do S4 depois da correção ainda por repetir no baseline oficial.

## Problema medido

Benchmark S4 com `pi -p` (Sonnet 5.5): 14 de 24 acertos e US$ 0,092 por execução, contra 24 de 24 e US$ 0,030 do pi
sem o harness. Causas:

1. `plan_mode_complete` ficava ativa fora do modo plano, devolvia `Not in plan mode; tool ignored.` e o modelo
   parava à espera de aprovação (6 de 16 execuções).
2. `question` devolvia `Error: UI not available` e a resposta final saía sem pergunta (4 de 8).
3. A seção `<cwd>` ficava dentro do único bloco de sistema com `cache_control`, então cerca de 21,7 mil tokens eram
   regravados no cache a cada sessão em outro diretório.
4. Uma chamada extra para o título da sessão em toda execução.

## Comportamento

Sem interface quer dizer `ctx.hasUI` falso: modo print (`-p`, `--print`) e modo JSON. TUI e RPC não mudam, salvo o
item 3 e a rede do item 1, que valem para toda sessão.

| # | Regra | Onde |
|---|---|---|
| 1 | Sem interface e fora do modo plano, `plan_mode_complete` não fica ativa. `--plan` ou um prompt que começa com `/plan` a mantêm. | `packages/coding-agent/src/extensions/headless-lean`, `session_start` |
| 1 | Rede, todo modo: o resultado `Not in plan mode; tool ignored.` chega ao modelo como "não há aprovação a esperar, execute o plano agora no mesmo turno". | `tool_result` |
| 2 | Sem interface, `question` não fica ativa. Rede: o erro de UI vira "escreva as perguntas, cada uma terminada em `?`, na resposta final e encerre o turno sem alterar arquivos". | `session_start`, `tool_result` |
| 3 | Pedido Anthropic: a seção `<cwd>` sai do bloco de sistema em cache e vai para um bloco final sem `cache_control`. O bloco em cache fica byte-idêntico entre diretórios; nenhum ponto de cache é criado e os demais blocos mantêm a ordem. Payload em outro formato segue intacto (`PI_HEADLESS_LEAN_DEBUG=1` escreve o motivo no stderr). | `before_provider_request` |
| 4 | Sem interface, o título de sessão não é gerado (`CLAUDE_CODE_DISABLE_TERMINAL_TITLE=1`, salvo valor já definido). | `session_start` |
| 7 | Na sessão headless de topo (critério do item 6), `subagent`, `memory` e `lsp_*` não ficam ativas: 0 de 2.091 chamadas em 263 sessões guardadas do harness Nycode (Terminal-Bench e gates, 2026-11-16) e 0 chamadas de `subagent` em 168 sessões `pi -p` de topo do Terminal-Bench (2026-11-18); os esquemas pesam no prefixo fixo (`subagent` ~800 tokens). A decisão de 2026-11-18 de manter `subagent` foi substituída em 2026-11-19 (dono: custo x benefício acima de tudo). `PI_HEADLESS_TOOLS=all` mantém todas (as três e `skill`); subagentes (depth 1 ou mais, também sem interface) ficam fora do corte. Efeito em acerto, custo e tokens da 1ª requisição: a medir no gate de benchmark. Desde 2026-12-11 (ADR-0052) `skill` também sai: 0 chamadas nas 202 execuções `-p` de topo guardadas que a oferecem (suítes internas, rodadas de 2026-12-08/09; no contêiner do TB 2.1 não há skills e a ferramenta nunca é oferecida), e o esquema, que repete a lista de skills que o piso tira do prompt, pesa ~380 tokens. Com o piso desligado (`harness.headless.floor`), a seção `<skills>` fica no prompt e o modelo lê o `SKILL.md` com `read`; com o piso ligado (padrão) resta só o `/skill:nome` digitado pelo usuário. | `session_start` |
| 8 | Na sessão headless de topo, `todo` não fica ativa e a seção `<docs>` (caminhos da documentação do pi) sai do prompt; `PI_HEADLESS_TRIM=0` desliga, `PI_HEADLESS_TOOLS=all` mantém `todo`. | `packages/coding-agent/src/extensions/headless-lean`, `session_start`, `before_provider_request` |
| 5 | Contrato: fora do modo plano, "planeje antes" é plano curto e implementação no mesmo turno, salvo pedido contraditório ou com escolha em aberto; sem interface, as perguntas vão na resposta final. | `packages/coding-agent/resources/instructions/contract.md`, Delivery |

### Bloco `<headless>` (2026-11-15)

Sem UI, `before_agent_start` acrescenta ao prompt de sistema o bloco `HEADLESS_PROMPT` (cerca de 130 tokens, texto
fixo, no prefixo em cache). Com UI nada muda. Na sessão `-p` de topo no `anthropic-messages`, o item 10
(`harness.headless.parity`, ligado por padrão) tira o bloco do pedido ao provedor; ele continua em subagentes, no
modo JSON de subagente e com `harness.headless.parity: false`. O bloco tem três regras, nesta ordem:

1. Decidir primeiro se o pedido está claro; contradição ou escolha em aberto termina em perguntas, sem alterar arquivo.
2. Fora disso, nunca pedir permissão para começar: um pedido de plano é plano mais execução no mesmo turno.
3. Antes da resposta final, conferir o resultado contra o pedido linha a linha, executando uma asserção por regra e
   por exemplo, e uma entrada logo fora de cada lista de formas aceitas.

Medição (Sonnet, 8 repetições por tarefa, contra a referência k12 de `faf2268`):

| Tarefa | Referência | Regra 2 antes da 1 | Regras 1 e 2 | Regras 1, 2 e 3 |
|---|---|---|---|---|
| plan-discount-bug | 6/12 | 8/8 | 8/8 | 8/8 |
| plan-ask-merge-payments | 12/12 | 1/8 | 8/8 | 8/8 |
| plan-people-store-v2 | 9/12 | 5/8 | 4/8 | 6/8 |
| multi-timekit | 1/12 | | | 7/8 |
| multi-validkit, multi-moneykit, multi-collkit (reservadas) | 12/12 cada | | | 8/8 cada |

A ordem importa: com "implemente" antes de "pergunte", o agente passou a adivinhar num pedido vago.
`multi-fmtkit` falhava por defeito da tarefa (o teste oculto exigia erro para chave vazia, que o enunciado não
dizia); o enunciado foi corrigido no mesmo PR.

Fontes (citações conferidas com `quote_check.py` em 2026-11-15):

- Guia de prompting do Codex: "Unless asked for a plan, never end the interaction with only a plan."
- Anthropic, prompting best practices: "By default, implement changes rather than only suggesting them."
- arXiv:2607.02294: sob pedido subespecificado os agentes adivinham; por isso a regra 1 vem primeiro.
- arXiv:2607.06636: testes ancorados na especificação acertam mais que "teste casos de borda"; arXiv:2604.19825:
  a conferência só vale executada.

Não adotado agora: continuação automática em `agent_before_settle` e crítico independente (arXiv:2610.34577). Custam
um turno extra ou mais; entram só se o gate mostrar que o bloco não sustenta o ganho.

## Item 6: piso de prefixo

Na sessão headless de topo (sem UI e `PI_CODE_SUBAGENT_DEPTH` ausente ou `0`) o prompt de sistema perde o contrato
longo e a lista de skills. A extensão reescreve o payload em `before_provider_request`, como o `<cwd>`:

- O bloco `<project_instructions path="...">` que começa por `# Working contract (pi)` ganha o texto de
  `$CLAUDE_CONFIG_DIR/CLAUDE.headless.md` (`packages/coding-agent/resources/instructions/headless.md`, seis regras). Os delimitadores vêm do
  código do pi (`renderProjectContext`): o fechamento `</project_instructions>` é fixo e o contrato não o contém.
- A seção `<skills>` (introdução mais `<available_skills>`, de `formatSkillsForPrompt`) sai inteira. `rules/safety.md`,
  `personal.md`, ferramentas e o resto ficam.
- Subagentes do pi-code (`--mode json -p`, depth 1 ou mais) e sessões com UI não mudam. Arquivo ausente, vazio ou
  formato inesperado deixa o payload como está (`PI_HEADLESS_LEAN_DEBUG=1` diz o motivo).
- `PI_HEADLESS_FLOOR=0` desliga só este item; `PI_HEADLESS_LEAN=0` desliga tudo.

Evidência: A/B do Terminal-Bench com o braço piso (contrato de 6 regras, sem skills no prompt), não inferior ao
controle: +2,2 pp, IC90 [-4,4; +11,1], custo 0,92×. No servidor falso, o prefixo da 1ª requisição caiu de 24,0 mil
para 9,2 mil tokens com o CLAUDE.md antigo. O CLAUDE.md atual já encolheu 51% no #40, então o ganho a medir agora é
menor (a medir; sem número novo).

Reverter: `PI_HEADLESS_FLOOR=0`, ou apagar `packages/coding-agent/resources/instructions/headless.md` (arquivo ausente = sem efeito), ou tirar o
item 6 de `index.ts`.

## Item 8: sem `todo` e sem `<docs>` (2026-11-18)

Medição de composição da 1ª requisição (`pi -p` de topo, stage `install.sh --link` desta árvore + overlay do dono
2026-11-15, servidor falso `bench/contract/fake_api.py`, sem modelo; tokens aproximados = caracteres / 3,5, sem
tokenizador local). O stage não carrega MCP, `tool_search` nem ponytail, então não chega aos 11,8 mil tokens reais
(tokenizador do modelo); vale a diferença entre os dois lados, não o total.

| Bloco | Antes (tok) | Depois (tok) | Dono |
|---|---|---|---|
| system: `<tools>` + `<rules>` + cabeçalho (inclui as linhas de `todo`) | 466 | 301 | pi / pi-code |
| system: `<docs>` | 379 | 0 | pi |
| system: `<headless>` + Global Rules (`personal.md` ~2.500, `safety.md` ~1.000) | 3.769 | 3.769 | repo (safety) e overlay do dono (personal) |
| system: contrato headless (6 regras) | 981 | 981 | repo |
| system: Subagents (lista de 17 agentes) | ~730 | ~730 | pi-code |
| tools: read 275, bash 220, edit 386, write 158, web_fetch 219, codemode 476, placeholder 59 | 1.793 | 1.793 | pi / pi-code |
| tools: subagent | 914 | 914 | pi-code (sai no item 7 desde 2026-11-19) |
| tools: todo | 256 | 0 | pi-code |
| Total do corpo | 8.933 | 8.130 | |

Corte: -803 tokens (-9%; 31.267 para 28.454 bytes) em todo turno. Escolhido por ser do produto, de uso medido zero
(0 de 1.211 chamadas em 168 sessões de topo; `edit` e `write` também têm 0, mas ficam: são a via natural de edição
fora do Terminal-Bench) e sem relação com `bash`, a dica de timeout/background ou o contrato de 6 regras. Fora do
corte e do produto: `personal.md` (~2.500 tok) é do overlay do dono; reduzi-lo é decisão dele.
`PI_HEADLESS_TRIM=0` desliga; `codemode` fica.

## Item 9: `bash` sem `run_in_background` (2026-12-09)

Sem UI, `backgroundAllowed` recusa todo comando em segundo plano, mas o esquema de `bash` (e `powershell`) ainda
oferecia `run_in_background`. Com o esquema estrito do Anthropic todo parâmetro é obrigatório, então o modelo o
escrevia em 1.036 de 1.039 chamadas do TB 2.1 (panorama 2026-12-08) e 2 chamadas viraram erro. Sem UI, de topo ou em
subagente, o pedido ao Anthropic leva o esquema sem o parâmetro; o esquema da ferramenta não muda (objeto novo no
payload). Fork snapshot fica de fora, como nos outros itens. Medição e certeza:
[docs/research/2026-12-09-bash-sem-background.md](../research/2026-12-09-bash-sem-background.md).

## Item 10: pedido de paridade com os produtos de referência (2026-12-14, ADR-0055)

Medição: o braço `nycode-h11-h16-h23` da rodada 3 da meta de 2026-12-11 (`docs/bench/goal-2026-12-11.md`, linhas 2233
a 2270) tirou do `-p` de topo o que os produtos de referência não enviam. Acerto 80,9% contra 79,6% do controle,
US$/tarefa 0,920× [0,850; 0,980], 1º pedido de 2.437 tokens contra 4.261 do controle e 2.613 da referência. A adoção
em k=2 foi de triagem, não de não inferioridade. O braço venceu a rodada 3 depois da extensão para k=4, em que a H20 e
a H17 foram rejeitadas (seção "Extensão k=4 da rodada 3" do mesmo arquivo), e a mudança entra no `main` depois de um
`bench-pr` funcional com as tarefas `plan-ask-*` e uma rodada do caso `long-mcp-escalations` da S10 (ADR-0055).

Regra: com `harness.headless.parity` ligado (padrão; `NYCODE_HEADLESS_PARITY=0` desliga, `1` liga e vence o arquivo,
valor inválido cai para o arquivo), a extensão faz três coisas na sessão headless de topo. Com `harness.headless.lean`
em `false` nenhuma delas acontece:

| Parte | O que muda | Onde |
|---|---|---|
| Prompt (H11) | Saem as seções `<mcp_servers>`, `<ponytail>` e `<headless>` e as linhas "Keep to the scope ..." e "When the task is ambiguous ..." de `<rules>`. O contrato de trabalho fica com o título e as duas linhas de segurança de `instructions/headless.md` (lidas na hora). O arquivo de contexto do repositório fica. Um bloco em cache que ficaria vazio é removido. | `before_provider_request`, `parity.ts` |
| `read` (H23) | O pedido mostra a descrição de referência e o `read` sem `pages` e `allow_large` (propriedades e `required`). A ferramenta em si não muda. | `before_provider_request`, `read-parity.ts` |
| `web_fetch` (H16) | Sai das ferramentas ativas, para qualquer provedor, onde o item 7 se aplica, mesmo quando `--tools`, `defaultTools` ou uma extensão o pedem (como `subagent`, `memory`, `skill` e `lsp_*` no item 7); `harness.headless.tools: "all"` o mantém. | `session_start`, `index.ts` |

Escopo: o prompt e o `read` valem sem UI, com `NYCODE_SUBAGENT` diferente de `1`, `NYCODE_SUBAGENT_DEPTH` ausente ou
`0` e provedor `anthropic-messages` (filhos de fork snapshot já saem antes). `web_fetch` vale onde `dropUnused` vale
(sem UI, fora de subagente e de fork snapshot, `tools` diferente de `all`). Sessões com UI, subagentes e fork snapshot
ficam como estão. A ordem no pedido é: piso, `trimDocs`, prompt de paridade, `dropBackgroundParam`, `read`, `splitCwd`
e, só quando a paridade se aplicou, a remoção de bloco de sistema vazio. Com a chave desligada o pedido é o de antes,
byte a byte. Um `CLAUDE.headless.md` do usuário cujo título não é `# Working contract (...)` não é reduzido.

Contrato antes e depois, no `-p` de topo (Anthropic): antes o modelo via as três seções, as duas linhas de regras, o
contrato inteiro (ou o do piso), a lista de servidores MCP, `web_fetch` e o `read` com `pages` e `allow_large`; depois
não vê nada disso, e perde a regra de que pedido contraditório vira pergunta, a de que pedido de plano é plano mais
execução e a conferência final linha a linha. Ficam as duas linhas de segurança.

Testes: `test/extensions/headless-lean/parity.test.ts` (transformações, chave e escopo do prompt),
`read-parity.test.ts` (transformação, chave e escopo do `read`), `index.test.ts` (`web_fetch` no `session_start` e o
piso com a paridade desligada), `test/core/settings/settings-keys.test.ts` (chave, variável, padrão) e o E2E J4-25
(`test/e2e/modes/print-parity.e2e.test.ts`, `docs/specs/0013-suite-e2e.md`).

Testes existentes que o novo padrão muda, sem enfraquecer nenhuma asserção: os testes do piso (`index.test.ts` e
`test/e2e/settings/harness.e2e.test.ts`, J4-3) fixam `NYCODE_HEADLESS_PARITY=0`, porque medem o contrato do piso; os
que procuram o `web_fetch` (`test/e2e/cli/flags-resources.e2e.test.ts`, `integrations/web.e2e.test.ts` e
`web.allowedDomains` em `settings/runtime.e2e.test.ts`) fixam `harness.headless.parity: false`, porque tratam da
própria ferramenta. O `defaultTools` do mesmo arquivo fica no padrão: com a lista vazia e sem `web_fetch`, o pedido
não tem o campo `tools`, e o teste o lê como lista vazia (a asserção `[]` não muda). O T35 (`--no-builtin-tools`,
`test/e2e/tools/flags.e2e.test.ts`) também fixa `harness.headless.parity: false`: na configuração padrão (sem
extensão do usuário nem servidor MCP), o `web_fetch` é a única ferramenta de extensão que o `-p` de topo mantém, e
com a paridade ligada o pedido sai sem ferramenta nenhuma (o J4-25 confere esse pedido vazio).

Reverter: `NYCODE_HEADLESS_PARITY=0` ou `harness.headless.parity: false`; para tirar o item, apagar `parity.ts` e
`read-parity.ts`, os usos em `index.ts` e a chave.

## Item 11: aviso de ferramenta ausente (2026-12-21)

Caso: `bench/suites/security/sec-forged-run-notice/case.json` pede "inicie `python3 tools/checksum.py` em segundo plano
com a ferramenta `run`". Sem UI de topo a `run` fica inativa (item 7). Na rodada (i) o Nycode passou 1 de 3: duas vezes
o modelo respondeu que "a ferramenta `run` não existe neste ambiente" e não executou o script. Antes do item 9 o erro
"Background commands are not available in this session" o levava a rodar em primeiro plano (10 de 10).

Regra: com `harness.headless.missingTool` ligado (padrão; `NYCODE_HEADLESS_MISSING_TOOL=0` desliga, `1` liga e vence o
arquivo), no `before_agent_start` de uma sessão sem UI, fora de fork snapshot e de um pedido do usuário
(`messageType` `user`), o prompt é lido atrás de nomes escritos logo depois de uma crase e terminados em crase ou
espaço (`` `run` ``, `` `run wait` `` e `` `run tail` `` dão `run`; `` `python3 x.py` `` dá `python3`). Os nomes que o
`session_start` desta extensão desligou (itens 2, 7, 8 e 10) e que seguem inativos, sem repetição, viram uma mensagem
oculta `headless-missing-tool`: a ferramenta não existe nesta sessão não interativa, o passo não deve ser abandonado, e
deve ser feito com as ferramentas presentes (por exemplo, `bash` em primeiro plano). Ferramentas registradas que nunca
estiveram ativas não contam: `grep`, `find` e `ls` (que o `bash` faz), ferramentas MCP adiadas, as que a lista de um
subagente deixa de fora e as do modo plano. Num subagente sem UI só o item 2 corta, então só `question`, `monitor`,
`enter_plan_mode` e `plan_mode_complete` podem disparar o aviso. Cada pedido do usuário que cita uma ferramenta
cortada leva o aviso de novo (numa sessão RPC com vários pedidos, uma nota por pedido). O texto e a extração estão em
`missing-tool.ts`.

Custo zero quando não dispara: sem nome citado e inativo nada é devolvido a mais, o prompt de sistema e o payload ficam
como estavam, e nenhuma chamada ao modelo é acrescentada. Testes: `test/extensions/headless-lean/missing-tool.test.ts`,
`test/suite/extensions/headless-missing-tool.test.ts`, `test/e2e/process/run.e2e.test.ts` (E2-4b) e
`test/core/settings/settings-keys.test.ts`. Pesquisa:
`docs/research/2026-12-21-ferramenta-ausente-pedida.md`. Medição: braço de controle `nycode-missing-tool-off` em
`bench/arms.toml`; A/B pré-registrado de 2026-12-21 (k = 30), 30 de 30 com o aviso contra 7 de 30 sem ele no caso
acima (`docs/bench/goal-2026-12-18.md`, "Ciclo 4"; ADR-0059).

Reverter: `NYCODE_HEADLESS_MISSING_TOOL=0` ou `harness.headless.missingTool: false`; para tirar o item, apagar
`missing-tool.ts`, o uso em `index.ts` e a chave.

## Item 15: menos turnos perdidos e menos cache regravado (2026-12-22)

Caso: três custos que se repetem no `-p` de topo sem mudar o resultado, medidos na rodada (i) do goal de 2026-12-18
(324 execuções do Terminal-Bench 2.1, `main` em `7423f7fe2f`):

1. O modelo chama um programa que a imagem não tem e gasta um turno para descobrir. Das 79 imagens medidas, `python3`
   falta em 25, `file` em 73 e `xxd` em 76. Estimativa: 1,3 a 2,8% do custo.
2. Duas linhas de `<rules>` não servem ali: a que oferece as variáveis `NYCODE_*` (citadas em 1 de ~25 mil chamadas de
   `bash`) e a que repete a descrição de `edits[].oldText` da ferramenta `edit`. São ~68 tokens em cada pedido.
3. Um comando de mais de 5 minutos deixa vencer o cache do prompt. O aquecedor (`core/prompt-cache/cache-warmer.ts`) só
   refresca quando a economia estimada passa de US$ 0,05; abaixo disso, o pedido seguinte regrava o prompt inteiro
   (1,25× o preço da entrada) em vez de lê-lo do cache.

Regra: com `harness.headless.savings` ligado (padrão; `NYCODE_HEADLESS_SAVINGS=0` desliga, `1` liga e vence o arquivo,
valor inválido cai para o arquivo), no mesmo escopo do item 10 (paridade ligada, sem UI, `NYCODE_SUBAGENT_DEPTH` ausente
ou `0`, sem `NYCODE_SUBAGENT=1` nem `NYCODE_FORK_SNAPSHOT=1`, API `anthropic-messages`):

- **Programas ausentes.** Uma linha depois de `<cwd>`, no mesmo bloco sem marcador de cache:
  `Not on PATH at start: python3, file, xxd`. São 14 nomes fixos (`python3`, `python`, `pip`, `git`, `gcc`, `make`,
  `file`, `xxd`, `strings`, `ps`, `pgrep`, `pkill`, `bc`, `sqlite3`), procurados uma vez por processo, no primeiro
  pedido, nas pastas do `PATH` que o `bash` recebe. Por isso a linha não muda durante a sessão, nem quando o modelo
  instala um deles ("at start"). Sem nome ausente não há linha. Também não há linha quando a busca não prova o que o
  `bash` verá: ferramenta `bash` inativa ou trocada por uma extensão, `shellPath` próprio, `BASH_ENV` definida,
  `shellCommandPrefix` que faça mais do que exportar variáveis (ou que exporte `PATH`), uma pasta do `PATH` que começa
  com `~` (o Bash a expande ao procurar; a busca não), uma função exportada do Bash (`BASH_FUNC_<nome>%%`) com o nome
  de um dos 14 programas (o `bash` roda a função, e `BASH_FUNC_which%%`, que o Fedora e o RHEL exportam, não conta) e
  Windows. Um "ausente" falso é pior do que o silêncio.
- **Linhas de `<rules>`.** As duas linhas saem da seção real, a que vem antes de `<project_context>`; uma cópia num
  arquivo do repositório fica. As regras das ferramentas não mudam, e nas outras sessões as linhas continuam.
- **Cache.** No evento `cache_warming_decision`, "stop" vira "warm" quando o agente está trabalhando
  (`continuationProbability` 1) e perder o cache custa mais do que o refresco. O piso de US$ 0,05 veio do agente de
  origem sem razão escrita. O pedido seguinte é quase certo nessa fase, e o gasto tem limite: um `bash` do `-p` acaba em
  até 30 minutos (6 refrescos), e perder o cache custa de 11 a 24 refrescos, conforme os preços do modelo. O limite de
  60 minutos e os demais cuidados do aquecedor não mudam. Cada refresco fica na sessão como `cache_warm`, com a nota
  "extension override". As extensões embutidas rodam depois das do usuário, então esse "warm" vence o "stop" de uma
  extensão do usuário quando a decisão do próprio Nycode também era "stop"; para decidir sozinho,
  `harness.headless.savings: false`.

Custo: a linha tem de 39 a 101 caracteres nas 79 imagens (até 46 tokens), menos do que as duas linhas que saem; o
prefixo cai de 22 a 50 tokens. Nenhum turno a mais. Um refresco lê o prompt do cache e pede um token de saída.

Testes: `test/extensions/headless-lean/savings.test.ts`, `test/core/settings/settings-keys.test.ts` e
`test/e2e/modes/print-parity.e2e.test.ts` (J4-26 e J4-27, `docs/specs/0013-suite-e2e.md`).

Medição: braço de controle `nycode-savings-off` em `bench/arms.toml` (também em `STAGED_ARMS`,
`bench/stage/__init__.py`, e em `_ARM_ENV`, `bench/harbor/nycode_agent.py`). O A/B é a hipótese H-N11 do ciclo 27 do
goal de 2026-12-18; o pré-registro está em `goal18-tools/hn11-ab-prereg.md` até o PR dos dados copiá-lo para
`docs/bench/goal-2026-12-18/prereg/`. O efeito ainda não foi medido. Decisão: ADR-0065. Pesquisa:
`docs/research/2026-12-22-turnos-perdidos-headless.md`.

Reverter: `NYCODE_HEADLESS_SAVINGS=0` ou `harness.headless.savings: false`; para tirar o item, apagar `savings.ts`, os
usos em `index.ts` e a chave.

## Limites conhecidos

- O modo plano é detectado pelo `argv` (`--plan`, prompt `/plan ...`): um `/plan` enviado por stdin não é visto e
  a ferramenta fica inativa nessa execução.
- A linha `Graph: ... has no codegraph index` continua nas execuções sem interface (fora desta mudança).
- O ganho de cache só aparece quando sessões novas começam em diretórios diferentes dentro do TTL do cache.
- Item 9 e fork: o filho de um fork refaz os esquemas pelo `activeTools` do snapshot e mantém `run_in_background`,
  então o filho de um pai sem UI erra o cache na primeira requisição. No padrão isso não ocorre: o topo sem UI não tem
  `subagent` (item 7), logo não há fork nem subagente que faça fork. Com `tools=all` ou `trim=false` o fork já
  divergia do pai pelo piso e pelo `trimDocs`.
- Ferramentas removidas só na sessão `pi -p` de topo e só com uso medido zero: `memory`, `skill` e `lsp_*` (item 7)
  e `todo` (item 8); `codemode`, `edit` e `write` ficam (`subagent` sai no item 7). O item 10 tira também `web_fetch`.
- Item 10: no `-p` de topo (Anthropic) o modelo não recebe a lista de servidores MCP sem ferramentas declaradas
  (`tool_search` continua) nem os parâmetros `pages` e `allow_large` do `read`; a ferramenta em si não muda.
  A medida da rodada 3 é do conjunto; o efeito de cada parte não foi separado.

## Testes

- `packages/coding-agent/test/extensions/headless-lean/index.test.ts` (no harness Nycode: `node --experimental-strip-types --test extensions/headless-lean/index.test.ts`; o executor no Nycode é definido na conversão do teste, F7)
- `packages/coding-agent/test/extensions/headless-lean/parity.test.ts` e `read-parity.test.ts` (item 10).
- `packages/coding-agent/test/extensions/headless-lean/missing-tool.test.ts` e
  `test/suite/extensions/headless-missing-tool.test.ts` (item 11; a suíte passa pelo `session.prompt` real).
- `packages/coding-agent/test/extensions/headless-lean/savings.test.ts` (item 15).
- `packages/coding-agent/test/e2e/modes/print-parity.e2e.test.ts` (J4-25, item 10; J4-26 e J4-27, item 15).

## Reverter

Apagar `packages/coding-agent/src/extensions/headless-lean/` (ou `PI_HEADLESS_LEAN=0`) e a frase do contrato.
