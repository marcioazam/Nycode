# Emenda: a rodada (ii) roda só o Nycode, contra as referências guardadas (2026-12-24)

Escrita em 2026-12-24 às 09:05, por ordem do dono das 08:57, antes da conta de poder, da publicação do pré-registro e de
qualquer dado da rodada (ii).

- **Palavras do dono:** "Benchmark do pi e do Claude code ja executados, registrados, salvos e documentados nao devem ser
  reexecutados, lembre-se de poupar token com benchmark sem perder precisao". A regra 2 do goal autorizava a rodada (ii) a
  rodar os três braços intercalados; esta ordem a substitui.
- **Referências:** toda medida completa guardada do Claude Code 2.1.336 e do Pi 1.8.0 com o modelo, o esforço, as tarefas,
  as imagens e os limites de tempo desta rodada: a rodada (i) e o panorama de 2026-12-08. O `round_refs.py` as nomeia e
  fixa cada arquivo por sha256. As médias eram conhecidas quando a escolha foi feita; a leitura contra a rodada (i)
  sozinha sai ao lado, para informação.
- **Repetições do Nycode:** 6 no TB, as que as referências têm (antes 10), e as 20 das internas que o dono aprovou (s8 com
  3).
- **Contêineres:** 6 ao mesmo tempo, os da rodada (i), e não 12: com um braço só, uma máquina mais disputada atrasaria
  apenas o Nycode (achado da revisão de 09:30). O TB leva ~5,7 h em vez de ~2,9 h.
- **Conta de poder:** as referências deixam de ser sorteadas e entram como são.
- **Partida e memória:** só o Nycode é medido, pareado com a série guardada de 2026-12-20.
- **O que se perde:** os braços não são mais da mesma hora. O registro, o README e o relatório dizem isso.
- **Ferramentas mudadas:** `round_refs.py` e `round-ii-resume.py` (novas), `round-ii-tb-wave.sh`, `round-ii-internal.sh`
  (pelo `internal-by-suite.py`), `round-ii-left.py`, `round-ii-prep.sh`, `round-ii-run.sh`, `round-ii-pins.py`,
  `power-round-ii-amended.py`, `g18-verdict-owner.py` e `g18-startup.sh`. As versões de antes estão em
  `research/cycle51/before/`. As ferramentas com hash já publicado não mudaram.
- Texto que esta emenda substitui: tudo o que os rascunhos anteriores dizem de três braços, de 10 repetições, de duas
  ondas e de rodar as referências de novo.
