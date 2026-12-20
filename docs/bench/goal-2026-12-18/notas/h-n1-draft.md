# Hipótese H-N1 (rascunho, goal 2026-12-18): lembrete de verificação no fim da execução headless

Estado: rascunho. Nada daqui vale como pré-registro antes de entrar no registro do goal num commit.

## Mecanismo visto nas trajetórias

- Nas finais guardadas do Nycode (2026-12-17, k=4), as execuções terminam cedo: mediana de 2% a 3% do prazo da tarefa,
  nas aprovadas e nas reprovadas (`goal18-tools/doubt-scan.py`). O modelo para com 90% ou mais do prazo sobrando.
- 64% das reprovadas terminam com uma ressalva do próprio modelo ("I haven't tested", "I don't trust the fit",
  "by eye", "did not run oligotm"). Nas aprovadas, 55%: a ressalva sozinha não separa.
- No emulador (E2, mesmo dia, mesmas tarefas), o pedido no formato do Pi e o do Nycode terminam com ressalva na mesma
  proporção (falhas: 12 de 18 e 15 de 19): é o modelo, não o pedido.
- Tarefas típicas: chess-best-move (acha um mate de olho, a tarefa pede todos), raman-fitting (não descobre a
  conversão do eixo e para com "não confio no ajuste"), filter-js-from-html e video-processing ("não testei em
  outros casos"), dna-insert ("não rodei o oligotm"), custom-memory-heap-crash (não confere o código de saída).

## Fonte externa

- LangChain, 2026-02-17 (`PreCompletionChecklistMiddleware`): intercepta o agente antes de sair e pede uma passada de
  verificação contra a especificação; o pacote de mudanças de harness deu +13,7 pp no TB 2.0 com modelo fixo, sem
  ablação por peça.
- arXiv 2610.34577 (sete modelos de outros fornecedores, nenhum Claude): gates que rejeitam o "done" +2,1 a +6,0 pp
  no TB a 1,60–1,76x o custo; o artigo recomenda evitar a autochecagem no fim da tarefa. Contra-evidência a pesar.
- H7 do goal de 2026-12-11 (verificação no prompt de sistema): +3,7 pp em k=2, rejeitada em k=4. H17 (frase de
  autonomia): +2,2 pp contra o controle, +0,6 contra o placebo. O lembrete daqui é diferente: entra uma vez, no fim, só
  quando o modelo já ia parar.

## Mudança proposta (menor possível)

- Na sessão `-p` de topo (sem UI, fora de subagente), uma vez por execução, no `agent_before_settle` (o mesmo gancho
  do completion gate), quando o turno termina sem chamada de ferramenta: uma mensagem de usuário pedindo para conferir
  o resultado contra cada requisito da tarefa e continuar se algo não está verificado.
- Chave de ambiente para o A/B; desligada no controle.

## Triagem no emulador (E3', antes de qualquer código)

- 11 tarefas baratas de dificuldade média, controle contra lembrete, 6 repetições, intercalado.
- Segue para PR só se o emulador mostrar ganho na direção certa e custo por execução abaixo de 1,3x.

## Previsão (a preencher com o E3' antes do A/B real)

- Tarefas que mudam e quanto: (pendente)
- Custo esperado: (pendente)

## Implementação (local, sem push): ~/source/nycode-h-n1, branch feat/headless-verify-reminder, commit 3195f99af0

- `harness.verifyReminder` (padrão false; `NYCODE_VERIFY_REMINDER` vence) no `completion-gate/index.ts`:
  `shouldRemindToVerify` (turno com ao menos uma chamada de ferramenta, sem lembrete nem bloqueio do completion gate
  no turno, fora do modo plano) e o handler `agent_before_settle` (só headless de topo: `isTopLevelHeadless`).
- Texto: "Before you finish: re-read the task and check the current state against each of its requirements
  (outputs, files, paths, formats, every requested item). If anything is missing, wrong or not yet verified and you
  can still fix or check it, do that now. This does not override a safety decision you made. Then give your final
  answer."
- Bench: `_ARM_ENV` repassa `NYCODE_VERIFY_REMINDER`; braço `nycode-verify-reminder` no `arms.toml` (mesmo stage);
  `STAGED_ARMS`; tabela do `bench/metrics/README.md`.
- Testes focados: 6 casos novos no `completion-gate/index.test.ts` e a linha da chave no `settings-keys.test.ts`
  (181 + 14 verdes); `pytest bench/tests/harbor/test_nycode_agent.py bench/tests/test_cli.py` verde. Gate completo
  só antes do push.
- Diferença para o E3' do emulador: o texto do emulador termina em "reply only: DONE"; o do produto pede a resposta
  final (a mensagem final conta na honestidade, critério (b)).

## Desenho do A/B (a decidir com o E3')

- Braços `nycode` (controle, main) e `nycode-verify-reminder`, mesmo build (head do PR), intercalados, TB 2.1, k pelo
  poder (`power-ab.py`: +4 pp adotado em 0,74 com k4 e 0,83 com k6), bootstrap pareado por tarefa, regra do goal
  (caminho A ou B). Custo: k6 nas 81 tarefas ~US$ 87 (~35% da semana); roda depois da rodada (i) e da reabertura da
  semana (12-22 16:00) se não couber antes.

## Previsão escrita antes de qualquer dado do D2 (2026-12-18 15:00 -03)

- Conferência local (stub, custo zero, `probe/run-probe2.sh`): com `NYCODE_VERIFY_REMINDER=1` o `-p` do build diag
  (331ec7db14) faz 1 pedido a mais com o lembrete depois da resposta final; com 0, nenhum. Quando o completion gate
  bloqueia no turno, o lembrete não entra.
- D2 (11 tarefas do gap, k4, controle contra lembrete, intercalado): espero ganho nas tarefas que hoje param cedo com
  resultado conferível (chess-best-move: reler "se houver mais de um lance vencedor, liste todos"; raman-fitting;
  custom-memory-heap-crash: conferir o código de saída do release; dna-insert; polyglot-c-py), nada nas já altas
  (build-pmars, largest-eigenval, model-extraction-relu-logits) e nada ou pior na feal-linear-cryptanalysis (o
  tempo some na força bruta). Tamanho: +5 a +15 pp na média das 11; custo por execução 1,1x a 1,3x.
- O D2 é triagem: decide se vale o PR e o A/B pré-registrado, não adota nada.

## Texto v2 (2026-12-18 15:35), antes de qualquer dado com lembrete no harness real

- Fonte nova (primária): arXiv 2610.34577 (TB 2.1, 31 tarefas, 7 modelos sem Claude, 3 tentativas): reabrir a
  conclusão só para reler as mudanças +0,7 pp; "conferir rodando antes de terminar" +4,1 pp (usuário), +4,5 pp
  ("run and check", sistema), +4,8 pp a 1,13x quando cedo; crítico independente +5,9 a +9,5 pp a 1,13x a 1,25x.
  Registro: `docs/research/2026-12-18-lembrete-verificacao-headless.md` (no branch da H-N1).
- Texto v2: "Before you finish: re-read the task and check each of its requirements (every requested output, file,
  path, format and item) against the actual current state. Check by running what you built the way it is really used
  and reading the real output, not by re-reading your own code. If anything is missing, wrong or not yet verified and
  you can still fix or check it, do that now. This does not override a safety decision you made. Then give your final
  answer."
- Branch `feat/headless-verify-reminder` emendado localmente: 17805d4a19 (texto v2, pesquisa, exceção do residuo para
  `docs/research/2026-12-18-*`; residuo exit 0; vitest 42/42 no completion-gate; biome sem correção). Checkout de
  diagnóstico: c3e90f66b0. Emulador: `NUDGE` igual ao texto do produto (conferido por script).

## Leitura do D2, escrita antes de qualquer dado do D2 (2026-12-18 15:40 -03)

- D2 = harness real, checkout de diagnóstico c3e90f66b0, braços `nycode` (controle, lembrete desligado) e
  `nycode-verify-reminder`, as 11 tarefas do E4, k=4, intercalado, jobs 4 (`diag/d2-ab.py <out>`).
- Real contra emulador: controle do D2 contra a configuração `nycode` do E4 (mesmas tarefas). Diferença abaixo de 5 pp
  na média por tarefa = o laço real (completion gate, aviso de sintaxe, retries, fallback de recusa, contêiner) não
  explica perda nessas tarefas.
- Triagem da H-N1: segue para o A/B completo se Δ acerto pontual > 0 e razão de custo por execução < 1,30; com Δ > 0 e
  custo ≥ 1,30, testo antes uma variante mais barata (máximo de 2 correções por hipótese, regra do goal); com Δ ≤ 0,
  a hipótese cai.
- Conta de custo esperada: no E2 a forma do Nycode custou US$ 0,098 por episódio em 7,2 turnos (~US$ 0,014 por
  turno); um turno a mais é ~+14%, e duas ou três chamadas a mais, +28% a +42%. Para o caminho A da regra do goal
  (US$/acerto não pior), o ganho relativo de acerto precisa cobrir o aumento de custo: +4 pp sobre 0,815 é +4,9%.

## E5-nudge (emulador), escrito antes de qualquer dado dele (2026-12-18 16:58 -03)

- Emulador v2, as 11 tarefas do E4, n=4, intercalado, jobs 8: `nycode` contra `nycode,extra=nudge` (texto e gatilho
  iguais aos do produto: uma vez, depois de ao menos uma chamada de ferramenta). ~88 episódios, ~US$ 8-10, fim
  previsto ~17:25 (antes do vencimento do token, ~18:00).
- Leitura: mesma triagem do D2 (Δ acerto > 0 e custo por episódio < 1,30x para seguir). Junto com o D2 (harness real,
  k=4), dá duas medidas independentes da direção; nenhuma das duas adota nada.

## E5-nudge (emulador, texto v2), parcial com 86 de 88 episódios (17:18)

- 11 tarefas, n=4: lembrete 0,705 contra controle 0,538 (média por tarefa); +16,7 pp, IC90 [+0,0; +32,6], P 0,945;
  custo por episódio (lista) 1,28x; 9,6 contra 7,0 turnos; o lembrete disparou em todos os 43 episódios e o modelo
  voltou a usar ferramentas em todos. Ressalva na mensagem final: reprovadas 7/13 (lembrete) contra 12/20.
- Pela regra da triagem (Δ > 0 e custo < 1,30x) a H-N1 segue para o D2 e o A/B.
- Mecanismo de perda visto: `configure-git-webserver` 1/4 contra 3/4. Depois do lembrete, o modelo refez o teste do
  fluxo inteiro e "limpou" o teste: apagou o branch empurrado (`update-ref -d refs/heads/master`), o arquivo servido
  (`rm /var/www/site/hello.html`) e as chaves (`: > ~git/.ssh/authorized_keys`), e o verificador reprovou. Em outras
  tarefas a limpeza foi inócua (arquivos temporários).
- Texto v3 (17:19, antes do D2, que agora mede o v3): acrescenta "Checking must not undo the result: leave every file,
  commit, key, service and setting the task needs in place." Checkout de diagnóstico 54e547d8fe; emulador igual
  (conferido por script). O PR #652 recebe o v3 depois das triagens (gate completo fora de rodada).
- Custo contra o critério do goal: nestas 11 tarefas difíceis o ganho relativo de acerto (+31%) cobre o custo (+28%);
  no TB inteiro, com a maioria das tarefas já passando, o custo extra vale para todas e o ganho só para algumas. O A/B
  no TB todo decide; previsão escrita antes dele: acerto +3 a +6 pp, custo 1,15x a 1,30x, US$/acerto 1,05x a 1,20x
  (pior), o que reprova o caminho A da regra salvo ganho maior.

## E5-nudge final (17:22, 88 episódios, 0 erros)

- Lembrete (v2) 0,705 contra controle 0,545; +15,9 pp, IC90 [+0,0; +31,8], P 0,930; US$/episódio (lista) 0,104
  contra 0,081 (1,287x); turnos 9,5 contra 6,9; US$/acerto 0,147 contra 0,148 (igual nas 11 tarefas difíceis).
  Gasto US$ 8,12 de lista. Registro do ciclo 1 (branch docs/goal18-cycle1) preenchido com estes números.

## D2 (harness real, texto v3), 18:06 a 18:58

- Controle 0,545; lembrete v3 0,682; +13,6 pp, IC90 [+4,5; +22,7], P 0,99; custo por execução 1,418x [1,19; 1,69];
  disparou em 44/44. `configure-git-webserver` 2/4 nos dois (a perda por limpeza do v2 não apareceu).
- Regra da triagem pré-registrada (diag/d2-prereg.md): Δ > 0 e custo < 1,30x. Custo 1,42x: não segue para o A/B.
- Conta: com acerto de controle ~0,81 no TB, o US$/acerto não piora só se custo <= (0,81 + Δ)/0,81; para Δ = +5 pp,
  custo <= 1,06x. O lembrete custa +29% a +42%. Pela regra de adoção do goal, não há variante de lembrete com turnos
  extras que passe; correção só faria sentido com custo perto de +6%.
