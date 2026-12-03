## GOAL — Auditoria Codex vs nycode: fechar os achados pendentes e entregar a branch

Repo: `nycode`, worktree `~/source/nycode-epic-codex`, branch `epic/codex-audit-improvements` (base `origin/main` `34ac275fc`, PR #460 aberta). Docs: `docs/audits/codex-vs-nycode/` — leia `STATUS.md`, `backlog.md` e o `achados/NN-*.md` do item antes de codar.

Estado: 11 dos 39 achados implementados, commitados e pushed (HEAD `8f305ebd9`; `npm run check` e `./test.sh` verdes, 2.876 testes). Faltam 28.

### Passo 1 — Fechar as metades (barato, alto valor)

1. **23**: escrita atômica `temp + fsync + rename` com `realpath` em `core/auth-storage.ts` e `core/settings-manager.ts` (`auth.json`/`settings.json` hoje usam `writeFileSync` com `O_TRUNC`).
2. **12**: ligar `--output-schema` de verdade em `cli/args.ts` + `modes/print-mode.ts` (o transporte `buildResponsesOutputSchemaFormat` já existe).
3. **29**: guardrail de imagem — pré-checagem de modalidade antes de ler/redimensionar e teto de pixels antes de decodificar, em `core/tools/read.ts` e `utils/image-resize-core.ts`.
4. **30**: `SSL_CERT_FILE` com `TRUSTED CERTIFICATE` em `core/http-dispatcher.ts` e `!cmd` assíncrono com TTL/64 KiB em `core/resolve-config-value.ts` (hoje `execSync`).

### Passo 2 — Classe A restante (01, 02, 04, 24, 25, 26, 27)

Ordem de custo: **02** (redação em `crash-log.ts`), **01** (`exit(1)` em `--mode json` e `-o`), **25** (`GIT_*` strip + `safe.bareRepository=explicit` + `core.hooksPath=/dev/null`), **26** (`"null"` no RPC, `SIGINT` em `print-mode`, CAS de turno), **24** (6 bypasses do guard/hooks), **27** (higiene TUI), **04** (lock de escritor + `.jsonl.zst`). Cada um: código mínimo + teste focado + `## [Unreleased]` do pacote.

### Passo 3 — Classe B restante (06, 07, 08, 09, 10, 11, 13, 14, 15, 16, 17, 18, 20, 28, 31, 33, 34, 35, 37, 38, 39)

Regra já registrada: comportamento do modelo entra atrás de flag `NYCODE_*` (OFF) até eval pareada; default só para correção de bug sem tokens. Prioridade: **28** (trust gate em `AGENTS.md` + `SettingsManager` fail-closed), **31** (orçamento de hooks + `Stop` agregado), **16** (teto de `<skills>`/`32 KiB`), **33** (ciclo em skills + paginação), **18** (`token_budget` no `/goal`), **34** (regras de prefixo), depois o resto. Nativos (06 sandbox, 20 PTY, 11 `tree-sitter`) e caros (13, 14, 15, 17) por último; se um item for pior que o Nycode, registre em `rejeitados.md` e pule.

### Passo 4 — Verificação (uma vez, na HEAD final)

1. `npm run check` (verde, sem erros/warnings/infos).
2. `./test.sh` do root (não-e2e completa). Nunca `npm test` nem vitest solto na raiz.
3. `scripts/ci/run-static.sh` — diff-cover >= 80%. **Só após commit** (compara `BASE..HEAD`); cobertura baixa se resolve com testes, nunca afrouxando limiar.
4. `bench-pr`: nada toca loop/prompts/esquemas do modelo; se pedir, documente delta zero conforme `docs/bench/RUNBOOK.md` (não re-rode os braços de referência já medidos).

### Passo 5 — Entrega

1. Commits por unidade (`{feat,fix,docs}[(scope)]: msg`), paths explícitos, nunca `git add -A`; `.husky/_/` é gerado.
2. Atualize `STATUS.md` com estados, hashes e evidência de teste; pendências honestas.
3. PR contra `main` com título/corpo de Epic (achado -> commit -> teste) e labels `pkg:*`. Push da branch. Não faça merge: o dono decide.

### Limites

Testes sem provider real (faux provider); `models.generated.ts` só por regeneração; 800 linhas/arquivo e 7 arquivos/diretório nos dirs próprios; sem `any`, sem inline imports, tagged unions com discriminador. Não edite `packages/ai/src/providers/data/` (gitignored).
