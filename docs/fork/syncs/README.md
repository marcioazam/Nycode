# Registros de sincronização com o upstream

Um arquivo por sincronização, `AAAA-MM-DD-<sha12>.md` (data da fusão e 12 primeiros caracteres de U). O conteúdo é o
corpo preenchido de [`../sync-pr-template.md`](../sync-pr-template.md): commits U, R e R_prev, as 6 métricas da seção 9
do [08](../../migration/nycode-core/08-sincronizacao-upstream.md), o resultado do `merge-policy` e os checks.

O arquivo entra no próprio PR da sincronização, depois da fusão e das correções. Registros antigos não se editam: uma
correção vira nota datada no fim do arquivo.

Registros:

- [`2026-12-03-b31a891949ca.md`](2026-12-03-b31a891949ca.md): `v1.8.0` e a ponta de `main` do upstream (`e4fb954553cc`).

As sincronizações #254 e #313 (até `9c4652688`, 2026-11-22) foram feitas antes deste formato e não têm arquivo aqui.
