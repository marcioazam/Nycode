# Inventário `dsh`: `apps-plugin-market-generator`

Total: **15** arquivos (2538 linhas; `codigo`: 9, `teste`: 6, `gerado`: 0; `sem equivalente`: 15).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `apps/plugin-market-generator/src/bin.ts` | codigo | `sem equivalente` | [4L] Entrypoint CLI mínimo que executa main (cli.ts L1-4) e define process.exitCode. |
| `apps/plugin-market-generator/src/cli.ts` | codigo | `sem equivalente` | [116L] Parser Commander e runner CLI main/run (L64-116) que gera o índice, grava ícones removendo obsoletos e retorna exit status 0/1/2. |
| `apps/plugin-market-generator/src/fetchers.ts` | codigo | `sem equivalente` | [264L] Lê packuments/tarballs npm verificando SRI e limites de bytes (npmTarball L103-124) e lê árvores/blobs Git em bare repo sem hooks/checkout (withGitObjects L215-264). |
| `apps/plugin-market-generator/src/files.ts` | codigo | `sem equivalente` | [129L] Fornece escrita atômica writeIfChanged (L12-20), readJsonFile (L27-35) e árvore virtual segura PackageFiles (L50-129) com limite de 1 MiB. |
| `apps/plugin-market-generator/src/generate.ts` | codigo | `sem equivalente` | [377L] Orquestra geração concorrente do índice format-1 em generate (L334-377) com Cache validado por schema (L100-140) e resolução npm/Git (readNpm L171-195, readGit L215-296). |
| `apps/plugin-market-generator/src/metadata.ts` | codigo | `sem equivalente` | [234L] Extrai título, descrição localizada via exports, autor sanitizado, URLs seguras e ícones inline ou em arquivo via readDisplayMetadata (L205-234). |
| `apps/plugin-market-generator/src/metrics.ts` | codigo | `sem equivalente` | [74L] Coleta métricas opcionais github\_stars e npm\_weekly\_downloads com deduplicação em voo e redação de falhas autenticadas via metricReader (L20-74). |
| `apps/plugin-market-generator/src/packages.ts` | codigo | `sem equivalente` | [207L] Detecta pacotes dsh.bundle via root/workspaces/varredura em findBundlePackages (L197-207) e calcula conjunção SemVer de compatibilidade em dshRange (L93-115). |
| `apps/plugin-market-generator/src/sources.ts` | codigo | `sem equivalente` | [48L] Analisa, normaliza URLs Git https e deduplica fontes de entrada via parseSources (L23-48) usando validação de parseMarketIndex. |
| `apps/plugin-market-generator/tests/cli.spec.ts` | teste | `sem equivalente` | [75L] Testa parsing CLI, GITHUB\_TOKEN e códigos de saída do gerador. |
| `apps/plugin-market-generator/tests/discovery.spec.ts` | teste | `sem equivalente` | [306L] Testa descoberta de bundles, ranges dsh, workspaces e metadados. |
| `apps/plugin-market-generator/tests/generate.spec.ts` | teste | `sem equivalente` | [321L] Testa geração de índice npm, cache, integridade e métricas. |
| `apps/plugin-market-generator/tests/git.spec.ts` | teste | `sem equivalente` | [198L] Testa leitura bare de objetos Git sem hooks nem checkout. |
| `apps/plugin-market-generator/tests/metrics.spec.ts` | teste | `sem equivalente` | [140L] Testa deduplicação, validação e omissão segura de métricas GitHub/npm. |
| `apps/plugin-market-generator/tests/support.ts` | teste | `sem equivalente` | [45L] Helpers de diretórios temporários, env stubs e limpeza pós-teste. |
