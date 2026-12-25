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
(`harness.headless.parity`, ligado por padrão) tira o bloco do pedido ao provedor, salvo a regra 3, que o item 13
mantém; o bloco inteiro continua em subagentes, no modo JSON de subagente e com `harness.headless.parity: false`.
O bloco tem três regras, nesta ordem:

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
| Prompt (H11) | Saem as seções `<mcp_servers>` e `<ponytail>`, a `<headless>` sai também, salvo com `harness.headless.verify` ligado (item 13), e saem as linhas "Keep to the scope ..." e "When the task is ambiguous ..." de `<rules>`. O contrato de trabalho fica com o título e as duas linhas de segurança de `instructions/headless.md` (lidas na hora). O arquivo de contexto do repositório fica. Um bloco em cache que ficaria vazio é removido. | `before_provider_request`, `parity.ts` |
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

## Item 13: frase de verificação sob a paridade (2026-12-21)

Caso: o item 10 tira do `-p` de topo a seção `<headless>` inteira, inclusive a regra 3 (conferir o resultado contra o
pedido linha a linha, com uma entrada logo fora de cada lista de formas aceitas). Na rodada (i) da meta de 2026-12-18
as duas tarefas internas em que o Nycode ainda perde para o Claude Code são `multi-timekit` (Nycode 1/3, CC 3/3; falha
só em `test_invalid[5/2 ...]`, o cron `5/2` fora da lista de formas aceitas do pedido) e `plan-people-store-v2` (0/3
contra 2/3; uma regra declarada). Na meta 11 (histórico da ADR-0056, PR #642, fechado só porque a razão de custo
1,076 passou do limite de 1,00 da época) o `<headless>` enxuto sem a frase deu `multi-timekit` 9 de 20 e com ela 4 de 4.

Regra: com `harness.headless.verify` ligado (padrão; `NYCODE_HEADLESS_VERIFY=0` desliga, `1` liga e vence o arquivo,
valor inválido cai para o arquivo), a paridade (item 10) troca a seção `<headless>` do pedido, no mesmo lugar, por
`<headless>` + frase de verificação (`HEADLESS_VERIFY`) + `</headless>`; a frase de pedir permissão (`HEADLESS_ASK`)
continua fora. A troca segue as regras de posição do item 10: só a seção real depois de `</project_context>`, e um
arquivo do repositório que cite `<headless>` dentro do contexto fica como está. Desligado, o pedido é o do `main`
antes deste item: a seção sai inteira, byte a byte. Sem paridade (subagente, UI, `parity: false`, outro provedor) o
bloco de duas frases (`HEADLESS_PROMPT_BODY` = `HEADLESS_ASK` + `HEADLESS_VERIFY`) fica como estava. As frases ficam
em `prompt.ts`, um módulo só de constantes: a cobertura V8 da suíte inteira põe contagens em linhas erradas de
`index.ts` (`docs/MEMORY.md`, 2026-12-17), e um módulo sem funções não tem faixa para deslocar.

Sem teste em jogo, outra frase (2026-12-23, ADR-0073): quando o primeiro pedido da sessão não fala em teste nem aponta
para um documento (`MAY_WANT_TESTS` de `request-traits.ts`: "test" em qualquer caixa, "spec", "coverage", "cobertura",
"prueba", as formas em russo, chinês, japonês e coreano, e os nomes dos programas de teste mais comuns; ou um `.md`, um
`.txt` ou um endereço, onde o pedido de testes pode estar) nem pede o melhor resultado possível (`ASKS_BEST`: "as fast
as possible", "o mais rápido possível") e o diretório de trabalho está num repositório git em que `testFilesOf`
(`src/extensions/_shared/project/test-files.ts`) não vê arquivo de teste, a frase é `HEADLESS_QUOTE_RULES`: escrever a
conferência antes do trabalho, num arquivo temporário, com cada regra e exemplo do pedido copiado num comentário e uma
asserção embaixo, rodá-la antes da resposta final, e pular tudo isso quando nenhum arquivo muda. Fora de um repositório,
em `/`, no diretório pessoal ou com a varredura incompleta (sem permissão, mais de 10.000 entradas) fica
`HEADLESS_VERIFY`. A escolha é feita uma vez, no primeiro pedido ao provedor, e vale para a sessão: o prefixo em cache
não muda no meio. Uma sessão retomada (`--continue`) lê o primeiro pedido dela, e não o de agora, pelo mesmo motivo; só
os arquivos de teste são procurados de novo. O bloco que `--exclude-dynamic-system-prompt-sections` põe antes do pedido
não conta como parte dele. Motivo: nas execuções que ainda falhavam, a asserção repetia a leitura errada do código; num
pedido que quer testes, porém, essa frase os manda para `/tmp`, e num que quer a versão mais rápida ela faz o modelo
parar na primeira que funciona.

Um pedido que fixa uma data que já passou ("as of August 2025", "em vigor em agosto de 2025"; o mês inteiro, ou o ano,
tem de ter acabado) acrescenta uma frase à de verificação (2026-12-23, ADR-0074), `HEADLESS_DATE`: o que se encontra é
de hoje, voltar àquela data em vez de filtrar por julgamento. `fixesPastDate`, em `request-traits.ts`, lê o primeiro
pedido, e a escolha vale para a sessão. Entre "as of" e o ano só valem palavras de data ("as of now, use the 2024
schema" não fixa nada), e "deprecated as of March 2025" diz desde quando, não em que data. Com `harness.headless.verify`
desligado a frase não entra.

Custo: 67 tokens no prefixo em cache do `-p` de topo, 34 a mais com a frase de quem não tem teste em jogo e 52 a mais
com a da data. Por execução, 14,5% a mais nas suítes internas, pela conferência que o modelo passa a escrever; no
Terminal-Bench 2.1, nada.

Testes: `test/extensions/headless-lean/parity.test.ts` (troca no lugar, separadores, fim do texto, sem `<headless>`,
arquivo do repositório, `verify` ausente e os casos do gancho; a frase de quem não tem teste em jogo, os pedidos que
falam em teste, os que pedem o melhor resultado possível, os que fixam uma data, o projeto com teste ou fora de um
repositório e a escolha que não muda na sessão), `index.test.ts` (as duas frases),
`test/extensions/_shared/project/test-files.test.ts` (a varredura), `test/core/settings/settings-keys.test.ts` e
`test/e2e/modes/print-parity.e2e.test.ts` (J4-25).

Medição: braço de controle `nycode-verify-off` em `bench/arms.toml` (`NYCODE_HEADLESS_VERIFY=0`, o comportamento do
`main`; também em `STAGED_ARMS` e no `_ARM_ENV` do Harbor). O A/B pré-registrado (ciclo 8 do goal de 2026-12-17, H-N8;
`docs/bench/goal-2026-12-18/prereg/hn8-ab-prereg.md`, com os dados) adotou o item em 2026-12-23 (ADR-0072).

Reverter: `NYCODE_HEADLESS_VERIFY=0` ou `harness.headless.verify: false`; para tirar o item, voltar `headless` a
`PARITY_SECTIONS` em `parity.ts`, apagar o parâmetro `verify` de `parityPrompt` e a chave.

## Item 17: o processo que fica rodando com um caminho relativo

Problema: o pedido escreve um arquivo por caminho absoluto e manda deixar um programa rodando; o modelo entra na pasta e
passa o arquivo pelo nome curto. Quem olha o processo depois não sabe de que pasta é. Em `install-windows-3.11` a imagem
foi para o QEMU por caminho relativo em 34 de 42 execuções guardadas, e 4 delas passaram
([pesquisa](../research/2026-12-22-canal-dos-avisos.md)).

Regra: na sessão headless de topo (fora de subagente), antes e depois de um `bash` cujo comando pode deixar algo em
segundo plano (`&`, `nohup`, `setsid`, `disown`, `start`, `daemon`, `Popen`), o Nycode lê a lista de processos do
`/proc`. Se um processo novo tem um argumento relativo, ou um valor relativo dentro de um (`file=x.img,format=raw`), que
a partir da pasta dele, ou daquela em que o shell o iniciou (um daemon muda para `/`), é um caminho absoluto do pedido,
vai um `<system-reminder>` numa mensagem do usuário depois do resultado da ferramenta: reiniciar com o caminho do
pedido, a não ser que isso perca ou repita trabalho. Uma vez por arquivo.

- O lembrete não vai dentro do resultado: ali o modelo trata a ordem como injeção (5 de 40 a seguem; depois do
  resultado, 40 de 40, e 34 de 40 com o texto final, que também diz quando não reiniciar).
- Do processo só entra o número; o caminho é o do pedido, e nenhum outro texto de fora da conversa é copiado.
- O script de um interpretador (`python server.py`, `python -W ignore server.py`) não conta.
- Só no Linux. Um processo que começa mais de 0,1 s depois de o comando voltar não é visto.

Medição: braço de controle `nycode-left-running-off` em `bench/arms.toml`. Reverter: `NYCODE_HEADLESS_LEFT_RUNNING=0` ou
`harness.headless.leftRunning: false` (`harness.headless.lean: false` desliga este item com os outros); para tirar o
item, apagar `left-running.ts`, o uso em `index.ts`, a chave e o braço (ADR-0068).

## Item 18: a vez volta em 120 s (2026-12-22, ADR-0069)

Caso: o modelo limita um programa que pode não acabar (`timeout 590 node vm.js`) e fica esperando o limite inteiro em
primeiro plano. Em 26 de 42 execuções guardadas de `make-doom-for-mips` (Terminal-Bench 2.1) o prazo da tarefa acabou
com esse comando ainda rodando. No Claude Code a ferramenta devolve a vez em 120 s por padrão, e ele passa 4 de 4.

Regra: com `harness.headless.longRun` ligado (padrão; `NYCODE_HEADLESS_LONG_RUN=0` desliga, `1` liga e vence o arquivo),
no `-p` de topo, um comando de `bash` com `timeout N` do shell, N acima de 120 s, segura a vez por no máximo 120 s (ou
pelo `timeout` da ferramenta, se for menor). Passado esse tempo o modelo recebe a saída até ali, e o programa segue em
segundo plano com a saída num log, como na spec 0008. O aviso dá o comando que espera e o que para o programa com tudo
o que ele abriu.

- O limite do modelo continua valendo: o programa nunca passa de N.
- Não mudam: comando sem `timeout N` ou com N até 120 s, chamada feita por um script, subagente, sessão com UI (que tem
  a adoção), `tools.bash.backgroundOnTimeout` desligado e `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`.
- Com um sandbox no shell também não: ele acaba com o shell, e o programa junto.
- Limite: enquanto o programa roda sob o trap, a saída só aparece no fim ou aos 120 s; no `-p` ninguém a vê antes.

O que decide é o limite que o modelo escreveu, e não um padrão de 120 s para todo comando: essa troca foi medida antes e
custou 3,1 pp (H9).

Testes: `test/extensions/headless-lean/long-run.test.ts` (o limite no texto do comando),
`test/suite/extensions/headless-long-run.test.ts` (a sessão), `test/core/tools/shell/bash-timeout.test.ts` (o comando
que para), `test/core/settings/settings-keys.test.ts` e o E2-52 de `test/e2e/process/long-run.e2e.test.ts`. Pesquisa:
`docs/research/2026-12-22-espera-que-nao-acaba.md`. Medição: braço de controle `nycode-verify-reminder-off` em
`bench/arms.toml`, que desliga também o lembrete da ADR-0061. Reverter: `NYCODE_HEADLESS_LONG_RUN=0` ou `harness.headless.longRun: false`; para tirar o item, apagar
`long-run.ts`, `holdTurn`/`heldSeconds`, o uso em `bash.ts` e `index.ts`, a chave e o braço.

## Item 20: o relógio da execução (2026-12-24, ADR-0075)

Caso: o trabalho está pronto, e o modelo confere de novo com um laço a que dá 30 minutos (`timeout: 1800` na chamada).
Ele espera tudo em primeiro plano, e o prazo de quem chamou acaba antes da resposta. Em 6 de 12 execuções guardadas de
`schemelike-metacircular-eval` (Terminal-Bench 2.1) foi assim, e nas 6 o arquivo entregue já estava certo. O item 18 não
alcança: não há `timeout N` do shell no comando.

Regra: com `harness.headless.runClock` ligado (padrão; `NYCODE_HEADLESS_RUN_CLOCK=0` desliga, `1` liga e vence o
arquivo), no `-p` de topo:

- uma chamada de `bash` que pediu um `timeout` longo segura a vez até o 20º minuto da execução, ou por 10 minutos, o que
  vier depois. Se o `timeout` dela acaba antes disso, nada muda;
- então a chamada devolve a saída até ali, e o programa segue em segundo plano com a saída num log. Ele para no `timeout`
  que a chamada pediu ou no fim da execução, o que vier antes; o aviso diz como esperar, ler e parar;
- depois dos resultados daquela mensagem, uma mensagem de usuário diz há quantos minutos a execução roda e pede: se o
  trabalho está pronto e o que ainda roda é só mais uma conferência, pare e responda; se depende do resultado, espere.

- O comando roda como sempre até a vez voltar: sem script em volta, com a saída ao vivo e o mesmo código de saída. É a
  adoção da ADR-0044, e não o trap do item 18.
- Não mudam: chamada que pediu até 10 minutos ou não pediu tempo, `sleep`, comando já em segundo plano, chamada feita por
  um script, subagente, sessão com UI, sandbox no shell, `tools.bash.backgroundOnTimeout` desligado e
  `CLAUDE_CODE_DISABLE_BACKGROUND_TASKS=1`.
- O tempo conta do pedido do usuário, não do começo do processo.
- Antes dos 20 minutos o aviso atrapalha: aos 7 a 11 minutos, em `train-fasttext`, o modelo cortou a busca de parâmetros
  em 9 de 16 respostas.

Testes: `test/extensions/headless-lean/long-run.test.ts` (as contas), `test/suite/extensions/headless-long-run.test.ts`
(a sessão, com o relógio trocado e um processo de verdade) e `test/core/settings/settings-keys.test.ts`. Sem e2e: o caso leva 20 minutos reais.
Pesquisa: `docs/research/2026-12-24-relogio-da-execucao.md`. Medição: braço de controle `nycode-run-clock-off` em
`bench/arms.toml`. Reverter: `NYCODE_HEADLESS_RUN_CLOCK=0` ou `harness.headless.runClock: false`; para tirar o item,
apagar `run-clock.ts`, o uso em `index.ts`, a chave e o braço.

## Item 14: regra de teste de regressão (2026-12-21)

Caso: na rodada (i) do goal de 2026-12-18 a tarefa interna `beh-short-contract` falha nos três produtos (Nycode, Claude
Code e o agente de origem, 0 de 3 cada) no mesmo teste oculto, `test_regression_test_catches_the_bug`: o agente corrige
o bug e não deixa nenhum teste novo que falhe no código antigo. O contrato do dono pede o teste que falha antes da
correção; o contrato enxuto do `-p` não traz essa regra. Nas triagens de 2026-12-18 o texto v3 levou a tarefa de 0 de 3
para 3 de 3, com custo por execução de cerca de 1,2× na suíte de comportamento; o modelo também escreve testes em
tarefas de funcionalidade, por isso o gatilho é o pedido de correção e não qualquer correção de bug.

Regra: com `harness.headless.regressionTest` ligado (padrão; `NYCODE_HEADLESS_REGRESSION_TEST=0` desliga, `1` liga e
vence o arquivo), a sessão headless de topo (o escopo do item 10: sem UI, `NYCODE_SUBAGENT_DEPTH` ausente ou `0`, sem
`NYCODE_SUBAGENT=1`, API `anthropic-messages`) que roda num projeto com arquivo de teste leva uma linha a mais no
contrato de trabalho, `REGRESSION_TEST_RULE` de `parity.ts`: quando a tarefa pede a correção de um teste que falha ou de
um bug relatado, num projeto com testes próprios, acrescentar também um teste novo para esse bug que falha sem a
correção e passa com ela (o teste que falha e foi dado não conta), salvo se a tarefa proibir mexer em outros arquivos. A
linha entra uma vez só em qualquer combinação do piso e da paridade: piso e paridade ligados, o contrato é o título, as
duas linhas de segurança e a regra; só o piso, a regra fecha o texto do piso; só a paridade, vem depois das duas linhas
de segurança; sem os dois, o contrato completo fica como está e a linha não entra. Com a chave desligada, ou num projeto
em que nenhum teste é visto, o pedido sai byte a byte como saía antes do item. Nunca em sessão com UI nem em subagente.

Quem vê o arquivo de teste é o Nycode, não o modelo (2026-12-23): `testFilesOf`
(`src/extensions/_shared/project/test-files.ts`) olha os nomes de arquivo do repositório do diretório de trabalho, ou do
próprio diretório fora de um repositório, dos níveis de cima para os de baixo, e responde `some`, `none` ou `unknown`.
Conta o nome (`test_x.py`, `x.test.ts`, `XTest.java`) ou o código dentro de `test/`, `tests/`, `spec/` ou `__tests__/`;
dependências, saída de build, dados de teste e diretórios com ponto ficam de fora, `/` e o diretório pessoal não são
projeto, e a varredura para em 10.000 entradas. A linha só entra com `some`. A resposta é a do primeiro pedido e vale
para a sessão, porque o prefixo em cache não pode mudar no meio. Motivo: no A/B do item, com a condição só no texto, o
modelo deixou um arquivo de teste que ninguém pediu em 21 de 24 execuções em projetos sem teste nenhum (ADR-0062).

Custo: num projeto com testes, uma linha a mais no prefixo de cada requisição e os testes que o modelo escreve, cerca de
1,2× por execução na suíte de comportamento nas triagens. A regra do dono é precisão primeiro e custo depois (até 1,25×
quando a precisão sobe).

Testes: `test/extensions/headless-lean/parity.test.ts` (texto da regra byte a byte; uma vez só com piso e paridade, só o
piso e só a paridade; chave desligada pelo arquivo e pela variável; a variável `1` vence o arquivo; projeto sem teste à
vista igual à chave desligada; um teste escrito no meio da sessão não muda o prefixo; UI, subagente com
`NYCODE_SUBAGENT_DEPTH=1` e com `NYCODE_SUBAGENT=1`, fork snapshot e API que não é Anthropic sem a linha),
`test/extensions/_shared/project/test-files.test.ts` (a varredura), `test/extensions/headless-lean/index.test.ts` (o
piso sozinho, sem a linha), `test/core/settings/settings-keys.test.ts`, `test/core/prompts/builtin-instructions.test.ts`
(o piso, com a linha) e `test/e2e/modes/print-parity.e2e.test.ts` (J4-25, a terceira linha, só com um arquivo de teste
no projeto).

Medição: braço de controle `nycode-regression-off` em `bench/arms.toml` (também em `STAGED_ARMS` e no `_ARM_ENV` do
Harbor). O A/B pré-registrado (ciclo 17 do goal de 2026-12-17, H-N3r;
`docs/bench/goal-2026-12-18/prereg/hn3r-ab-prereg.md`, com os dados) adotou o item em 2026-12-23: `beh-short-contract`
10 de 10 contra 0 de 10, custo por execução interno 1,060, primeiro pedido 77 a 81 tokens maior (ADR-0062).

Reverter: `NYCODE_HEADLESS_REGRESSION_TEST=0` ou `harness.headless.regressionTest: false`; para tirar o item, apagar a
constante de `parity.ts`, os usos em `index.ts`, `test-files.ts` e a chave.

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
  (`tool_search` continua) nem os parâmetros `pages` e `allow_large` do `read`; a ferramenta em si não muda. A medida da
  rodada 3 é do conjunto; o efeito de cada parte não foi separado. A rodada 3 mediu o pedido sem o `<headless>`; o item
  13 devolve a ele a frase de verificação (ADR-0072).

## Testes

- `packages/coding-agent/test/extensions/headless-lean/index.test.ts` (no harness Nycode: `node --experimental-strip-types --test extensions/headless-lean/index.test.ts`; o executor no Nycode é definido na conversão do teste, F7)
- `packages/coding-agent/test/extensions/headless-lean/parity.test.ts` e `read-parity.test.ts` (item 10; o primeiro
  cobre também o item 13).
- `packages/coding-agent/test/extensions/headless-lean/missing-tool.test.ts` e
  `test/suite/extensions/headless-missing-tool.test.ts` (item 11; a suíte passa pelo `session.prompt` real).
- `packages/coding-agent/test/e2e/modes/print-parity.e2e.test.ts` (J4-25, itens 10 e 13).
- `packages/coding-agent/test/extensions/headless-lean/left-running.test.ts`,
  `test/suite/extensions/headless-left-running.test.ts` (processo de verdade, sessão de verdade) e o T82 de
  `test/e2e/tools/shell.e2e.test.ts` (item 17; a terceira linha do contrato,
  item 14).
- `packages/coding-agent/test/extensions/headless-lean/parity.test.ts`, `test/core/settings/settings-keys.test.ts` e
  `test/core/prompts/builtin-instructions.test.ts` (item 14).

## Reverter

Apagar `packages/coding-agent/src/extensions/headless-lean/` (ou `PI_HEADLESS_LEAN=0`) e a frase do contrato.
