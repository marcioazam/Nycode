# Inventário `dsh`: `packages-attachment`

Total: **28** arquivos (4811 linhas; `codigo`: 15, `teste`: 13, `gerado`: 0; `sem equivalente`: 15).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/attachment/attachment-local/src/compression-limiter.ts` | codigo | `sem equivalente` | [52L] Implementa CompressionLimiter (L15-52) com semáforo FIFO limitando compressões simultâneas em run (L29-51) e erro via compressionFailure (L8-12). |
| `packages/attachment/attachment-local/src/encoding.ts` | codigo | `packages/durable/src/images/index.ts` | [83L] Define IMAGE\_ENCODING\_QUALITIES \[85, 75, 60\] (L6), WEBP\_ENCODING\_EFFORT=0 (L8), encodingLadder (L33-38) e encodeFirstWithinLimit (L56-72). |
| `packages/attachment/attachment-local/src/file-store.ts` | codigo | `packages/chord/src/node/app/files.ts` | [183L] Sanitiza nomes Windows/UTF-8 em fileLeafName (L47-58) e persiste arquivos imutáveis com SHA-256 via saveFileVerbatim (L93-107), saveFileStreamVerbatim (L115-140) e readFileStreamVerbatim (L149-183). |
| `packages/attachment/attachment-local/src/image.ts` | codigo | `packages/durable/src/tools/image.ts` | [133L] Inspeciona cabeçalhos em probeImage (L92-100), decodifica raster EXIF-transposto em detectImage (L116-133) e valida alfa em encodedAlphaIsCompatible (L36-43). |
| `packages/attachment/attachment-local/src/index.ts` | codigo | `apps/p2/plugins/files/worker.ts` | [317L] Exporta LocalAttachmentStore (L161-316) com Schemastery Config (L162-176) e SharedRequest dedup com cancelamento por espera (L108-158). |
| `packages/attachment/attachment-local/src/normalization.ts` | codigo | `packages/coding-agent/src/utils/image-process.ts` | [137L] Normaliza para sRGB 8-bit com EXIF e strip de metadados em normalizeImage (L109-137), canPassThroughNormalization (L36-49) e verifyNormalizedImage (L52-71). |
| `packages/attachment/attachment-local/src/request-image.ts` | codigo | `packages/coding-agent/src/utils/image-resize-core.ts` | [253L] Gera e cacheia variantes em readRequestImageFile (L221-253) com tag request-image-v7 (L28), loop de redução (L138-157) e verifyRequestImage (L185-199). |
| `packages/attachment/attachment-local/src/sharp.ts` | codigo | `packages/coding-agent/src/utils/image-convert.ts` | [7L] Carrega sharp sob demanda via requireSharp (L7) usando createLazyRequire com import.meta.url. |
| `packages/attachment/attachment-local/src/store.ts` | codigo | `packages/chord/src/node/app/blobs.ts` | [457L] Persiste imagens por SHA-256 com cadeia fsync até raiz em ensureDurableHome (L132-183), stageImmutableObject O\_EXCL (L309-388) e readImageFile via probeImage (L431-457). |
| `packages/attachment/attachment-local/tests/encoding.spec.ts` | teste | `sem equivalente` | [96L] Testa escada preguiçosa encodeFirstWithinLimit e semáforo FIFO CompressionLimiter. |
| `packages/attachment/attachment-local/tests/file-store.spec.ts` | teste | `sem equivalente` | [279L] Testa fileLeafName, gravação verbatim/stream, hard-link e integridade SHA-256. |
| `packages/attachment/attachment-local/tests/image.spec.ts` | teste | `sem equivalente` | [91L] Testa detectImage e probeImage para EXIF, ICC e truncamento. |
| `packages/attachment/attachment-local/tests/index.spec.ts` | teste | `sem equivalente` | [208L] Testa LocalAttachmentStore, limites de Config, lote e CRUD. |
| `packages/attachment/attachment-local/tests/lazy-sharp-failure.spec.ts` | teste | `sem equivalente` | [40L] Testa propagação de erro do sharp fora de INVALID\_IMAGE. |
| `packages/attachment/attachment-local/tests/normalization-verification.spec.ts` | teste | `sem equivalente` | [38L] Testa normalizeImage rejeitando metadados divergentes após codificação. |
| `packages/attachment/attachment-local/tests/normalization.spec.ts` | teste | `sem equivalente` | [311L] Testa pass-through, GIF para WebP, PNG 16-bit e idempotência. |
| `packages/attachment/attachment-local/tests/request-image-verification.spec.ts` | teste | `sem equivalente` | [49L] Testa readImageRequest rejeitando variante codificada divergente via mock. |
| `packages/attachment/attachment-local/tests/request-image.spec.ts` | teste | `sem equivalente` | [552L] Testa cache em disco, redução progressiva e dedup SharedRequest. |
| `packages/attachment/attachment-local/tests/store.spec.ts` | teste | `sem equivalente` | [314L] Testa fsync em cadeia, permissões 0o400/0o700, EEXIST e readImageFile. |
| `packages/attachment/attachment/src/admission.ts` | codigo | `apps/p2/plugins/files/server.ts` | [74L] Valida base64 canônico em decodeCanonicalBase64 (L15-24) e delega admissão em admitEncodedImages (L49-54) e admitEncodedFile (L66-74). |
| `packages/attachment/attachment/src/brand.ts` | codigo | `sem equivalente` | [27L] Define tipos nominais AttachmentId (L6, L13-15) e ImageVariantId (L18, L25-27) com funções de brand. |
| `packages/attachment/attachment/src/error.ts` | codigo | `apps/p2/src/runtime/session-files.ts` | [86L] Declara códigos IMAGE\_ADMISSION\_ERROR\_CODES (L5-15) e ATTACHMENT\_ERROR\_CODES (L20-31), classe AttachmentError estendendo HarnessError (L46-60) e type guards (L67-86). |
| `packages/attachment/attachment/src/index.ts` | codigo | `apps/p2/plugins/files/contract.ts` | [293L] Define o serviço Cordis abstrato AttachmentStore (L77-291) com validateImageBatch (L101-109), saveImages bifásico (L116-123) e admitPromptContent (L135-157). |
| `packages/attachment/attachment/src/request-projection.ts` | codigo | `packages/coding-agent/src/utils/image-resize-core.ts` | [66L] Calcula dimensões proporcionais com teto de pixels em requestImageDimensions (L21-46) e por maior aresta em longEdgeDimensions (L57-66). |
| `packages/attachment/attachment/src/types.ts` | codigo | `apps/p2/plugins/files/contract.ts` | [171L] Define ImageMediaType (L8), ImageAttachmentRef (L11-32), FileAttachmentRef (L39-46), ImageAttachmentLimits (L74-82) e contratos PromptContentPart/RequestImageAttachment (L100-171). |
| `packages/attachment/attachment/tests/admission.spec.ts` | teste | `sem equivalente` | [194L] Testa base64 canônico e limites agregados em admitPromptContent. |
| `packages/attachment/attachment/tests/index.spec.ts` | teste | `sem equivalente` | [241L] Testa contrato bifásico AttachmentStore.saveImages, padrões e AttachmentError. |
| `packages/attachment/attachment/tests/request-projection.spec.ts` | teste | `sem equivalente` | [59L] Testa tetos de pixels, lados e arredondamento em requestImageDimensions. |
