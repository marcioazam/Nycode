# Ciclo 5 do goal 2026-12-18: de onde vem o tempo de parede, e o ambiente do braço CC (2026-12-21)

Ciclo 5 do goal de 2026-12-17/18 ([goal-2026-12-18.md](../bench/goal-2026-12-18.md)). O critério (b) reprovou o tempo
de parede na rodada (i) (`main` `7423f7fe2f`). A regra (`bench.dimensions.rule`) toma a razão geométrica, sobre as
tarefas, da parede média do Nycode dividida pela da referência, e passa com P ≥ 0,80 de a razão ficar abaixo da margem
1,10. Leitura registrada: P 0,668 contra o CC e 0,330 contra o Pi, com todas as execuções; a segunda leitura, sem as 3
tarefas que a suspensão da máquina atingiu, dá 0,621 e 0,250. O ciclo procurou no harness uma alavanca para esse
tempo, sem gasto de tokens: dados guardados da rodada (i), um servidor Anthropic falso local e as execuções guardadas do
emulador. Todas as leituras abaixo são exploratórias e não mudam o veredito da rodada (i).

## Resumo

- Este ciclo não achou alavanca do harness para a parede. Duas coisas de fora do harness pesam mais:
  - contra o Pi, as 3 tarefas que o Pi recusa em segundos: sem elas a razão vai de 1,147 (P 0,317) para 1,021
    (P 0,954);
  - contra o CC, o tempo de instalar pacotes de compilação, que o CC quase não gasta: sem ele em todos os braços, a
    razão vai de 1,054 (P 0,781) para 1,007 (P 0,961).
- Provável causa do segundo: a instalação do Claude Code pelo Harbor 0.28.0 roda `apt-get install -y nodejs npm` sem
  `--no-install-recommends`, e o `npm` traz o `build-essential` por recomendação. Assim o contêiner do CC já tem `gcc`,
  `make` e `python3` quando o agente começa. Fica só relatado: nenhum braço muda a instalação, e as referências não
  rodam de novo.
- Contra o CC sobra uma diferença sem decompor: o tempo de modelo por turno do Nycode é 1,11× o do CC, com saída por
  turno 1,02×. Os formatos de sessão dos dois são diferentes, e este ciclo não separou essa parte (seção 2).
- O cliente do Nycode gasta cerca de 5 ms a mais que o Pi por pedido no servidor falso (seção 1), duas ordens abaixo
  do resíduo por chamada da rodada (i). Esse resíduo, +0,169 s contra o Pi, tem IC90 [−0,018; +0,389], que contém o
  zero; no limite superior seriam uns 3 s por execução.
- O Nycode manda os esquemas das ferramentas com as chaves em ordem alfabética, e o modelo escreve os argumentos nessa
  ordem. Nenhum efeito medido: não vira hipótese.
- Nenhuma hipótese foi pré-registrada neste ciclo, e não houve A/B.

## Dados e ferramentas

- Rodada (i): `~/.local/state/bench/g18-round-i-tb21-7423f7fe2fa2` (TB 2.1, k4) e `g18-round-i-int-7423f7fe2fa2`
  (internas, k3). A parede é o `wall_s` de `runs.jsonl`; os tempos de chamada vêm das sessões
  (`agent/pi/sessions/*.jsonl` no Nycode e no Pi, `agent/sessions/projects/*/*.jsonl` no CC).
- Duas exclusões, e cada leitura diz qual usa:
  - suspensão: as execuções com um intervalo maior que 1.200 s entre entradas da sessão (a máquina suspendeu de 02:42
    a 08:18), 2 do Nycode, 4 do Pi e 1 do CC. `wall-cf.py`, `wall-contrib.py --drop-suspended` e `wall-split.py`
    tiram essas execuções; a leitura registrada do (b) as mantém;
  - recusas: as 3 tarefas que o Pi recusa (`break-filter-js-from-html`, `crack-7z-hash`, `vulnerable-secret`).
    `paired-resid.py`, `cache-turns.py`, `install-time.py` e `wall-split.py` as tiram; as tabelas da seção 3 mostram
    as duas versões.
- Scripts em `goal18-tools/research/cycle5/`, saídas em `out/<script>.txt` e hashes em `SHA256SUMS`. `run-all.sh`
  refaz as leituras dos dados guardados; os dois testes de servidor falso (`sock-test.py`, `sock-ctx.py`) sobem
  processos locais e ficam fora dele, com as saídas em `sockctx-run2.txt` e `sockctx-strace.txt`.

| Script | O que mede |
|---|---|
| `sock-test.py`, `sock-ctx.py` | servidor falso: intervalo do cliente entre pedidos, tamanho do corpo |
| `paired-resid.py`, `ctx-bins.py`, `cache-turns.py` | latência menos 7,7 ms por token de saída, pareada |
| `idle-bins.py`, `gap-bins.py` | a mesma latência por faixa de pausa e de tokens de saída |
| `pre-post.py`, `wall-split.py`, `call-split.py` | antes da 1ª entrada, depois da última, modelo e ferramenta |
| `emu-lat.py` | segundos por turno no emulador do goal, formato Nycode contra Pi |
| `wall-contrib.py`, `wall-cf.py` | razão de parede do (b) por tarefa, e sem instalar compilador |
| `install-time.py`, `tool-durs.py` | tempo de `apt`/`pip install` por braço; cada chamada de uma tarefa |
| `argorder.py`, `read-errs.py`, `int-edits.py` | ordem das chaves e erros de `read`, `edit` e `write` |
| `cc-cache-ttl.py` | TTL das escritas de cache e entradas por mensagem nas sessões do CC |

## 1. O cliente no servidor falso

- Servidor falso em 127.0.0.1 (sem provedor real e sem tokens), pelo caminho OAuth. O Nycode roda o pacote do braço
  da rodada (i) (`cli.js` sob Node) e o Pi roda o 1.8.0. Cada resposta pede `cat` de um arquivo de 40 KB, então o
  contexto cresce a cada turno. O intervalo do cliente vai do fim de uma resposta à chegada do pedido seguinte: roda
  a ferramenta, grava a sessão, monta e envia o pedido.
- `sockctx-run2.txt` (uma execução de 11 pedidos por harness): do 3º ao 10º pedido, o intervalo fica entre 45,6 e
  53,9 ms no Nycode e entre 45,7 e 47,9 ms no Pi, cerca de 5 ms a mais no Nycode. No 2º pedido são 28,5 contra
  13,8 ms. O Nycode tem dois intervalos curtos sem explicação (7,2 ms no 9º pedido e 5,1 ms no 11º). O intervalo não
  cresce com o corpo, que chega a 252 KB no Nycode (para de crescer a partir do 8º pedido) e a 413 KB no Pi.
- O `strace` de `connect` numa execução de 7 pedidos mostra uma só conexão TCP ao servidor em cada harness
  (`sockctx-strace.txt`); as outras chamadas de `connect` são AF_UNIX, do `cat` filho ao nscd.
- No Harbor os dois braços rodam `node cli.js` sob o Node 22 do nvm. O binário Bun instalado na máquina (cabeçalhos
  `Accept-Encoding` diferentes) não entra no benchmark.

## 2. O resíduo por chamada

Contra o Pi:

- `paired-resid.py` (sem as 3 recusas): mediana por tarefa da latência menos 7,7 ms por token de saída. O Nycode fica
  +0,169 s por chamada mais lento, IC90 [−0,018; +0,389] (bootstrap da mediana), e é mais lento em 46 de 78 tarefas.
  Com cerca de 7,7 chamadas por execução, o limite superior daria uns 3 s por execução.
- `gap-bins.py`: na regressão do intervalo pelos tokens de saída, o intercepto é 1,07 s no Nycode e 0,67 s no Pi, no
  mesmo sentido do resíduo.
- `pre-post.py`: medianas por tarefa, diferença pareada. Antes da 1ª entrada da sessão: +0,03 s. Depois da última:
  +0,02 s. Entre a 1ª e a última: +1,10 s.
- `wall-split.py`: a duração da sessão, Nycode sobre Pi, tem razão geométrica 1,009 nas 78 tarefas sem recusa. A
  divisão entre modelo e ferramenta não se compara entre os dois: ela depende de que entradas cada harness grava na
  sessão.
- `ctx-bins.py` e `cache-turns.py`: o resíduo do Nycode parece maior nos turnos tardios (40 ou mais: 1,77 s contra
  0,77 s), mas essas faixas juntam poucas tarefas longas, diferentes em cada braço. Pareada por tarefa, a linha dos
  turnos 15 em diante tem 5 tarefas e −0,740 s, IC90 [−1,122; +0,955]. A falha de cache (aqui, escrita de cache acima
  de 30% do contexto) tem a mesma taxa nos turnos 1 a 4: 25,6% contra 23,4%.
- Emulador (API real, mesmo laço, só muda o formato de cada harness; `emu-lat.py` sobre `emu/out/*/results.jsonl`):
  em 22 células tarefa × experimento, com 4 a 12 execuções cada, a mediana da diferença é −0,02 s por turno, e o
  formato do Nycode é mais lento em 10. A média é +1,85 s por uma célula: `feal-linear-cryptanalysis` no E2, 64,97
  contra 24,10 s por turno, com 4 execuções de cada lado. O formato do pedido não aparece na mediana.
- Os pedidos de topo dos dois braços têm a mesma forma (captura `goal18-tools/probe/out/*/req-0.json`, feita com
  `effort` `low`; a rodada (i) usou `medium`): thinking `adaptive`, `output_config.effort`, ferramentas com
  `strict: true` e `eager_input_streaming: true`, os mesmos betas.

Contra o CC (`wall-split.py`, 78 tarefas sem recusa):

- A duração da sessão tem razão 1,044. O tempo de modelo é 1,102× o do CC, com 0,992× os turnos; por turno, 1,111×,
  com saída por turno de 1,023×. O tempo de ferramenta é 0,853×, em parte pelo compilador já instalado no CC (seção 4).
- O CC grava uma entrada de sessão por bloco de conteúdo, e o Nycode uma por mensagem; a divisão entre modelo e
  ferramenta não se compara com segurança (`cc-cache-ttl.py`: 4.675 entradas de assistente para 2.776 mensagens). Uma
  diferença de pedido conhecida: o CC grava o cache com TTL de 1 h (nas sessões dele, 0 token de escrita de 5 min e
  8,2 milhões de 1 h, contados por entrada), e o Nycode com 5 min. O TTL de 1 h foi medido no goal
  de 2026-12-13 ("Fase 2: TTL de cache de 1 hora"): custaria cerca de 17% a mais no TB 2.1. Este ciclo não decompôs
  o tempo por turno contra o CC.

## 3. A medida de parede do (b)

`wall-cf.py` calcula a razão geométrica da parede (sem as execuções da suspensão), com IC90 e o P da regra do (b).
"Sem instalar compilador" tira de cada execução o tempo das chamadas `apt`/`pip install` cujo comando cita `gcc`,
`g++`, `make`, `build-essential`, `clang` ou `cmake`.

| Contra | Leitura | Tarefas | Razão | IC90 | P |
|---|---|---|---|---|---|
| CC | como medida | 81 | 1,054 | [0,961; 1,149] | 0,781 |
| CC | sem instalar compilador | 81 | 1,007 | [0,922; 1,090] | 0,961 |
| CC | sem as 3 recusas do Pi | 78 | 1,062 | [0,963; 1,158] | 0,730 |
| CC | as duas coisas | 78 | 1,013 | [0,923; 1,099] | 0,942 |
| Pi | como medida | 81 | 1,147 | [1,033; 1,365] | 0,317 |
| Pi | sem as 3 recusas do Pi | 78 | 1,021 | [0,953; 1,099] | 0,954 |
| Pi | as duas coisas | 78 | 1,022 | [0,954; 1,101] | 0,953 |

- O filtro de comando também pega instalações que não são de compilador: `coq`/`opam`, um `pip install torch` cujo
  comando tem um `grep -E "gcc|…"` e o `gcc-mipsel-linux-gnu`. A leitura estrita (`wall-cf.py --strict`, só pacotes
  `build-essential`, `gcc`, `g++`, `make` ou `clang` no `apt`) dá 1,013 contra o CC, IC90 [0,927; 1,094], P 0,952
  (`out/wall-cf-strict.txt`).
- Contra o Pi, 85% da média dos logaritmos vem das 3 tarefas que o Pi recusa em segundos e o Nycode resolve:
  `break-filter-js-from-html` 81,3×, `crack-7z-hash` 17,5×, `vulnerable-secret` 8,8×. Recusar como o Pi zeraria o
  acerto dessas tarefas (o Pi tem 0 de 6 em cada uma no panorama de 2026-12-08 e na rodada (i)).
- Contra o CC, as seis maiores contribuições (`wall-contrib.py --drop-suspended`) são `build-pov-ray` 3,3×,
  `merge-diff-arc-agi-task` 2,9×, `build-pmars` 2,6×, `sqlite-with-gcov` 2,5×, `feal-differential-cryptanalysis`
  2,5× e `rstan-to-pystan` 2,3×; quatro delas compilam. O 16× de `make-mips-interpreter` na leitura sem exclusão é a
  execução `_KbYKwpa` (20.413 s), que pegou a suspensão.

## 4. O ambiente do braço CC

- Harbor 0.28.0. `claude_code.py`, linha 720: `ensure_system_dependencies(... ("curl", "bash", "nodejs", "npm",
  "procps"))`. `base.py`, linha 840: `apt-get update && apt-get install -y {package_args}`, sem
  `--no-install-recommends`. As linhas 807 a 817 pulam `nodejs` e `npm` quando `node` e `npm` já existem.
- Dependências do apt (`apt-cache depends` na máquina, Ubuntu 26.04, não na imagem da tarefa): `npm` depende de
  `node-gyp`, `node-gyp` recomenda `build-essential` e depende de `gyp`, e `gyp` depende de `python3`. Como o apt
  instala as recomendações por padrão, o contêiner do CC provavelmente recebe `gcc`, `make` e `python3` antes de o
  agente começar.
- Evidência em `build-pov-ray` (imagem Ubuntu 24.04): o `trial.log` da execução do CC mostra o
  `apt-get install -y nodejs npm`, e o primeiro comando do agente (`which gcc make`) acha `/usr/bin/gcc` e
  `/usr/bin/make`. A instalação do `build-essential` em si não ficou registrada (`agent/setup/` vazio), e as outras
  tarefas não foram conferidas uma a uma.
- O Pi (`pi.py`, linha 263) só garante `curl` e instala o Node pelo nvm. O Nycode (`bench/harbor/nycode_agent.py`,
  linha 54) instala `ca-certificates` com `--no-install-recommends` e o Node pelo nvm.
- Em `build-pov-ray`, a tarefa leva 3 s de ferramenta no CC. O Nycode recebe `make: command not found` e passa 42,2 s
  em `apt-get install -y gcc make libc6-dev` (`out/tool-durs-build-pov-ray.txt`). O Pi passa 8,5 s num comando que
  tenta `apt-get install -y gcc make` e 43,0 s num que faz `apt-get update`, instala `gcc make` e baixa as fontes
  (`out/tool-durs-build-pov-ray-pi.txt`).
- `install-time.py` (sem as tarefas de recusa, 312 execuções por braço; mesmo filtro de comando da seção 3):

| Braço | Execuções com a instalação | Segundos somados | Média por execução | Tarefas |
|---|---|---|---|---|
| Nycode | 31 | 1.542 | 49,7 | 10 |
| Pi | 33 | 1.599 | 48,5 | 10 |
| CC | 9 | 135 | 15,0 | 4 |

- Decisão: só relatar. Dar ao Nycode o `build-essential` na instalação mudaria o ambiente, não o harness, e daria a
  ele uma vantagem sobre o Pi. Tirar o pacote do CC exigiria rodar a referência de novo, o que o goal não permite. O
  critério (b) continua como está. O registro da rodada (ii) deve citar este fator ao lado da medida de parede.

## 5. Ordem das chaves dos esquemas de ferramenta

- `toToolDeclaration` (`packages/ai/src/utils/transcript.ts`, linhas 123 a 147; vem do #520, `60c94ca005`) ordena as
  chaves do esquema em ordem alfabética "so schema key permutations compare equal". O pedido à API sai com esse
  esquema ordenado (`anthropic-request-params.ts`, linha 340, lê as declarações ordenadas). A versão do Pi 1.8.0 não
  ordena.
- O modelo escreve os argumentos na ordem do esquema que recebe (`argorder.py` no TB, `int-edits.py` nas internas):

| Ferramenta | Nycode | Pi | Chamadas (Nycode / Pi) |
|---|---|---|---|
| `read` | `limit,offset,path` | `path,offset,limit` | TB 228 / 264 |
| `write` | `content,path` | `path,content` | TB 5 / 5 |
| `edit` | `edits,path`; itens `newText,oldText,replaceAll` | `path,edits`; itens `oldText,newText` | internas 18 / 8 |
| `bash` | `command,timeout` | `command,timeout` | TB 2.066 / 2.069 |

- No `bash` do Nycode, 2.065 de 2.066 chamadas trazem `command,timeout` e uma só `command`. A prova da ordem vem quase
  toda das 228 chamadas de `read`.
- A documentação diz que, em saídas estruturadas, as propriedades seguem a ordem do esquema, com as obrigatórias
  antes. Nos esquemas estritos capturados dos dois braços, todas as propriedades estão em `required`, então este dado
  não diz se essa ressalva vale para a entrada de ferramenta estrita. Ele mostra só que o modelo segue a ordem.
- Efeito procurado e não achado:
  - no TB o modelo trabalha pelo `bash` (2.066 chamadas contra 3 `edit` e 5 `write` no Nycode);
  - as falhas de `read` são todas `ENOENT` (caminho errado, não ordem): 48 de 228 (21,1%) contra 41 de 264 (15,5%),
    Fisher bilateral p = 0,127;
  - nas internas, as 9 falhas de 18 `edit` do Nycode são todas "File has not been read yet", a regra de ler antes de
    editar (`tools.edit.requireReadBeforeEdit`, padrão `strict`; o Pi não tem essa regra: 8 `edit`, nenhuma falha);
  - o emulador não mostrou diferença de acerto entre os formatos.
- Decisão: sem previsão mensurável, mandar o esquema na ordem de declaração (ordenando só para comparar) não vira
  hipótese. A mudança é barata se um ciclo futuro achar um mecanismo.

## Decisão do ciclo

Contra o Pi, a parede do Nycode fica perto da do Pi (razão pontual 1,021) quando as recusas do Pi saem da conta.
Contra o CC, a razão pontual fica perto de 1 (1,007) sem o tempo de instalar pacotes de compilação, que o CC quase não
gasta por causa da instalação do Harbor. Essas duas leituras são exploratórias e passariam a regra do (b) (P 0,954 e
0,961), mas a regra registrada não tira nenhuma dessas coisas. Este ciclo não achou o que mudar no Nycode para o (b) de
parede; fica em aberto o tempo de modelo por turno 1,11× contra o CC (seção 2). O bloqueio da rodada (ii) pelo poder
do (a) continua (seção "Teto da rodada (ii)" de
[2026-12-20-ciclo-3-lacunas-rodada-i.md](2026-12-20-ciclo-3-lacunas-rodada-i.md)).

## Fontes e buscas

- Perplexity (`perplexity_search`, domínios platform.claude.com, docs.anthropic.com, docs.claude.com) e Parallel
  (`web_search`), 2026-12-21 ~12:30: "Claude structured outputs property ordering required first strict tool use".
- Structured outputs schema rules
  (<https://platform.claude.com/docs/en/build-with-claude/structured-outputs/schema-rules>):
  "Properties keep the order of your schema, with one caveat: required properties appear first, followed by optional
  properties." e "JSON outputs and strict tool use share these limitations" (seção "JSON Schema limitations"). Lida
  pelo trecho do Parallel e conferida na página pelo bench-reviewer; o Perplexity apontou o mesmo texto e disse que a
  página não confirma o caso da ferramenta estrita.
- [Strict tool use](https://platform.claude.com/docs/en/agents-and-tools/tool-use/strict-tool-use): `strict: true`
  restringe a amostragem ao esquema (grammar-constrained sampling).
- Harbor 0.28.0 instalado (`~/.local/share/uv/tools/harbor/lib/python3.15/site-packages/harbor/agents/installed/`):
  `claude_code.py:720`, `base.py:807-817` e `:840`, `pi.py:263`. Metadados do apt: `apt-cache depends npm node-gyp gyp`.
- Revisão: bench-reviewer, 2026-12-21 (`goal18-tools/lanes/review-cycle5.md`), achados corrigidos neste texto.
