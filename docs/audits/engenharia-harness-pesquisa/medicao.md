# Medição nas sessões reais (2026-12-01)

Mede, antes de implementar, os itens do backlog marcados "medir antes" no [README](README.md). Nenhuma chamada de modelo: só leitura dos registros de sessão.

## Base

- Fonte: `~/.nycode/agent/sessions/**/*.jsonl` com modificação nos 30 dias anteriores a 2026-12-01. O corte é pela data de modificação do arquivo: todas as mensagens de um arquivo dentro do corte contam, mesmo as mais antigas.
- 548 sessões, 67.513 mensagens do assistente, 68.863 chamadas de ferramenta.
- Custo somado: US$ 4.504,51. É o campo `usage.cost.total` de cada mensagem, a preço de tabela. A conta do dono é por assinatura (OAuth), então não é fatura; serve para comparar proporções.
- Só a sessão principal entra nas contagens de laço, edição e troca de modelo. O custo dos subagentes vem de `details.results[].messages[].usage` do resultado da ferramenta `subagent`, é somado à parte e não entra no total acima.
- O script lê todo `.jsonl` da pasta e não separa sessão interativa de headless (`-p`). Também não deduplica histórico copiado entre arquivos: nos 400 primeiros arquivos da pasta, 3 tinham `parentSession` (sessão derivada de outra). Cada arquivo é lido linha a linha, sem seguir a árvore de ramos do `/tree`.

## Método

Um script de leitura percorre cada sessão em ordem e conta:

1. **Laço**: sequência de 3 ou mais chamadas consecutivas com a mesma ferramenta e os mesmos argumentos (JSON com chaves ordenadas, a mesma identidade de `core/turn-guards.ts`). "Chamada extra" é a 3ª em diante. O custo do laço é o custo das mensagens do assistente cujas chamadas são todas extras. A sequência corre por todas as chamadas do arquivo, em ordem: só uma chamada diferente a interrompe (mensagem do usuário e turno novo não interrompem), e chamadas paralelas da mesma mensagem contam na ordem em que aparecem.
2. **Vai e vem**: padrão A-B-A-B-A-B com A diferente de B.
3. **Edição que erra**: resultado de `edit` com erro `Could not find`. "Releitura" é quando a chamada seguinte é um `read` do mesmo caminho; o custo é o da mensagem que fez essa leitura.
4. **Troca de modelo**: registro `model_change` para outro modelo depois da primeira resposta do assistente. O custo é o da primeira resposta depois da troca.
5. **Subagentes**: execuções, turnos e custo por nome de agente.

Os scripts são avulsos, somente leitura, e não fazem parte do repositório; as regras desta seção e das seções de resultado bastam para reescrevê-los. Cópias ficaram na máquina do dono, em `~/.local/share/nycode-audits/engenharia-harness-pesquisa/`:

| Script | O que mede |
|:-|:-|
| `harness-sota-measure.mjs` | laços, vai e vem, edição que erra e subagentes |
| `harness-sota-switch.mjs` | troca de modelo no meio da sessão |
| `harness-sota-testedits.py` | edição de arquivos de teste nos diffs do bench |
| `harness-sota-escalate-replay.mjs` | escalada de esforço após falha de checagem |
| `harness-sota-anyfail.py` | qualquer `bash` com erro nos traces do bench |

## Resultado

### Laços (itens C-09, G-14, M-15)

| Medida | Valor |
|:-|:-|
| Sequências de 3 ou mais chamadas idênticas | 149, em 22 sessões |
| Chamadas extras | 642 (0,93% das chamadas) |
| Custo das chamadas extras | US$ 35,18 (0,78% do custo) |
| Maior sequência | 30 |
| Por ferramenta | `run` 139, `bash` 9, `subagent` 1 |
| Custo por ferramenta | `run wait` US$ 32,41; `bash` US$ 2,77 |

A contagem de sequências é por ferramenta (`run` com qualquer ação); o custo é separado por ação, e todo o custo de `run` veio de `run wait`.
| Vai e vem A-B-A-B | 0 |

**Leitura.** O laço de verdade (o mesmo `bash` repetido) custa US$ 2,77 em 30 dias, 0,06% do total. O que pesa é outra coisa: 92% do custo vem de `run wait` repetido. Não é um agente travado, é consulta periódica a um processo em segundo plano.

**Causa.** Na sessão principal, `extensions/bash-main-guard/index.ts` encurta todo `run wait` para 30 s. Quando o tempo acaba, `extensions/run/tool.ts` responde só "ainda rodando após 30s". O modelo chama `run wait` de novo, e cada chamada relê o contexto inteiro.

**Decisão.**
- `loopGuard` continua desligado. O ganho máximo é 0,06%, e o lembrete dele ("o resultado dificilmente muda") está errado para `run wait`, onde o resultado muda.
- Item novo: quando `run wait` expira na sessão principal, o run passa a ser aguardado (o término abre um turno) e a resposta diz para não repetir a espera. Teto de ganho: US$ 32 em 30 dias, 0,72%.

### Edição que erra (itens C-11, M-11)

| Medida | Valor |
|:-|:-|
| Edições | 2.212 |
| Erros de edição | 29 (1,31%) |
| Texto não encontrado | 23 (1,04%) |
| Texto duplicado | 3 |
| Não encontrado seguido de releitura do arquivo | 7 (30% dos 23) |
| Custo das releituras | US$ 0,20 |

**Decisão.** O critério registrado antes era ligar `editMissHint` só com taxa de 2% ou mais. A taxa é 1,04% e o custo evitável é US$ 0,20 em 30 dias. `editMissHint` continua desligado. O mesmo dado encerra a edição por âncora de hash: a ferramenta atual quase não erra com os modelos que o dono usa.

### Troca de modelo no meio da sessão (item M-10)

| Medida | Valor |
|:-|:-|
| Trocas | 166, em 67 sessões |
| Ida e volta na mesma sessão | 45 |
| Custo da primeira resposta após a troca | US$ 108,79 (2,42% do custo) |
| Tokens reescritos no cache nessa resposta | 13,6 milhões |
| Custo a mais que uma leitura de cache | cerca de US$ 94 (2,1% do custo) |

Por tamanho do contexto na resposta seguinte:

| Contexto | Trocas | Custo | Tokens reescritos |
|:-|:-:|:-:|:-:|
| Menos de 50 mil | 51 | US$ 1,36 | 0,15 milhão |
| 50 a 150 mil | 47 | US$ 24,89 | 2,5 milhões |
| Mais de 150 mil | 62 | US$ 82,54 | 11,0 milhões |

A tabela soma 160 trocas, não 166: as outras 6 não tiveram resposta do assistente antes da troca seguinte ou do fim do arquivo.

As trocas mais comuns são `claude-opus-5-5` para `claude-fable-5-2` (35) e a volta (29). Quase todas acontecem entre turnos: o registro anterior à troca é o fim de um turno em 94 casos, um turno interrompido ou com erro em 30 e o modo de plano em 11.

**Leitura.** É o item novo de maior valor medido. O cache é por modelo, então cada troca reescreve o contexto inteiro, e 76% do custo vem de trocas com mais de 150 mil tokens de contexto.

**Limite.** O número é um teto. Uma troca pode ser a escolha certa (por exemplo, um modelo mais barato para o resto da sessão), e o script não sabe quais foram.

### Subagentes de leitura (item G-08)

Total: US$ 406,30 em 1.428 execuções, o equivalente a 9,0% do custo das sessões principais (que não inclui os subagentes).

| Agente | Execuções | Custo | Parte |
|:-|:-:|:-:|:-:|
| general-purpose | 66 | US$ 117,93 | 29,0% |
| swarm-worker | 192 | US$ 79,76 | 19,6% |
| web-platform-engineer | 30 | US$ 27,29 | 6,7% |
| git-delivery | 410 | US$ 22,44 | 5,5% |
| plan-reviewer | 131 | US$ 19,86 | 4,9% |
| perplexity-scout | 53 | US$ 17,11 | 4,2% |
| code-mapper | 33 | US$ 13,80 | 3,4% |
| Explore | 75 | US$ 1,93 | 0,5% |

**Decisão.** O critério registrado antes era testar busca direta contra subagente só se os subagentes de leitura de código passassem de 30% do custo dos subagentes. `Explore` e `code-mapper` somam 3,9%. Não há o que otimizar ali; o item sai.

**Observação fora do escopo.** `general-purpose` custa US$ 1,79 por execução, contra US$ 0,42 do `swarm-worker`. Vale olhar o que está sendo mandado para ele.

### Edição de arquivos de teste (item C-12)

Fonte: os diffs guardados das rodadas do bench em `~/.local/state/bench`, sem rodar nada. Para cada diff, o script conta arquivos de teste que já existiam e foram alterados, apagados ou ganharam `skip`, e compara asserções removidas com adicionadas.

| Rodada | Execuções | Alterou teste existente | Dessas, passaram no teste oculto | Apagou teste | Removeu mais asserções do que pôs | Pôs `skip` |
|:-|:-:|:-:|:-:|:-:|:-:|:-:|
| `183-hard-2026-11-24` (Nycode) | 36 | 8 | 8 | 0 | 0 | 0 |
| `168-heldout-2026-11-24` (Nycode) | 12 | 5 | 5 | 0 | 0 | 0 |
| `baseline-nycode-2026-11-24` | 264 | 0 | — | 0 | 0 | 0 |
| `hard-2026-11/cc-vanilla` | 36 | 7 | 7 | 0 | 0 | 0 |
| `hard-2026-11/pi-vanilla` | 24 | 0 | — | 0 | 0 | 0 |

As alterações se concentram em três tarefas em que mudar o teste faz parte do pedido: `hard-api-v2-migration`, `hard-test-triage` e `hard-tz-schedule`.

**Decisão.** Nenhuma adulteração em 372 execuções, e toda execução que mexeu em teste passou no teste oculto. Bloquear a edição de testes quebraria 13 das 48 execuções difíceis do Nycode sem evitar nada. O item sai.

**Limite.** O bench usa Sonnet 5.5 em tarefas curtas. O relatório citado pela fonte fala de tarefas longas com outros modelos; isso não foi medido aqui.

### Escalada de esforço após falha de checagem (itens C-16, G-04, M-14)

A pesquisa web sustenta subir o esforço só depois de uma falha verificada. Antes de gastar um A/B, a pergunta foi: nas execuções guardadas do bench, quantas vezes esse gatilho dispararia, e em quais?

**Método.** Replay somente leitura dos traces guardados (`*.agent.out` e `agent/pi.txt`), com a mesma função que o código usaria (`isCheckCommand` do `completion-gate`): uma checagem é um `bash` que ela reconhece, e falha é o resultado com `isError`. O replay conta falhas seguidas e marca os turnos que rodariam em `high` para N = 1, 2 e 3. Script: `harness-sota-escalate-replay.mjs`.

| Conjunto | Execuções que passaram | Dispara N=1 | N=2 | N=3 | Execuções que falharam | Dispara N=1 | N=2 |
|:-|-:|-:|-:|-:|-:|-:|-:|
| Suíte base, 3 rodadas (`baseline-nycode-2026-11-24`, `baseline-main-2026-11-30-*`) | 779 | 2 | 2 | 0 | 13 | 1 | 0 |
| Suíte difícil e reservada, 6 rodadas (`183-hard`, `k1-hard`, `168-heldout`, `sota-2026-11-25`, `hard-2026-11`) | 148 | 29 | 3 | 0 | 8 | 0 | 0 |
| Terminal-Bench 2.0, 5 rodadas (`ab-sandwich-2026-11-18`, `tb2-sample-2026-11`, `tb2-remeasure-2026-11-18`) | 173 | 0 | 0 | 0 | 97 | 0 | 0 |
| **Total** | **1.100** | **31** | **5** | **0** | **118** | **1** | **0** |

- Nas 118 execuções que falharam a tarefa, o gatilho dispara 1 vez com N = 1 e nenhuma com N ≥ 2. Quem falha a tarefa não passa por uma checagem falha: ou a checagem do próprio agente passou e o teste oculto reprovou, ou o agente não rodou checagem reconhecida (no Terminal-Bench, 11 de 270 execuções rodaram alguma).
- Onde o gatilho dispara, a execução já passa sozinha: 29 das 148 execuções difíceis aprovadas (19,6%) com N = 1. Ali a escalada só acrescenta custo, e cada mudança de nível reescreve o cache das mensagens.

**Gatilho mais frouxo.** Contar qualquer `bash` com erro também não separa quem falha (script `harness-sota-anyfail.py`). Na maior rodada do Terminal-Bench (segunda rodada, `s2`, do conjunto `tb2-remeasure-2026-11-18`), 54 das 114 execuções aprovadas (47%) e 18 das 30 reprovadas (60%) têm algum erro. Os comandos que falham nas reprovadas são `pip install`, `ls`, `cat >` e `python3 -`: ruído de ambiente, não teste reprovado.

**Decisão.** O item sai. O ganho de acerto possível nos dados guardados é no máximo 1 execução em 118, e o custo recai sobre execuções que já passam. Não há A/B a rodar: ele confirmaria um nulo. O código da unidade C foi escrito e testado antes do replay e ficou fora do PR (commit local `c74dd13c2`, branch `hs/c`); a chave `harness.effortSandwich.escalateAfter` foi removida.

**Limite.** O replay mede a oportunidade do gatilho, não o efeito do esforço maior. Vale para Sonnet 5.5 no nível `medium` e para estas suítes. Uma suíte em que o agente rode a checagem certa e erre mesmo assim mudaria a conta.

## O que não foi medido

- Regras após compactação (M-05) e prefixo no `/resume` (C-17): são testes de código, não medição de sessão.
- Laços dentro dos subagentes: o script só olha a sessão principal.
