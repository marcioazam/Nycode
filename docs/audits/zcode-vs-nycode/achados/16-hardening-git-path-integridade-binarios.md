# Achado 16: Hardening de Subprocessos Git, Defesa de `PATH` no `cwd` e Integridade SHA-256 em Binarios

- **Classe**: **A** (0 tokens extras no modelo; apenas blindagem de execucao host-side e integridade de download antes de retornar controle)
- **Prioridade**: **P1 (Alta dentro da Classe A)**

## Problema

Subprocessos iniciados pelo proprio harness (`git`, busca de shell em `utils/shell.ts` e download runtime de `fd`/`rg` em `tools-manager.ts`) carregam tres vetores concretos em repositorios e ambientes compartilhados:

1. Chamar `git` por nome curto herdando `process.env` e sem flags de isolamento permite que `.git/config` ou `.gitattributes` maliciosos executem `core.fsmonitor` ou drivers `textconv`/`ext-diff`, e faz `GIT_DIR`/`GIT_WORK_TREE` herdados de hooks contaminarem operacoes em outro worktree.
2. Resolver executaveis no Windows ou via `spawnSync("where"/"which")` sem filtrar entradas relativas ou dentro do `cwd` permite sequestro de binario local por um repo nao confiavel.
3. Baixar binarios pré-compilados (`fd` e `rg`) de `/releases/latest` no GitHub sem verificar digest `SHA-256` deixa a instalacao em runtime vulneravel a adulteracao ou corrupcao silenciosa de download.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `packages/services/src/git/config.ts:34-83`, `packages/services/src/git/providers/gitCommandProvider.ts:43-62,120-139`, `apps/zcode-cli/packages/android-emulator-plugin/src/lib/path.ts:25-51`, `apps/zcode-cli/dependencies/native-search/SHA256SUMS:1-18` e `scripts/prebuilt-binary-extract.mjs:81-140` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `buildProductGitArgs` (`gitCommandProvider.ts:57-62`) prefixa `-c core.fsmonitor=` e injeta `--no-ext-diff --no-textconv` em `diff`/`show`/`log`, enquanto `getGitCommandEnv` (`git/config.ts:34-83`) remove 16 variaveis `GIT_*` locais (`GIT_DIR`, `GIT_WORK_TREE`, `GIT_INDEX_FILE`, `GIT_CONFIG_PARAMETERS`, etc.).
  2. `externalPath` (`path.ts:25-51`) rejeita caminhos relativos e qualquer path cujo `path.resolve` ou `realpath` caia dentro do workspace (`process.cwd()`).
  3. `assertPrebuiltArchiveSha256` / `verifyPrebuiltArchiveSha256` (`prebuilt-binary-extract.mjs:81-139`) exigem SHA-256 de 64 hexadecimais antes de extrair, validam o binario temporario via callback `validateBinary` e retentam `rmSync(tempDir)` ate 10 vezes no `finally` (contornando `EPERM` de antivirus no Windows sem mascarar a excecao original).

```typescript
// ~/source/zcode-ref/packages/services/src/git/providers/gitCommandProvider.ts:57-62
export function buildProductGitArgs(args: readonly string[]): string[] {
  const [subcommand, ...rest] = args;
  if (subcommand === undefined) return [...PRODUCT_GIT_CONFIG_ARGS];
  const guard = PATCH_OUTPUT_SUBCOMMANDS.has(subcommand) ? PATCH_OUTPUT_GUARD_ARGS : [];
  return [...PRODUCT_GIT_CONFIG_ARGS, subcommand, ...guard, ...rest];
}
```

## Como o Nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `packages/coding-agent/src/core/footer-data-provider.ts:51-81`, `packages/coding-agent/src/extensions/subagent/core/worktree.ts:18-21`, `packages/coding-agent/src/extensions/git-checkpoint/index.ts:89-93`, `packages/coding-agent/src/utils/shell.ts:43-77` e `packages/coding-agent/src/utils/tools-manager.ts:247-319`.
- `FooterDataProvider` e `subagent/core/worktree.ts` executam `"git"` herdando o ambiente inteiro do processo sem remover `GIT_DIR`/`GIT_WORK_TREE` e sem `-c core.fsmonitor=`. `git-checkpoint/index.ts:91` fixa apenas `-c core.autocrlf=false`.
- `findExecutableOnPath` (`utils/shell.ts:43-77`) executa `spawnSync("where"/"which")` confiando em entradas do `PATH` e do `cwd` no Windows.
- `downloadTool` (`utils/tools-manager.ts:259-316`) consulta `/releases/latest` dinamicamente e move `fd`/`rg` sem verificar SHA-256 nem retentar limpeza do diretorio temporario. Note-se que para extracao `.zip` no Windows o `nycode` (`utils/tools-manager.ts:230-233`) ja e superior ao passar argumentos tipados ao PowerShell, e `scripts/ci/install-tools.sh` ja fixa SHA-256 no CI.

## Diferenca concreta

- **Necessario**:
  1. Criar helper unico de ambiente/args Git para subprocessos internos do `nycode` (footer, worktree, checkpoint, diff) limpando `GIT_*` locais e injetando `-c core.fsmonitor=` e `--no-ext-diff --no-textconv`.
  2. Filtrar entradas vazias, relativas e dentro do `cwd` (via `realpathSync`) na resolucao de executaveis em `utils/shell.ts`.
  3. Pinagem de versao + mapa de hashes SHA-256 esperados por plataforma/arquitetura para `fd` e `rg` em `tools-manager.ts` com tentativa de limpeza resiliente no `finally`.

## Beneficio esperado

- Fecha vetores classicos de execucao arbitraria em repositorios maliciosos (`fsmonitor`, `textconv`, sequestro de executavel no `cwd`) e adulteracao de download runtime de `fd`/`rg`.

## Custo

- **Tokens/turno**: **0** (`o200k_base`).
- **Latencia**: <1 ms (sanitizacao em memoria e hash SHA-256 de arquivo local ja baixado).
- **Manutencao**: baixa (~90 linhas distribuidas + atualizacao da tabela de checksums quando subir `fd`/`rg`).

## Riscos e armadilhas

- Manter override explicito por variavel de ambiente (ex.: para espelho offline/corporativo) quando o usuario fornecer binario local ja confiado fora do `cwd`.
- Ao chamar `git -C` ou `-c core.fsmonitor=`, garantir na assinatura do helper que flags globais venham sempre antes do subcomando (`args[0]`).

## Licenca e proveniencia

- Referencia ZCode sob **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao limpa nativa no `nycode` com `node:crypto` e `node:fs`.

## Proposta de desenho no Nycode

- `packages/coding-agent/src/utils/shell.ts:43-77`: varrer `process.env.PATH` diretamente em Node rejeitando segmentos relativos/dentro do `cwd` ou sem `X_OK`, sem spawnar `where`/`which`.
- `packages/coding-agent/src/core/exec.ts` / `footer-data-provider.ts` / `subagent/core/worktree.ts`: usar `cleanGitEnv()` + `buildSafeGitArgs(args)` para chamadas internas do harness.
- `packages/coding-agent/src/utils/tools-manager.ts:247-319`: validar `sha256` do arquivo baixado contra manifesto por versao/alvo antes de extrair e aplicar `rmSync(..., { maxRetries: 10, retryDelay: 500 })` com `try/catch` no `finally`.

## Testes previstos

- Teste unitario com repo contendo `[core] fsmonitor = ...` e `GIT_DIR` espureo no `process.env` garantindo que `FooterDataProvider` e `createAgentWorktree` ignoram ambos.
- Teste com `rg` fake colocado em `./fd` no `cwd` comprovando que `findExecutableOnPath` nao o retorna.
- Teste em `tools-manager` com tarball contendo hash divergente abortando antes do `renameSync`.

## Plano de eval

- **Classe A — verificacao deterministica offline**: validacao integral via Vitest sem envolver LLM nem gasto de tokens.

## Criterios de aceite e rollback

- **Aceite**: zero ocorrencias de `fsmonitor` executado em testes de regressao, download abortado em mismatch SHA-256 e `npm run check` limpo.
- **Rollback**: reverter o helper `cleanGitEnv` e restaurar leitura direta em `shell.ts`/`tools-manager.ts`.
