# Status da auditoria (OpenCode v2.4.2 -> nycode)

Atualizado em 2026-11-29. Branch `docs/opencode-vs-nycode-audit` (worktree `~/source/nycode-audit-opencode`), PR #450
(OPEN, base `main`). Nada foi implementado: esta entrega é só documentação.

## Finalizado

### Commit `eb3b6704c` (pushed)

- `inventario.md` + `inventario/*.md`: os 8809 arquivos de código do OpenCode com dono no nycode ou "sem equivalente"
  (4924 com dono, 3885 sem), conferido contra `git ls-files` do clone `fc31a485`.
- `matriz.md`: 41 linhas com `arquivo:linha` dos dois lados e linha de base de tokens medida (`o200k_base`): schemas das
  4 tools default OC 1013 vs nycode 622; prompt de sistema base OC 413 vs nycode 447.
- `achados/01-20`: 6 classe A (custo zero) e 14 classe B (exigem eval), cada um com evidência, custo, riscos, licença,
  proposta, testes, plano de eval, aceite e rollback.
- `censo.md`: extrator sobre todos os 8809 arquivos (76,7 MB, 0 erros); 113 plugins, 64 tools, 10 namespaces, 12 hooks,
  1 mensagem sintética e 122 rotas HTTP triados (2 achados novos, 10 rejeitados novos, 1 correção).
- `backlog.md` (ordem de execução), `rejeitados.md` (36 itens classe C com motivo), `fontes.md` (buscas, URLs, vetting do
  clone, método de medição, lacunas).

### Não commitado (esta sessão)

- `censo-flags.md`: as 161 flags `OPENCODE_*` triadas uma a uma com primeiro uso fora de testes (1 H, já na matriz linha
  13; 129 I de infra/config; 31 T só teste). Fecha a última lacuna declarada em `fontes.md`.
- `README.md`: entrada de `censo-flags.md` no índice.
- `fontes.md`: lacuna das flags marcada como fechada; linha 26 do vetting reescrita sem o nome que o gate `residuo`
  proíbe (era o único job vermelho do PR, `ci-static`, `residuo FAIL: 1 uncovered lines`).
- `censo.md`: linha das flags passa de "não triadas" para "161 em `censo-flags.md`".

Verificação local desta sessão: `residuo.py` exit 0, `criterio2.py` exit 0, `check-refs.py` exit 0.

## Pendente

- Push do commit desta sessão e re-run do `ci-static` no PR #450 (o job estava vermelho só pelo `residuo`).
- PR #450 está `BEHIND main` (main avançou com as auditorias Codex #453 e #456): atualizar a branch antes do merge.
- Merge do PR #450: decisão do dono.
- Implementação: nenhum dos 20 achados foi implementado. Ordem em `backlog.md` (A primeiro: 01-05, 19; depois B por
  benefício/custo, começando pelo 06).

## Lacunas que permanecem (honestas)

- Nenhum número vem de execução do OpenCode; custos dos achados B são estimativas a confirmar no eval.
- Achado 03 (Esc retira a última mensagem): o trecho do core do OC que remove a mensagem não foi localizado; evidência =
  changelog + `packages/tui/src/prompt/restore.ts`.
- MCP com URL de query string (#66036): não verificado no nycode.
- Lógica sem registro de feature (helpers, componentes de UI) em `cli-rs`, `app`, `gui-plugins`, `desktop`, `tui` e
  handlers do `server` segue sem leitura; ver `README.md`, "O que foi lido e o que não foi".
