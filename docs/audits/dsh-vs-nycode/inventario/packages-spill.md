# Inventário `dsh`: `packages-spill`

Total: **17** arquivos (3204 linhas; `codigo`: 9, `teste`: 8, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/spill/spill-local/src/cleanup.ts` | codigo | `packages/coding-agent/resources/bin/doctor/prune-sessions` | [431L] Implementa varredura TTL segura contra symlinks com isTrustedDirectory (L47-55), hasProtectedAncestors (L72-96), sweepSessionDir (L225-261) e sweepSpillRoots (L274-362). |
| `packages/spill/spill-local/src/index.ts` | codigo | `packages/coding-agent/src/utils/output-files.ts` | [165L] Expoe LocalSpillStore (L66-163) com cleanupPeriodDays padrao de 30 dias, limpeza na inicializacao e saveText. |
| `packages/spill/spill-local/src/store.ts` | codigo | `packages/coding-agent/src/utils/output-files.ts` | [131L] Cria raiz privada (privateRoot L36-39), codifica segmentos com encodeSegment (L55-68) e grava arquivos 0600 exclusivos em saveTextFile (L108-131). |
| `packages/spill/spill-local/tests/loader-composition.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [78L] Testa composicao do LocalSpillStore via Loader do Cordis. |
| `packages/spill/spill-local/tests/spill-local.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [585L] Testa gravacao local, diretorio privado e limpeza por TTL. |
| `packages/spill/spill-policy/src/index.ts` | codigo | `packages/coding-agent/src/extensions/codemode/execute.ts` | [157L] Registra hooks tools/post-execute (L134-151) e tools/ptc-dispatch-log (L153-156) em apply (L49-156) usando estimativa de tokens e precificacao de imagens. |
| `packages/spill/spill-policy/src/notice.ts` | codigo | `packages/coding-agent/src/extensions/codemode/execute.ts` | [59L] Formata e detecta avisos inline de truncamento e spill com formatSpillNotice (L21-24) e hasSpillNotice (L45-59). |
| `packages/spill/spill-policy/src/retention.ts` | codigo | `packages/mcp/src/output-limit.ts` | [104L] Implementa retencao 50/50 cabeca/cauda em retainContent (L48-104) com ajuste binario fitText (L27-37) e corte seguro textSlice (L16-24). |
| `packages/spill/spill-policy/src/types.ts` | codigo | `packages/coding-agent/src/core/tools/truncate.ts` | [26L] Define SpillPolicyExec (L16-26) com acesso ao id da sessao do agente para aplicar limites de retencao. |
| `packages/spill/spill-policy/tests/multimodal-recovery.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [249L] Testa recuperacao de imagens omitidas via arquivo de spill. |
| `packages/spill/spill-policy/tests/multimodal.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [242L] Testa retencao, precificacao e omissao de imagens sob limite. |
| `packages/spill/spill-policy/tests/notice.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [56L] Testa formatacao e deteccao de avisos de spill. |
| `packages/spill/spill-policy/tests/retention.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [71L] Testa divisao cabeca/cauda, pares surrogates e imagens indivisiveis. |
| `packages/spill/spill-policy/tests/spill-policy.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [651L] Testa hooks post-execute, ptc-dispatch-log e fallback inline de spill. |
| `packages/spill/spill/src/index.ts` | codigo | `packages/coding-agent/src/utils/output-files.ts` | [58L] Define servico Cordis abstrato SpillStore (L45-56) com saveText e reexporta tipos de spill (L20-21, L58). |
| `packages/spill/spill/src/types.ts` | codigo | `packages/mcp/src/output-limit.ts` | [80L] Declara contratos SpillLocator (L18-28), SpillOwner (L37-39), SpillSource (L46-60), SaveTextSpill (L63-73) e SpillRef (L76-80). |
| `packages/spill/spill/tests/service.spec.ts` | teste | `packages/coding-agent/src/core/tools/truncate.ts` | [61L] Testa registro unico e descarte do servico ctx.spillStore. |
