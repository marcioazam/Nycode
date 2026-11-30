# Inventário `dsh`: `packages-document`

Total: **26** arquivos (5314 linhas; `codigo`: 12, `teste`: 14, `gerado`: 0; `sem equivalente`: 26).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/document/office-kit/src/errors.ts` | codigo | `sem equivalente` | [19L] Define OfficeKitError para falhas tipadas de conversão e renderização em L9-19. |
| `packages/document/office-kit/src/identity.ts` | codigo | `sem equivalente` | [31L] Define chaves OfficeSourceKey, OfficeKitGeneration e OfficeKitKey para cache por geração em L5-31. |
| `packages/document/office-kit/src/index.ts` | codigo | `sem equivalente` | [484L] Implementa serviço remoto OfficeKit com convert, renderImages, convertTo, recalculate, runOperation e renderPng em L38-482. |
| `packages/document/office-kit/src/locate.ts` | codigo | `sem equivalente` | [93L] Resolve pacote office-kit e binários nativos considerando ASAR via resolveKitModule e unpackedPath em L38-93. |
| `packages/document/office-kit/src/output.ts` | codigo | `sem equivalente` | [69L] Lê artefatos PDF e PNG com O\_NOFOLLOW evitando symlinks via readOutput em L17-69. |
| `packages/document/office-kit/src/outputs.ts` | codigo | `sem equivalente` | [218L] Gerencia cache persistente OutputStore com limite de 512 MiB e expiração em L39-218. |
| `packages/document/office-kit/src/queue.ts` | codigo | `sem equivalente` | [317L] Agenda operações OfficeOperation com prioridade e cache em ConversionQueue de L12-317. |
| `packages/document/office-kit/src/types.ts` | codigo | `sem equivalente` | [168L] Declara tipos de requisição, respostas binárias RenderedDocumentBytes e mapa RemoteErrorDetailsMap em L9-168. |
| `packages/document/office-kit/tests/anchors.spec.ts` | teste | `sem equivalente` | [34L] Fixture de âncoras para testes de renderização. |
| `packages/document/office-kit/tests/default-outputs.ts` | teste | `sem equivalente` | [23L] Helper de configuração padrão de saída para testes. |
| `packages/document/office-kit/tests/engine-package.spec.ts` | teste | `sem equivalente` | [134L] Testa resolução de pacotes nativos do engine. |
| `packages/document/office-kit/tests/engine-resolver.spec.ts` | teste | `sem equivalente` | [23L] Testa createEnginePackageResolver e fallback unpacked. |
| `packages/document/office-kit/tests/kit-lookup.spec.ts` | teste | `sem equivalente` | [38L] Testa resolveKitModule em módulos empacotados. |
| `packages/document/office-kit/tests/operations.spec.ts` | teste | `sem equivalente` | [277L] Testa fila ConversionQueue, OutputStore e operações remotas. |
| `packages/document/office-kit/tests/output.spec.ts` | teste | `sem equivalente` | [75L] Testes de bounds e fstat para readPdf. |
| `packages/document/office-kit/tests/outputs.spec.ts` | teste | `sem equivalente` | [299L] Testes de OutputStore: orçamento, TTL, symlinks e EBUSY. |
| `packages/document/office-kit/tests/provider.spec.ts` | teste | `sem equivalente` | [368L] Testes de ciclo, limites e cancelamento do OfficeKit. |
| `packages/document/office-kit/tests/queue.spec.ts` | teste | `sem equivalente` | [564L] Testes de ConversionQueue: deduplicação SHA-256 e preempção. |
| `packages/document/office-kit/tests/remote.spec.ts` | teste | `sem equivalente` | [236L] Testes de autorização e TOCTOU no render remoto. |
| `packages/document/tool-office/src/content.ts` | codigo | `sem equivalente` | [102L] Define tipos OfficeRenderValue/OfficeFileValue e projeta blocos para o modelo em renderImagesContent (L75-90) e renderFileContent (L97-102). |
| `packages/document/tool-office/src/error.ts` | codigo | `sem equivalente` | [75L] Define códigos OFFICE\_TOOL\_ERROR\_CODES (L27-41), mapa OFFICE\_KIT\_FAILURE\_CODES (L47-59) e a classe OfficeToolError (L62-75). |
| `packages/document/tool-office/src/formats.ts` | codigo | `sem equivalente` | [145L] Valida extensões, chaves extras e argumentos em checkParameterNames (L68-76), inputFamily (L96-108), checkRenderArguments (L116-130) e checkConversionArguments (L138-145). |
| `packages/document/tool-office/src/index.ts` | codigo | `sem equivalente` | [439L] Registra office\_render, office\_convert e office\_recalculate em apply (L148-225) com ativação por skill, leitura em authorizeContent (L268-271) e despacho ao officeKit. |
| `packages/document/tool-office/tests/activation.spec.ts` | teste | `sem equivalente` | [259L] Testes de ativação por skill e header. |
| `packages/document/tool-office/tests/fixtures/fake-kit.ts` | teste | `sem equivalente` | [24L] Fixture FakeConverter gravando PDF fixo em disco. |
| `packages/document/tool-office/tests/tool-office.spec.ts` | teste | `sem equivalente` | [800L] Testes de integração de render, convert, recalculate e PTC. |
