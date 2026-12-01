# Achado 14 — Lote de 6 Bugs Menores (`output-styles`, `lsp`, `run`/`monitor` Shell, `CHILD_TOOL_NAMES`, `calm-statusline` e Vim `ctrl+r`)

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; correções puras de contrato/ergonomia sem alterar prompts, schemas ou defaults do modelo) |
| **Prioridade** | P1 |
| **Tamanho** | P |
| **Onda / PR proposto** | Onda 0 — `PR 0.3` (junto com [Achado 05](05-exit-code-json-e-headless-noninteractive-guards.md) e [Achado 06](06-correcao-git-checkpoint-baselines-e-fork.md)) |

---

## O que o Claude Code faz (com evidência)

Comportamentos documentados de referência para cada um dos seis pontos:

1. **Retorno ao estilo `"Default"` em `/output-style`:** `https://code.claude.com/docs/en/output-styles` lista `Default` entre os 5 estilos embutidos selecionáveis, permitindo desfazer um estilo customizado e voltar ao comportamento padrão sem editar JSON manualmente.
2. **LSP reativo, sincronizado e limitado:** `https://code.claude.com/docs/en/plugins/code-intelligence` e `tools-reference.md` (`#lsp-tool-behavior`) sincronizam o arquivo alvo sob demanda em consultas LSP e consomem diagnósticos orientados a eventos do servidor em vez de aguardar um atraso fixo por edição, mantendo saídas dentro do limite de contexto.
3. **Shell configurável e multiplataforma:** `settings-schema.json:3791` (`defaultShell`) e `CLAUDE_CODE_GIT_BASH_PATH` / `shellPath` resolvem o executável de shell de forma uniforme entre ferramentas de execução e monitoramento (inclusive no Windows).
4. **Validação de ferramentas em subagentes coerente com o runtime:** `sub-agents.md` permite que subagentes restrinjam `tools:` a qualquer ferramenta válida registrada na sessão (incluindo `LSP`, `Monitor`, `PowerShell`, etc.) sem rejeição espúria.
5. **Respeito ao diretório de configuração da instância:** `CLAUDE_CONFIG_DIR` é propagado de forma consistente para scripts auxiliares como status line (`statusline.md`).
6. **Atalhos Vim e schema de keybindings:** `https://code.claude.com/docs/en/interactive-mode` (modo Vim com redo `Ctrl+R` em Normal mode) e `https://code.claude.com/docs/en/keybindings` (arquivo `keybindings.json` com `"$schema"` válido sem avisos).

---

## Como o `nycode` faz

Seis bugs concretos verificados linha a linha em `origin/main` (`34ac275fc`):

1. **(a) Impossível voltar a `"Default"` em `/output-style` (`packages/coding-agent/src/extensions/output-styles/index.ts:278-317`):**
   - `styles` contém apenas os estilos carregados de disco (`Concise`, `Explanatory`, `Learning`, `Proactive` e customizados). Em `:290-298`, `/output-style Default` busca em `styles.find(...)`, não encontra e retorna erro `"Unknown output style: Default"`. O picker interativo (`:310-316`) também não oferece `"Default"`, obrigando o usuário a editar `.claude/settings.local.json` à mão para desativar um estilo.
2. **(b) Três defeitos objetivos no cliente LSP (`packages/coding-agent/src/extensions/lsp/index.ts`):**
   - **Sleep fixo de 1.500 ms pós-edição (`:43,588`):** `updateDiagnosticsForFile()` executa `await delay(match.server.diagnosticsWaitMs ?? DEFAULT_DIAGNOSTICS_WAIT_MS, ctx.signal)` após cada `write`/`edit`, desperdiçando 1,5 s mesmo quando `PublishDiagnosticsNotification` (`:368-373`) já chegou em 30 ms.
   - **`lsp_diagnostics` nunca sincroniza arquivos não editados (`:620-628`):** `diagnosticsForPath()` apenas lê `this.diagnostics.getAllForFile(file)` em cache, retornando `"no diagnostics recorded"` para qualquer arquivo que ainda não tenha passado por `write`/`edit` na sessão.
   - **JSON bruto sem truncamento (`:158-162`):** `formatUnknownResult()` devolve `JSON.stringify(value, null, 2)` ilimitado; `lsp_references` ou `lsp_symbols` em arquivos grandes podem despejar centenas de KB brutos no contexto.
3. **(c) `bash` hardcoded em `run` e `monitor` (`packages/coding-agent/src/extensions/run/shell.ts:183`, `extensions/monitor/index.ts:96`):**
   - `run/shell.ts:183` executa `spawn("bash", ["-lc", opts.command], ...)` e `monitor/index.ts:96` executa `spawn("bash", ["-c", command], ...)`, ignorando `getShellConfig()` e `getShellEnv()` (`packages/coding-agent/src/utils/shell.ts:86-139,171-183`). Isso desrespeita `settings.shellPath`, omite `getBinDir()` do `PATH` e quebra no Windows (onde Git Bash não está como `bash` no PATH).
4. **(d) `CHILD_TOOL_NAMES` incompleto em subagentes (`packages/coding-agent/src/extensions/subagent/core/child.ts:156-186`):**
   - O conjunto `CHILD_TOOL_NAMES` (`:156-173`) lista apenas 16 ferramentas e omite `lsp_diagnostics`, `lsp_hover`, `lsp_definition`, `lsp_references`, `lsp_symbols`, `codemode`, `tool_search`, `powershell`, `run`, `task_stop`, `monitor`, `subagent`, `team` e `plugin_skill`. Um agente customizado que declare, por exemplo, `tools: [lsp_definition, lsp_references]` ou `tools: [codemode]` é rejeitado em `unresolvedToolsError()` (`:177-186`) com `"would launch with zero tools"`.
5. **(e) Diretório hardcoded em `calm-statusline.mjs` (`packages/coding-agent/resources/statusline/calm-statusline.mjs:18,138`):**
   - `themePalette()` (`:18`) e `reserveTokens()` (`:138`) fixam o default `path.join(os.homedir(), '.nycode', 'agent')`, ignorando `process.env.NYCODE_CODING_AGENT_DIR` (respeitado pelo core em `src/config.ts`). Em perfis alternativos ou ambientes isolados, a status line lê tema e `reserveTokens` do diretório errado.
6. **(f) Sequestro de `ctrl+r` em modo Vim Normal e rejeição de `"$schema"` em `/keybindings`:**
   - `packages/coding-agent/src/extensions/ui/editor.ts:408-411`: `if (matchesKey(data, "ctrl+r")) { this.openHistory?.(); return; }` roda antes do tratamento de modo Vim (`:435`), impedindo o **redo** padrão do Vim (`Ctrl+R` em modo Normal).
   - `packages/coding-agent/src/extensions/dev-commands/keybindings.ts:14-32`: `validateKeybindings()` testa toda chave contra `ID_SHAPE = /^(app|tui)\.[A-Za-z][\w.]*$/`, emitindo warning espúrio `Id desconhecido: "$schema"` em arquivos com `"$schema"` válido.

---

## Diferença concreta

| Bug | Estado atual no `nycode` (`34ac275fc`) | Estado após correção |
|---|---|---|
| (a) `output-styles` | `/output-style Default` retorna erro; picker não lista `Default` | `Default` disponível no autocomplete, comando e picker; limpa `outputStyle` |
| (b) `lsp` | Sleep fixo 1.500 ms/edit; `lsp_diagnostics` só lê cache; JSON sem teto | Espera orientada a `publishDiagnostics` (teto 1.500 ms); sync sob demanda em `lsp_diagnostics`; truncamento via `truncateHead` |
| (c) `run` / `monitor` | `spawn("bash", ...)` hardcoded; ignora `shellPath` e falha no Windows | Usa `getShellConfig(shellPath)` + `getShellEnv()` |
| (d) `CHILD_TOOL_NAMES` | Rejeita subagentes que listem `lsp_*`, `codemode`, `powershell`, `run`, `monitor`, etc. | Inclui todas as ferramentas built-in e de extensões embutidas |
| (e) `calm-statusline.mjs` | Fixa `~/.nycode/agent` em `:18` e `:138` | Respeita `NYCODE_CODING_AGENT_DIR` (com fallback `~/.nycode/agent`) |
| (f) Vim `ctrl+r` & `/keybindings` | `ctrl+r` abre histórico até em Vim Normal; `"$schema"` gera warning | Vim Normal entrega `ctrl+r` ao redo; `"$schema"` (string) aceito sem warning |

---

## Benefício

1. **Redução imediata de ~1,4 s de latência por edição em projetos com LSP** (troca de sleep cego de 1.500 ms por retorno assim que `publishDiagnostics` chega) e fim dos falsos `"no diagnostics recorded"` em arquivos não editados.
2. **Proteção de contexto sem alterar prompts:** truncar saídas gigantes de `lsp_references`/`lsp_symbols` impede estouros acidentais de janela em monorepos.
3. **Portabilidade Windows e respeito a `shellPath` / `NYCODE_CODING_AGENT_DIR`:** `run`, `monitor` e `calm-statusline` passam a funcionar de forma consistente em Windows, perfis múltiplos e testes isolados.
4. **Ergonomia correta no TUI:** usuários voltam facilmente a `/output-style Default`, fazem redo com `Ctrl+R` no modo Vim Normal e mantêm `"$schema"` em `keybindings.json` sem falsos avisos.
5. **Desbloqueio de subagentes especialistas:** agentes focados em `lsp_*`, `codemode`, `run`, `monitor` ou `powershell` deixam de ser bloqueados falsamente por `unresolvedToolsError()`.

---

## Custo

- **Tokens / turno:** `0` (nenhuma alteração em system prompt ou tool schemas; truncamento LSP só atua em respostas patologicamente grandes > 50 KB / 2.000 linhas).
- **Latência:** **ganho líquido** em edições com LSP (até `-1.450 ms` por edição quando o servidor responde rápido); zero sobrecarga nos demais 5 itens.
- **Manutenção:** muito baixa — ~120 linhas de diff cirúrgico distribuídas em 8 arquivos independentes, todos cobertos por testes unitários diretos.

---

## Riscos

1. **Race em servidores LSP que publicam dois `publishDiagnostics` seguidos (ex.: sintático rápido + semântico 80 ms depois):** retornar no milissegundo exato da 1ª notificação pode perder diagnósticos de tipo se o servidor ainda estiver analisando.
   - *Mitigação:* após receber o primeiro `publishDiagnostics` com `version` compatível (ou timestamp posterior ao `didChange`/`didSave`), aguardar uma janela curta de coalescência (ex.: `100 ms`, cancelada se chegar outro ou se estourar o teto `diagnosticsWaitMs`) — entregando o resultado em ~120–200 ms em vez de 1.500 ms fixos.
2. **Diferença de login shell `-lc` em `run/shell.ts` vs `getShellConfig()` (`-c`):** comandos em `run` podem depender de variáveis de login shell em alguns ambientes Unix, enquanto no Windows `Git Bash` e `sh` aceitam `-c` (e WSL legado usa `-s` via stdin).
   - *Mitigação:* preservar `-lc` somente quando o executável resolvido por `getShellConfig()` é `bash` não-WSL-legado (ou usar `getShellConfig().args` diretamente de forma consistente com `core/tools/bash.ts`, documentando no teste). Usar sempre `getShellEnv()` para garantir `getBinDir()` no `PATH`.
3. **Usuários Vim acostumados a `Ctrl+R` para busca de histórico em Normal mode:**
   - *Mitigação:* `Ctrl+R` em **Insert mode** continua abrindo a busca de histórico (e fora do modo Vim permanece idêntico); em **Normal mode** segue a convenção universal do Vim (`Ctrl+R` = redo; `u` = undo).

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os 6 defeitos foram identificados por inspeção direta do código-fonte do `nycode` (`34ac275fc`), contrastados apenas com o comportamento documentado em `code.claude.com/docs/en/{output-styles,keybindings,interactive-mode,statusline,sub-agents,tools-reference}`. Nenhum código da Anthropic é copiado ou consultado.

---

## Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/extensions/output-styles/index.ts` (`:267-318`): tratar `"Default"` (case-insensitive) como opção built-in no autocomplete, comando e picker; ao selecionar `"Default"`, setar `activeName = undefined` e remover a chave `outputStyle` de `localSettingsPath` (preservando demais chaves).
2. `packages/coding-agent/src/extensions/lsp/index.ts` (`:43,158-162,218-249,368-373,583-628,686-689`):
   - Adicionar `waitForUpdate(serverId, root, file, sinceMs, maxWaitMs, signal)` em `DiagnosticsStore` com listeners notificados em `set()` e coalescência de 100 ms, substituindo o `delay()` fixo na linha `:588`.
   - Tornar `diagnosticsForPath()` assíncrono (`updateDiagnosticsForFile` ou sync `openOrChange` + `waitForUpdate` quando o arquivo ainda não estiver aberto ou `mtime` mudou desde `updatedAt`).
   - Em `formatUnknownResult()` (`:158-162`), aplicar `truncateHead` (`core/tools/truncate.ts`) com aviso de truncamento quando exceder `DEFAULT_MAX_LINES` ou `DEFAULT_MAX_BYTES`.
3. `packages/coding-agent/src/extensions/run/shell.ts` (`:183`) e `packages/coding-agent/src/extensions/monitor/index.ts` (`:96`):
   - Substituir `spawn("bash", ...)` por `getShellConfig(shellPath)` e `env: getShellEnv()` (lendo `shellPath` das settings do usuário quando disponível; tratar `commandTransport === "stdin"` igual a `core/tools/bash.ts`).
4. `packages/coding-agent/src/extensions/subagent/core/child.ts` (`:156-186`):
   - Completar `CHILD_TOOL_NAMES` com `powershell`, `lsp_diagnostics`, `lsp_hover`, `lsp_definition`, `lsp_references`, `lsp_symbols`, `codemode`, `tool_search`, `run`, `task_stop`, `monitor`, `subagent`, `team`, `plugin_skill`.
5. `packages/coding-agent/resources/statusline/calm-statusline.mjs` (`:18,138`):
   - Adicionar `resolveAgentDir(env = process.env)` usando `env.NYCODE_CODING_AGENT_DIR` (expandindo `~/` quando presente) com fallback `path.join(os.homedir(), '.nycode', 'agent')`, usado como default em `themePalette()` e `reserveTokens()`.
6. `packages/coding-agent/src/extensions/ui/editor.ts` (`:408-411`) e `packages/coding-agent/src/extensions/dev-commands/keybindings.ts` (`:14-32`):
   - Em `editor.ts:408`: restringir `openHistory` a `if (matchesKey(data, "ctrl+r") && !(this.vim.enabled && this.mode === "normal"))`, e garantir que o handler Vim Normal processe `ctrl+r` chamando o redo do histórico de edição.
   - Em `dev-commands/keybindings.ts:27-31`: aceitar `id === "$schema"` (exigindo apenas `typeof v === "string"`, sem warning de `ID_SHAPE`).

### Contrato

- **(a) Output style `"Default"`:** `/output-style default` (case-insensitive) limpa `activeName` (volta ao prompt padrão no turno seguinte) e remove `outputStyle` de `.claude/settings.local.json` (respeitando a mesma guarda de confiança do [Achado 03](03-fechar-brechas-guard-bypass-e-env-pinning.md)).
- **(b) LSP:**
  - `updateDiagnosticsForFile` retorna em ≤ `100 ms` após a chegada do `publishDiagnostics` (ou no teto `diagnosticsWaitMs` caso o servidor não publique nada).
  - `lsp_diagnostics` em arquivo válido ainda não editado abre o documento no servidor compatível, aguarda diagnósticos e os devolve formatados.
  - `formatUnknownResult` garante saída ≤ `DEFAULT_MAX_LINES` (2.000) e ≤ `DEFAULT_MAX_BYTES` (50 KB), com rodapé indicando truncamento.
- **(c) Shell em `run` e `monitor`:** ambos resolvem shell via `getShellConfig()` + `getShellEnv()` exatamente como `core/tools/bash.ts`.
- **(d) `CHILD_TOOL_NAMES`:** qualquer ferramenta registrada em `core/tools/index.ts` ou nas extensões embutidas em `extensions/index.ts` passa em `unresolvedToolsError()`.
- **(e) `calm-statusline.mjs`:** se `NYCODE_CODING_AGENT_DIR=/custom/dir`, tanto `themePalette()` quanto `reserveTokens()` leem de `/custom/dir/settings.json` e `/custom/dir/themes/`.
- **(f) Vim e `/keybindings`:** em modo Vim Normal, `u` desfaz e `Ctrl+R` refaz; `validateKeybindings('{"$schema":"https://...","app.exit":"ctrl+q"}')` retorna `{ errors: [], warnings: [] }`.

### Passos

1. Aplicar as 6 correções independentes nos arquivos listados acima.
2. Garantir que `extensions/lsp/index.ts` descarte listeners pendentes em `DiagnosticsStore` no `session_shutdown` e em `signal.abort` (zero vazamento de timers/promessas).
3. Verificar se a máquina de estados Vim em `extensions/claude-compat/vim/` já possui pilha de redo ou se precisa armazenar o snapshot de `undo` para `ctrl+r`; implementar redo se ausente.
4. Adicionar testes unitários focados para cada um dos 6 itens.

### Testes

- `packages/coding-agent/test/extensions/output-styles.test.ts`: selecionar `Concise` e depois voltar para `Default` (via argumento e via picker), verificando remoção da chave persistida e ausência de seção `output_style` no turno seguinte.
- `packages/coding-agent/test/extensions/lsp.test.ts`:
  - Mock de servidor LSP publicando `publishDiagnostics` em 20 ms: confirmar que `updateDiagnosticsForFile` resolve em < 300 ms (muito abaixo dos 1.500 ms anteriores).
  - Chamar `lsp_diagnostics` em arquivo nunca editado na sessão e receber os diagnósticos publicados.
  - Payload de `lsp_references` com 5.000 itens retorna truncado dentro de 50 KB / 2.000 linhas.
- `packages/coding-agent/test/extensions/run-shell.test.ts` e `monitor.test.ts`: validar que `getShellConfig()` e `getShellEnv()` são usados no spawn (incluindo `shellPath` customizado).
- `packages/coding-agent/test/extensions/subagent-child.test.ts`: `unresolvedToolsError` retorna `undefined` para agentes declarando `tools: ["lsp_definition"]`, `tools: ["codemode"]`, `tools: ["powershell"]`, `tools: ["run"]`, `tools: ["monitor"]`, `tools: ["subagent"]`, `tools: ["team"]`, `tools: ["plugin_skill"]`.
- `packages/coding-agent/resources/statusline/*.test.mjs` (rodado via `node --test`): testar `themePalette` e `reserveTokens` com `NYCODE_CODING_AGENT_DIR` apontando para diretório temporário com tema e `reserveTokens` customizados.
- `packages/coding-agent/test/extensions/ui-editor-vim.test.ts` e `dev-commands-keybindings.test.ts`: testar `u` + `ctrl+r` em Vim Normal (vs `ctrl+r` em Insert abrindo histórico) e `validateKeybindings` aceitando `"$schema"` string e rejeitando `"$schema"` não-string.
- Verificação padrão: `npm run check` e `./test.sh` limpos.

### Plano de eval

N/A — Achado **Classe A**. Nenhuma mudança em prompts, schemas ou defaults do modelo (`0` tokens extras). O `bench-pr` obrigatório para código em `packages/*/src/**` valida ausência de regressão.

---

## Critério de aceite

1. `/output-style Default` funciona no comando, autocomplete e picker e restaura o estilo padrão.
2. LSP pós-edição não faz sleep fixo de 1.500 ms quando `publishDiagnostics` chega cedo; `lsp_diagnostics` sincroniza arquivos não editados; `formatUnknownResult` trunca saídas acima de 50 KB / 2.000 linhas.
3. `run/shell.ts` e `monitor/index.ts` usam `getShellConfig()` + `getShellEnv()` sem `"bash"` hardcoded.
4. `CHILD_TOOL_NAMES` inclui todas as ferramentas válidas das extensões embutidas.
5. `calm-statusline.mjs` respeita `NYCODE_CODING_AGENT_DIR` em `themePalette` e `reserveTokens`.
6. Modo Vim Normal processa `ctrl+r` como redo e `validateKeybindings` aceita `"$schema"` sem warning.
7. `npm run check`, `./test.sh`, `node --test packages/coding-agent/resources/statusline/*.test.mjs` e `bench-pr` verdes.

---

## Rollback

- Cada um dos 6 itens é isolado em seu próprio módulo e sem alteração de formato de dados persistidos; qualquer item pode ser revertido individualmente com `git revert` sem efeito colateral sobre os demais.
