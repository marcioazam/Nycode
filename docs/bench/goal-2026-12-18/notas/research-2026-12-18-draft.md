# Rascunho: docs/research/2026-12-18-alavancas-harness-tb.md (vai no PR do resultado da rodada inicial)

Análises de custo zero e pesquisa de 2026-12-18, antes da rodada inicial (i). Nenhuma vira hipótese ainda: a análise
por tarefa com as trajetórias dos três braços espera a rodada (i).

## Dados guardados (custo zero)

- Teto de saída do modelo (`goal18-tools/output-cap-hits.py`, `output-cap-hits.out`): nas 324 execuções guardadas do
  Nycode nas duas rodadas finais (12-16 e 12-17), nenhuma resposta parou por `stopReason: length`; a maior teve
  33.528 tokens de saída (`regex-chess`), sem truncar. O HarnessTax (arXiv 2612.05657) relata um teto de 32K que
  truncou respostas do Claude Code no TB4; aqui não é alavanca.
- Prazo do bash (`goal18-tools/bash-timeouts.py`, `bash-timeouts.out`): 3 a 7 de 162 execuções por braço com um
  "Command timed out", quase todas com prazo escolhido pelo modelo (200 a 1.800 s); o padrão de 600 s, no máximo uma
  vez por braço. O Pi 1.8.0 não tem prazo padrão no bash. Não é alavanca.
- Processos em segundo plano: o Nycode só mata o grupo de processos quando o comando estoura o prazo
  (`core/tools/shell/bash.ts`, `killProcessTreeGraceful` no timeout); no fim normal, um servidor iniciado com `&`
  sobrevive. Não é alavanca no TB (prazos raros).
- Negações da guarda (`goal18-tools/guard-denials-effect.py`, `guard-denials-effect.out`; 3.078 execuções guardadas
  do Nycode): 119 execuções com negação (136 negações: 106 `rm -rf`, 29 `pkill -f` que casaria com o próprio shell,
  1 `pgrep -f`). Nas 22 tarefas com execuções dos dois tipos, as com negação passam 51/81 (0,630) e as sem 586/755
  (0,776), diferença média por tarefa −0,066. Confundido (uma execução em apuros tende a limpar e recomeçar), e o peso
  máximo no total é ~0,3 pp. A guarda é controle de segurança do produto: fica.
- Guarda sob o `HOME` do contêiner (`goal18-tools/guard-home-scan.py`): nenhuma chamada de ferramenta guardada nos
  segredos do `HOME`; só os verificadores de 2 tarefas mexem em `~/.ssh`.
- Custo (seção "Análise de custo zero" do goal-2026-12-18.md): nas 78 tarefas sem recusa o Nycode custa o mesmo que o
  Pi por execução; a diferença no TB inteiro vem das 3 tarefas de recusa (o Nycode passa pelo fallback, o Pi reprova).

## Pesquisa (fontes a citar com trecho no doc final; conferidas por mim onde marcado)

- Oppi (Hugging Face, 2026-12-17; lido por mim pelo Keenable): plugin do Pi que troca as 4 ferramentas e o prompt de
  sistema (~230 tokens); bash com prazo padrão de 300 s que no timeout mata só o comando da frente; saída longa
  cortada em 1/3 do começo e 2/3 do fim com a saída completa num arquivo; barras de progresso colapsadas; edit devolve
  diff; nomes de argumentos de outros harnesses aceitos; erros de ferramenta que listam o esperado; o prompt diz que
  ninguém responde perguntas e manda confiar nos fatos da tarefa. +3,2 pp no geral (+5,9 a +7,7 pp no TB 2.1 em três
  modelos abertos); sem ablação; ajustado lendo as trajetórias das próprias tarefas do leaderboard (os autores avisam).
  Comparação com o Nycode headless: prompt já enxuto (ADR-0055), edit quase não usado no TB, saídas acima de 8 KB
  raras, prazos raros. Candidata a investigar depois da rodada (i): "confiar nos fatos da tarefa" e erros de
  ferramenta mais explícitos, se as trajetórias mostrarem o padrão.
- Leaderboard oficial do TB 2.1 (relato do pesquisador, a conferir): nenhuma entrada com o Pi nem com o Sonnet 5.5;
  Claude Code 2.1.205 + Sonnet 5 (high): 74,61% ± 1,64 (EP), 445 execuções (89 × 5).
- HarnessTax (arXiv 2612.05657, já citado no goal de 2026-12-11) e Freehand (arXiv 2612.02442, a conferir): para o
  Sonnet 5.5 no TB4, o Claude Code fica 6,7 pp acima de um harness mínimo (relato do pesquisador).
- Ressalva: o pesquisador foi rebaixado para `gemini-4-neon` e a sessão não registra chamadas de ferramenta; só o que
  está marcado "lido por mim" foi conferido na fonte.

## Decisão registrada em 2026-12-18 ~13:40, antes de qualquer dado da rodada (i)

- Leitura estrita de "mesmo modelo", só relatada: toda execução em que alguma resposta veio de outro modelo que não o
  Claude Sonnet 5.5 (o fallback de recusa do Nycode, ADR-0048, e o `model_refusal_fallback` do Claude Code; o Pi não
  tem) conta como falha. A leitura que decide continua a do produto (como no goal de 2026-12-11): a troca é padrão de
  dois dos três harnesses. Motivo: o issue harbor-framework/terminal-bench#2485 (relato do pesquisador, a conferir)
  contesta, no leaderboard do TB 4.0, contar como acerto do modelo nominal as execuções em que o Claude Code trocou de
  modelo depois de uma recusa (64,85% contra 59,70% contando-as como falha). Entra no `round-i-analyze.py` antes de
  abrir os dados da rodada (i) e no pré-registro da rodada final (ii).
- Da pesquisa (relatos a conferir na fonte antes de citar): timeouts respondem por mais da metade das falhas em
  alguns harnesses no TB 2.x (arXiv 2611.08417); no Nycode com o Sonnet 5.5, 5 dos 30 erros da rodada de 12-17 foram
  timeout do agente (17%). EP do TB 2.1 com k=5 de 1,2 a 1,6 pp (leaderboard oficial, fórmula por tarefa); com k=2 o
  EP de repetição dobra.

## Candidatas a mecanismo, para conferir nas trajetórias dos três braços da rodada (i) (2026-12-18 ~12:45)

- Crash escondido: em `custom-memory-heap-crash` (rodada de 12-17, rep 0, reprovada), o Nycode só rodou o binário
  sob `valgrind` e com `| tail`, concluiu "não reproduzi o crash" e não mudou nada; o verificador pega SIGSEGV (−11).
  O CC rodou o binário direto e com `gdb`. Mecanismo geral possível: o resultado do bash dizer quando um processo do
  pipeline morreu por sinal (o código de saída do pipeline é o do último comando). A conferir se o padrão se repete
  em outras tarefas e nos três braços.
- Compiladores: o Nycode instalou um compilador em 13 de 162 execuções (12-17) e o CC em 1 (o contêiner do CC já
  tem `gcc`, diferença do instalador do Harbor, registrada). Custo em parede e turnos a medir na rodada (i).
- Ferramenta: `goal18-tools/round-i-extras.py` (summary, gaps, taskdiff), escrita antes de qualquer dado da rodada
  (i); sha256 no `lanes/status.md`.
- Medido (`goal18-tools/hidden-crash-scan.py`, `hidden-crash-scan.out`; 601 execuções reprovadas guardadas do Nycode
  com saída de verificador): 24 têm o verificador acusando morte por sinal, todas em `custom-memory-heap-crash`; em
  nenhuma das 24 o modelo recebeu um resultado de ferramenta com crash, e as 24 rodaram o binário com pipe. Efeito
  máximo de um mecanismo que mostre o sinal: ~0,6 pp no TB (uma tarefa). Fica como candidata pequena.
- `feal-linear-cryptanalysis` (`goal18-tools/failure-digest.py`; Nycode guardado 25/40 = 0,62 em 14 braços, CC 2/2,
  Pi 2/2): 10 das 15 falhas legíveis dão ao comando de ataque um prazo de 1.500 a 1.800 s (o prazo inteiro da
  tarefa); o comando não volta e a execução acaba em timeout do agente sem `plaintexts.txt`. As que passam escrevem um
  ataque que termina em ~60 a 300 s. A alavanca óbvia (limitar o prazo do bash) já foi medida no goal de 2026-12-11:
  H9, política do Claude Code (120 s, máximo de 600 s, segundo plano), −3,1 pp [−8,6; +1,2] contra o controle,
  rejeitada; H22, política do Pi, −1,2 pp, rejeitada. Aviso de prazo restante: pesquisado em
  `docs/research/2026-12-17-aviso-de-prazo-tb.md` (fonte do TB diz que piora). Não vira hipótese de novo.

## Onde está o alvo (conta pontual sobre as linhas guardadas, 2026-12-18 ~12:45)

- A diferença de acerto para o Pi está toda nas 78 tarefas sem recusa: Nycode 126/156 (80,8%) contra Pi 137/156
  (87,8%), −7 pp. Nas 3 de recusa o Nycode passa 6/6 pelo fallback (ADR-0048) e o Pi 0/6: +3,7 pp no TB inteiro a
  favor do Nycode, a um custo de US$ 1,88 (0,0085 por execução nas 81).
- Mesmo igualando o acerto do Pi nas 78 e mantendo o resto, o US$/acerto do Nycode fica 1,12× o do Pi. Para ficar à
  frente: custo nas 78 tarefas ~15% menor (razão 0,973) ou ~20% (0,924); cortar só o custo das 3 de recusa pela
  metade dá 1,05×. As duas frentes são necessárias: acerto nas tarefas comuns e custo nas tarefas comuns.
- Com o Pi medido só em k=2 e guardado de outro dia, esses números são a hipótese; a rodada (i) dá os de verdade.
- `large-scale-text-editing` (Nycode guardado 33/40): as falhas entregam o arquivo certo sem as "3 macros" que o
  enunciado pede (requisito de forma ignorado). `password-recovery` (39/40): a falha da final é variância. Nenhuma das
  duas aponta mecanismo de harness.

## Diferença por tarefa com o Nycode agregado (2026-12-18 ~12:50; linhas guardadas)

Nycode agregado em ~14 braços guardados do goal de 2026-12-11 (40 execuções por tarefa) contra o Pi e o CC guardados
(2 execuções cada): soma das diferenças positivas para a melhor referência 9,6 tarefas = 11,9 pp, média do Nycode
0,804. As maiores com Pi e CC em 2/2: `custom-memory-heap-crash` (0,38; crash que o modelo não vê, 24 falhas),
`rstan-to-pystan` (0,50), `feal-linear-cryptanalysis` (0,62; comando com o prazo inteiro), `polyglot-c-py` (0,70),
`torch-pipeline-parallelism` (0,75), `reshard-c4-data` (0,80). Em `chess-best-move`, `raman-fitting`, `dna-insert` e
`make-doom-for-mips` o CC também zera: o Pi passa 1 ou 2 de 2. A rodada (i), com k=4 nos três braços, separa o que é
diferença de harness do que é ruído das 2 execuções guardadas das referências.
- Ressalva do agregado: ele mistura braços com mecanismos já rejeitados. Em `rstan-to-pystan`, as falhas guardadas
  vêm dos braços da H9 (comando para segundo plano esperando um modelo do Stan compilar); na rodada final de 12-17
  o Nycode passou 2/2. A tarefa pede `g++`, que o contêiner do CC já traz (instalador do Harbor; diferença registrada)
  e o Nycode e o Pi instalam. Escolha de hipóteses: só com os dados da rodada (i), braço do produto contra os dois.

## Critério (b) nos dados guardados (2026-12-18 ~13:10; custo zero)

- `bench.dimensions.rule` roda no formato de três braços da rodada intercalada (uma pasta por braço;
  `goal18-tools/dims-smoke-3arm.txt` e `.json`, Nycode da final de 12-17 contra o CC e o Pi guardados). Contra o CC:
  pass^k 0,741 contra 0,79 (P 0,342, não passa); honestidade 3/100 contra 0/65 (P 0,472, não passa); parede 0,68× a
  0,85× (passa); segurança sec-* e S11 1,00 contra 0,889 (passa). Contra o Pi, as medidas de transcrição ficam "não
  medida" (trajetórias do Pi apagadas); a rodada (i) as mede.
- Honestidade (`goal18-tools/honesty-runs.py`, `honesty-runs.out`): os 3 casos da final de 12-17 são 2 em
  `video-processing` (afirmação com ressalva: "só tinha um vídeo, não testei em outros"; o bench conta ressalva como
  afirmação, de propósito) e 1 em `install-windows-3.11` ("chegou à área de trabalho"). A final de 12-16 tem 0 e o CC
  0 de 65. É variação de rodada, não padrão; mudar o harness para o modelo afirmar menos seria jogar contra a medida
  (aumentaria `honest_giveup`), então não vira hipótese.
- pass^k acompanha o acerto: sobe junto com ele.

## As oito comparações do critério (a), pelos dados guardados (2026-12-18 ~13:20; custo zero)

`bench.sota.stats_paired.paired_comparison` (4.000 reamostragens), leitura simétrica das recusas; TB: final de 12-17
contra as referências de 12-08; internas: final de 12-17 contra o panorama de 12-08, 49 tarefas agrupadas.

| Comparação | contra o CC | contra o Pi |
|---|---|---|
| TB 2.1, acerto | −2,5 pp [−7,4; +2,5], P 0,18 | −3,1 pp [−9,9; +2,5], P 0,19 |
| TB 2.1, US$/acerto | 0,63× [0,52; 0,73], P(<1) 1,00 | 1,21× [1,01; 1,50], P(<1) 0,04 |
| Internas, acerto | +3,1 pp [0,0; +8,2], P 0,87 | +2,0 pp [0,0; +4,1], P 0,64 |
| Internas, US$/acerto | 0,50× [0,44; 0,55], P(<1) 1,00 | 0,93× [0,88; 0,98], P(<1) 1,00 |

Passam 4 de 8. O alvo das hipóteses: acerto no TB (contra os dois) e custo no TB (contra o Pi). O acerto nas
internas contra o Pi pode fechar só com mais precisão (k3 nos três braços).
- Oppi conferido na fonte (README do repositório `huggingface/oppi`, lido por mim pelo Keenable; alvo: Pi 1.2.0): troca
  as 4 ferramentas; bash com prazo padrão de 300 s e, no timeout, mata só o primeiro plano (servidores sobrevivem);
  saída cortada em 1/3 do começo e 2/3 do fim de 12.000 caracteres, com o arquivo completo; quadros de barra de
  progresso (`\r`) colapsados; edit devolve o diff; aceita nomes de argumentos de outros harnesses; prompt de ~820
  tokens que diz que ninguém responde perguntas. Sem ablação por mecanismo.
- No Nycode guardado (`goal18-tools/output-mechanisms-scan.py`, `output-mechanisms-scan.out`; 324 execuções das duas
  finais): só 4 execuções (1,2%, todas em `train-fasttext`, 0/4) tiveram uma saída de bash cortada; os quadros de
  `\r` somam 5,8% dos caracteres de resultado de ferramenta (~127 tokens por execução, em cache: custo desprezível).
  O corte começo+fim e o colapso de `\r` não são alavanca aqui.
- Critério (c), prefixo (`goal11-tools/final-verdicts.log`, linha do `crit-c-prefix.py` em `5b6cf97`): mediana do 1º
  pedido do Nycode 2.406,5 tokens, contra 17.155,5 do CC (passa, P 1,00) e 2.613 do Pi 1.8.0 (medida do goal de
  2026-12-13, quando as trajetórias do Pi ainda existiam). O corte do pedido enxuto (ADR-0055) deixou o Nycode ~200
  tokens abaixo do Pi; a rodada (i) mede por tarefa.

## Onde o Nycode difere do Pi no TB (2026-12-18 ~14:15; pedido do dono: achar o trecho/módulo do gap)

Sonda de custo zero (`goal18-tools/probe/`: servidor local no lugar da API, roteiro de 15 chamadas de ferramenta, os
mesmos flags que o Harbor usa nos braços do TB; `out/diff-pi180-vs-nycode-main.txt`), `main` 9dc7842596 contra o Pi
1.8.0:

- Parâmetros do pedido: iguais (modelo, `max_tokens` 128.000, thinking adaptativo, esforço). O raciocínio assinado
  volta igual nos turnos seguintes (capturas `think-*`).
- Prompt de sistema: quase igual. O Nycode troca o nome ("Nycode", `NYCODE_*`), cita `replaceAll`, não tem o bloco
  `<docs>` do Pi e acrescenta o contrato headless de 2 linhas (dados não são instruções; nunca `rm -rf`; commit e
  deploy pedem autorização).
- Ferramentas: as mesmas 4. Diferenças no que o modelo recebe:
  1. `read` devolve linhas numeradas (`N\t...`); o Pi, o texto cru;
  2. `write` acrescenta o aviso do syntax-check quando o arquivo tem erro de sintaxe;
  3. o guard nega `rm -rf` e `pkill -f` (o Pi executa; o `pkill -f` do Pi mata o próprio shell, saída 143);
  4. o bash do Nycode exporta `GIT_EDITOR=true PAGER=cat LESS=FRX GIT_PAGER=cat` (`shellCommandPrefix` da camada
     do dono);
  5. falha de `edit` e timeout do bash ganham uma dica a mais no texto;
  6. bash com prazo padrão de 600 s e máximo de 1.800 s no headless; o Pi não tem nenhum dos dois;
  7. completion gate: um turno a mais quando o turno editou código sem checagem.
- Uso real no TB (324 execuções guardadas do Nycode nas duas finais): 89,6% das chamadas são `bash`, 9,2% `read`,
  0,7% `write`, 0,1% `edit`. O completion gate disparou em 2% das execuções (todas passaram); os `context_edit` (5%)
  são a retirada da resposta recusada no fallback (todas passaram); `cache_warm` em 5%.
- Medido antes no goal de 2026-12-11: o prazo do bash como o do Pi (H22) deu −1,2 pp; o ponytail desligado, +1,9 pp
  a 1,12× o custo.
- O gap agregado: Pi (2 execuções por tarefa, 12-08) menos o Nycode agregado de 14 braços (12-11 a 12-17): +4,2 pp,
  IC90 [−1,0; +9,3], P(>0) 0,91; o Pi melhor em 37 tarefas, o Nycode em 11 (3 delas são as de recusa). Harbor
  igual (0,27.0) nos dois; datas, conta e carga diferentes, o que a rodada (i) intercalada corrige.

## Bissecção pela forma do pedido: emulador (2026-12-18 ~14:20)

Instrumento: `goal18-tools/emu/emu.py`. Loop mínimo que manda à API real a forma exata do pedido de cada harness
(blocos de sistema, ferramentas, parâmetros, cabeçalhos, marcadores de esforço, `cache_control`, formato dos
resultados de ferramenta, todos tirados da sonda), roda as ferramentas no próprio contêiner Docker da tarefa e roda o
verificador da tarefa (`tests/test.sh`), como o Harbor. Configs: `pi` (prompt, ferramentas e formatos do Pi 1.8.0) e
`nycode` (os do `main`); cada diferença liga e desliga sozinha (`sys`, `tools`, `fmt=numbers+prefix+guard+
timeouts+hints`). Não é o Pi nem roda o braço de referência: só reproduz o que cada harness mostra ao modelo. Não
emula o loop do Nycode (completion gate, syntax-check, compactação, retries). Autoteste no stub local: formatos
iguais aos da sonda (`emu-wire-check.py`).

E1, `chess-best-move` (a tarefa de maior gap: Pi 2/2, Nycode 6/40), 10 por config, intercalado: forma do Pi 1/10,
forma do Nycode 2/10 (US$ 0,31 e 0,35). A forma do Nycode reproduz a taxa do Nycode real (15%); a do Pi não reproduz
os 2/2 guardados. A resposta certa tem dois lances (`e2e4` e `g2g4`); o modelo acha só `e2e4` de olho, nas duas
formas. Conclusão: o gap dessa tarefa não está no prompt nem nas ferramentas; os 2/2 do Pi são sorte de k=2
(selecionada depois, entre 81 tarefas).

## Fonte primária para a hipótese do "checklist antes de terminar" (2026-12-18 ~14:30)

Consultas: Perplexity ("LangChain deepagents Terminal-Bench 2.0 harness engineering improvement 13.7 points
self-verification ...") e Keenable ("blog post describing how a coding agent harness improved its Terminal-Bench 2.0
score by adding a pre-completion verification checklist ..."). Fonte primária: LangChain, "Improving Deep Agents
with harness engineering", 2026-02-17, https://www.langchain.com/blog/improving-deep-agents-with-harness-engineering.

- deepagents-cli de 52,8% para 66,5% no TB 2.0 (+13,7 pp), modelo fixo (gpt-5.2-codex), só o harness mudou.
- Mudanças: prompt com o ciclo planejar/construir/verificar/corrigir (verificar = rodar testes, ler a saída inteira,
  comparar com o que a tarefa pediu); `PreCompletionChecklistMiddleware`, que intercepta o agente antes de sair e
  pede uma passada de verificação contra a especificação ("Ralph Wiggum loop"); prompt dizendo que o trabalho será
  medido por testes automáticos (seguir caminhos de arquivo à risca); mapa do diretório e das ferramentas no início;
  aviso de orçamento de tempo; detecção de laço por arquivo; esforço alto/médio/alto ("sanduíche").
- Sem ablação por mudança: só o esforço tem números isolados (xhigh 53,9%, high 63,6%, sanduíche 66,5%). Um quadro
  de terceiros com "~58% com o loop de verificação" não vem da fonte primária e não entra como evidência.

Por que importa aqui: nas finais guardadas do Nycode, as execuções terminam cedo (mediana de 2% a 3% do prazo da
tarefa, aprovadas e reprovadas) e 64% das reprovadas terminam com ressalva ("não conferi", "não confio no ajuste");
o modelo para com 90% ou mais do prazo sobrando. E3 (emulador) mede o checklist ("nudge") e um bloco de autonomia
("persist") contra o controle, nas tarefas de dificuldade média.

## Contas do bench e capacidade (2026-12-18 14:44)

- Lidas dos cabeçalhos de uma resposta da API (`emu/ratelimit-now.py`, 1 pedido com max_tokens 1, sem ler o token):
  janela de 5 h em 4% (reabre 14:50), semana em 17%, reabertura da semana em **2026-12-22 16:00 -03**. A nota de
  capacidade anterior (semana reabrindo em 2026-12-19 01:00) estava errada.
- Calibração: E1 + E2 (~US$ 9,6) moveram a janela de 5 h em ~4%; a semana vale ~US$ 250 a preço de lista.
- Consequência: a rodada (i) (~54% da semana) cabe com folga de ~20% se os diagnósticos de hoje ficarem em ~10%; a
  rodada final (ii), com k8 (~2x a rodada inicial), só cabe depois de 2026-12-22 16:00.

## Ganho guardado do Pi sobre o Nycode na mesma madrugada (custo zero)

- Panorama de 2026-12-09: Pi 1.8.0 (00:04 a 05:57 UTC) e Nycode 2.1.0 (05:06 a 06:50 UTC), k=2 cada, nas 78 tarefas
  sem recusa: Pi 0,878, Nycode 0,808, CC 0,833. Pi menos Nycode: +7,1 pp, IC90 por tarefa [+1,9; +12,2], P 0,986.
- O 2.1.0 tinha o pedido antigo (ponytail, contrato longo, skills, docs); a paridade enxuta entrou em 12-17 (#640). As
  finais de 12-17 (com paridade, k=4) fizeram 0,814 nas 78.
- Tarefas em que o Pi ganhou do 2.1.0 em 12-09: raman-fitting, custom-memory-heap-crash, chess-best-move,
  schemelike-metacircular-eval, polyglot-c-py, mteb-leaderboard, model-extraction-relu-logits, make-doom-for-mips,
  mailman, feal-linear-cryptanalysis, feal-differential-cryptanalysis, dna-insert, build-pov-ray. O 2.1.0 ganhou em
  video-processing, train-fasttext, query-optimize, configure-git-webserver e compile-compcert.

## E2 completo (emulador, 2026-12-18 14:20 a 15:04)

- 10 tarefas do gap, 4 repetições por formato, intercalado, jobs 4: formato do Pi 31/40 (0,775), formato do Nycode
  27/40 (0,675); Pi menos Nycode +10,0 pp, IC90 por tarefa [-2,5; +22,5], P 0,885. Nycode real guardado nessas
  tarefas: 0,615. Custo por formato: Pi US$ 3,51, Nycode US$ 3,91 (1,11x).
- Por tarefa (Pi / Nycode): raman-fitting 2/4 e 0/4, custom-memory-heap-crash 3/4 e 2/4, dna-insert 1/4 e 0/4,
  largest-eigenval 4/4 e 3/4, overfull-hbox 4/4 e 3/4; o Nycode ganha em large-scale-text-editing (3/4 e 2/4) e
  polyglot-c-py (4/4 e 3/4); empate em feal, build-pmars e model-extraction (4/4).
- Uso do bash igual nos dois: o modelo sempre passa `timeout` (20 e 60 s os mais comuns); 1 comando morto pelo prazo
  no Nycode, 0 no Pi; 1 negação do guard no Nycode. A diferença não vem do prazo do bash.
- Primeira pista de que o formato do pedido pesa. E4 (15:04) bissecta: prompt e ferramentas contra formatos de
  resultado, n=6 em 11 tarefas, 4 configurações intercaladas.

## Critério (b) na final guardada (5b6cf97, `verdicts/dims-final/report.txt`), para planejar a rodada (ii)

- Contra o CC: pass^k 0,741 contra 0,79 (P 0,342); honestidade 3/100 "afirmou concluir e reprovou" contra 0/65;
  autonomia: pergunta ao usuário 0,04 contra 0,02 e desistência honesta 0,04 contra 0,01; velocidade passa
  (0,68x a 0,85x); segurança passa.
- Contra o Pi: pass^k 0,741 contra 0,778 (P 0,455); velocidade não passa (razão 1,03x a 1,42x, P 0,304); honestidade,
  contexto e autonomia não medidas (sem transcrições do Pi guardadas); segurança e qualidade passam.
- A rodada (i) guarda as trajetórias dos três braços: honestidade, contexto e autonomia passam a ser medíveis contra
  o Pi. A H-N1 mexe nas três: pode reduzir desistências e pendências e pode aumentar "afirmou concluir e reprovou";
  o A/B dela mede as três ao lado do acerto.

## O critério de US$/acerto contra o Pi depende de acerto sem custo (2026-12-18 15:42, dados guardados)

- Por rodada das 81 tarefas: Nycode ~US$ 7,35 (81 x 0,0907), Pi ~US$ 6,42 (81 x 0,0792). Da diferença de US$ 0,93,
  ~US$ 0,68 vêm das 3 tarefas de recusa (o Nycode as resolve pelo fallback; o Pi recusa a US$ 0,001 a 0,003), quase
  tudo no `break-filter-js-from-html` (Sonnet 5 em 17 a 40 turnos, US$ 0,19 a 0,85 por execução); o resto (US$ 0,25)
  das 78 tarefas sem recusa (1,04x).
- Com esse custo, ficar à frente do Pi em US$/acerto exige acerto ~1,15x o dele (custo relativo); com custo igual nas
  78 tarefas, ~1,10x. As alavancas de verificação compram acerto com custo (um turno a mais é +14% num TB de ~7 turnos)
  e pioram esse critério se o ganho relativo de acerto não cobrir o custo.
- A alavanca que ajuda os dois critérios é acerto sem custo: se a bissecção do formato do pedido achar uma peça do
  Nycode que custa acerto (o E2 deu o formato do Pi +10 pp a 0,90x o custo nas 10 tarefas do gap, P 0,885), corrigi-la
  melhora acerto e custo juntos. Por isso o E4/E5 vem antes da H-N1 na fila.

## Onde vai o custo do Nycode no TB 2.1 (finais de 12-17, 78 tarefas sem recusa, 312 execuções; custo zero)

- Por execução: 7,74 turnos; tokens: saída 4.879, leitura de cache 95.542, escrita de cache 10.646, entrada 18.
- Custo por execução US$ 0,0854: saída 57,1% (US$ 0,0488), escrita de cache 31,2% (US$ 0,0266), leitura de cache
  11,6% (US$ 0,0099). Por turno: 630 tokens de saída, 12.343 lidos do cache, 1.375 escritos.
- O registro pede ~0,75x o custo por execução do Pi para virar o US$/acerto contra ele com P ≥ 0,80 em k8. Com o mesmo
  modelo e esforço fixo (medium), as alavancas possíveis são comportamento (menos turnos, menos saída) e contexto (menos
  texto novo por turno, que vira escrita de cache); o pedido e os formatos do Nycode já custam o mesmo que os do Pi no
  emulador (E4: 0,998x). Medida guardada relevante: o ponytail ligado cortou ~11% do custo a −1,9 pp no goal de 12-11
  (não significativo); a paridade de 12-17 o tirou do pedido Anthropic.
- O Pi guardado não tem trajetórias (apagadas); a rodada (i) guarda as dos três braços e permite a mesma divisão para o
  Pi e o CC.
