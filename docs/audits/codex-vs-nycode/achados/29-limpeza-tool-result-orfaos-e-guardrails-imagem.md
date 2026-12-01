# Achado 29 — Limpeza Simétrica de `toolResult` Órfãos e Guardrails de Modalidade/Pixel-Bomb em Imagens

- **Classificação**: **Classe B** (limpa mensagens enviadas na conversa, altera resultado de `read` quando o modelo não suporta imagem e adiciona opcionalmente parâmetro `detail` de `+21` tok `o200k_base` ao schema — exige eval pareada).
- **Prioridade no backlog**: #12 (Classe B — **P1**).

## 1. Como o Codex faz

- **Remoção simétrica de `FunctionCallOutput` órfãos**: além de sintetizar saídas ausentes em `ensure_call_outputs_present` (`codex-rs/core/src/context_manager/normalize.rs:21-130`), o Codex também remove `outputs` cujas chamadas (`FunctionCall` / `CustomToolCall`) desapareceram do histórico (`normalize.rs`), impedindo rejeição HTTP 400 na API.
- **Checagem antecipada de modalidade de imagem**: `ViewImageHandler::handle_call` (`codex-rs/core/src/tools/handlers/view_image.rs:103-113`) verifica `input_modalities.contains(&InputModality::Image)` **antes** de abrir o arquivo ou decodificar bytes:

```rust
// codex-rs/core/src/tools/handlers/view_image.rs:103-113
        if !invocation.step_context.settings.model_info.input_modalities.contains(&InputModality::Image) {
            return Err(FunctionCallError::RespondToModel(
                VIEW_IMAGE_UNSUPPORTED_MESSAGE.to_string(),
            ));
        }
```

- **Teto pré-alocação de pixels + strip de EXIF/ICC**: `sanitize()` (`codex-rs/utils/image/src/sanitizer.rs:23-95`) verifica `MAX_SANITIZED_IMAGE_BYTES`, lê cabeçalho via `decoder.dimensions()`, bloqueia `pixels > MAX_DECODED_PIXELS` (`10_240_000`) **antes** de decodificar, e re-codifica via PNG/JPEG removendo todo EXIF e normalizando perfis ICC para sRGB. Da mesma forma, imagens inválidas/gigantes de ferramentas recebem placeholder textual em `image_preparation.rs`.

## 2. Como o `nycode` faz

1. **Assimetria em `transformMessages`**: o segundo passo em `packages/ai/src/api/transform-messages.ts:179-256` sintetiza `toolResult` faltantes via `closePendingToolCalls` (`L188-207`) e descarta turnos `assistant` com `stopReason === "error" || "aborted"` (`L222-224`), mas em `L234-236` aceita cegamente todo `msg.role === "toolResult"` sem checar se o `toolCallId` pertence ao bloco `pendingToolCalls` corrente — se um turno abortado ou edição de histórico removeu a chamada, o `toolResult` órfão causa erro HTTP 400.
2. **`read.ts` lê e redimensiona antes de checar modalidade**: em `packages/coding-agent/src/core/tools/read.ts:276-295`, `ops.readFile` e `processImage()` executam antes de `if (ctx?.model && !ctx.model.input.includes("image"))` (`L292`), e mesmo quando o modelo não aceita imagens o retorno inclui o payload base64 `{ type: "image", data, mimeType }`.
3. **Sem pré-checagem de dimensões contra compression bomb nem strip de EXIF**: `resizeImageInProcess` (`packages/coding-agent/src/utils/image-resize-core.ts:69-103`) entrega `inputBytes` direto a `photon.PhotonImage.new_from_byteslice` antes de ler `get_width()`/`get_height()`, e quando está dentro dos limites (`L93-102`) devolve os bytes originais mantendo EXIF/GPS intactos. Adicionalmente, `normalizeToolResultImages` (`utils/tool-result-images.ts:46-52`) devolve imagem bruta quando `processImage` falha.

## 3. Diferença Concreta

O `nycode` trata apenas metade dos casos de dessincronização `toolCall`/`toolResult` e confia em decodificação WASM prévia para inspecionar tamanho de imagem e detectar suporte do modelo apenas no final.

## 4. Benefício e Custo

- **Benefício**: elimina erros HTTP 400 após aborts/edits de contexto com `toolResult` órfão; evita desperdício de disco/WASM e payloads base64 em modelos texto-puro; protege o worker WASM/processo principal contra bombas de descompressão PNG/WebP e impede vazamento de coordenadas EXIF em screenshots.
- **Custo em tokens**: `+0` tok na limpeza de órfãos e sanitização; **`+21` tok (`o200k_base`)** no schema de `read` **somente se** o parâmetro opcional `detail: "high" | "original"` for exposto (opcional e independente da correção de segurança); economiza centenas de tokens em modelos texto-puro ao não emitir bloco `{ type: "image" }` na resposta.
- **Custo em latência**: reduz CPU ao barrar modelo sem visão e pixel bombs antes da decodificação WASM.
- **Custo de manutenção**: baixo (~65 linhas).

## 5. Riscos e Licença

- **Riscos**: verificar caso onde `session` guarda `toolResult` em um replay multi-provedor com troca de modelo (não afetado por `pendingToolCalls` locais quando há `assistant` válido precedendo). Sem `detail`, o ganho de segurança/400 tem delta zero de schema.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); parser mínimo de header IHDR/SOFn/VP8 e filtro no `transformMessages` escritos em TS puro.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/ai/src/api/transform-messages.ts`: só emitir `msg` quando `msg.role === "toolResult"` corresponder a `pendingToolCalls` ativo (ou emitir aviso em log interno e descartar órfão).
  - `packages/coding-agent/src/core/tools/read.ts`: mover checagem de suporte a `"image"` para antes de `readFile`/`processImage` (ou omitir bloco base64 caso `model.input` não contenha `"image"`).
  - `packages/coding-agent/src/utils/image-resize-core.ts` e `utils/tool-result-images.ts`: validar dimensões no cabeçalho (`MAX_DECODED_PIXELS`) antes de chamar Photon WASM; re-codificar mesmo abaixo de `4.5 MB` quando houver metadados EXIF; separar falha por ausência do Photon de erro real de limite em `normalizeToolResultImages`.
- **Testes unitários**:
  - `transformMessages` removendo `toolResult` órfão após turno `"aborted"` mantendo pares válidos intactos.
  - Teste com PNG IHDR `30000x30000` (decompression bomb) rejeitado sem acionar Photon WASM, e `read` em modelo texto-puro não lendo binário nem emitindo bloco `image`.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar candidato vs baseline `main` conforme `docs/bench/RUNBOOK.md`.
  - **Suites**: `packages/evals` (suites de tools `read` + replay com abort) e `bench` S2 (`terminal-bench@2.0`), além de teste específico caso se opte por expor `detail: "original"` em visão densa.
  - **Critério de aprovação**: `MARGIN = -0.10`, custo/turnos `<= 1.10`, zero regressões 400 em replays truncados/abortados.
- **Critério de aceite**: testes + `npm run check` + eval pareada aprovada.
- **Rollback**: isolar flag em `transformMessages` / `read.ts` e remover parâmetro opcional `detail` se usado.
