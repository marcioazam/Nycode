# Ideias para o ciclo 2 (rascunho, 2026-12-18 17:20; nada aqui é pré-registro)

O critério de US$/acerto contra o Pi pede acerto "de graça": o pedido do Nycode já custa o mesmo que o do Pi (E4
0,998x) e cada turno a mais custa ~13% (7,7 turnos por execução). Uma alavanca que compra acerto com turnos extras
(H-N1: +30% de custo no emulador, parcial) piora o US$/acerto se o ganho relativo de acerto não cobrir o custo.

1. Falha escondida em pipeline (acerto sem turno a mais): `./release | tail -5` esconde o SIGSEGV do primeiro comando;
   no `custom-memory-heap-crash`, nas 24 reprovações do Nycode real o modelo nunca rodou o `./release` sem pipe, sem
   valgrind e sem gdb (sempre `| tail`), e em 13 dos 14 acertos rodou e viu o crash: é comportamento, não ambiente.
   Mecanismo geral: o `bash` acrescenta uma nota quando um elemento de pipeline morre por sinal (>= 128), sem mudar a
   semântica do script (sem `pipefail`; captura por trap DEBUG do PIPESTATUS anterior). Triagem barata: emulador,
   11 tarefas, n=6. Risco: casos de SIGPIPE (141) em `| head` viram ruído; filtrar 141.
2. Custo do fallback de recusa: `break-filter-js-from-html` custa US$ 0,19 a 0,85 por execução no Sonnet 5 (17 a 40
   turnos) para +1,2 pp; ~7 a 10% do custo total do Nycode no TB. Mecanismo geral a estudar: limite de turnos ou de
   custo para o modelo de fallback, com a recusa honesta ao bater o limite. Medir com os dados da rodada (i).
3. H-N1 mais barata: disparar só quando a resposta final declara algo não conferido (ressalva). Seletividade medida nas
   finais de 12-17: a ressalva aparece em 56% das execuções, 18% delas reprovadas: pouco seletivo; procurar um sinal
   melhor (ex.: nenhum comando rodou depois da última escrita de arquivo pelo bash).
4. Depois da rodada (i): ler as trajetórias dos três braços nas tarefas em que o Pi e o CC ganham (frescas, k=4) antes
   de qualquer hipótese nova; triar no emulador; A/B no harness real.
5. Upstream depois da 1.8.0: o Pi lançou v1.9.0, v1.9.1 e v1.10.0 depois da nossa sincronização de 2026-12-03 (1.8.0
   mais 61 commits). Até a referência local de 12-14, 48 commits tocam o src do coding-agent, agent e ai (quase todos
   TUI, Windows, login Radius; alguns na busca de caminho das ferramentas de arquivo e no cache). O goal compara com o
   Pi 1.8.0: o que o upstream melhorou no laço do -p depois dela conta a favor do Nycode. Passo: upstream-scout lista os
   que tocam o -p headless com Anthropic; porte seletivo com A/B, não uma sincronização inteira antes da rodada (ii).
   Resultado do upstream-scout (17:42, `/tmp/goal18/upstream-scout-post-1.8.md`, upstream main `ab4f5645a98e`): 66
   commits no src do núcleo desde a sincronização, 18 no escopo do -p. Nada mudou em descrição ou parâmetros de
   ferramenta, execução do bash (truncamento, código de saída, prazo), laço do agente (turnos, retries, stop reasons,
   max tokens, thinking), parâmetros do pedido Anthropic, cache, compactação ou modo JSON. Faltam no Nycode: a seção
   `<model>` no prompt de sistema (v1.9.1: "You are powered by the model ..."), a busca de caminho por existência no
   read/edit e o `@` e espaços Unicode preservados em caminhos (não lançados, conflitam com a fila própria do Nycode) e o
   caminho no texto do read de imagem. Nenhum com mecanismo plausível de acerto no TB. Veredito: alavanca fraca; não
   entra no ciclo 2 (o Pi 1.8.0 da comparação também não tem nenhum deles).
6. Lembrete seletivo (H-N1 só quando a resposta final tem ressalva): medido nos controles do emulador (149 episódios,
   `emu/reminder-triggers.py`): a ressalva aparece em 33% das execuções, pega 54% das reprovações e 20% das aprovações;
   "nenhum Bash depois do último Write/Edit" nunca dispara (o modelo escreve por heredoc no Bash). Mas no E5 o ganho do
   lembrete não se concentra nas execuções com ressalva: sem ressalva 0,63 -> 0,80, com ressalva 0,36 -> 0,58 (+17 e
   +22 pp). O gatilho por ressalva jogaria fora o ganho da maioria das execuções. Não vale; o custo da H-N1 é intrínseco.
7. Custo do fallback de recusa, medido nas duas finais do goal de 12-11 (324 execuções, custo zero de análise):
   15 execuções (4,6%) tiveram "Cyber safeguards flagged" (sempre uma vez, no primeiro pedido que toca o assunto); o
   fallback passa o resto da execução para o Sonnet 5, e as 15 passaram. Elas custam US$ 4,38 de 29,37 (14,9%). O caro
   é a saída do Sonnet 5 em três tarefas: break-filter-js-from-html 12k a 49k tokens (US$ 0,19 a 0,85),
   feal-differential 34k a 43k (0,54 a 0,69), feal-linear 23k (0,42); crack-7z-hash e vulnerable-secret custam ~0,06.
   Sem as marcadas, o Nycode custa 0,0809 por execução, 2% acima do Pi (0,0792): a diferença de custo contra o Pi é
   quase toda o fallback. O Pi nas mesmas marcações reprova a ~US$ 0,002. Alavanca: esforço menor (low) só no modelo de
   fallback, que é decisão do produto (o Pi não tem fallback); triagem barata nas 5 tarefas marcadas (k=4, 2 braços,
   ~US$ 10), adoção só se o acerto delas não cair. Teto do ganho: ~7% a 8% do custo total do TB.
8. Conta do critério de custo, com esses números: o pedido do Nycode custa o do Pi (E4 0,998x; fora as marcadas +2%),
   então US$/acerto abaixo do Pi pede acerto acima do Pi com custo por execução igual. A H-N1 compra acerto com +25% a
   +29% de custo: mesmo com o fallback mais barato, US$/acerto ficaria ~1,2x a 1,3x o do Pi. O caminho que fecha os
   dois critérios é acerto sem turno a mais; a rodada (i) mostra se a lacuna de acerto nas 78 tarefas comuns (0,808
   contra 0,878 guardados) é real.
