# Inventário `dsh`: `packages-preset`

Total: **27** arquivos (2683 linhas; `codigo`: 12, `teste`: 15, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/preset/agent-preset-registry/src/composition-inventory.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [205L] Extrai modulos via activeCompositionModules (L72-85) e linhas via definitionComposition/mountedCompositionRows (L174-205). |
| `packages/preset/agent-preset-registry/src/definition.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [39L] Define PresetDefinition (L5-11) e validador recursivo entryListProblem (L18-39). |
| `packages/preset/agent-preset-registry/src/display.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [50L] Resolve copy localizada de presets via isBuiltInPreset/presetDisplayText (L30-50). |
| `packages/preset/agent-preset-registry/src/index.ts` | codigo | `packages/coding-agent/src/core/extensions/loader.ts` | [414L] Servico Typert AgentPresetRegistry (L54-414) gerencia revisoes isoladas e select(). |
| `packages/preset/agent-preset-registry/src/mount.ts` | codigo | `packages/coding-agent/src/core/extensions/loader.ts` | [216L] mountPreset (L204-216) monta PresetTree em memoria e audita auditRows/leakedServices (L69-158). |
| `packages/preset/agent-preset-registry/src/preset.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [18L] Define interfaces AgentPreset (L4-10) e Config de selecao padrao (L13-18). |
| `packages/preset/agent-preset-registry/src/session.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [46L] Define evento agent-preset/selected (L30) e agentPresetProjectionDefinition (L37-46). |
| `packages/preset/agent-preset-registry/src/types.ts` | codigo | `packages/coding-agent/src/core/extensions/` | [94L] Declara tipos client-safe de roster, YAML e erros Typert (L5-94). |
| `packages/preset/agent-preset-registry/tests/composition-inventory.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [27L] Testa avaliacao condicional e heranca em definitionComposition. |
| `packages/preset/agent-preset-registry/tests/display.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [31L] Testa copy localizada de presets embutidos e metadados autorais. |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/contribute.js` | teste | `packages/coding-agent/src/core/extensions/` | [20L] Fixture de plugin Cordis registrando tool e secao de prompt. |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/global-service.js` | teste | `packages/coding-agent/src/core/extensions/` | [5L] Fixture de plugin publicando servico no realm raiz. |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/late-service.js` | teste | `packages/coding-agent/src/core/extensions/` | [6L] Fixture de plugin publicando servico tardiamente apos apply(). |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/needs-missing.js` | teste | `packages/coding-agent/src/core/extensions/` | [5L] Fixture de plugin aguardando servico ausente para testar auditoria. |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/self-dispose.js` | teste | `packages/coding-agent/src/core/extensions/` | [9L] Fixture de plugin que se autodispose apos ativar. |
| `packages/preset/agent-preset-registry/tests/fixtures/plugins/throws.js` | teste | `packages/coding-agent/src/core/extensions/` | [6L] Fixture de plugin cuja ativacao lanca erro configurado. |
| `packages/preset/agent-preset-registry/tests/harness.ts` | teste | `packages/coding-agent/src/core/extensions/` | [55L] Harness de teste montando Loader, Session, Tools e AgentPresets. |
| `packages/preset/agent-preset-registry/tests/mount.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [154L] Testa mountPreset, auditRows, incompatibilidades de perfil e erros agregados. |
| `packages/preset/agent-preset-registry/tests/registry.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [414L] Testa ciclo de revisoes, composeFrom, select(), isolamento e validacao YAML. |
| `packages/preset/agent-preset-registry/tests/session.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [46L] Testa inicializacao e fold da projecao agentPresetProjectionDefinition. |
| `packages/preset/agent-preset-registry/tests/tool-executors.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [150L] Testa retencao de executores native e ptc por revisao de preset. |
| `packages/preset/agent-preset/skills/dsh-doc/templates/decoration/client.js` | codigo | `packages/coding-agent/src/core/extensions/` | [22L] Template React client-side de slot de decoracao na UI Web. |
| `packages/preset/agent-preset/skills/dsh-doc/templates/decoration/index.js` | codigo | `packages/coding-agent/src/core/extensions/` | [2L] Stub apply() (L2) do host para template de decoracao. |
| `packages/preset/agent-preset/src/index.ts` | codigo | `packages/coding-agent/examples/extensions/preset.ts` | [30L] Plugin Cordis EntryGroup AgentPreset (L12-30) registra PresetDefinition em agentPresets. |
| `packages/preset/agent-preset/tests/skills.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [271L] Valida skill dsh-doc, templates, SVGs, metadados e scripts de busca. |
| `packages/preset/persona/src/index.ts` | codigo | `packages/coding-agent/src/core/system-prompt.ts` | [67L] Plugin Cordis persona apply (L54-67) sobrescreve prefix, suffix, complete e suppressRuntimeContext. |
| `packages/preset/persona/tests/persona.spec.ts` | teste | `packages/coding-agent/src/core/extensions/` | [281L] Testa sobrescrita escopada de prefix/suffix, complete, interpolacao e suppressRuntimeContext. |
