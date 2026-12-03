# Ficha 15 — @juicesharp/rpiv-ask-user-question (2.16.0)

## 1. Metadados e Rastreabilidade

- **Pacote npm**: `@juicesharp/rpiv-ask-user-question` (`2.16.0`), diretorio `packages/rpiv-ask-user-question` em [juicesharp/rpiv-mono](https://github.com/juicesharp/rpiv-mono)
- **Autor / Licenca**: `juicesharp` / `MIT` (`package.json:15`, `LICENSE:1-21`)
- **Tarball / Integridade**: `juicesharp-rpiv-ask-user-question-2.16.0.tgz` (`sha256: 4105b14ae16008ab1698e15e0e784419af61058488ea90fef4831ad5454023f3`, `dist.shasum: 8a5819492e5d67a4dc652dd85c8dce995bad3dfd`, `gitHead: a410e921cdfb883cea421aad5ebc480a5a06b763`)
- **Diretorio local auditado**: `~/source/pi-ext-ref/15-juicesharp-rpiv-ask-user-question/pkg/package/`
- **Categoria / Ranking na auditoria**: `plan-goal` — Rank `#15` (score `61.99`, `186.520` downloads/mes, `978` stars, `19` dependentes, `8` mencoes independentes, Pi Gallery `#13`)
- **Manifesto Pi (`package.json:87-92`)**: `{"extensions": ["./index.ts"]}`; `dependencies` diretas: `1` (`@juicesharp/rpiv-config@^2.16.0`); `peerDependencies`: `@earendil-works/pi-coding-agent`, `@earendil-works/pi-tui`, `typebox`, e `@juicesharp/rpiv-i18n` (opcional); `lifecycle_scripts`: nenhum
- **Baseline Nycode comparado**: worktree limpa em `34ac275fc` (`packages/coding-agent/src/extensions/question/`, `packages/coding-agent/src/extensions/_shared/ui/question-nav.ts`)

## 2. Inventario e Cobertura de Leitura

O tarball extraido contem **64 arquivos regulares** (7.944 LOC em TypeScript puro, JSON de locales e documentacao; zero bundles minificados ou binarios; `tar_regular_files_count == extracted_files_count == 64`):

| Grupo | Arquivos | LOC | Bytes | Cobertura nesta auditoria |
| --- | ---: | ---: | ---: | --- |
| Raiz da extensao (`index.ts`, `ask-user-question.ts`, `reconcile.ts`, `answer-channel.ts`, `events.ts`, `presentation.ts`, `config.ts`, `rpc-fallback.ts`, `package.json`, `LICENSE`, `README.md`) | 11 | 1.654 | 75.563 | **100% lido** |
| `tool/` (`types.ts`, `normalize-params.ts`, `validate-questionnaire.ts`, `response-envelope.ts`, `external-answer.ts`, `format-answer.ts`) | 6 | 447 | 22.408 | **100% lido** (principais 5 lidos integralmente; `format-answer.ts` reconciliado via callers) |
| `state/` (`key-router.ts`, `external-editor.ts`, `state-reducer.ts`, `questionnaire-session.ts`, `build-questionnaire.ts`, `row-intent.ts`, `i18n-bridge.ts`, `state.ts`, `selectors/*`) | 12 | 1.682 | 67.350 | Lidos `external-editor.ts` e `key-router.ts:1-250`; arquitetura de reducer/selectors reconciliada |
| `view/` (`dialog-builder.ts`, `tab-content-strategy.ts`, `transcript.ts`, `components/preview/*`, `components/*`) | 20 | 3.041 | 129.029 | Lido `preview-layout-decider.ts` integralmente; restantes reconciliados como camada de renderizacao pura |
| `locales/` (9 idiomas incluindo `pt-BR.json`) + `docs/` (6 guias) | 15 | 1.120 | 55.661 | Reconciliado via `README.md` e `index.ts` |

## 3. Funcao e Arquitetura

`@juicesharp/rpiv-ask-user-question` registra uma unica ferramenta interativa (`ask_user_question`) para o modelo coletar decisoes estruturadas do usuario (1 a 4 perguntas, 2 a 4 opcoes por pergunta, single- ou multi-select), com foco extremo em ergonomia TUI, robustez contra payloads defeituosos de LLMs e interoperabilidade com hosts externos:

1. **Higiene de entrada e validacao (`tool/normalize-params.ts:20-102`, `tool/validate-questionnaire.ts:19-56`)**:
   - `prepareArguments` (`prepareQuestionArguments`, `normalize-params.ts:67-78`) desfaz double-encoding JSON (quando parsers vLLM/LiteLLM serializam `questions` ou `options` como string JSON) antes da validacao de schema do Pi.
   - `normalizeLineTerminators` (`normalize-params.ts:20-22`) converte `\r\n` -> `\n` e remove `\r` isolado antes da validacao e renderizacao, impedindo sobrescrita de linha no terminal.
   - `validateQuestionnaire` rejeita perguntas duplicadas, opcoes duplicadas e rotulos reservados (`"Other"`, `"Type something."`, `"Next"`, `tool/types.ts:37`).
2. **Reconciliacao de visibilidade em modo nao-interativo (`reconcile.ts:25-47`)**:
   - No hook `before_agent_start`, remove `ask_user_question` de `activeTools` quando `!ctx.hasUI` e restaura quando `ctx.hasUI` volta a ser verdadeiro — assim modelos em modo headless/print nunca desperdicam turnos chamando uma ferramenta que inevitavelmente falharia.
   - Marca a ferramenta com `exposure: "model-only"` (`ask-user-question.ts:504`) para nao ser encapsulada em scripts de codemode.
3. **Apresentacao inline-first, recolhimento (`Ctrl+]`) e preview lado a lado (`presentation.ts:10-132`, `view/components/preview/preview-layout-decider.ts:36-207`)**:
   - Monta **inline** no slot do editor (teto de 70% das linhas do terminal, minimo 12) para manter o historico da conversa rolavel (`PageUp`/`PageDown`/mouse) enquanto o usuario decide. Se ja houver outro overlay capturando foco (ex.: `/btw`), cede e empilha como overlay (`mustYieldInlineSlot`, `presentation.ts:62-67`).
   - `Ctrl+]` (configuravel em `~/.config/rpiv-ask-user-question/config.json` para teclados nao-US) recolhe o dialogo para 1 linha preservando respostas e rascunhos (`ask-user-question.ts:183-211`).
   - Opcoes em single-select aceitam um campo opcional `preview` (markdown com mockups ASCII, codigo, configs), renderizado em caixa com borda **lado a lado** (>= 100 colunas, com largura de coluna estabilizada entre abas e doacao de folga em `crossTabLeftWidthWithDonation`, `preview-layout-decider.ts:160-176`) ou empilhado abaixo em terminais estreitos; a resposta ao modelo ecoa `selected preview: <preview>` (`tool/response-envelope.ts:59`).
4. **Texto livre combinado, notas e editor externo (`state/key-router.ts:132-249`, `state/external-editor.ts:12-62`)**:
   - A linha `Type something.` e adicionada **inclusive em `multiSelect`**, permitindo enviar caixas marcadas + texto customizado juntos (`key-router.ts:132-139`).
   - Tecla `n` (configuravel, aceita caracteres nao-latinos) abre editor de nota por pergunta ou nota global na aba `Submit` (`key-router.ts:245-247`, `tool/response-envelope.ts:43,60`).
   - `Ctrl+G` abre o editor externo configurado no Pi (`editWithExternalEditor`, `state/external-editor.ts:39-62`), respeitando `ctx.isProjectTrusted()` (`ask-user-question.ts:275-277`).
5. **Fallback RPC, canal de eventos e atencao de terminal (`rpc-fallback.ts:88-148`, `answer-channel.ts:20-109`, `events.ts:22-143`)**:
   - Em hosts RPC/ACP (`ctx.mode === "rpc"`), caminha pelas perguntas via `ctx.ui.select`/`ctx.ui.input` dobrando previews no titulo (ate 600 chars) e aceitando resposta livre direta caso o cliente RPC permita digitar na caixa de selecao (`rpc-fallback.ts:103-147`).
   - Emite `rpiv:ask-user:prompt`, `rpiv:ask-user:blocked` (e `herdr:blocked`), recebe respostas externas validadas all-or-nothing via `rpiv:ask-user:answer` (first-answer-wins em `OpenQuestionnaire.settle`, `answer-channel.ts:46-52`) com veredito tipado em `rpiv:ask-user:answer-result`, e emite um BEL (`\x07`) em `process.stdout` apenas quando `isTTY` (`ask-user-question.ts:121-127`).
   - Pre-aquece o grafo lazy de TUI 2 s apos o load (`prewarmSessionGraph`, `ask-user-question.ts:451-454`) e protege contra cache corrompido do jiti caso dependencias mudem em disco (`loadQuestionnaireSession`, `ask-user-question.ts:159-176`).

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

- **Comandos registrados**: `0`
- **Ferramentas registradas (1)**: `ask_user_question` (`ask-user-question.ts:499-550`, `exposure: "model-only"`)
- **Hooks / Eventos Pi (`pi.on`)**: `before_agent_start` (`reconcile.ts:46`, somente reconcilia `activeTools` conforme `ctx.hasUI`)
- **Barramento de eventos (`pi.events`)**: emite `rpiv:ask-user:prompt`, `rpiv:ask-user:blocked`, `herdr:blocked`, `rpiv:ask-user:answer-result`; consome `rpiv:ask-user:answer`
- **Custo de tokens (`o200k_base`)**:
  - `o200k_skill_tokens`: `0`
  - `o200k_prompt_tokens`: `0` (nao injeta mensagens nem altera `systemPrompt` fora de `promptSnippet` + 4 `promptGuidelines` da propria ferramenta)
  - `o200k_tool_desc_tokens_est`: `289` tokens estimados no inventario (descricao padrao completa + `promptGuidelines` + schema totalizam ~650 tokens quando a ferramenta esta ativa; **0 tokens** em sessoes nao-interativas porque `reconcile.ts` a remove da lista ativa)

## 5. Trechos-Chave Comentados

### 5.1 Decodificacao defensiva de argumentos double-encoded e normalizacao de `\r`

```ts
// ~/source/pi-ext-ref/15-juicesharp-rpiv-ask-user-question/pkg/package/tool/normalize-params.ts:20-22, 67-78
export function normalizeLineTerminators(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\r/g, "");
}

export function prepareQuestionArguments(args: unknown): QuestionParams {
  if (!isRecord(args)) return args as QuestionParams;
  const questions = decodeArray(args.questions);
  if (!Array.isArray(questions)) return args as QuestionParams;
  const decoded = questions.map((q) => {
    const question = decodeObject(q);
    if (!isRecord(question)) return question;
    const options = decodeArray(question.options);
    return Array.isArray(options) ? { ...question, options: options.map(decodeObject) } : question;
  });
  return { ...args, questions: decoded } as unknown as QuestionParams;
}
```

Resolve silenciosamente duas classes reais de falhas de modelos open-weight (GLM/Qwen em vLLM/LiteLLM) que quebram o dialogo de perguntas sem desperdicarmos um turno inteiro com erro de validacao de schema.

### 5.2 Remocao automatica da ferramenta em execucoes sem UI

```ts
// ~/source/pi-ext-ref/15-juicesharp-rpiv-ask-user-question/pkg/package/reconcile.ts:25-39
export function reconcileAskUserQuestionTool(pi: ExtensionAPI, ctx: ExtensionContext): void {
  const active = pi.getActiveTools();
  const hasTool = active.includes(ASK_USER_QUESTION_TOOL_NAME);
  if (!ctx.hasUI && hasTool) {
    pi.setActiveTools(active.filter((n) => n !== ASK_USER_QUESTION_TOOL_NAME));
  } else if (ctx.hasUI && !hasTool) {
    pi.setActiveTools([...active, ASK_USER_QUESTION_TOOL_NAME]);
  }
}
```

Mantem o catalogo de ferramentas honesto em execucoes `-p`/headless: o modelo nao ve uma ferramenta de dialogo que nunca podera ser respondida.

### 5.3 Layout adaptativo de preview lado a lado com estabilidade entre abas

```ts
// ~/source/pi-ext-ref/15-juicesharp-rpiv-ask-user-question/pkg/package/view/components/preview/preview-layout-decider.ts:36-38, 160-176
export function decideLayout(terminalWidth: number, paneWidth: number): PreviewLayoutMode {
  return terminalWidth >= PREVIEW_MIN_WIDTH && paneWidth >= PREVIEW_MIN_WIDTH ? "side-by-side" : "stacked";
}

export function crossTabLeftWidthWithDonation(tabs, itemsByTab, questions, paneWidth): number {
  const labelDriven = crossTabMaxLeftWidth(tabs, itemsByTab, paneWidth);
  const previewBudget = crossTabPreviewBudget(questions, paneWidth);
  const slackDonation = paneWidth - PREVIEW_COLUMN_GAP - previewBudget;
  const previewSafetyCeiling = paneWidth - PREVIEW_COLUMN_GAP - MIN_PREVIEW_WIDTH;
  const ratioCeiling = Math.floor(paneWidth * MAX_LEFT_RATIO);
  const ceiling = Math.min(previewSafetyCeiling, ratioCeiling);
  return Math.min(Math.max(labelDriven, slackDonation), Math.max(1, ceiling));
}
```

Evita saltos visuais ao alternar entre abas de um questionario com multiplos previews, mantendo colunas proporcionais tanto em terminais largos (>= 100 colunas) quanto estreitos (stacked).

## 6. Vetting de Seguranca (presente-de-grego)

- **Resultado do scanner automatico (`2026-11-29-vetting-grego.json`)**: `0` achados `high`, `2` achados `medium` padrao (`pi-extension-code` em `package/index.ts`, `pi-package-manifest` em `package/package.json`).
- **Auditoria manual de spawns, rede e filesystem**:
  - **Zero chamadas de rede / zero telemetria**: `external_hosts: []`, `eval_hits: []`, `cred_hits: []`.
  - **Unico `spawn` (`state/external-editor.ts:19-22`)**: acionado exclusivamente pelo usuario ao pressionar `Ctrl+G`, executando o comando de editor externo obtido de `SettingsManager.create(ctx.cwd, undefined, { projectTrusted: ctx.isProjectTrusted() }).getExternalEditorCommand()` (`ask-user-question.ts:275-277`) — respeitando fail-closed o trust de projeto — sobre um arquivo temporario em `mkdtempSync(join(tmpdir(), "rpiv-ask-user-question-"))` limpo no `finally`. Unica ressalva menor: `command.split(" ")` + `shell: process.platform === "win32"` (`external-editor.ts:15,21`), herdando a convencao do proprio Pi.
  - **Filesystem**: somente leitura passiva de `~/.config/rpiv-ask-user-question/config.json` (via `@juicesharp/rpiv-config`), nunca escreve configuracao.
  - **Dependencia externa**: 1 dependencia direta (`@juicesharp/rpiv-config@^2.16.0`, do mesmo monorepo, sem lifecycle scripts).
- **Veredito de seguranca**: limpo, bem engenheirado, zero sinais de risco.

## 7. Comparacao Direta vs Nycode

| Recurso | `@juicesharp/rpiv-ask-user-question` (2.16.0) | `nycode` (`34ac275fc`, `extensions/question/` + `_shared/ui/question-nav.ts`) |
| --- | --- | --- |
| Schema para o modelo | Exige sempre `{ questions: [...] }` (`tool/types.ts:87-89`), 1-4 perguntas, 2-4 opcoes, `header` obrigatorio (<=16 chars), `description` obrigatoria. | **Mais amigavel a modelos menores**: aceita forma plana `{question, options, header?, multiSelect?}` OU lote `questions: [...]` (`question/types.ts:53-81`); `header` truncado graciosamente em 12 chars (`types.ts:108-110`). |
| Preview markdown por opcao | **Sim**: `options[].preview` com painel lado a lado (>=100 cols) ou empilhado + eco de `selected preview:` no retorno (`preview-layout-decider.ts`, `response-envelope.ts:59`). | **Nao tem**: `OptionSchema` suporta apenas `label` e `description` (`question/types.ts:33-36`). |
| Multi-select + texto livre | **Sim**: `Type something.` disponivel tambem em `multiSelect`, combinando opcoes marcadas + texto livre (`key-router.ts:132-139`). | **Nao**: `Type something.` e restrito a single-select (`question/ask.ts:93-96`). |
| Recolhimento (`Ctrl+]`) e rolagem do chat | **Sim**: inline-first no slot do editor + `Ctrl+]` recolhe para 1 linha para ler o transcript sem perder respostas (`presentation.ts`, `ask-user-question.ts:183-211`). | Nao tem modo recolhido; ocupa o slot enquanto aberto. |
| Editor externo (`Ctrl+G`) e nota global | **Sim**: `Ctrl+G` abre `$VISUAL`/`$EDITOR` para rascunhos longos (`external-editor.ts`); tecla `n` funciona por pergunta e como nota global na aba Submit. | Notas por pergunta (`n`, `question-nav.ts:174-179`), mas sem editor externo nem nota global na tela de revisao. |
| Higiene de input LLM e strip em headless | **Sim**: `prepareArguments` decodifica JSON double-encoded + remove `\r` isolado (`normalize-params.ts`); `reconcile.ts` remove a tool quando `!ctx.hasUI`. | **Nao tem**: `question/ask.ts:72-82` mantem a tool ativa em modo headless e retorna erro so quando o modelo a chama; sem `prepareArguments` para JSON double-encoded. |
| Atalhos semanticos e timeout | Sem timeout ocioso; sem `Chat about this`, sem delegar ao agente (`d`), sem atalho `r` (recomendada) nem menu de saida parcial no Esc (Esc cancela tudo). | **Superior**: `askUserQuestionTimeout` com contagem regressiva de 20 s (`question/ask.ts:19-36`, `overlay.ts:22-122`); `"Conversar sobre isto"` (`CHAT_ROW`, `question-nav.ts:47-59`), pular (`s`), delegar (`d`), recomendada (`r`), digitos `1-9`, `a`/`i` no multi-select, e menu de saida (`send`/`discard`/`continue`) no Esc quando ha respostas parciais (`question-nav.ts:91-103, 189-196`). |
| Execucao paralela e remoto | Gerencia slot inline vs overlay empilhado (`presentation.ts:90-101`) e canal `rpiv:ask-user:answer`. | **Mais simples e seguro**: `executionMode: "sequential"` (`question/index.ts:28`) + canal remoto `REMOTE_QUESTION_CHANNEL` (`question/remote.ts`). |

## 8. Veredito

- **Acao**: **MELHORAR existente** (adotar ideias em clean-room em `packages/coding-agent/src/extensions/question/` e `_shared/ui/question-nav.ts`; nao substituir a ferramenta nativa do Nycode nem adicionar dependencia externa)
- **Classe**: **A**
- **Justificativa objetiva**: A extensao `question` do Nycode ja tem vantagens semanticas importantes (schema plano amigavel a modelos menores, `executionMode: "sequential"`, `askUserQuestionTimeout` com countdown, `"Conversar sobre isto"`, pular/delegar/recomendada, menu de saida no Esc). Porem, `@juicesharp/rpiv-ask-user-question` e referencia de mercado em polish de TUI e traz **5 melhorias cirurgicas de alto retorno** para portar em clean-room ao nycode: (1) esconder a ferramenta `question` da lista ativa em execucoes sem UI (`!ctx.hasUI`), economizando tokens e evitando chamadas fadadas a erro; (2) adicionar `prepareArguments` (decodificacao de JSON double-encoded) + limpeza de `\r` isolado + validacao de rotulos reservados; (3) suportar `options[].preview` com painel markdown lado a lado / empilhado; (4) permitir texto livre (`Type something.`) tambem em `multiSelect` + nota global na revisao de lote; e (5) adicionar atalho configuravel de recolher/expandir o dialogo (ex.: `ctrl+]`) e BEL opcional em TTY para o usuario consultar o transcript enquanto responde.
