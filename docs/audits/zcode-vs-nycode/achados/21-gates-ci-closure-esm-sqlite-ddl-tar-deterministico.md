# Achado 21: Gates Estaticos de CI (Closure ESM de `dist/`, AST Nucleo Puro, DDL SQLite, Tar/Mach-O/PE e Pre-Push)

- **Classe**: **A** (0 tokens; executa exclusivamente em testes estaticos/CI e scripts de build)
- **Prioridade**: **P2 (Media dentro da Classe A)**

## Problema

Os linters estaticos do `nycode` (`scripts/check-entry-graphs.mjs`, `packages/durable/test/sqlite-migrations.test.ts`, `scripts/build-binaries.sh`, `scripts/ci/local.sh`) possuem quatro pontos cegos estruturais onde regressoes entram em silencio:

1. `check-entry-graphs.mjs` faz analise lexica sobre `src/`, podendo contar `import type` como dependencia de runtime e sem validar a closure ESM real do codigo compilado em `dist/` (onde algum re-export acidental pode puxar `node:fs` ou pacotes pesados para bundles browser-safe);
2. Nao ha gate AST dedicado impedindo `await import()` inline ou acesso a globais nao deterministicos (`process`, `Date`, `Math.random`, `fetch`) dentro de nucleos supostamente puros (ex.: motor de replay deterministico);
3. Migracoes SQLite em `packages/durable/src/storage/sqlite/migrations.ts` e `packages/chord/` nao possuem snapshot `.sql` versionado nem verificacao aditiva automatica contra `git show ${base}:${path}` para impedir edicao retroativa de `CREATE TABLE` ja enviado;
4. `scripts/build-binaries.sh:173-194` empacota releases com `tar -czf` / `zip -r` sem normalizar `mtime`/ownership, e sem validar cabecalhos Mach-O (`darwin`) / PE (`win32`) dos binarios gerados; e nao existe hook/check de pre-push garantindo que o worktree esteja 100% limpo e alinhado ao `HEAD` antes de publicar status/artefatos.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/dynamic-workflow/tests/projections-barrel.test.ts:1-80`, `scripts/architecture/session-control-boundary.mjs:6-65`, `scripts/check-sqlite-schema.ts:18-73`, `scripts/deterministic-tar-archive.mjs:6-95`, `scripts/native-binary-archs.mjs:4-66` e `scripts/check-push-worktree.mjs:8-29` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `projections-barrel.test.ts:31-80`: percorre em BFS as importacoes ESM reais emitidas em `dist/projections.js` (ja livres de `import type`) garantindo zero especificadores nus proibidos, incluindo **teste negativo de controle** (`index.js` precisa atingir `typescript` para provar que o algoritmo funciona).
  2. `session-control-boundary.mjs:7-65`: usa `ts.createSourceFile` para bloquear `await import()`, `require`, `eval`, `Function`, `Date`, `process`, `fetch` e `Math.random` no núcleo puro.
  3. `check-sqlite-schema.ts:24-67`: executa migracoes reais em `DatabaseSync` temporario, extrai o DDL (`dumpSqliteSchema`), compara contra `git show ${base}:${path}` com `assertAdditiveSchema` (impedindo bypass por edicao da baseline local) e falha se divergir do `.sql` commitado.
  4. `deterministic-tar-archive.mjs` + `native-binary-archs.mjs`: normalizam timestamps `mtime=0`, UID/GID `0`, ordem ordenada de arquivos e inspecionam magic numbers Mach-O (thin/fat big/little endian) e PE (`0x3c` / `Machine`) para confirmar `x64`/`arm64`.
  5. `check-push-worktree.mjs:8-28`: falha o push se `git status --porcelain=v1 -z --untracked-files=all` nao estiver vazio ou se algum ref nao-zero diferir de `HEAD`.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/dynamic-workflow/tests/projections-barrel.test.ts:63-65
expect(bare.has("typescript")).toBe(false);
// 反向校验：走同一套遍历，根导出必然到达 typescript——否则说明遍历本身失效。
expect(walk(join(distDir, "index.js")).bare.has("typescript")).toBe(true);
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- **Arquivos e linhas**: `scripts/check-entry-graphs.mjs`, `scripts/biome/model-type-comparison.grit:1-16`, `packages/durable/src/storage/sqlite/migrations.ts:11-90`, `scripts/build-binaries.sh:170-195` e `scripts/ci/local.sh:41-52`.
- `check-ts-relative-imports.mjs` ja usa AST TypeScript para extensoes `.ts` e o Biome aplica plugins GritQL rapidos em `npm run check` (`scripts/biome/model-type-comparison.grit:4-15`), mas `check-entry-graphs.mjs` opera por regex em `src/` e nao ha plugin GritQL/AST barrando `await import()` inline ou globais impuros.
- `migrations.ts` possui testes unitarios locais em `packages/durable/test/sqlite-migrations.test.ts`, mas sem baseline DDL comparada ao `base` do git nem verificador aditivo automatico.
- `build-binaries.sh` cria `.tar.gz` e `.zip` diretamente do sistema de arquivos e valida ELF apenas no `linux-arm64` (`native-platform.test.ts`), sem validacao Mach-O/PE ou timestamps reprodutiveis.

## Diferenca concreta

- **Necessario**:
  1. Adicionar teste estatico pós-build estilo `projections-barrel.test.ts` para subpaths leves (ex.: `@nycode/schema`, `@nycode/codemode` APIs publicas browser-safe, `packages/ai/src/utils`) verificando `dist/*.js`.
  2. Adicionar checagem AST estilo `session-control-boundary.mjs` nas fronteiras puras do `nycode` (onde `AGENTS.md` ja proibe inline `await import()`, agora automatizado em AST).
  3. Versionar baseline `.sql` + script `check-sqlite-schema` (estilo `scripts/check-sqlite-schema.ts`) para `packages/durable` e `packages/chord` no `run-static.sh`.
  4. Reproduzir normalizacao tar (`--mtime=@0 --numeric-owner --sort=name` ou equivalente Node) + validacao de cabecalhos Mach-O/PE em `scripts/build-binaries.sh`.

## Beneficio esperado

- Fecha vazamentos acidentais de bundle/ESM em tempo de CI antes de quebrar consumidores externos ou builds browser/Bun.
- Garante compatibilidade retroativa em bancos SQLite de usuarios existentes sem risco de `CREATE TABLE` editado retroativamente.

## Custo

- **Tokens/turno**: **0** (`o200k_base`).
- **Latencia de sessao**: **0 ms** (roda somente em build/CI).
- **Manutencao**: baixa-media (~120–200 linhas em `scripts/ci/` e testes Vitest de pacote).

## Riscos e armadilhas

- Testes que leem `dist/` devem depender explicitamente de `npm run build` (como o `AGENTS.md` ja distingue entre `npm run check` e `npm run build`), sendo portanto executados na etapa pós-build/release, nao no `run-static` pre-build.
- Em `check-sqlite-schema`, garantir `--baseline-update` explicito apenas para evolucoes aditivas de nova versao.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Scripts proprios adaptados as convencoes `scripts/ci/` do `nycode`.

## Proposta de desenho no nycode

- `scripts/check-ts-relative-imports.mjs` (ou novo script `scripts/ci/lint/no-inline-imports.mjs`): usar a AST ja parsed do TypeScript para barrar `ImportTypeNode` inline e `CallExpression(ImportKeyword)`.
- `scripts/ci/check-sqlite-schema.mjs` + baselines `.sql` para `@nycode/durable` e `@nycode/chord`.
- `packages/*/test/`: teste de closure ESM em `dist/` ativado junto ao pipeline de build/release e flags deterministicas de empacotamento em `scripts/build-binaries.sh`.

## Testes previstos

- Teste negativo com `ImportKeyword` inline / coluna removida da migracao SQLite / Mach-O truncado garantindo exit code 1 em cada gate.

## Plano de eval

- **Classe A — verificacao deterministica offline**: puramente scripts de CI e testes deterministicos de build/AST.

## Criterios de aceite e rollback

- **Aceite**: todos os novos gates integrados passando em `scripts/ci/` sem falsos positivos no estado atual do `main`.
- **Rollback**: remover o respectivo passo em `scripts/ci/` ou teste de pacote.
