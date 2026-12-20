# D3f: fallback de recusa com pensamento "low" (pré-registro, antes de qualquer dado)

Contexto (custo zero, finais de 12-16 e 12-17, 324 execuções): 15 execuções tiveram "Cyber safeguards flagged" e
seguiram no Sonnet 5 pelo fallback (ADR-0048); as 15 passaram; custam 14,9% do custo do Nycode no TB, quase tudo saída
do Sonnet 5 em `break-filter-js-from-html` (12k a 49k tokens), `feal-differential-cryptanalysis` (34k a 43k) e
`feal-linear-cryptanalysis` (23k). Fora delas, o custo por execução do Nycode é o do Pi +2%.

- Pergunta: o fallback com pensamento "low" corta o custo dessas execuções sem perder os acertos?
- Checkout de diagnóstico (local, nunca vai ao `main`): chave `NYCODE_REFUSAL_FALLBACK_THINKING` (só no fallback por
  recusa; repassa o nível ao `getThinkingLevelForModelSwitch`), braço `nycode-fallback-low` (`low`) contra `nycode`.
- Suíte `diag_refusal`: `break-filter-js-from-html`, `crack-7z-hash`, `feal-differential-cryptanalysis` e
  `vulnerable-secret` (as tarefas com execuções marcadas nas finais, menos `feal-linear-cryptanalysis`, que só marcou 1
  de 4 e estoura o prazo em 41% das execuções guardadas). k=4, intercalado, `--jobs 4`, mesmas flags do D2
  (`diag/dprep.sh` e `diag/drun.sh` com `SUITE=diag_refusal`).
- Previsão: no braço "low", a saída do Sonnet 5 por execução marcada cai 40% a 60%; custo por execução nas 4 tarefas
  0,6x a 0,8x o do controle; acertos iguais ou 1 a menos em 16.
- Regra da triagem: segue para o A/B do ciclo 2 se o custo por execução do braço "low" nas 4 tarefas ficar até 0,80x o
  do controle e ele acertar no mínimo o do controle menos 2 (de 16). Senão, cai. Relatado também: eventos de fallback
  por braço e saída do Sonnet 5 por execução marcada.
- Não decide adoção: a adoção é do A/B pré-registrado depois da rodada (i), pelo caminho B do goal (US$/acerto menor
  com P ≥ 0,80 e acerto não inferior).
