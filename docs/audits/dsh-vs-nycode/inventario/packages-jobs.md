# Inventário `dsh`: `packages-jobs`

Total: **23** arquivos (6921 linhas; `codigo`: 12, `teste`: 11, `gerado`: 0; `sem equivalente`: 0).

| Arquivo `dsh` | Categoria | Equivalente `nycode` | Nota (L + papel verificado) |
|---|---|---|---|
| `packages/jobs/jobs-local/src/events.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [102L] `JobLayer`(L25-L34) e`JobEventHub`(L43-L102) roteiam`JobEvent`por dono ou camadas`ScopedLayers` com contenção de exceções. |
| `packages/jobs/jobs-local/src/index.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [734L] Implementa LocalJobRegistry (L140-732) em memória com cota por dono, anel limitado, cursor de leitura, isolamento de sessão e descarte por efeito Cordis. |
| `packages/jobs/jobs-local/src/pump.ts` | codigo | `packages/coding-agent/src/extensions/run/shell.ts` | [106L] Define startPump (L53-106) para drenar JobOutputSource em intervalo fixo com dreno final pós-liquidação, marcação de lacunas e registro de spillPaths. |
| `packages/jobs/jobs-local/src/ring.ts` | codigo | `packages/coding-agent/src/core/tools/output-accumulator.ts` | [113L] Implementa OutputRing (L38-113) e utf8Tail (L27-35) mantendo offsets absolutos, remoção pelo início e corte seguro em limites UTF-8. |
| `packages/jobs/jobs-local/tests/events.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [148L] Testes unitários de JobEventHub: escopo, filtro e contenção. |
| `packages/jobs/jobs-local/tests/jobs.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [1692L] Suíte de LocalJobRegistry: limites, isolamento, espera, anel e sessão. |
| `packages/jobs/jobs-local/tests/loader-composition.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [66L] Teste de composição de LocalJobRegistry via Cordis Loader. |
| `packages/jobs/jobs-local/tests/pump.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [156L] Testes unitários de startPump: offsets, lacunas, spill e timers. |
| `packages/jobs/jobs-local/tests/ring.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [65L] Testes unitários de OutputRing: bytes UTF-8, despejo e trim. |
| `packages/jobs/jobs/src/archive-admission.ts` | codigo | `packages/coding-agent/src/extensions/processos/` | [48L] `installJobArchiveAdmission`(L24-L42) responde`workspace/session-activity`e encerra jobs vivos da sessão em`workspace/session-stop`. |
| `packages/jobs/jobs/src/brand.ts` | codigo | `packages/coding-agent/src/extensions/processos/` | [18L] Define tipo nominal `JobId`(L9) e construtor`JobId` (L16-L18). |
| `packages/jobs/jobs/src/error.ts` | codigo | `packages/coding-agent/src/extensions/processos/` | [41L] Define enumeração `JOB_ERROR_CODES`(L15-L22) e exceção`JobError`(L28-L41) sobre`HarnessError`. |
| `packages/jobs/jobs/src/index.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [199L] Classe abstrata `JobRegistry`(L89-L197) define contrato Cordis`ctx.jobs` com cursor do modelo, offsets absolutos, espera e remoção. |
| `packages/jobs/jobs/src/types.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [315L] Declara `JobSpec`(L185-L219),`JobHandle`(L145-L161),`JobHooks`(L164-L177),`JobOutputSource`(L114-L123) e eventos`job/registered`/`job/settled` (L53-L66). |
| `packages/jobs/jobs/src/view.ts` | codigo | `packages/coding-agent/src/extensions/run/registry.ts` | [101L] Define projeção client-safe `JobView`(L65-L101),`JobChunk`(L48-L58),`JobStatus` (L20) e merge de atividade no Workspace (L22-L27). |
| `packages/jobs/jobs/tests/archive-admission.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [146L] Testes de listagem e kill de jobs ao arquivar sessão. |
| `packages/jobs/jobs/tests/error.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [13L] Testes de herança e códigos da classe `JobError`. |
| `packages/jobs/jobs/tests/service.spec.ts` | teste | `packages/coding-agent/src/extensions/run/registry.ts` | [153L] Testes de contrato do serviço abstrato `JobRegistry` e recusa de instanciação direta. |
| `packages/jobs/tool-jobs/src/index.ts` | codigo | `packages/coding-agent/src/extensions/run/index.ts` | [615L] Registra job\_output, job\_list e job\_kill em apply (L241-615) com entrega de avisos, orçamento de wakeups e liberação por steer. |
| `packages/jobs/tool-jobs/src/render.ts` | codigo | `packages/coding-agent/src/extensions/run/tool.ts` | [84L] Formata leitura e projeção pública via publicJob (L39-50), statusLine (L57-60) e renderModelDelta (L76-84) omitindo logs internos. |
| `packages/jobs/tool-jobs/tests/scripted-adapter.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [31L] Adaptador LLM roteirizado para testes de espera e steer. |
| `packages/jobs/tool-jobs/tests/steer-wait.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [272L] Testes de integração da interrupção de espera por steer. |
| `packages/jobs/tool-jobs/tests/tool-jobs.spec.ts` | teste | `packages/coding-agent/src/extensions/processos/` | [1703L] Suíte das ferramentas job\_output, job\_list, job\_kill e avisos. |
