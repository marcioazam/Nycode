# Ficha 06 — @plannotator/pi-extension (0.29.8)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@plannotator/pi-extension` (`0.29.8`), escopo de monorepo `apps/pi-extension` em [backnotprop/plannotator](https://github.com/backnotprop/plannotator)
- **Autor / Licenca**: `backnotprop` / `MIT OR Apache-2.0` declarado em `package.json:7` (sem arquivo `LICENSE` empacotado no tarball)
- **Tarball / Integridade**: `plannotator-pi-extension-0.29.8.tgz` (`sha256: 15a4e961a857a20b0d06bad56d1eaa43c912941dc76809495097f84bf5519c1e`, `dist.shasum: 821cf15d817006c6eed46c4385afdccb5c12c905`, `gitHead: 1dc8e6ddd5a91a6991f3af5414513062b5cd29cb`, tag `v0.29.8`)
- **Diretorio local auditado**: `~/source/pi-ext-ref/06-plannotator-pi-extension/pkg/package/`
- **Categoria / Ranking na auditoria**: `plan-goal` — Rank `#6` (score `73.83`, `91.970` downloads/mes, `15.685` stars, `58` mencoes independentes, Pi Gallery `#24`)
- **Manifesto Pi (`package.json:25-29`)**: `{"extensions": ["./"]}` (aponta para `index.ts`); `dependencies` diretas: `8` (`@joplin/turndown-plugin-gfm`, `@pierre/diffs`, `@plannotator/webtui`, `chokidar`, `diff`, `parse5`, `picomatch`, `turndown`); `lifecycle_scripts`: nenhum (`prepublishOnly` nao roda no consumidor)
- **Baseline Nycode comparado**: worktree limpa em `34ac275fc` (`packages/coding-agent/src/extensions/plan-mode/`, `plan-gate/`, `todo/`)

## 2. Inventario e Cobertura de Leitura

O tarball extraido contem **396 arquivos regulares** (~75 MB descompactados), reconciliados 100% com o inventario (`tar_regular_files_count == extracted_files_count == 396`):

| Grupo | Arquivos | LOC aprox. | Bytes | Cobertura nesta auditoria |
| --- | ---: | ---: | ---: | --- |
| Raiz da extensao Pi (`*.ts`, `package.json`, `plannotator.json`, `release.json`, `README.md`) | 27 | 8.843 | 367.443 | **100% lido** (todos os 22 `.ts` + configs + `README.md`) |
| Bundles HTML da UI (`plannotator.html`, `review-editor.html`) | 2 | 36.865 | 42.728.142 | Declarado como bundle front-end compilado (~42,7 MB) |
| `server/` (servidores HTTP Node + VCS + PR + testes empacotados) | 85 | 19.738 | 788.732 | Inspecionado via `server.ts`, callers de telemetria e rede |
| `generated/` (modulos compartilhados vendored de `packages/shared/`) | 261 | 90.324 | 3.776.115 | Reconciliado; lidos integralmente os modulos de seguranca/rede (`daily-ping.ts`, `child-env.ts`) e inspecionados `url-to-markdown.ts`, `guide-format.ts` |
| `todo-providers/` (`index.ts`, `pi-todos.ts`, `types.ts`, teste) | 4 | 941 | 38.872 | Reconciliado (espelhamento opcional para `pi-todos`) |
| `skills/` (documentacao CLI vendored + `openai.yaml`) | 2 | 306 | 34.944 | Lido o contrato de entrada e comandos (`SKILL.md:1-120`) |
| `diagram-engine/` (`engine.js`, `graphviz.js`, `mermaid.js`) | 3 | 11.976 | 7.305.507 | Declarado como bundle minificado de diagramas (~7,3 MB) |
| `sem-diff/` (12 arquivos `.wasm` de tree-sitter) | 12 | — | 21.043.196 | Declarado como binarios WASM de diff semantico (~21,0 MB) |

Observacao de empacotamento: o pacote envia dezenas de arquivos `*.test.ts` dentro de `server/` e `todo-providers/` alem de `~71 MB` de assets front-end/WASM, elevando drasticamente o peso da instalacao.

## 3. Funcao e Arquitetura

`@plannotator/pi-extension` adiciona ao Pi um ciclo de planejamento baseado em arquivo markdown com **revisao visual no navegador** (servidor `node:http` local embarcado), alem de revisao visual de diffs/PRs locais ou remotos (Git, JJ, GitButler, P4, patch estatico), anotacao de arquivos/pastas/URLs/apps locais ao vivo (proxy reverso HTTP) e anotacao da ultima mensagem do assistente.

A maquina de estados de plano (`index.ts:476, 845-950`) segue **idle -> planning -> executing -> idle** (ou **idle -> planning -> idle** com handoff via barramento `plannotator:plan-approved` quando `executionMode: "external"`, `index.ts:935-950`):

1. **Entrada em planejamento (`enterPlanning`, `index.ts:845-863`)**: salva modelo e `thinkingLevel` correntes (`captureSavedState`), aplica perfil configuravel em 3 camadas (`plannotator.json` embutido -> `~/.pi/agent/plannotator.json` -> `<cwd>/.pi/plannotator.json`, sendo a camada de projeto bloqueada quando `ctx.isProjectTrusted()` e falso ou ausente, `index.ts:2719-2740` e `config.ts:303-307`), ativa ferramentas extras da fase (`applyPhaseTools`, `tool-scope.ts:21-37`) e persiste via `pi.appendEntry("plannotator", ...)`.
2. **Submissao assincrona e revisao ao vivo (`plannotator_submit_plan`, `index.ts:1904-2212`)**: usa `executionMode: "sequential"` para evitar corrida com `write`/`edit` no mesmo turno (`index.ts:1914`), abre o servidor HTTP local (`startPlanReviewBrowserSession`, `plannotator-browser.ts:405-447`) e retorna **imediatamente** com `terminate: true` (`index.ts:2206-2210`). Se o agente revisar o arquivo enquanto a aba continua aberta, `open.session.updatePlan(planContent)` envia nova versao para a mesma aba mantendo comentarios e exibindo diff entre versoes (`index.ts:2060-2091`).
3. **Aprovacao com snapshot imutavel (`deliverPlanDecision`, `index.ts:2221-2301`)**: ao aprovar, grava o texto exato aprovado (`approvedPlanContent`) em `plannotator-execute`, verifica se o arquivo em disco divergiu apos a revisao (`approvedPlanSection`, `index.ts:436-443`) e instrui o modelo a executar o snapshot aprovado e ignorar edicoes nao revisadas.
4. **Progresso e disciplina de cache (`index.ts:2326-2487`)**: marca etapas via ferramenta `plannotator_mark_done` (`index.ts:1863-1900`) ou fallback `[DONE:n]` em `turn_end` (`index.ts:2475-2487`), renderizando janela deslizante de 10 linhas (`checklistWindow`, `checklist-window.ts:16-24`) e sincronizacao opcional com `pi-todos`. Crucialmente, **nunca modifica `systemPrompt`** e **nao usa handler `context`** (`index.ts:2459-2472`): toda instrucao de fase e um apendice unico (`framingDelivered`) na conversa, revogado ao sair por um contra-comando (`PLAN_MODE_OFF_NOTICE`, `index.ts:234-235`), preservando o prefixo de prompt cache do provedor.
5. **Ponte interativa e ciclo de vida**: `pi-session-bridge.ts:121-394` implementa "Ask this session" (o revisor no navegador faz perguntas que rodam como turnos reais no Pi com protecao contra takeover); `inbox.ts:181-719` integra o Plannotator Inbox (desligado por padrao no Pi, ligado no Oh My Pi); `auto-reload.ts:210-516` recarrega o Pi quando detecta atualizacao do pacote em disco em estado totalmente ocioso; `session-events.ts:24-259` emite `plannotator:session-opened` e `plannotator:session-closed` no barramento de eventos.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Flags CLI**: `--plan` (`index.ts:586-590`)
- **Atalho de teclado**: `ctrl+alt+p` (`index.ts:1854-1859`)
- **Comandos registrados (6)**:
  - `/plannotator-plan-mode` (`index.ts:954`)
  - `/plannotator-review` (`index.ts:1649`)
  - `/plannotator-annotate` (`index.ts:1657`)
  - `/plannotator-last` (`index.ts:1677`)
  - `/plannotator-inbox` (`index.ts:1709`)
  - `/plannotator-reload` (somente host `pi`, `auto-reload.ts:369`)
- **Ferramentas registradas (ate 4)**:
  - `plannotator_submit_plan` (`index.ts:1904`, ativa apenas durante `planning`)
  - `plannotator_mark_done` (`index.ts:1863`, ativa apenas durante `executing`)
  - `plannotator` (`index.ts:1756`, desligada por padrao no Pi por custo de tokens, ativavel via `PLANNOTATOR_AGENT_TOOL=1` ou `agentTool: true`, ligada por padrao no OMP; usa `defaultActive: false` e `executionMode: "sequential"`)
  - `plannotator_inbox` (`inbox.ts:435`, registrada apenas se `inbox/inbox.json` existir e switch estiver ligado; `defaultActive: false`)
- **Hooks / Eventos Pi (`pi.on`)**: `session_start`, `session_shutdown`, `session_switch` (OMP), `session_compact`, `session_compact_failed`, `session_before_compact`, `session_tree`, `session_before_tree`, `resources_discover`, `model_select`, `tool_call`, `before_agent_start`, `turn_start`, `turn_end`, `message_start`, `message_update`, `tool_execution_start`, `agent_start`, `agent_end`, `agent_settled`, `input`, `ui_prompt_start`, `ui_prompt_end`
- **Barramento de eventos (`pi.events`)**: consome `plannotator:request`; emite `plannotator:review-result`, `plannotator:plan-approved`, `plannotator:session-opened`, `plannotator:session-closed`
- **Custo de tokens (`o200k_base`)**:
  - Definicoes de ferramentas estimadas no inventario: `531` tokens (quando `plannotator` e `plannotator_inbox` estao desligadas por padrao no Pi; o README declara ~800 tokens extras se `plannotator` for ativada, `README.md:404`)
  - Documento de referencia embutido (`SKILL.md` do pacote): `8.423` tokens, **mas** marcado com `disable-model-invocation: true` (`SKILL.md:3`) e entregue via `resources_discover` (`bundled-skill.ts:58-72`), logo custo `0` no prompt de sistema em sessoes comuns
  - `o200k_prompt_tokens` fixos: `0` em idle; ~1.100 tokens de instrucoes de fase entregues uma unica vez por entrada em `planning` (`plannotator.json:12`)

## 5. Trechos-Chave Comentados

### 5.1 Gate de escrita durante planejamento (sem restricao de bash nem `realpath`)

```ts
// ~/source/pi-ext-ref/06-plannotator-pi-extension/pkg/package/tool-scope.ts:50-57
export function isPlanWritePathAllowed(inputPath: string, cwd: string): boolean {
  if (!inputPath) return false;
  const targetAbs = resolve(cwd, inputPath);
  const rel = relative(resolve(cwd), targetAbs);
  if (rel === "" || rel.startsWith("..") || isAbsolute(rel)) return false;
  const ext = extname(targetAbs).toLowerCase();
  return ALLOWED_PLAN_EXTENSIONS.has(ext);
}
```

E no handler `tool_call` (`index.ts:2306-2319`):

```ts
// ~/source/pi-ext-ref/06-plannotator-pi-extension/pkg/package/index.ts:2306-2319
pi.on("tool_call", async (event, ctx) => {
  if (phase !== "planning") return;
  if (event.toolName !== "write" && event.toolName !== "edit") return;

  const inputPath = event.input.path as string;
  if (isPlannotatorSubmitDevicePath(inputPath)) return;
  if (!isPlanWritePathAllowed(inputPath, ctx.cwd)) {
    return {
      block: true,
      reason: `Plannotator: during planning, ${verb} are limited to markdown files (.md, .mdx) inside the working directory. Blocked: ${inputPath}`,
    };
  }
});
```

Pontos relevantes: (a) `bash` fica 100% irrestrito durante o planejamento (apenas desencorajado por prompt, `README.md:450` e `index.ts:11`); (b) `isPlanWritePathAllowed` usa `resolve`/`relative` sem resolver symlinks (`realpathSync`), permitindo que um symlink `.md` dentro de `cwd` aponte para fora do repositorio.

### 5.2 Disciplina de prompt-cache append-only (sem mutar `systemPrompt` nem filtrar `context`)

```ts
// ~/source/pi-ext-ref/06-plannotator-pi-extension/pkg/package/index.ts:234-235
const PLAN_MODE_OFF_NOTICE = `[PLANNOTATOR - PLAN MODE OFF]
Plannotator plan mode has ended. Disregard all earlier Plannotator planning or execution instructions from this session...`;
```

Conforme documentado em `index.ts:2459-2472`, remover mensagens antigas no evento `context` invalidava o prefixo em cache do provedor (88 de 119 mensagens recomputadas em uma medicao citada). Manter o historico append-only com `framingDelivered` + `idleNoticePending` e reabertura apenas apos `session_compact` (`index.ts:2778-2782`) e uma tecnica diretamente aplicavel ao `plan-mode` do Nycode.

### 5.3 Imutabilidade do plano aprovado vs drift em disco

```ts
// ~/source/pi-ext-ref/06-plannotator-pi-extension/pkg/package/index.ts:2263-2273
let fileDiffers = true;
try {
  fileDiffers = readFileSync(resolve(ctx.cwd, inputPath), "utf-8") !== planContent;
} catch {
  fileDiffers = true;
}
phase = "executing";
framingDelivered = false;
await applyPhaseConfig(ctx, { restoreSavedState: true, atApproval: true });
pi.appendEntry("plannotator-execute", { lastSubmittedPath, approvedPlan: planContent });
```

Evita TOCTOU entre revisao humana e execucao: o agente recebe o snapshot exato aprovado no navegador (`approvedPlanSection`, `index.ts:436-443`) e alerta explicito se o arquivo em disco divergiu.

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado do scanner automatico (`2026-11-29-vetting-grego.json`)**: `grego.py` falhou com `exit_code: 1` (traceback em `manifest_extensions`) porque `package.json:26` declara `"extensions": ["./"]` (diretorio em vez de caminho de arquivo). Todo o vetting abaixo foi feito por inspecao manual direta do codigo.
- **Achado 1 — Telemetria ativa por padrao sem aviso in-app (MEDIO)**: `generated/daily-ping.ts:8, 48-49, 69` realiza `POST https://ping.plannotator.ai/ping` em segundo plano (timeout 3 s) ao abrir qualquer sessao de revisao (`server/serverPlan.ts:174`, `server/serverAnnotate.ts:361`, `server/serverReview.ts:460`). O payload e minimo (`{"version","age_week","tool","first","favicon"}`, sem ID de maquina ou OS) e pode ser desativado com `NO_ANON_PING=1`, `DO_NOT_TRACK` ou `CI`, mas liga por padrao sem consentimento explicito na UI.
- **Achado 2 — Exfiltracao potencial de URLs via Jina Reader por padrao (MEDIO)**: ao anotar uma URL externa (`/plannotator-annotate https://...`), `index.ts:1379-1384` e `generated/url-to-markdown.ts:264-278` encaminham a URL para `https://r.jina.ai/<url>` por padrao (salvo `--no-jina` ou config), expondo URLs potencialmente internas/privadas a terceiro.
- **Achado 3 — Superficie de rede local e spawns de VCS/CLIs (BAIXO/CONTROLADO)**: abre servidores HTTP em loopback (ou porta fixa remota com self-preemption, `plannotator-browser.ts:251-268`), desabilita "Ask this session" em modo remoto nao-SSH (`index.ts:467-468`), bloqueia live-proxy sobre o proprio servidor Plannotator (`index.ts:1348-1360`), valida `baseBranch`/`baseSha` contra injecao de flags git (`plannotator-browser.ts:605-606, 766-768`), e usa `childEnv` (`generated/child-env.ts:52-61`) para propagar `process.env` sanitizado.
- **Achado 4 — Falta de `LICENSE` no tarball e dependencias externas**: 8 dependencias de producao + 42,7 MB de HTML compilado + 21 MB de WASM impossibilitam auditoria de codigo-fonte completa do front-end apenas pelo tarball npm.
- **Sem sinais de malicia**: nenhum `eval`, nenhum lifecycle script de instalacao, nenhuma leitura de credenciais fora do `gh`/`glab` explicitamente invocado em revisao de PR.

## 7. Comparacao Direta vs Nycode

| Aspecto | `@plannotator/pi-extension` (0.29.8) | `nycode` (`34ac275fc`) |
| --- | --- | --- |
| Restricao de ferramentas em plan mode | **Fraca**: `bash` totalmente irrestrito (`index.ts:11, 2306-2319`); `write`/`edit` restritos a `.md`/`.mdx` sem `realpathSync` (`tool-scope.ts:50-57`). | **Forte**: allowlist de ferramentas + MCP read-only (`plan-mode/index.ts:193-199, 519-562`), allowlist estrita de `bash` sem redirecionamento/substituicao (`plan-mode/utils.ts:26-250`) e propagacao `NYCODE_PLAN_READONLY=1` para subagentes (`plan-mode/index.ts:63, 521-536`). |
| Revisao de plano e anotacoes | **Muito forte**: UI web rica no navegador com comentarios inline, diff entre versoes (`updatePlan`), aprovacao com notas, revisao de PR/diff, anotacao de arquivos/apps locais e "Ask this session". | **Terminal-only**: overlay TUI (`plan-mode/modal.ts`), menu `Execute / Stay / Refine` (`plan-mode/index.ts:369-387`) e abertura externa simples do `.md` (`openPlanFile`, `plan-mode/index.ts:80-84`). |
| Gate de conclusao / verificacao pos-execucao | Inexistente: conclui assim que todas as caixas estao marcadas (`index.ts:2529-2542`). | **Superior**: `plan-gate/index.ts:83-194` exige veredito `PLAN_REVIEW: complete` apos a ultima edicao via `agent_before_settle`; `completion-gate/index.ts:113-150` exige execucao de check apos edicao de codigo. |
| Disciplina de prompt cache no plan mode | **Superior**: injeta framing de fase **uma unica vez** (`framingDelivered`), contra-comando ao voltar para idle (`PLAN_MODE_OFF_NOTICE`, `index.ts:234-235`), sem tocar `systemPrompt`. | **Gap claro**: `plan-mode/index.ts:565-606` injeta `plan-mode-context` / `plan-execution-context` em **todo** `before_agent_start` (a cada turno). |
| Imutabilidade do plano aprovado | **Superior**: snapshot `approvedPlanContent` gravado em `plannotator-execute` e deteccao de drift em disco (`index.ts:436-443, 2258-2273`). | Re-leitura simples de `planFile`; sem deteccao de edicao pos-aprovacao antes da execucao. |
| Perfis por fase (modelo / thinking) | Configuravel em 3 camadas (`plannotator.json`), preservando escolha manual do usuario (`model_select`, `index.ts:733-738`) e respeitando `ctx.isProjectTrusted()`. | Nao troca automaticamente modelo/thinking por fase (`planning` vs `executing`). |
| Marcacao de progresso | Ferramenta dedicada `plannotator_mark_done` + fallback `[DONE:n]` + janela deslizante de 10 itens (`checklist-window.ts`). | Marcador `[DONE:n]` + sincronizacao bidirecional com a ferramenta `todo` (`plan-mode/index.ts:746-757`, `todo/plan-link.ts`) + secao dedicada com scroll. |

## 8. Veredito

- **Acao**: **MELHORAR existente** (com adocao clean-room de 3 padroes pontuais no `plan-mode` do Nycode; nao aproveitar codigo nem instalar o pacote pela massa de 75 MB, telemetria opt-out e `bash` irrestrito)
- **Classe**: **B**
- **Justificativa objetiva**: Em seguranca de plan mode e enforcement de execucao (`bash` allowlist, propagacao `NYCODE_PLAN_READONLY`, `plan-gate`, `completion-gate`), o Nycode ja e claramente superior. Porem, `@plannotator/pi-extension` traz tres ideias de engenharia altamente maduras e portaveis em clean-room para `packages/coding-agent/src/extensions/plan-mode/`: (1) injetar instrucoes de fase uma unica vez por transicao com latch `framingDelivered` reaberto apenas em `session_compact` e contra-comando no retorno a idle (reduzindo ruido e preservando prompt cache); (2) gravar snapshot imutavel do plano aprovado e alertar sobre drift em disco; e (3) opcionalmente oferecer perfis de modelo/thinking por fase com preservacao da selecao manual do usuario. A UI web de anotacao de planos/PRs e util como conceito opcional futuro (fora do core TUI), mas nao justifica incorporar 75 MB de HTML/WASM nem telemetria `ping.plannotator.ai`.
