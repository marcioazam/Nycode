# Ficha 29 — pi-btw (v0.8.1)

## 1. Metadados e Rastreabilidade

| Campo | Valor |
| --- | --- |
| Pacote npm | `pi-btw` (`0.8.1`) |
| Repositório | `dbachelder/pi-btw` ([GitHub](https://github.com/dbachelder/pi-btw)) |
| Autor | Dan Bachelder |
| Categoria | `ui-tui` |
| Ranking / Score | `#29` (`55.74`; `36.527` downloads/mês; `228` stars) |
| Licença | `MIT` (`package/package.json:6`, `package/LICENSE:1-21`) |
| Tarball / SHA-256 | `pi-btw-0.8.1.tgz` / `30d3e7cdfed56ac7f2c65a95e358e5eecc26910e1d287a61cfc5ce4b83df669c` |
| Commit upstream (`git_head`) | `374465f0a2bd3df502c4f981405e61567d92046b` |
| Diretório auditado | `~/source/pi-ext-ref/29-pi-btw/pkg/package/` |
| Baseline nycode | Worktree limpa no SHA `34ac275fc` |
| Dependências runtime | Nenhuma (`0`); apenas `peerDependencies` em `@earendil-works/pi-{ai,coding-agent,tui}` `>=0.85.1 <2` |
| Scripts de lifecycle npm | Nenhum (`package/package.json:33-36` contém apenas `test` e `typecheck`) |

## 2. Inventario e Cobertura de Leitura

O tarball contém 8 arquivos regulares reconciliados (`tar_regular_files_count = 8`, `extracted_files_count = 8`): 7 arquivos textuais de código, documentação e definição de fluxo (4.079 LOC) e 1 imagem binária (`package/docs/btw-overlay.png`, 253.415 bytes). Todos os 7 arquivos textuais foram lidos integralmente via `read_file` (100% de cobertura).

| Arquivo | LOC | Tipo | Leitura |
| --- | ---: | --- | --- |
| `package/package.json` | 58 | Manifesto npm + Pi | 100% (`L1-L58`) |
| `package/LICENSE` | 21 | Licença MIT | 100% (`L1-L21`) |
| `package/README.md` | 349 | Documentação | 100% (`L1-L349`) |
| `package/skills/btw/SKILL.md` | 200 | Guia operacional carregável | 100% (`L1-L200`) |
| `package/extensions/btw-extension-tools.ts` | 129 | Carga opt-in de extensões no filho | 100% (`L1-L129`) |
| `package/extensions/btw-ssh-workspace.ts` | 254 | Adaptador SSH opcional | 100% (`L1-L254`) |
| `package/extensions/btw.ts` | 3.068 | Extensão principal e overlay TUI | 100% (`L1-L3068`) |
| `package/docs/btw-overlay.png` | 0 | Screenshot PNG (253 KB) | Binário não-código |

## 3. Funcao e Arquitetura

`pi-btw` implementa um canal paralelo de conversa lateral (`/btw` e alias `/side`) executado como uma **sub-sessão real do Pi** (`createAgentSession`, `package/extensions/btw.ts:2099-2208`), com estado próprio em memória (`SessionManager.inMemory(ctx.cwd)`, `package/extensions/btw.ts:2124`), streaming de eventos e ferramentas configuráveis, rodando em paralelo enquanto o agente principal permanece ocupado.

### Modos de sessão e fronteiras de capacidade

O estado de thread distingue três modos (`BtwThreadMode`, `package/extensions/btw.ts:195`), com conjuntos de ferramentas definidos estruturalmente em `BTW_TOOLS_BY_MODE` (`package/extensions/btw.ts:494-498`):

1. **`contextual`** (`/btw`, `/side`, `/btw:new`): herda o ramo atual da sessão principal via `buildSessionContext` (`package/extensions/btw.ts:517-542`), removendo notas visíveis `btw-note` e declarações `toolsAdded`/`toolsRemoved` do pai (`withoutParentToolDeclarations`, `package/extensions/btw.ts:500-507`), e expõe `read`, `bash`, `edit`, `write`.
2. **`tangent`** (`/btw:tangent`): não herda mensagens da sessão principal (`mode === "tangent"` pula o seeding do ramo), mantendo as mesmas quatro ferramentas locais.
3. **`readonly`** (`/btw:ask`): herda o ramo principal, mas restringe a sessão filha estruturalmente a `read`, `grep`, `find`, `ls` e nunca carrega extensões opt-in (`package/extensions/btw.ts:2109`).

Ao trocar entre modos, o estado lateral é limpo e a sub-sessão filha é recriada (`package/extensions/btw.ts:2380-2429`) para não misturar fronteiras de contexto ou capacidade. O loader de recursos filho (`createBtwResourceLoader`, `package/extensions/btw.ts:322-364`) reaproveita o system prompt do pai sem o rodapé dinâmico de data/cwd (`stripDynamicSystemPromptFooter`, `package/extensions/btw.ts:312-320`) e injeta um bloco `<btw_capabilities>` declarando de forma autoritativa workspace e ferramentas ativas.

### Persistência oculta, notas visíveis e handoff

- **Estado oculto na árvore da sessão**: turnos concluídos, resets e overrides de modelo/thinking são persistidos via `pi.appendEntry(...)` com tipos próprios (`btw-thread-entry`, `btw-thread-reset`, `btw-model-override`, `btw-thinking-override`, `package/extensions/btw.ts:58-62, 2070, 2089, 2618, 2853`) e reidratados por `restoreThread` em `session_start` e `session_tree` (`package/extensions/btw.ts:2623-2691`).
- **Notas visíveis (`--save`)**: gravam uma mensagem customizada `btw-note` (`saveVisibleBtwNote`, `package/extensions/btw.ts:1253-1277`) renderizada por `registerMessageRenderer` (`package/extensions/btw.ts:2975-3018`), mas excluída do contexto do LLM principal pelo hook `context` (`package/extensions/btw.ts:3020-3024`).
- **Devolução ao agente principal**: `/btw:inject` (`package/extensions/btw.ts:2503-2530`) envia a transcrição completa extraída da sub-sessão (`extractBtwHandoffThread`, `package/extensions/btw.ts:1203-1251`); `/btw:summarize` (`package/extensions/btw.ts:2532-2560, 2918-2965`) instancia uma sessão descartável sem ferramentas (`tools: []`) e com `thinkingLevel: "off"` para condensar a conversa antes de enviá-la via `pi.sendUserMessage` (ou como `followUp` se o pai estiver ocupado, `package/extensions/btw.ts:2967-2973`).

### Overlay TUI não-capturante e usabilidade

`BtwOverlayComponent` (`package/extensions/btw.ts:1320-1731`) abre ancorado em `top-center` com `nonCapturing: true` (`package/extensions/btw.ts:1802-1816`), mantendo a sessão principal visível ao fundo. Recursos principais:

- Alternância de foco sem fechar o overlay (`Alt+/`, `Super+/`, `Ctrl+Alt+W`, configuráveis por `PI_BTW_FOCUS_KEYS`, `package/extensions/btw.ts:63-169, 1776-1789`).
- Modo largura total sem bordas verticais (`Alt+w`, `package/extensions/btw.ts:172-176, 1485-1515, 1818-1837`), projetado para que seleção por arraste do terminal (`Shift+drag`) copie apenas o texto do diálogo sem capturar `│` nas laterais.
- `Esc` em dois estágios (`dismissOrAbortOverlaySession`, `package/extensions/btw.ts:1955-1966`): o primeiro aborta o streaming mantendo a transcrição parcial legível; o segundo fecha o overlay.
- Autocompletar inline de comandos `/btw*` no composer (`package/extensions/btw.ts:1445-1483`) e roteamento de comandos slash comuns diretamente para `session.prompt(...)` do filho.
- Renderização de streaming orientada a eventos (`handleBtwSessionEvent`, `package/extensions/btw.ts:1857-1903`), exibindo badges para usuário, thinking, chamadas e resultados truncados de ferramentas (`buildOverlayTranscript`, `package/extensions/btw.ts:1039-1166`).

### Extensões opt-in e workspace SSH

- `package/extensions/btw-extension-tools.ts:55-129` lê `~/.pi/agent/btw.json` e (apenas quando `ctx.isProjectTrusted()` é verdadeiro) `.pi/btw.json`, instala pacotes `npm:`/`git:` num diretório isolado `<agentDir>/btw` e rejeita caminhos locais já carregados no pai para impedir compartilhamento de estado de módulo (`btw-extension-tools.ts:108-115`). Colisões de nomes de tools com built-ins abortam a criação do filho (`package/extensions/btw.ts:2171-2183`).
- `package/extensions/btw-ssh-workspace.ts:93-254` integra opcionalmente (`"workspace": "ssh"`) o transporte de `@99percentpeople/pi-ssh-remote`, abrindo uma conexão própria para as 4 tools (ou 4 read-only em `/btw:ask`) e invalidando a thread se o evento `ssh-remote:environment` disparar ou a conexão cair.

## 4. Superficie Pi (Hooks, Tools, Comandos e Custo de Tokens o200k_base)

### Manifesto e registros

Manifesto em `package/package.json:37-45`: `extensions: ["./extensions/btw.ts"]`, `skills: ["./skills"]`.

| Superfície | Quantidade | Itens verificados (`arquivo:linha`) |
| --- | ---: | --- |
| Hooks `pi.on(...)` | 4 | `context` (`btw.ts:3020`), `session_start` (`btw.ts:3026`), `session_tree` (`btw.ts:3030`), `session_shutdown` (`btw.ts:3034`) |
| Eventos internos `pi.events.on` | 1 | `ssh-remote:environment` (`btw-ssh-workspace.ts:121`, apenas quando `workspace: "ssh"`) |
| Tools no agente principal | 0 | Nenhuma tool registrada no agente principal |
| Comandos slash | 10 | `/btw`, `/side`, `/btw:tangent`, `/btw:ask`, `/btw:new`, `/btw:clear`, `/btw:inject`, `/btw:summarize`, `/btw:model`, `/btw:thinking` (`btw.ts:45-56, 3059-3066`) |
| Atalhos (`registerShortcut`) | 4 padrão | `alt+/`, `super+/`, `ctrl+alt+w` (`btw.ts:63, 3040-3047`, sobrescrevíveis por `PI_BTW_FOCUS_KEYS`) e `alt+w` (`btw.ts:172, 3049-3057`) |
| Renderizador de mensagem | 1 | `btw-note` (`btw.ts:2975-3018`) |
| Entradas customizadas de sessão | 4 | `btw-thread-entry`, `btw-thread-reset`, `btw-model-override`, `btw-thinking-override` (`btw.ts:59-62`) |

### Custo de tokens (`o200k_base`)

- `o200k_skill_tokens`: **1.189 tokens** (corpo completo de `package/skills/btw/SKILL.md:1-200`, carregado apenas quando acionado; no prompt inicial entra somente o cabeçalho `name` + `description` de ~45 tokens).
- `o200k_prompt_tokens`: **0 tokens** (não injeta texto no system prompt do agente principal; os prompts `BTW_SYSTEM_PROMPT` e `BTW_SUMMARIZE_SYSTEM_PROMPT` de `package/extensions/btw.ts:180-189` só existem dentro da sub-sessão lateral).
- `o200k_tool_desc_tokens_est`: **175 tokens** (estimativa das descrições de comandos; zero schemas de tools no agente principal).

## 5. Trechos-Chave Comentados

### 5.1 Fronteira estrutural de ferramentas por modo (`package/extensions/btw.ts:494-498`)

```ts
const BTW_TOOLS_BY_MODE: Record<BtwThreadMode, readonly string[]> = {
  contextual: ["read", "bash", "edit", "write"],
  tangent: ["read", "bash", "edit", "write"],
  readonly: ["read", "grep", "find", "ls"],
};
```

Em `/btw:ask`, o bloqueio de escrita é imposto na lista real de tools passadas a `createAgentSession` (e extensões opt-in são forçadas para `[]` em `btw.ts:2109`), não apenas via instrução de prompt.

### 5.2 Modo largura total sem bordas laterais para cópia limpa (`package/extensions/btw.ts:1485-1500`)

```ts
  private get borderless(): boolean {
    // Full-width mode drops the vertical bars and corner glyphs so a terminal
    // Shift+drag selection captures only the dialog's own text — with side
    // borders, the leftmost/rightmost columns would land inside the drag.
    return this.getWidthMode() === "full";
  }

  private frameLine(content: string, innerWidth: number): string {
    const truncated = truncateToWidth(content, innerWidth, "");
    const padding = Math.max(0, innerWidth - visibleWidth(truncated));
    if (this.borderless) {
      return `${truncated}${" ".repeat(padding)}`;
    }
    return `${this.theme.fg("border", "│")}${truncated}${" ".repeat(padding)}${this.theme.fg("border", "│")}`;
  }
```

Solução simples e eficaz para um problema real de terminais ao selecionar texto em overlays modais.

### 5.3 Esc em dois estágios: abortar primeiro, dispensar depois (`package/extensions/btw.ts:1955-1966`)

```ts
  async function dismissOrAbortOverlaySession(): Promise<void> {
    const sessionRuntime = activeBtwSession;
    if (sessionRuntime?.session.isStreaming && !sessionRuntime.abortPromise) {
      setOverlayStatus("⏹ Aborting. Press Esc again to dismiss the BTW overlay.");
      await requestBtwSessionAbort(sessionRuntime);
      if (activeBtwSession === sessionRuntime && overlayRuntime) {
        setOverlayStatus("⏹ Aborted. Press Esc again to dismiss the BTW overlay.");
      }
      return;
    }
    await dismissOverlaySession();
  }
```

Evita perda acidental da transcrição parcial quando o usuário só quer interromper uma resposta longa.

### 5.4 Isolamento de extensões opt-in contra reuso de estado de módulo (`package/extensions/btw-extension-tools.ts:97-115`)

```ts
  const agentDir = join(options.agentDir, "btw");
  const settingsManager = SettingsManager.inMemory();
  const packages = new DefaultPackageManager({ cwd: options.cwd, agentDir, settingsManager });
  const selectedPaths = new Set<string>();
  for (const source of options.sources) {
    const resolved = await packages.resolveExtensionSources([source], { temporary: true });
    const paths = resolved.extensions.filter((resource) => resource.enabled).map((resource) => resource.path);
    if (paths.length === 0) throw new Error(`BTW source ${source} did not resolve to any extensions.`);
    for (const path of paths) selectedPaths.add(path);
  }
  const paths = [...selectedPaths];
  const parentPaths = new Set(await Promise.all(options.parentExtensionPaths.map(canonicalPath)));
  for (const path of paths) {
    if (parentPaths.has(await canonicalPath(path))) {
      throw new Error(
        `BTW cannot reload the parent's extension ${path}: Pi can share its module state. Use an npm: or git: source for a separate BTW install.`,
      );
    }
  }
```

Demonstra cuidado real com o fato de ESM/jiti compartilharem singletons de módulo entre sessão pai e filha.

### 5.5 Filtro de notas salvas fora do contexto do LLM principal (`package/extensions/btw.ts:3020-3024`)

```ts
  pi.on("context", async (event) => {
    return {
      messages: event.messages.filter((message) => !isVisibleBtwMessage(message)),
    };
  });
```

Permite gravar notas visíveis no transcript (`--save`) sem poluir o histórico enviado ao modelo principal.

## 6. Vetting de Seguranca (presente-de-grego)

- **Triagem automatizada (`2026-11-29-vetting-grego.json`)**: `0` achados `critical`, `0` `high`, `4` `medium` (os 3 arquivos `.ts` rodando in-process no host Pi + o manifesto `pi` em `package/package.json`). Zero `eval`, zero `child_process.spawn`, zero leitura de credenciais, zero hosts externos no código de execução.
- **Verificação dos `telem_hits`**: as 9 ocorrências apontadas pelo scanner em `package/extensions/btw.ts:109-150` são **falsos positivos** causados pelo identificador `segment` na função `isValidFocusShortcut` / `formatFocusShortcutLabel` (sem relação com telemetria).
- **Riscos reais identificados na leitura integral**:
  1. **Escrita concorrente no workspace por padrão**: `/btw` e `/btw:tangent` expõem `bash`, `edit` e `write` na sub-sessão paralela (`package/extensions/btw.ts:494-498`). Se acionados enquanto o agente principal edita arquivos, podem ocorrer condições de corrida no working tree sem bloqueio coordenado. O modo seguro (`/btw:ask`) exige comando separado em vez de ser o padrão.
  2. **Import dinâmico do provedor de `read` no modo SSH**: `package/extensions/btw-ssh-workspace.ts:98-105` resolve `source = pi.getAllTools().find(t => t.name === "read")?.sourceInfo.path` e executa `await import(pathToFileURL(source).href)`. Embora restrito a `"workspace": "ssh"` em `btw.json` e limitado a um arquivo já carregado no processo pai, acopla confiança à origem da tool `read` sem validar assinatura ou pacote esperado.
  3. **Instalação sob demanda de pacotes em `btw.json`**: `DefaultPackageManager.resolveExtensionSources` (`package/extensions/btw-extension-tools.ts:102`) pode baixar/instalar pacotes `npm:` ou `git:` listados em `btw.json`. A mitigação existe para repositórios não confiáveis (`options.projectTrusted` em `btw-extension-tools.ts:61, 74` ignora `.pi/btw.json` fora de projetos aprovados).
  4. **Escrita direta de mouse tracking SGR**: em modo não-fullscreen, `package/extensions/btw.ts:1414-1416` escreve `\x1b[?1000h\x1b[?1006h` direto em `tui.terminal.write` e só desliga em `dispose()` (`btw.ts:1542-1546`); uma falha abrupta pode deixar o terminal em modo mouse.

Classificação de segurança: **limpo / baixo risco** (sem malícia, zero telemetria, zero scripts de install, código enxuto e legível).

## 7. Comparacao Direta vs nycode

O nycode já embarca o comando `/btw` em `packages/coding-agent/src/extensions/ui/btw.ts:1-136`, mas com escopo muito mais limitado do que `pi-btw`:

| Capacidade | `pi-btw` (`v0.8.1`) | nycode (`packages/coding-agent/src/extensions/ui/btw.ts`) |
| --- | --- | --- |
| Modelo de execução | Sub-sessão `AgentSession` persistente em memória (`btw.ts:2099-2208`) | Chamada única `ctx.modelRegistry.complete(...)` com `cacheRetention: "none"` (`ui/btw.ts:79-93`) |
| Streaming | Streaming ao vivo de thinking, texto e tool calls (`btw.ts:1857-1903`) | Bloqueante com `BorderedLoader` até finalizar (`ui/btw.ts:76-110`) |
| Conversa multi-turno | Thread contínua com composer inline e histórico oculto por ramo (`btw.ts:2623-2691`) | One-shot: fecha em `Enter`/`Esc` e descarta tudo (`ui/btw.ts:112-130`) |
| Overlay e foco | `nonCapturing: true`, alternância de foco (`Alt+/`) e largura total sem bordas (`Alt+w`) (`btw.ts:1485-1515, 1802-1837`) | Overlay capturante simples sem rolagem nem alternância de foco (`ui/btw.ts:112-130`) |
| Modos e ferramentas | `contextual` (RW), `tangent` (sem contexto, RW) e `readonly` (`/btw:ask`, só leitura) (`btw.ts:494-498`) | Sem ferramentas (seguro contra corrida de escrita, mas não lê arquivos fora do transcript) |
| Handoff para sessão principal | `/btw:inject` e `/btw:summarize` (com `followUp` se ocupado) (`btw.ts:2503-2560, 2967-2973`) | Ausente |
| Override de modelo/thinking | `/btw:model` e `/btw:thinking` com persistência no ramo (`btw.ts:2064-2097`) | Usa sempre `ctx.model` sem override (`ui/btw.ts:67`) |
| Contexto do ramo | `buildSessionContext` completo filtrando notas BTW (`btw.ts:517-542`) | Transcrição achatada em texto com teto de `200_000` chars e `500` chars por tool result (`ui/btw.ts:14-15, 37-59`) |

Ponto decisivo de engenharia: a infraestrutura TUI necessária para evoluir o `/btw` nativo **já existe** em `packages/tui/src/tui.ts` — `OverlayOptions.nonCapturing` (`tui.ts:302`), `OverlayAnchor` `"top-center"` (`tui.ts:233`), `OverlayHandle.focus()/unfocus()/isFocused()` (`tui.ts:322-337`) e eventos normalizados de mouse (`TuiMouseEvent`, `tui.ts:32-51`), o que inclusive dispensa o hack de `\x1b[?1000h` de `pi-btw`. Além disso, no nycode os atalhos devem viver em `KEYBINDINGS` (`packages/coding-agent/src/core/keybindings.ts`) em vez de variáveis de ambiente hardcoded, e o modo **read-only** (`read`/`grep`/`find`/`ls` ou sem tools) deve ser o padrão para evitar corridas de escrita com o agente principal em paralelo.

## 8. Veredito

- **Ação**: `MELHORAR existente`
- **Classe**: `A`

**Justificativa**: `packages/coding-agent/src/extensions/ui/btw.ts` hoje entrega apenas uma consulta one-shot bloqueante sem streaming, sem follow-up e sem devolução de resultado. `pi-btw` valida um fluxo lateral muito superior (conversa contínua em overlay não-capturante com alternância de foco, largura total sem bordas verticais para cópia limpa, `Esc` em dois estágios, `/btw:tangent`, `/btw:inject` e `/btw:summarize`, e persistência oculta no ramo). A recomendação é evoluir `packages/coding-agent/src/extensions/ui/btw.ts` em implementação clean-room aproveitando os primitivos nativos de `@nycode/tui`, mantendo leitura-apenas como padrão seguro em paralelo e registrando atalhos via `KEYBINDINGS`.
