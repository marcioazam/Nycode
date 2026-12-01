# Inventário `dsh`: `packages-context`

Total: **40** arquivos (15160 linhas; `codigo`: 24, `teste`: 16, `gerado`: 0; `sem equivalente`: 17).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/context/agent-instructions/src/config.ts` | codigo | `packages/coding-agent/src/extensions/_shared/project/context-files.ts` | [140L] Normaliza marcadores de raiz, candidatos e orçamento (`Config`L41-47,`workspaceBaselineIdentity`L71-84,`resolveConfig` L92-104). |
| `packages/context/agent-instructions/src/digest.ts` | codigo | `packages/coding-agent/src/core/resource-loader.ts` | [28L] Calcula SHA-1 exato e normalizado por whitespace (`instructionContentSha1`L14-16,`trimmedInstructionDigest` L26-28) para deduplicação. |
| `packages/context/agent-instructions/src/files.ts` | codigo | `packages/coding-agent/src/core/resource-loader.ts` | [602L] Descobre e lê instruções com limite de bytes e dedup por grupo (`findProjectRoot`L232,`dedupInstructionFilesByCandidateGroup`L430,`loadBaselineInstructionSet` L469). |
| `packages/context/agent-instructions/src/index.ts` | codigo | `packages/coding-agent/src/extensions/context-imports/index.ts` | [375L] Plugin que congela baseline em mensagem durável e reconcilia edições/toques (`apply`L86,`compose`L109,`agent/pre-step`L330,`tools/result` L358). |
| `packages/context/agent-instructions/src/render.ts` | codigo | `packages/coding-agent/src/core/system-prompt.ts` | [513L] Renderiza blocos `<system-reminder>`dentro de orçamento por cadeia via busca binária UTF-8 (`truncateUtf8`L84,`renderInstructionChanges`L280,`renderInstructionChains` L440). |
| `packages/context/agent-instructions/src/state.ts` | codigo | `packages/coding-agent/src/extensions/context-imports/index.ts` | [456L] Mantém cache de versão/SHA-1 por sessão e gera deltas `set`/`replace`/`remove`com rollback de grupo (`visibleInstructionChanges`L140,`reconcileInstructionContext` L251-456). |
| `packages/context/agent-instructions/tests/agent-instructions.e2e.ts` | teste | `packages/coding-agent/src/core/resource-loader.ts` | [126L] Testes E2E com modelo DeepSeek real verificando baseline, aninhamento e atualização. |
| `packages/context/agent-instructions/tests/agent-instructions.spec.ts` | teste | `packages/coding-agent/src/extensions/context-imports/index.ts` | [6596L] Testes de deduplicacao SHA-1, retry, inbox e rearm pos-compactacao |
| `packages/context/file-reference-local/src/index.ts` | codigo | `apps/p2/plugins/file-index/worker.ts` | [137L] LocalFileReferenceService (L37-123) registra secao de prompt se read existir e invalida indice em tool/result. |
| `packages/context/file-reference-local/src/search.ts` | codigo | `packages/tui/src/autocomplete.ts` | [387L] WorkspaceFileSearch (L84-255) faz BFS limitado sem symlinks, stale-while-revalidate e rankCandidates. |
| `packages/context/file-reference-local/tests/search.spec.ts` | teste | `packages/coding-agent/src/extensions/context-imports/` | [326L] Testes de BFS, ranking, anti-escape symlink e cache |
| `packages/context/file-reference-local/tests/service.spec.ts` | teste | `packages/coding-agent/src/extensions/context-imports/` | [215L] Testes do LocalFileReferenceService, prompt condicional e dispose |
| `packages/context/file-reference/src/grammar.ts` | codigo | `packages/tui/src/autocomplete.ts` | [45L] Parser activeAtToken (L16-25) e formatador formatFileMention (L35-45) para mencoes @path. |
| `packages/context/file-reference/src/index.ts` | codigo | `apps/p2/src/runtime/file-index.ts` | [44L] Define FILE\_REFERENCE\_PROMPT (L16) e classe abstrata Cordis FileReferenceService (L25-42). |
| `packages/context/file-reference/src/types.ts` | codigo | `apps/p2/src/runtime/file-index.ts` | [23L] Declara tipos ActiveAtToken (L8-15) e FileReferenceCandidate (L18-23) de mencoes. |
| `packages/context/file-reference/tests/service.spec.ts` | teste | `packages/coding-agent/src/extensions/context-imports/` | [21L] Teste unitario do contrato abstrato FileReferenceService |
| `packages/context/harness-dev-context/src/index.ts` | codigo | `packages/coding-agent/src/extensions/headless-lean/index.ts` | [173L] Plugin harness-dev-context (L23-173) move SOURCE\_ROOT/URL ao runtime context e preserva prompts legados. |
| `packages/context/harness-dev-context/tests/harness-dev-context.spec.ts` | teste | `packages/coding-agent/src/core/system-prompt.ts` | [286L] Testes de invariancia de system prompt e runtime context |
| `packages/context/session-reference/src/config.ts` | codigo | `apps/p2/plugins/history/tools.ts` | [43L] Define MAX\_REFERENCES (L4), Config (L11-20) e SessionReferenceError (L33-43) com codigos tipados. |
| `packages/context/session-reference/src/index.ts` | codigo | `apps/p2/plugins/history/tools.ts` | [507L] SessionReferenceResolver (L107-431) resolve mencoes em pre-step e lista candidatos via projecoes/TextSearchIndex. |
| `packages/context/session-reference/src/projection.ts` | codigo | `apps/p2/plugins/history/tools.ts` | [178L] projectSessionConversation (L40-66) filtra mensagens visiveis e retainReferencedSession (L76-148) poda com TextRetainer. |
| `packages/context/session-reference/src/serialization.ts` | codigo | `sem equivalente` | [12L] stringifyTagSafeJson (L8-12) escapa '&lt;' como '\u003c' contra fechamento prematuro de tags XML. |
| `packages/context/session-reference/src/spill.ts` | codigo | `packages/coding-agent/src/utils/output-files.ts` | [81L] prepareReferenceOmission (L23-50) e renderTranscript (L62-81) salvam transcricoes omitidas no SpillStore. |
| `packages/context/session-reference/src/types.ts` | codigo | `apps/p2/plugins/history/tools.ts` | [88L] Declara tipos SessionReferenceSource (L13-32), SessionReferenceCandidate (L49-66) e PreparedReferencedMessage (L75-80). |
| `packages/context/session-reference/src/uri.ts` | codigo | `sem equivalente` | [103L] Codifica URIs dsh-session em base64url (L16-41) e extrai mencoes Markdown (L48-87). |
| `packages/context/session-reference/tests/fixtures/source-session.ts` | teste | `sem equivalente` | [41L] Fixture de sessao com checkpoint, reasoning e referencia |
| `packages/context/session-reference/tests/loader-composition.spec.ts` | teste | `sem equivalente` | [149L] Teste de integracao Loader, SpillStore e ferramenta read |
| `packages/context/session-reference/tests/session-reference.spec.ts` | teste | `sem equivalente` | [1340L] Suite de URI, spill, budget e anti-injecao |
| `packages/context/time-context/src/index.ts` | codigo | `sem equivalente` | [244L] Plugin time-context (L33-244) injeta user/message temporal em agent/pre-step conforme refreshIntervalMs. |
| `packages/context/time-context/src/request-zone.ts` | codigo | `sem equivalente` | [95L] Deriva e renderiza fuso do browser (L29-95) em estados resolved, mixed ou missing. |
| `packages/context/time-context/src/timestamp.ts` | codigo | `sem equivalente` | [37L] createTimestampFormatter (L10-22) e formatTimestamp (L31-37) formatam data ISO local com zona IANA. |
| `packages/context/time-context/tests/fixtures/driver.ts` | teste | `sem equivalente` | [21L] Fixture driver CLI headless para teste de time-context |
| `packages/context/time-context/tests/fixtures/mock-llm.ts` | teste | `sem equivalente` | [22L] Fixture adaptador LLM mock para testes headless |
| `packages/context/time-context/tests/initialization.spec.ts` | teste | `sem equivalente` | [69L] Teste de concorrencia e cancelamento na primeira requisicao |
| `packages/context/time-context/tests/request-zone.spec.ts` | teste | `sem equivalente` | [111L] Testes de canonicalizacao e politicas de fuso horario |
| `packages/context/time-context/tests/time-context.e2e.ts` | teste | `sem equivalente` | [80L] Teste E2E de time-context em perfil headless e JSONL. |
| `packages/context/time-context/tests/time-context.spec.ts` | teste | `sem equivalente` | [675L] Testes unitários de fuso horário, throttling e projeção. |
| `packages/context/time-context/tsdown.config.ts` | codigo | `sem equivalente` | [15L] Configuração tsdown ESM Node es2024 exportada em default (L4-L15). |
| `packages/context/tmux-context/src/index.ts` | codigo | `sem equivalente` | [272L] Plugin tmuxContext verifica tty em queryTmuxLocation (L120-L168) e injeta estado no step 1 via apply (L220-L272). |
| `packages/context/tmux-context/tests/tmux-context.spec.ts` | teste | `sem equivalente` | [484L] Testes de injeção tmux-context, tty e throttling. |
