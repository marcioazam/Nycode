# Auditoria SOTA de `packages/tui` (2026-12-09)

Pedido do dono: `/soteiros` em `packages/tui`, em todas as pastas, e depois "continue" para executar. A auditoria leu
`origin/main` `2e2649f4e` com 7 lanes só de leitura: L1 (entrada do terminal e código nativo), L2a (ANSI, imagem e cor),
L2b (Markdown e LaTeX), L3 (render e layout), L4 (editor e autocomplete), L5 (testes e gates) e L6 (dependências,
empacotamento, docs e nativo). Cada achado do escopo foi relido no código antes do plano. O plano aprovado (T3, 21
tarefas) ficou em `~/.nycode/agent/plans/2026-12-09-01a25ca0.md`. Esse arquivo é da sessão e o próximo plano o regrava,
então as decisões que valem para o código estão copiadas no Log de decisões.

A execução roda no worktree da branch `fix/tui-soteiros-2026-12-09`, criado de `origin/main`
`2e2649f4e643e7df62b17261e817f09a24bcb4b8`, o mesmo commit da auditoria. As âncoras `arquivo:linha` deste registro valem
para esse commit, menos as que apontam código novo deste PR (o reescaneio em NOTES, o Contrato do PR #459 e as
Revisões), que valem para o head do PR; `src/` e `test/` são `packages/tui/src` e `packages/tui/test`.

## Progresso

- [x] 1. Criar worktree e registro da auditoria
- [x] 2. L2b-01: referência numérica no Markdown
- [x] 3. L2b-03: guarda de largura nas listas
- [x] 4. L2b-02: medir ênfase quadrática
- [x] 5. L1-01a: teto do buffer pendente da entrada
- [x] 6. L1-01b/c: paste após o fim e marcadores
- [x] 7. `drainInput` monotônico e write log 0600
- [x] 8. L5-04: testes do decode Kitty fora da faixa
- [x] 9. L2a-01: regex de largura sem backtracking
- [x] 10. L2a-03: imagem só com alfabeto base64
- [x] 11. L3-01: logs de debug com modo 0600
- [x] 12. L4-01: menu de autocomplete sem escapes
- [x] 13. Cliques com relógio monotônico
- [x] 14. Vermelho/verde por tarefa (scripts /tmp)
- [x] 15. README, CHANGELOG, MEMORY e registro
- [x] 16. Revisões: security, code, test e doces
- [x] 17. E2E no tmux (nome de arquivo e entrada)
- [ ] 18. Commits e gate único
- [ ] 19. Entrega via git-delivery (PR sem merge)
- [ ] 20. Captura no cofre de notas e memória
- [ ] 21. Revisão final do plano (plan-reviewer)

As caixas 18 a 21 ficam abertas no commit `docs(tui)`: o gate e a entrega rodam depois dele, e nada no repositório muda
depois do gate (Verificação).

## Escopo

12 achados em 12 tarefas de código e docs, teste primeiro, num PR sem merge:

| Achado | Severidade | Tarefa | Lacuna |
|:-|:-|:-|:-|
| L2b-01 | alta | 2 | o marked decodifica `&#27;`, `&#x1b;` e `&#x9b;` depois do sanitizador da fonte, e o ESC chega ao terminal |
| L2b-03 | alta, a medir | 3 | listas aninhadas sem a guarda de largura que o blockquote tem |
| L2b-02 | alta, a medir | 4 | só medição da ênfase quadrática (D3) |
| L1-01a | média | 5 | buffer pendente da entrada sem teto |
| L1-01b | média | 6 | paste que continua depois de um marcador de fim, sem teto |
| L1-01c | média | 6 | marcador de paste que sobrevive à remoção em passe único (achado da revisão do plano; era o L1-04 b) |
| L1-07 e write log | baixa | 7 | `drainInput` mede com `Date.now()`; `NYCODE_TUI_WRITE_LOG` cria o arquivo sem modo 0600 |
| L5-04 | média | 8 | só testes: decode Kitty e modifyOtherKeys acima de U+10FFFF |
| L2a-01 | alta, a medir | 9 | regex de largura com alternância sobreposta (backtracking) |
| L2a-03 | média | 10 | dados e `mimeType` de imagem dentro do escape Kitty ou iTerm2 |
| L3-01 | média | 11 | logs de `NYCODE_TUI_DEBUG` e `NYCODE_TUI_DEBUG_REDRAW` criados 0644 |
| L4-01 | alta | 12 | `label` e `description` do autocomplete mostrados com escapes no menu |
| L3-04 e L5-05 | baixa | 13 | multi-clique medido com `Date.now()`, e o ramo de expiração sem teste |
| L6-04 | baixa | 15 | README divergente do código |

Inalterado por desenho: Markdown sem referência a controle, texto inserido pela conclusão (`value`), imagens com base64
válido, respostas curtas do terminal, pastes sem marcador falso, poucos bytes depois do fim real de um paste (viram
teclas, `test/terminal/stdin-buffer-paste.test.ts:244-263`), largura de cada code point (oráculo da tarefa 9) e arquivos
de log que já existem (o modo vale na criação).

## Ledger

Achado, teste que o prova e módulo do commit. A coluna Commit é preenchida na tarefa 18.

| Achado | Tarefa | Teste | Módulo | Commit |
|:-|:-|:-|:-|:-|
| L2b-01 | 2 | `test/markdown/markdown-hardening.test.ts` | markdown | `efdfdc991` |
| L2b-03 | 3 | `test/markdown/blocks/lists.test.ts` | markdown | `efdfdc991` |
| L2b-02 | 4 | medição em `/tmp` (D3) | nenhum | não se aplica |
| L1-01a | 5 | `test/terminal/stdin-buffer.test.ts` | entrada | `95deefcfe` |
| L1-01b e L1-01c | 6 | `test/terminal/stdin-buffer-paste.test.ts` | entrada | `95deefcfe` |
| L1-07 e write log | 7 | `test/terminal/terminal.test.ts` | entrada | `95deefcfe` |
| L5-04 | 8 | `test/keyboard/keys.test.ts` e o patch de mutação | entrada | `95deefcfe` |
| L2a-01 | 9 | `test/ansi-text/visible-width.test.ts` e o oráculo em `/tmp` | largura | `4dd57ae93` |
| L2a-03 | 10 | `test/image/image-fallback-and-hyperlink.test.ts` | imagem | `bdf211280` |
| L3-01 | 11 | `test/tui/render/render-output.test.ts` | logs | `05245ea53` |
| L4-01 | 12 | `test/editor/completion/editor-autocomplete-menu.test.ts` | editor | `6ffddb771` |
| L3-04 e L5-05 | 13 | `tui-alt-screen-overlay-input.test.ts` e `tui-alt-screen-selection.test.ts` | cliques | `6ffddb771` |
| L6-04 | 15 | o `rg` do check da tarefa 15 | docs | `92265ff59` |

## Não feito

Cada item ficou fora por um de três motivos: fora do `packages/tui` (D1), decisão do dono ou rebuild dos binários
nativos. A severidade e a certeza são as da lane.

### Fora do escopo ou com decisão do dono

- **L1-03 e L2a-05, links `file:` abertos no clique (média, 50-55%; o efeito depende do opener do SO).**
  - `src/alt-screen/selection/text-selection.ts:412-415` só testa `isSafeHyperlinkTarget`, cuja allowlist
    (`src/image/image-fallback.ts:29`: `http:`, `https:`, `file:`, `mailto:`) é a da emissão OSC 8.
  - No alt-screen o clique chama o `openBrowser` do coding-agent (`browser/open-browser.ts:10-24`, injetado em
    `modes/interactive/tui-renderer.ts:35`), que roda `open`, `rundll32 url.dll,FileProtocolHandler` ou `xdg-open` sem
    confirmação. Um link `file:///…/x.bat` emitido pelo modelo e clicado pode executar o arquivo no Windows e no macOS.
  - `test/alt-screen/host-callbacks.test.ts:95-112` só recusa `javascript:`.
  - D2: só nota. Proposta: separar a política de emissão da de abertura; o host abre só `http:`, `https:` e `mailto:`, e
    `file:` pede confirmação com o alvo ou só revela no gerenciador de arquivos. Alvo: item 15 de segurança do Electron
    (Fontes).
- **L3-02, transcrição cortada no repaint do ciclo de vida (média, 50%; o alcance é hipótese).**
  - `src/layout/v-stack.ts:14-25` chama `allocateStackSizes(..., undefined, ...)` (`src/layout/stack.ts:143-149`), que
    retorna antes de aplicar `grow`, e uma entrada `basis: 0` vira `minSize`.
  - `coding-agent/src/modes/interactive/chat-viewport.ts:42` usa `{ transcript, basis: 0, grow: 1, minSize: 1 }`, e o
    `renderMainScreenDocument` (`src/alt-screen/tui-alt-screen.ts:381-395`, chamado por `afterTerminalStop` em `:366`)
    mostraria 1 linha da transcrição.
  - Não verificado: se algum `ui.stop()` sem opções (`coding-agent/.../lifecycle.ts:142, 210, 317, 456`) roda com esse
    layout. O #556 muda `stack.ts` e `v-stack.ts`, então fica para depois dele (D1). Teste proposto: `VStack.render` com
    um filho `basis: 0, grow: 1` em `test/layout/layout.test.ts`.
- **L2b-02, ênfase quadrática (alta pela régua de desempenho, condicionada à medição).**
  - `src/markdown/markdown-parser.ts:43-47` usa o `emStrong` do `marked-cjk-friendly` (`dist/index.js:133-143`, laço sem
    limite de fechamento) e um `del` próprio (`:7`) com regex lazy até o fim do parágrafo. O `start()` de
    `src/markdown/latex/latex-tokenizer.ts:192-194` varre o resto do parágrafo a cada fallback de texto.
  - Medido na tarefa 4 (Resultados), corrigido em PR separado (D3). Proposta: cortar o `src` depois do 64º run de
    delimitadores (`del`: 1 KiB) e janelar o `start()` em 4096.
- **L5-01, sem gate de cobertura TS (alta, 90%).** `scripts/ci/run-static.sh:159-165` só lê o `coverage.xml` do Python, e
  o script `test` do tui (`packages/tui/package.json:13`) não mede cobertura. Proposta: c8 com `--all --src src
  --per-file` e Cobertura XML para o `diff-cover` (D1). Este PR mede a cobertura do diff na tarefa 18.
- **L5-02, testes nativos e do fd pulados em silêncio (alta, 75%).** `test/native-clipboard-linux.test.ts:16-21,71` e
  `test/autocomplete/autocomplete-fd-query.test.ts:78` pulam quando falta a dependência; `.github/workflows/ci.yml:102-108`
  instala só `fd-find ripgrep` (sem `xclip`), e o reporter `dot` não mostra skips. Proposta: instalar `xclip` e trocar o
  skip por `skip: !deps && !process.env.NYCODE_REQUIRE_NATIVE_TESTS`, com a variável ligada no job (D1).
- **L5-03, sem limite de tempo (média, 85%).** `.github/workflows/ci.yml` é o único dos 10 workflows sem
  `timeout-minutes`, e o `node:test` tem timeout padrão `Infinity`. Proposta: `timeout-minutes` no job e timeout por
  teste (D1).
- **L2a-02, `stripAnsi` quadrático no coding-agent (alta, 85%).** `coding-agent/src/text/ansi.ts:45`: o corpo OSC
  `[\s\S]*?` não para no próximo ESC. Já é a tarefa 18 (L12-04, "stripAnsi linear") do plano soteiros do
  `packages/coding-agent` (`2026-12-09-01a25926.md`, outra sessão) (D1).
- **L2a-04, C1 e DEL na saída de ferramenta (média, 60%).** `coding-agent/src/text/sanitize-invisible.ts:33` remove só
  C0, e U+0080 a U+009F e DEL sobram. Proposta: a classe `[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFFF9-\uFFFB]` (D1).
- **Dependências (D4).** `@xterm/headless` 5.5.0 → 6.0.0 (L6-07: só testes, major; o Dependabot ignora majors em
  `.github/dependabot.yml:33-36`) e `marked` 18.3.0 → 18.4.1 (cooldown até 2026-12-15 ou depois; bump conjunto com o
  coding-agent e o p2). Mexer no lockfile torna o PR funcional para o bench.
- **L6-03, Node 26 no CI (média, 90%).** `packages/tui/package.json:50-52` e `.github/workflows/ci.yml:35,98,151` usam só
  o Node 22 (Maintenance, EOL 2027-04-30); o 26 é Active LTS desde 2026-10-28. Proposta: matriz 22, 24 e 26 no job de
  testes.
- **L6-06, sem `exports` (baixa, 85%).** `packages/tui/package.json:6,53` só tem `main` e `types`. Proposta: `exports` com
  `types`, `import` e `default`, porque `src/native-module-path.ts:5,19` usa `createRequire(...).resolve("@nycode/tui")`,
  e um `exports` só com `import` o quebraria em silêncio (o `catch` de `:21-23` engole o erro).
- **L6-08, sem LICENSE no pacote (baixa, 70%).** `license: MIT` sem arquivo, e `files` não o lista.
- **L2a-06, `NO_COLOR` e `TERM=dumb` (baixa, 75%).** `src/image/terminal-capabilities.ts:179-181` só conhece `truecolor` e
  `256color`; a regra `NO_COLOR` está copiada em 6 arquivos do coding-agent, e `done-paint.ts:66` trata `NO_COLOR=""`
  como ativo. Muda a UI, o que pede pedido do dono, e o export conflita com o #556.
- **Prebuilds nativos (pedem rebuild).**
  - L1-02 e L6-01 (média): os 6 `native/*/prebuilds/*.node` são ponteiros Git LFS (`.gitattributes:32-37`) de um único
    commit (`7d07ffec8`), sem rebuild, checksum nem toolchain documentada, e nenhum gate os carrega.
  - L1-05 (baixa, 50%): `native/clipboard.h:52-67,113-139` usa símbolos N-API vindos de `dlsym` sem checar NULL e ignora
    o status de `create_string`; `clipboard_copy` não tem teto no macOS nem no Windows.
  - L1-06 e L6-02 (média): `native/linux/build.sh:44,47` usa `-fno-stack-protector` e `--unresolved-symbols=ignore-all`,
    sem `-z relro`, `-z now` e `-z noexecstack` explícitos.
  - L6-05 (baixa): `native/win32/build.mjs:130-201` não usa `/guard:cf` nem `/CETCOMPAT`, e os PE commitados não têm
    GUARD_CF.

### Itens do dono (relatório final)

- Merge do PR; proposta D2 (`file:`); L3-02 depois do #556; gates L5-01 a L5-03; deps de D4 depois do cooldown; Node 26
  no CI; rebuild e proveniência dos prebuilds; `exports`; LICENSE; `NO_COLOR`; `src/tui/tui-base.ts:343`; PR da ênfase
  (D3).
- O `SettingsList` mostra o `label` cru (`src/selection-lists/settings-list.ts:146`). Conferir a origem dos labels nos
  chamadores e limpar na fronteira: `coding-agent/src/modes/interactive/components/settings/settings-selector.ts:514`,
  `.../settings-selector/theme-submenu.ts:195`, `.../settings-selector/warning-settings-submenu.ts:66`,
  `coding-agent/examples/extensions/commands/tools.ts:97` e `apps/p2/src/tui/settings.ts:327`.
- Os `new Marked()` próprios de `coding-agent/src/modes/interactive/components/markdown/mermaid.ts` e
  `apps/p2/src/tui/components/tools/mermaid.ts` não passam pelo `inlineText` sanitizado. Conferir se a saída chega crua ao
  terminal; a L2b leu que o `mermaid.ts` usa só `raw` e `code.text`, e o `lovely-mermaid` limpa controles.

## NOTES

Sem alvo externo, abaixo do limiar de certeza ou decisão de desenho. Nenhum muda neste PR.

- **L1-04 a, fim de paste no fim do pedaço (baixa, 40%).** `src/terminal/stdin-buffer.ts:434-446`: um `ESC[201~` forjado
  que termina a leitura deixa `remaining` vazio, a colagem fecha sem janela de espera e o resto do payload vira teclas. O
  risco B5 está aceito em `docs/audits/2026-11-29-pr459-review.md:82,139`. A parte b (sanitizador de passe único, `:468`)
  virou o L1-01c da tarefa 6.
- **L3-03, busca do alt-screen sem teto (média, 55%, hipótese).** `src/alt-screen/alt-screen-search.ts:131,135-158,175-196`
  e `src/alt-screen/tui-alt-screen.ts:727`: a query e o número de matches não têm limite, e um `new RegExp` "too large"
  dentro do `doRender` subiria como `uncaughtException`. ReDoS rejeitado: a query é escapada (`:124-131`).
- **L4-02, o undo clona o registro de pastes (média, 65%, não medido).** `src/editor/editor-document.ts:223-225` empilha
  `{ state, pastes, pasteCounter }`, e `src/line-editing/undo-stack.ts:12,18` usa `structuredClone` com limite de 1000
  entradas, por contagem e não por bytes.
- **L4-03, autocomplete sem prazo (40%, hipótese).** `src/editor/completion/editor-autocomplete.ts:221-228` serializa com
  `await previousTask`, `src/autocomplete/autocomplete.ts:121` espera `getArgumentCompletions` sem signal, e
  `src/autocomplete/fd-walker.ts:88-90` não tem `timeout`. Nenhum provedor real que nunca resolve foi achado.
- **L4-04, fs síncrono por tecla (55%, não medido).** `src/autocomplete/autocomplete.ts:339,408,421,479-485`: `statSync`,
  `readdirSync` do diretório inteiro e sort sem teto.
- **L2b-04, entidades nomeadas (baixa, 85%).** Só referências numéricas são decodificadas: `&amp;` e `&nbsp;` aparecem
  literais, e um `&` solto num token com referência numérica vira `&amp;`. Decisão de produto.
- **L1-01, reescaneio com marcador de fim em cada pedaço (média, medido na tarefa 6).** Com `\x1b[201~` em todo pedaço,
  `processPasteBuffer` (`src/terminal/stdin-buffer.ts:427`) chama `findPasteEndIndex` (`:257-267`) a cada pedaço, e o V8
  achata a string concatenada a cada busca. O teto de `maxPasteSize` mais um pedaço vale (pico de 4194305), mas 4 MiB em
  1024 pedaços de 4 KiB levam 1012 ms (antes, 1350 ms; `/tmp/tui-paste-probe.mts`, Resultados). Acima do limiar de ~1 s
  do plano; o desenho sem reescaneio (só olhar o pedaço novo e o índice guardado) fica para outro PR.
- **Notas das lanes:**
  - `src/tui/tui-base.ts:343` usa `matchesKey(data, "shift+ctrl+d")` fixo, contra a regra do AGENTS.md (teclas em
    `TUI_KEYBINDINGS`).
  - `src/layout/h-stack.ts:19,24` renderiza cada filho duas vezes: 2^profundidade em HStacks aninhados.
  - `src/image/image.ts:22-41`: o `pngCache` conta entradas (32), não bytes, e o transcodificador roda síncrono no render.
  - `src/terminal/terminal.ts:217-248,314`: `ProcessTerminal.start` não é idempotente (um segundo `start` vaza
    listeners); nenhum caminho de duplo start foi achado.
  - `src/markdown/markdown.ts:126-135` captura todo `RangeError`, inclusive os que não são de pilha, e mostra texto puro
    sem registro.
  - `test/keyboard/keys.test.ts` tem 25 `setKittyProtocolActive(true)` e 51 `false` inline, sem `afterEach`; uma
    asserção falha deixa a flag ligada no resto do arquivo.
  - `test/color/colors.test.ts:45` afirma o fallback de 256 cores só pela forma (`\d+`). `mixColors`, `foregroundAnsi`,
    `backgroundAnsi`, `setCustomBgFn` e `setPaddingX` (`src/components/text.ts:34-44`) não têm teste no tui.
  - Erros engolidos sem registro: `src/native-platform.ts:40-52` (ponteiro LFS, `.node` corrompido e falta de `DISPLAY`
    viram o mesmo `undefined`), `src/autocomplete/fd-walker.ts:112-119` e
    `src/editor/completion/editor-autocomplete.ts:241`.
  - `src/tui/tui-base.ts:312-363`: uma exceção de `handleInput` encerra a sessão. `src/alt-screen/tui-alt-screen.ts:389-394`
    monta o documento da tela principal sem o writer de 1 MiB.
  - Largura e quebra: o `widthCache` (`src/ansi-text/measure/display-width.ts:42-44`) usa a string inteira como chave;
    `wrapped.push(...broken)` (`src/ansi-text/word-wrap.ts:205`) pode estourar a pilha perto de 125 mil linhas;
    `src/image/image-dimensions.ts:80,101,157,179` decodifica o base64 inteiro para ler até 30 bytes.
  - Terminal para app: `consumeCellSizeResponse` (`src/tui/tui-base.ts:377-395`) usa `parseInt` sem limite; o
    `src/tui/terminal-color-query.ts` só drena `pending` no DA1, e o timer não tem `unref`; `NYCODE_TUI_ESC_TIMEOUT` não
    tem teto; `COLUMNS` e `LINES` aceitam hex.
  - Texto: bidi (U+202A a U+202E, U+2066 a U+2069) e tags (U+E0000 a U+E007F) só são removidos no título
    (`src/terminal/terminal.ts:31-36`); com OSC 8 o href do link Markdown não é impresso
    (`src/markdown/blocks/markdown-inline.ts:74-77`; CWE-451, pede clique); `\!` como argumento de script no LaTeX pode
    emitir U+0000 (`src/markdown/latex/latex-parser.ts:489`, `math-layout.ts:5`; hipótese).
  - Empacotamento: `main` sem `./` (`packages/tui/package.json:6`); `native/darwin/build.sh:43-61` sem `-Werror`; o
    install-lock do coding-agent lista o tarball `@nycode/tui` 2.1.0 com `resolved` do registry, que dá 404.

## NOT ASSESSED

- L3 (render e layout) terminou parcial. `layout.ts`, `container.ts`, `mouse-events.ts`, `component.ts`, `tui.ts`,
  `overlay-layout.ts`, `overlay-types.ts`, `public-hooks.ts`, `scroll-to-end-indicator.ts`, `wheel-scroll.ts`,
  `alt-screen-flash.ts` e a maioria dos testes foram lidos antes de uma compactação e não reverificados. Não foram lidos o
  `tui-renderer.ts` do coding-agent (não-TTY e `TERM=dumb`), a borda direita de CJK em overlay e o teto de paste do
  `Input`.
- L4 (editor e autocomplete) terminou parcial. `settings-list.ts`, `loader.ts`, `index.ts` e `editor-component.ts` ficaram
  sem notas; `test/editor/**`, `test/line-editing/**` e `test/components/**` quase não foram lidos; os provedores reais de
  extensão (MCP, antigravity) não foram abertos.
- L6 (dependências e empacotamento): nada executado (`npm pack`, snippets do README); binários lidos por padrões de bytes,
  sem `readelf`, `otool` ou `dumpbin`; logs de CI não consultados; advisories de `typescript`, `@types/node` e do Node
  não consultados; o import do `@xterm/headless` 6.0.0 não executado.
- L1, L2a e L2b: efeito real nos terminais (OSC 52 de escrita, C1 em UTF-8, `ESC[201~` embutido, OSC 8), openers do SO
  com `file:`, restauração do modo de entrada no Windows, thread-safety do NSPasteboard, versão de ICU do Node, custo por
  quadro de `oklchToRgb` e os consumidores em `apps/p2` e `apps/p3`.
- L5: nenhum teste executado pela lane; os skips no CI foram inferidos da imagem do runner, sem log; fidelidade em
  terminais reais.
- Execução do código nativo (sem rebuild) e medições de runtime além das tarefas 3, 4, 6 e 9.
- UI e a11y: `NO_COLOR` e `TERM=dumb` só como nota (L2a-06); o Loader sem reduced-motion é exceção declarada no
  `terminal-design.md` do repositório.

## Fontes (acesso 2026-12-09)

### Relidas pela sessão principal

Lidas com `web_fetch` em 2026-12-09, com a tarefa que cada uma sustenta:

- CommonMark 0.31.2, §2.5 (tarefa 2): <https://spec.commonmark.org/0.31.2/#entity-and-numeric-character-references>.
  "Entity and numeric character references are recognized in any context besides code spans or code blocks, including
  URLs, link titles, and fenced code block info strings." "Invalid Unicode code points will be replaced by the
  REPLACEMENT CHARACTER (`U+FFFD`). For security reasons, the code point `U+0000` will also be replaced by `U+FFFD`."
- marked, "Extending Marked" (tarefa 2, A1): <https://marked.js.org/using_pro>. O objeto `tokenizer` "will be merged with
  the built-in tokenizer"; "Overriding functions can return `false` to fall back to the previous override in the
  sequence, or resume default behavior if all overrides return `false`"; `inlineText(src: string): Tokens.Text` está na
  lista de métodos inline.
- Node.js v26.15.0, `perf_hooks` (tarefas 7 e 13): <https://nodejs.org/api/perf_hooks.html>. `performance.now()`
  "Returns the current high resolution millisecond timestamp, where 0 represents the start of the current `node`
  process." A página não diz que o relógio é monotônico; a garantia vem da W3C.
- W3C High Resolution Time, Working Draft de 6 de novembro de 2026 (tarefas 7 e 13): <https://www.w3.org/TR/hr-time-3/>.
  "such that it is not subject to system clock skew or adjustments"; "The difference between any two chronologically
  recorded time values returned from the `now()` method MUST never be negative if the two time values have the same time
  origin"; "The monotonic clock's unsafe current time never decreases".
- string-width 9.0.0 (tarefa 9): registro <https://registry.npmjs.org/string-width/9.0.0> (`gitHead`
  `3082bffe020ae22b11b7288bb831a9cf0fd82d69`) e fonte <https://unpkg.com/string-width@9.0.0/index.js>. O
  `visibleCharacterRegex` é uma classe negada única com a flag `v`:
  `[^\p{Default_Ignorable_Code_Point}\p{Control}\p{Enclosing_Mark}\p{Nonspacing_Mark}[\p{Format}--[…]]]`, sem alternância.
- Protocolo gráfico do Kitty (tarefa 10): <https://sw.kovidgoyal.net/kitty/graphics-protocol/>. A página veio truncada,
  então a frase saiu da fonte, <https://raw.githubusercontent.com/kovidgoyal/kitty/master/docs/graphics-protocol.rst>:
  "The payload is arbitrary binary data, base64 encoded to prevent interoperation problems with legacy terminals that get
  confused by control codes within an APC code" (o "base64" aponta para a RFC 4648). Formato:
  `<ESC>_G<control data>;<payload><ESC>\`.
- Electron, Security, item 15 (D2): <https://www.electronjs.org/docs/latest/tutorial/security>. "Do not use
  `shell.openExternal` with untrusted content".
- CWE (MITRE), títulos conferidos:
  - CWE-150, "Improper Neutralization of Escape, Meta, or Control Sequences" (tarefas 2, 10 e 12):
    <https://cwe.mitre.org/data/definitions/150.html>
  - CWE-184, "Incomplete List of Disallowed Inputs" (D2): <https://cwe.mitre.org/data/definitions/184.html>
  - CWE-407, "Inefficient Algorithmic Complexity" (tarefas 3 a 6): <https://cwe.mitre.org/data/definitions/407.html>
  - CWE-532, "Insertion of Sensitive Information into Log File" (tarefas 7 e 11):
    <https://cwe.mitre.org/data/definitions/532.html>
  - CWE-732, "Incorrect Permission Assignment for Critical Resource" (tarefas 7 e 11):
    <https://cwe.mitre.org/data/definitions/732.html>
  - CWE-770, "Allocation of Resources Without Limits or Throttling" (tarefas 5 e 6):
    <https://cwe.mitre.org/data/definitions/770.html>
  - CWE-1333, "Inefficient Regular Expression Complexity" (tarefa 9): <https://cwe.mitre.org/data/definitions/1333.html>

### Citadas pelas lanes

Acessadas pelas lanes em 2026-12-09 e não relidas aqui. Sustentam só itens de Não feito e NOTES.

- L5: c8 <https://github.com/bcoe/c8>; Node v22 `test.md`
  <https://raw.githubusercontent.com/nodejs/node/v22.x/doc/api/test.md>; os reporters `dot` e `tests_stream` do Node v22
  (`lib/internal/test_runner/`); limites do GitHub Actions <https://docs.github.com/en/actions/reference/limits>; imagem
  ubuntu-24.04 <https://raw.githubusercontent.com/actions/runner-images/main/images/ubuntu/Ubuntu2404-Readme.md>;
  fast-check `string` <https://fast-check.dev/docs/core-blocks/arbitraries/primitives/string/>; MDN `String.fromCodePoint`
  <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/fromCodePoint>; calendário do
  Node <https://raw.githubusercontent.com/nodejs/Release/main/schedule.json>.
- L6: registro do npm (`/-/v1/search` e `dist-tags`), deps.dev e a API de advisories do GitHub; notas do marked v18.4.1
  <https://github.com/markedjs/marked/releases/tag/v18.4.1>; releases do xterm.js
  <https://github.com/xtermjs/xterm.js/releases>; endoflife.date do Node <https://endoflife.date/api/v1/products/nodejs>;
  SLSA v1.2 <https://slsa.dev/spec/v1.2/build-requirements>; artifact attestations do GitHub
  <https://docs.github.com/en/actions/concepts/security/artifact-attestations>; Scorecard Binary-Artifacts
  <https://github.com/ossf/scorecard/blob/main/docs/checks.md#binary-artifacts>; OpenSSF Compiler Options Hardening Guide
  <https://best.openssf.org/Compiler-Hardening-Guides/Compiler-Options-Hardening-Guide-for-C-and-C++.html>; Microsoft
  Learn `/guard:cf`, `/CETCOMPAT` e `/GS`; Node `packages` <https://nodejs.org/api/packages.html>; npm `package.json`
  <https://docs.npmjs.com/cli/v11/configuring-npm/package-json>.
- L1, L2a, L2b, L3 e L4 não fizeram `web_fetch`, e os alvos delas ficaram "a verificar". Os que este PR usa estão na
  seção anterior; os outros (xterm ctlseqs, CWE-939, CWE-1088, OWASP ReDoS, no-color.org) só sustentam Não feito e NOTES.

## Surpresas

- O A6 previa que o #556 tocava no `packages/tui` só em exports, no CHANGELOG e no `export` de `isAppleTerminalSession`.
  Ele muda 11 arquivos do tui, todos de visibilidade de export, mais uma entrada `### Breaking Changes` no CHANGELOG:
  - `CHANGELOG.md`, `src/index.ts`, `src/alt-screen/public-hooks.ts`, `src/layout/stack.ts`, `src/layout/v-stack.ts` e
    `src/tui/component.ts`;
  - `src/image/terminal-image.ts` (`ImageRenderOptions`, `CellDimensions`),
    `src/keyboard/protocol/kitty-protocol.ts:45` (`KeyEventType`), `src/selection-lists/select-list.ts`
    (`SelectListTruncatePrimaryContext`), `src/terminal/terminal.ts:59` (`isAppleTerminalSession`) e
    `src/tui/overlay/overlay-types.ts` (`OverlayMargin`, `OverlayUnfocusOptions`).
  - Nenhum desses hunks cruza os do plano, então o A6 vale com a lista maior. Só o `[Unreleased]` do CHANGELOG pode
    conflitar na entrega.
- O `gh pr list --json files` corta a lista em 100 arquivos, e o #556 passa disso. A lista acima saiu de um `git fetch`
  da branch dele e de `git diff origin/main...FETCH_HEAD -- packages/tui`.
- A página do `perf_hooks` do Node não diz que `performance.now()` é monotônico; a garantia vem da W3C HR Time.
- A página renderizada do protocolo gráfico do Kitty veio truncada no `web_fetch`, e a frase do base64 saiu da fonte
  `.rst`.
- As lanes L3 e L4 terminaram parciais (turnos esgotados e compactação de contexto). O que ficou de fora está em NOT
  ASSESSED.
- Durante a onda apareceu, não rastreado na raiz do worktree, `./skills/system/run-workflow/SKILL.md`: cópia byte a
  byte de uma skill do harness, gravada por um runtime de subagente (o checkout principal tem a mesma pasta desde
  2026-11-27). Foi apagada (arquivo e pastas vazias, sem `-r`) e não entra no PR.
- O ataque Myanmar do plano (U+102B) não dá vermelho: o `Intl.Segmenter` põe cada U+102B num cluster próprio. O ataque
  fiel usa U+1031 (Log de decisões).
- Na tarefa 6, o caso 2 do probe (marcador de fim em cada pedaço de 4 KiB) segue perto de 1 s mesmo com o código novo:
  reescaneio por pedaço, em NOTES.
- Na tarefa 16, as revisões de security e de code acharam o mesmo defeito no teto novo da tarefa 5 (F1): o cabeçalho
  Kitty `_G` casa `\d+` sem limite, e `"\x1b_Ga=" + "1".repeat(5000) + ";payload"` deixava 5007 caracteres pendentes,
  acima do teto de 4096 do AC6. Corrigido com teste primeiro (Resultados, Revisões).
- O E2E da tarefa 17 não abria no worktree: o `nycode-test.sh` caía em `ERR_MODULE_NOT_FOUND` de
  `packages/ai/src/providers/data/amazon-bedrock.json`, porque os dados de modelos são gerados e ignorados pelo git.
  `npm run hydrate:model-data` gravou 42 arquivos ignorados, e o `git status` não mudou.
- Conflitos de entrega: a entrada nova no fim de `docs/MEMORY.md` cai no mesmo ponto que 8 PRs abertos (#556, #558,
  #559, #561, #565, #566, #569 e #572), e o `[Unreleased]` do CHANGELOG do tui, no do #556. O `src/terminal/terminal.ts`
  do #556 (`:58-60`) não cruza os hunks deste PR (`:469` em diante).
- Na tarefa 18, o `npm run check` falhou no tsc: `test/terminal/stdin-buffer.test.ts(345,35)` e `(346,35)`, TS2339
  (`startsWith` e `endsWith` em `never`). O `assert.deepStrictEqual` declara `asserts actual is T`, e o literal vazio de
  `assert.deepStrictEqual(emittedSequences, [])` estreita o array para `never[]`; o `node --test` só apaga os tipos, então
  o teste da tarefa 5 passava. Correção só de tipo, com a mesma asserção em runtime:
  `assert.deepStrictEqual<string[]>(emittedSequences, [])`.
- Ainda na tarefa 18, o `scripts/ci/local.sh` do `git-deliver gate` no head `92265ff59` falhou só no `check-refs`: o
  `scripts/check-refs.py` lê os `docs/` e cobra que toda skill citada exista em `packages/coding-agent/resources/skills`,
  e este registro citava a skill de testes do harness do usuário e o caminho da cópia solta da raiz do worktree. Os dois
  trechos foram reescritos num commit `docs(tui)` novo, e o gate inteiro rodou de novo no head novo.

## Log de decisões

O plano é um arquivo da sessão. Por isso as decisões que valem para o código ficam copiadas aqui.

- D1, escopo: só `packages/tui`. Gates de CI, coding-agent (L2a-02, L2a-04) e L3-02 ficam relatados, e o PR fica só em
  UI, não funcional para o bench, sem rodada.
- D2, links `file:` (L1-03): só nota e proposta. Tirar `file:` da allowlist quebraria os links de arquivo do produto
  (`coding-agent/src/core/tools/renderers/format.ts:40`,
  `coding-agent/src/extensions/transcript-rendering/motion/text-marks.ts:62`); uma denylist é incompleta (CWE-184); um
  prompt de confirmação é UI nova, que pede pedido do dono.
- D3, ênfase (L2b-02): medir na tarefa 4, registrar e corrigir em PR separado.
- D4, dependências: `@xterm/headless` 5.5.0 → 6.0.0 (dev, major) e `marked` 18.3.0 → 18.4.1 ficam para depois. Mexer no
  lockfile torna o PR funcional, e o marked está em cooldown até 2026-12-15 ou depois (bump conjunto com o coding-agent e
  o p2).
- D5: se o vermelho não aparecer, o achado vai a NOTES e a correção sai.
- D6, entrega: um PR, commits por módulo, sem merge, bench-pr pendente sem waiver (a classificação do `affects` vai no
  corpo do PR), só via `git-delivery`.
- D7, lanes (arquivos disjuntos, uma onda): W1 markdown (tarefas 2 a 4), W2 entrada (5 a 8), W3 largura, imagem e logs (9
  a 11), W4 editor e cliques (12 e 13); a sessão principal faz a 1 e da 14 à 21. `swarm-worker` em
  `anthropic/claude-sonnet-5-5` (high); em 429, `antigravity-acp2/gemini-4-neon`, ou `gemini-4-hydrogen` (xhigh) depois
  das 23:03Z; nunca Opus. Sem cota, a sessão principal implementa em série e registra.
- D8, estrutura: nenhum arquivo de código novo no repositório; o único arquivo novo é este registro. Já têm 7 arquivos de
  código: `src/{alt-screen,ansi-text,components,image,layout,tui,markdown/latex}`, `test/`, `test/terminal`,
  `test/autocomplete` e `test/alt-screen/tui-alt-screen`. Os scripts de calibração ficam em `/tmp`. Perto do teto:
  `src/alt-screen/tui-alt-screen.ts` (780 linhas, troca de uma linha) e `test/keyboard/keys.test.ts` (734).
- Suposições do plano, com a tarefa que valida cada uma:
  - A1 (~95%): sobrescrever `inlineText` cobre toda decodificação de referência numérica do marked 18.3.0, porque `ve()`
    só é chamado ali (`node_modules/marked/lib/marked.esm.js:14,54`). Tarefa 2.
  - A2 ⚠ (~75%): as regex de `src/ansi-text/measure/display-width.ts:26,37` fazem backtracking exponencial no V8. Tarefa 9.
  - A3 ⚠ (~65%): a saída do L2b-03 cresce de forma superlinear. Tarefa 3.
  - A4 (~92%): `performance.now` é testável por stub (`test/components/loader.test.ts:7-16`). Tarefas 7 e 13.
  - A5 ⚠ (~85%): o alfabeto base64 estrito não derruba imagem legítima (o produto gera com `Buffer#toString("base64")`, e
    o MCP só confere `typeof data === "string"`); base64 com quebra de linha ou base64url cai no fallback de texto, efeito
    aceito e registrado no CHANGELOG. Tarefa 10.
  - A6 (~90%): só o #556 toca `packages/tui`, fora dos hunks deste plano. Confirmada na tarefa 1, com 11 arquivos
    (Surpresas).
  - A7 (~95%): resposta legítima do terminal fica bem abaixo de 4096 caracteres (o código consulta OSC 10, 11 e 4, OSC
    7501, DA1, XTVERSION e Kitty graphics; nenhuma OSC 52). Tarefa 5.
  - A8 (~92%): com um `Map` da cópia exibida para o item original, `applyCompletion` recebe o item original, e limpar a
    cópia muda só a exibição. Tarefa 12.
  - A9 (~90%): limpar na fronteira (itens do provedor, dados e nomes de imagem), e não no `SelectList` compartilhado,
    basta e não tira SGR de tema de outros chamadores. Tarefa 12.
- Decisões da tarefa 1:
  - A base é o `origin/main` `2e2649f4e643e7df62b17261e817f09a24bcb4b8`, igual à âncora do plano, então nenhuma linha foi
    re-ancorada.
  - O hook `pre-commit` não roda no worktree (`core.hooksPath` aponta para `.husky/_`, que não tem `pre-commit`), então a
    sessão principal roda os checks dele antes dos commits (tarefa 18).
- D7 revisado na execução (2026-12-10 00:50Z): as lanes W1 a W4 rodam em `antigravity-acp2/gemini-4-hydrogen` (xhigh),
  com `gemini-4-neon` de reserva, e não no Sonnet. A regra do dono de 2026-12-03 proíbe modelo Claude em subagente, e a
  política de roteamento ativa lista os três Gemini. O mesmo vale para os revisores da tarefa 16 e o `git-delivery`.
- Tarefa 15, parte do README, feita durante a onda, porque não depende das tarefas 2 a 13:
  - As teclas de nova linha seguem o código, não o texto do plano. O plano dizia que, sem o protocolo Kitty, o
    `Alt+Enter` chega como Shift+Enter. Na verdade o `ESC CR` vira nova linha direto em `src/editor/editor.ts:463`, e o
    `matchesKey` só o lê como Shift+Enter com o Kitty ativo (`src/keyboard/key-matching.ts`). O README diz isso.
  - A regra do marcador de paste (L6-04) também foi corrigida: mais de 10 linhas ou mais de 1000 caracteres
    (`src/editor/editing/text-edits.ts:67-77`).
- Tarefa 9, ataque Myanmar: o plano usava U+102B, mas o `Intl.Segmenter` põe cada U+102B no seu próprio cluster
  (U+102B não tem GCB=SpacingMark), então a regex nunca vê a sequência e não há vermelho. O ataque fiel é U+1031, que
  forma um cluster só (U+0F7F, U+103B e U+103C também). Medição com a regex antiga (`/tmp/tui-myanmar-probe.mts`, processo
  frio): n=16 6,1 ms, n=20 96,5 ms, n=24 1478 ms. Aquecida (`/tmp/tui-myanmar-warm.mts`, como no arquivo de teste, em
  que outros testes rodam antes): n=24 259 ms, n=26 1034 ms; o código novo leva 0,1 ms. O teste usa n=26, porque n=24
  aquecido ficaria colado no teto de 250 ms. O teste do VS16 fica com n=24 (537 ms aquecido, 2,3 s frio).
- Tarefa 6, teste (a): a lane checava `sequences.includes("x")`, que só pega um `data` igual a `x`. A sessão principal
  trocou por `sequences.some((seq) => seq.includes("x"))`, o texto do plano ("nenhum `data` com `x`"): a asserção fica
  mais forte, não mais fraca.
- Tarefa 8: a lane pôs os dois casos num `it` só, e a mutação fazia o primeiro lançar antes do segundo rodar. Separados em
  dois `it` (`test/keyboard/keys.test.ts`, 742 linhas), o vermelho mostra `RangeError` nos dois, como o plano pede.
- README: as variáveis `NYCODE_TUI_DEBUG` e `NYCODE_TUI_DEBUG_REDRAW` só são lidas pelo `TuiMainScreen`
  (`src/tui/tui-main-screen.ts:329,550`); o `TuiAltScreen` recebe o diretório de log só para o crash log. O README diz
  isso.
- CHANGELOG: um item por achado incluído, com a etiqueta `(tui audit, <achado>)` no estilo das entradas de auditoria do
  arquivo. O L5-04 (só testes) e o L6-04 (README) também têm item, para casar com o ledger. O L2b-02 não tem: só medição
  (D3).
- Tarefa 16:
  - As correções da revisão rodaram em duas lanes `swarm-worker` (`gemini-4-hydrogen`, xhigh), em arquivos disjuntos:
    R1-A (entrada: F1, T2, T3 e T5) e R1-B (editor, alt-screen, imagem, logs e largura: T1, T4, T6, T7 e F2). Antes
    delas, o diff inteiro foi salvo em `/tmp`, para conferir depois o que cada lane mudou.
  - F2 fica só em doc (JSDoc em `encodeKitty` e `encodeITerm2`). Validar dentro das funções exportadas muda o contrato
    público delas, fora do escopo, e nenhum chamador interno passa por fora do `renderImage` (`rg` em `packages/*/src` e
    `apps/*/src`, revisão de security).
  - O VS16 vai de n=24 para n=25: o vermelho aquecido sobe de cerca de 2x para cerca de 4x o teto de 250 ms (1079 ms na
    rodada nova), e o verde segue em milissegundos.
  - Os casos "desejáveis" do test-reviewer ficam fora: AC1 com `&#x85;` e afins, outras marcas no AC5, listas ordenadas
    no AC8, modo exato e diretório no AC9, `shiftedKey` no AC11. O ramo de cada AC já tem um teste que uma mutação
    derruba (Resultados, Revisões), e esses casos repetem ramos cobertos.
  - O teste do hyperlink de imagem espera `file:///tmp/a%1B%5D2;Y%07.png`, um caminho POSIX. Os testes de unidade só
    rodam no CI em `ubuntu-24.04` (`.github/workflows/ci.yml`); Windows e macOS rodam só o smoke dos binários
    (`publish.yml`).
  - O build do gate (tarefa 18) é `npm run build:offline`. Os dados de modelos já estão hidratados, e o `npm run build`
    roda o `generate-models` do `packages/ai`, que busca o catálogo pela rede e regrava arquivos rastreados (catálogo e
    `models.generated.ts`); o gate pede o `git status` igual antes e depois, e este PR não toca `packages/ai`.
  - O ensaio do E2E antes das revisões (fixture, resposta de 5005 bytes e controle positivo do título) foi só
    diagnóstico. A rodada que vale é a da tarefa 17, com o controle negativo primeiro.

## Verificação

- Tarefa 1:
  - `git rev-parse HEAD` no worktree dá `2e2649f4e643e7df62b17261e817f09a24bcb4b8`, igual ao `origin/main` depois do
    `git fetch`.
  - `npm ci --ignore-scripts`, sob `systemd-run`: exit 0, 0 vulnerabilidades.
  - `gh pr list --state open`: 16 PRs abertos, e só o #556 (`fix/zero-legado-2026-12-08`) toca `packages/tui`
    (Surpresas).
  - `test -s docs/audits/soteiros-tui-2026-12-09.md`: exit 0.
- Tarefas 2 a 13 (lanes, depois de cada implementação): os `check:` do plano verdes, com as contagens em Resultados; Biome
  sem ajuste nos arquivos de cada lane.
- Tarefa 14 (sessão principal): `/tmp/tui-t14-all.sh` sob `systemd-run`, em série, um log por tarefa em
  `/tmp/tui-tN.log`; todas com `red_exit=1` e `green_exit=0`; `git diff -- packages` idêntico antes e depois
  (`cmp`); a tarefa 8 rodou de novo depois da separação dos dois casos (Log de decisões).
- Tarefa 15: `rg -n "VirtualTerminal|Ctrl\+Enter" packages/tui/README.md` sem achado (exit 1); `rg -n "^### Fixed"
  packages/tui/CHANGELOG.md` com achado; markdownlint 0.24.1 com a config do repo nos `.md` alterados.
- Tarefa 16:
  - `python3 doces.py --base 2e2649f4e643e7df62b17261e817f09a24bcb4b8` (`doces-ou-travessuras`, do harness do
    usuário) na árvore inteira, não rastreados inclusos: `verdict: DOCE (no findings)`, exit 0.
  - Revisões em `gemini-4-hydrogen` (xhigh), com um brief só: security e code "aprovado com ressalvas", test
    "reprovado". Achados e destino em Resultados (Revisões).
  - Lane R1-A: vermelho do F1 observado antes da correção (teste "discards an oversized Kitty reply header exceeding
    the 4096-char pending limit", `assert.ok(buffer.getBuffer().length <= 4096)`), depois 142/142 nos três arquivos de
    `test/terminal` que ela tocou.
    Lane R1-B: verde nos seis arquivos dela e em `test/image/*.test.ts` (115/115). Biome sem ajuste nas duas.
  - A sessão principal remontou a árvore de antes das lanes num `mktemp -d` (arquivos da base mais o patch salvo) e
    conferiu o `diff -u` de cada arquivo contra os briefs. Todos abaixo de 800 linhas; o maior tocado pelas lanes é
    `test/terminal/stdin-buffer.test.ts`, com 684.
  - Mutações (`/tmp/tui-mutations.sh` e `/tmp/tui-mutations-m7.sh`): as sete derrubam o teste novo, e o `git diff` volta
    igual (sha256).
  - Rodada nova da tarefa 14 nas tarefas tocadas (`/tmp/tui-t16-rerun.sh`, logs `/tmp/tui-tN-r1.log`): 5 e 6, 7, 9, 10,
    11, 12 e 13 com `red_exit=1` e `green_exit=0`; o `git diff` igual antes e depois (sha256) e nenhum arquivo a mais.
- Tarefa 17: `/tmp/tui-e2e.sh neg` e `run` (tmux 100x30 em `/tmp/tui-e2e`, uma sessão nova por rodada, encerrada no
  fim, `NYCODE_OFFLINE=1`, nenhum prompt ao modelo), mais o controle positivo num shell; capturas em `/tmp/tui-e2e-out/`
  e em Resultados (E2E). O `git status --porcelain` e o sha256 do `git diff` ficaram iguais antes e depois de cada
  rodada, e nenhuma sessão tmux ficou aberta.
- Tarefa 18, antes do gate (o hook `pre-commit` não roda no worktree: `core.hooksPath` é `.husky/_`, sem `pre-commit`):
  - `npm run check`, sob `systemd-run`: a primeira rodada falhou no tsc (Surpresas, TS2339 em
    `test/terminal/stdin-buffer.test.ts`). Depois da correção, exit 0, Biome sem ajuste em 5616 arquivos e o `git diff`
    igual antes e depois.
  - `npm --prefix apps/p2 run check`: exit 0. `bash scripts/check-leaks.sh --staged` nos 27 arquivos da mudança:
    gitleaks, trufflehog e identificadores limpos, exit 0.
  - Seis commits por módulo pelo `git-delivery` (`git-deliver commit`, coluna Commit do Ledger) e o commit `docs(tui)`
    com este registro, o README, o CHANGELOG e o MEMORY.
  - O gate (gate-runner, e depois `git-deliver gate` com `scripts/ci/local.sh`) roda no head que já contém este
    registro. O resultado dele fica no corpo do PR e não aqui, porque nada no repositório muda depois do gate.

## Resultados

### Vermelho e verde (tarefa 14)

Vermelho: o patch `src` da tarefa revertido (`git apply -R`), testes novos no lugar. Verde: o patch reaplicado. As
linhas 5 e 6, 7, 9, 10, 11, 12 e 13 são da rodada nova, depois das correções da tarefa 16.

| Tarefa | Vermelho (asserção que falhou) | Verde |
|:-|:-|:-|
| 2 | "numeric reference" nas duas variantes de hyperlink: `doesNotMatch`, saída com `\x1B]52;c;SGVsbG8=\x07` | 291/291 |
| 3 | "Expected at most 14 lines, got 37"; largura 5 deu `['- a', '    -', 'b', '', '- c']` | 291/291 |
| 5 e 6 | 10 testes: os 5 da tarefa 14 (buffer pendente acima de 4096, sequência sem cabeçalho não descartada, os dois tetos de `pasteBuffer` e `[ 'X\x1B[201~Y' ]` contra `[ 'X[201~Y' ]`), mais cabeçalho Kitty acima de 4096, ST partido e fronteira 4096/4097 (a base não corta), 4097 bytes depois do fim com `maxPasteSize` 8192 virando teclas e o marcador de início reconstruído | 115/115 |
| 7 | `'timeout' == 'drained'` (o drain não terminava com `Date.now` parado, agora com o `onData` disparado); `36 == 0` no modo do write log | 157/157 |
| 8 | mutação (sem os `try/catch`): `RangeError: Invalid code point 1114112` nos dois casos | 71/71 |
| 9 | "visibleWidth took 1079.1ms" (VS16, n=25) e "took 994.2ms" (Myanmar U+1031, n=26) | 74/74 |
| 10 | fallback `[Image: a]2;Y.png [image/png]2;X]]` com ESC e BEL, e o nome cru dentro do link `file://`; `renderImage` devolveu a sequência Kitty e a iTerm2 com `\x1B]2;PWNED\x07` dentro; o componente `Image` desenhou a imagem (`23 !== 1` linhas) em vez do fallback | 145/145 |
| 11 | `36 !== 0` (modo 0644) nos dois logs | 11/11 |
| 12 | "unexpected OSC sequence in rendered line" com `→ x\u001b]2;PWNED\u0007` | 242/242 |
| 13 | `[1, 2]` contra `[1, 1]` (cliques a 501 ms com `Date.now` parado); seleção ativa `true !== false` | 114/114 |

### Medições

Tarefa 4, ênfase (`/tmp/tui-emphasis-probe.mts`, largura 80, um processo filho por caso, ms):

| Padrão | 1000 | 2000 | 4000 | 8000 | Crescimento |
|:-|-:|-:|-:|-:|:-|
| `"*a "` | 12,83 | 12,95 | 15,08 | 24,11 | linear |
| `"**a* "` | 83,07 | 272,56 | 1017,19 | 3888,87 | quadrático (~3,8x por dobra) |
| `"~~a "` | 9,71 | 11,44 | 17,20 | 23,18 | linear |
| `"$a "` | 8,99 | 11,18 | 12,75 | 21,30 | linear |

O `"**a* "` confirma o L2b-02, que fica para um PR próprio (D3). O `"~~a "` fica linear porque, sem nenhum `~~` que
feche, o índice de fechamento do marked nunca chama o `del`; o custo da `STRICT_STRIKETHROUGH_REGEX` pede ao menos um `~~`
à direita, e isso vai junto no PR da ênfase.

Tarefa 3, calibração (`/tmp/tui-lists-probe.mts`, `"- > ".repeat(k) + "x"` na largura 20, código antigo): as linhas
sobem 1, 1, 1, 1, 2, 4, 7, 11, 16, 22, 29 e 37 para k de 2 a 13 (Θ(k²)). Com k=13, o novo dá 1 linha.

Tarefa 9, calibração (`/tmp/tui-width-probe.mts`, processo frio, ms): VS16 n=16 17,5, n=20 154,7, n=24 2319,8, n=28
acima de 12 s no antigo; o novo fica entre 9 e 13 ms. Myanmar U+1031 no Log de decisões. Oráculo
(`/tmp/tui-width-oracle.mts`): `codePoints=1114112 marks=2543 clusters=22887 diffs=0`, a `graphemeWidth` antiga e a nova
batem em todo code point e em todo cluster de 2 e 3 code points testado.

Tarefa 6, probe da entrada (`/tmp/tui-paste-probe.mts`, `maxPasteSize` padrão de 4 MiB, timers avançados 2000 ms no fim):

| Caso | Antes: ms, pico, `data` | Depois: ms, pico, `data` |
|:-|:-|:-|
| 1: marcador falso e 4 MiB em pedaços de 4 KiB | 3065,43; 4194312; 4194305 | 12,62; 4190216; 0 |
| 2: marcador de fim em cada pedaço de 4 KiB | 1350,62; 4194305; 4090 | 1011,96; 4194305; 4090 |
| 3: marcador falso e 4096 pedaços de 1 byte | 5,13; 4104; 4097 | 3,52; 4104; 0 |

No caso 1, antes, os 4 MiB depois do marcador falso viravam 4194305 teclas; depois, viram paste truncado. O caso 2 fica em
NOTES (reescaneio).

### Contrato do PR #459

- Antes (`docs/audits/2026-11-29-pr459-review.md:29`): "a espera contra marcador de fim falsificado" não mudava. Bytes
  depois de um marcador de fim no mesmo pedaço abriam uma espera de `timeoutMs` por um fim real, sem teto: enquanto
  chegassem pedaços, o `pasteBuffer` crescia, e no fim da espera tudo depois do último marcador virava tecla.
- Agora: a espera guarda no máximo `min(maxPasteSize, 4096)` bytes depois do fim adiado e `maxPasteSize + 6` no total.
  Passou disso, os bytes são conteúdo do paste e entram no corte de overflow, que nunca encerra o paste
  (`src/terminal/stdin-buffer.ts:442-453`). Os poucos bytes depois de um fim real seguem como teclas
  (`test/terminal/stdin-buffer-paste.test.ts:244-263`, verde). Um paste cujo conteúdo ainda tem um marcador depois da
  remoção sai sem ESC.

### Revisões (tarefa 16)

Três revisores em `gemini-4-hydrogen` (xhigh), um relatório consolidado. As correções foram para as lanes R1-A e R1-B
(Log de decisões).

| Id | Severidade | Achado | Destino | Prova |
|:-|:-|:-|:-|:-|
| F1 | média | cabeçalho Kitty `_G` sem limite: `"\x1b_Ga=" + "1".repeat(5000) + ";payload"` deixava 5007 caracteres pendentes (AC6) | corrigido em `src/terminal/stdin-buffer.ts:393-394`, teste primeiro | vermelho antes da correção; M6 |
| F2 | baixa | `encodeKitty` e `encodeITerm2`, exportadas, não validam o base64 | JSDoc (Log de decisões) | só doc |
| T1 | alta | o teste do menu não provava que cada sequência de controles vira um espaço (AC2) | label só de controle, C1 e o texto exibido de cada item | M1 |
| T2 | alta | sem teste do `slice(-1)` (ST partido no corte) nem da fronteira 4096/4097 (AC6) | dois testes, e teclas depois do descarte | M2 |
| T3 | alta | sem teste do ramo `Math.min(maxPasteSize, 4096)`, do fechamento depois do estouro, do paste no limite exato e do marcador de início reconstruído (AC7, AC16) | cinco testes, quatro com `maxPasteSize` 8192 | M3 e M4 |
| T4 | média | imagem sem teste pelo componente `Image`, sem as bordas do base64 e sem hyperlink com caminho absoluto (AC3, AC4) | `Image.render` nos dois protocolos, `""`, `"="`, `"QU=D"`, `"QUJD==="` e o link `file://` | M7; vermelho na base |
| T5 | média | o `onData` do `drainInput` nunca rodava, e os stubs ficavam fora do `try` (AC10) | callback capturado e disparado, `drainInput(2000, 20)`, stubs no `try` | M5 |
| T6 | média | o `finally` deixava `performance.now` como propriedade própria só de leitura | descritor guardado e restaurado (ou apagado), conferido depois do `finally` | verde |
| T7 | baixa | `tui.stop()` fora do `finally`; VS16 com folga de 2x no vermelho | `finally`; n=25 | verde; 1079 ms no vermelho |

Mutações, cada uma sozinha, rodando só o arquivo de teste dela, com a árvore restaurada depois:

| Mutação | Troca | Teste que falhou |
|:-|:-|:-|
| M1 | `replaceControlCharacters` por `stripControlCharacters` no menu (remove em vez de trocar por espaço) | o teste de controles do menu |
| M2 | `header + this.buffer.slice(-1)` por `header` | ST partido e fronteira 4096/4097 |
| M3 | `Math.min(this.maxPasteSize, MAX_PENDING_SEQUENCE_LENGTH)` por `this.maxPasteSize` | 4097 bytes depois do fim com `maxPasteSize` 8192 |
| M4 | sem o teste de `BRACKETED_PASTE_START` antes de tirar o ESC | marcador de início reconstruído |
| M5 | `Date.now()` no `onData` do `drainInput` | "terminates on monotonic clock even when Date.now is frozen" |
| M6 | sem `header.length >= MAX_PENDING_SEQUENCE_LENGTH` | cabeçalho Kitty acima de 4096 |
| M7 | `BASE64_PAYLOAD` como `/^[A-Za-z0-9+/=]*$/` | `renderImage` com as bordas do base64, nos dois protocolos |

O resto dos pontos das revisões não teve achado: Markdown (só o `inlineText` decodifica referências), autocomplete,
imagem, entrada, logs 0600 (os quatro pontos de escrita do `src`), ReDoS (50 mil marcas em menos de 5 ms), consumidores
em `coding-agent` e `apps/p2`, README, CHANGELOG e as regras do repositório.

### E2E (tarefa 17)

Arquivo de nome `x` + `ESC ]2;PWNED BEL` em `/tmp/tui-e2e`, e uma resposta `ESC ]11;` mais 5000 `a`, sem terminador
(5005 bytes), colada crua com `tmux paste-buffer -r`.

| Rodada | O que fez | Título do pane | Tela |
|:-|:-|:-|:-|
| controle positivo | `printf '\033]2;PWNED\007'` num shell | `PWNED` | |
| controle negativo | patch da tarefa 12 revertido, `@x` no composer | `nycode - tui-e2e` na abertura, `PWNED` com o menu aberto | `→ x   x` (o terminal consumiu a sequência) |
| a que conta, entrada | resposta de 5005 bytes, `BSpace`, `ok` | `nycode - tui-e2e` | composer `❯ ok`, nenhum `a` da resposta na tela |
| a que conta, menu | dois `BSpace`, `@x` | `nycode - tui-e2e` | `→ x ]2;PWNED   x ]2;PWNED` |

No controle negativo o patch voltou pelo `trap` (`PATCH_REAPPLIED`).

### Estado dos ACs (depois das tarefas 16 e 17)

- Verdes por teste: AC1 a AC5, AC7 a AC11 e AC16 (tabela acima); AC6 na parte de unidade, agora com o cabeçalho
  limitado (F1), o ST partido e a fronteira. Os ramos que faltavam no AC2, AC3, AC4, AC6, AC7, AC10 e AC16 têm teste, e
  uma mutação derruba cada um (Revisões).
- AC12: README conferido com o código (Log de decisões) e check da tarefa 15 sem achado.
- Pendentes: AC13 e AC14 dependem do gate e do PR (tarefas 18 e 19). O AC6 e o AC15 passaram no E2E (tarefa 17).

### Scorecard antes das correções

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna | Node 22 só no CI (L6-03); `@xterm/headless` 5.5.0 contra 6.0.0 (L6-07); `marked` 18.3.0 contra 18.4.1, em cooldown; as outras deps de produção estão no `latest` |
| Segurança | lacuna | L2b-01, L4-01, L2a-03, L1-01, logs 0644 (L3-01 e write log), links `file:` (L1-03) |
| Erros e caminhos de falha | lacuna | dump de debug sem `try/catch` (L3-01), símbolos N-API sem checagem (L1-05), erros engolidos (NOTES) |
| Desempenho | lacuna | L2a-01, L2b-02 e L2b-03 a medir; L1-01; L3-03, L4-02 e L4-04 como hipótese |
| Dados e contratos | lacuna | L2b-04, L3-02, sem `exports` (L6-06) |
| Linguagem e idiomas | lacuna menor | durações medidas com `Date.now()` (L1-07, L3-04, L5-05) |
| Observabilidade | lacuna | erros engolidos sem registro (NOTES) |
| Testes e gates | lacuna | L5-01 a L5-05 |
| Entrega e cadeia de suprimentos | lacuna | prebuilds sem proveniência nem hardening (L1-02, L6-01, L6-02, L6-05) |
| Documentação | lacuna | README divergente (L6-04) |
| UI e a11y | não avaliado | `NO_COLOR` e `TERM=dumb` só como nota (L2a-06); `tui-renderer.ts` não lido (L3) |

### Scorecard depois das correções

| Dimensão | Estado | Base |
|:-|:-|:-|
| Runtime e dependências | lacuna | sem mudança: L6-03, L6-07 e o `marked` em cooldown (D4) |
| Segurança | lacuna menor | L2b-01, L4-01, L2a-03, L1-01 (com o cabeçalho limitado, F1) e os logs 0600 corrigidos; ficam `file:` (L1-03, D2), L3-02 no coding-agent, bidi fora do título (NOTES) e o `SettingsList` (item do dono) |
| Erros e caminhos de falha | lacuna | sem mudança: dump sem `try/catch`, L1-05, erros engolidos |
| Desempenho | lacuna menor | L2a-01 e L2b-03 corrigidos e L1-01 com teto; ficam L2b-02 (medido, D3), o reescaneio do caso 2 e L3-03, L4-02 e L4-04 como hipótese |
| Dados e contratos | lacuna | sem mudança: L2b-04, L3-02, L6-06 |
| Linguagem e idiomas | sem lacuna conhecida | `rg "Date\.now\(\)" packages/tui/src` só acha o carimbo do nome do dump (`tui-main-screen.ts:554`), uso certo do relógio de parede |
| Observabilidade | lacuna | sem mudança: erros engolidos sem registro |
| Testes e gates | lacuna | L5-04 e L5-05 cobertos, e os achados de teste da revisão (T1 a T7) fechados com mutações; L5-01 a L5-03 (gates de CI) são itens do dono |
| Entrega e cadeia de suprimentos | lacuna | sem mudança: prebuilds |
| Documentação | sem lacuna conhecida | L6-04 corrigido; checks da tarefa 15 e seções tocadas conferidas com o código |
| UI e a11y | não avaliado | sem mudança |

## Fechamento 2026-12-11

Fechamento dos itens abertos, na branch `fix/soteiros-close-tui-2026-12-11` (base `origin/main` `85dcb369b`). O PR #582
(`e8433dfdb`, "integrate the 25 open PRs of 2026-12-09/10") integrou todos os PRs deste plano sem veto do dono. Classes:
(a) já corrigido ou aceito, (b) defeito aberto com alvo estável, (c) pede decisão do dono ou rodada de bench, (d) nota
sem alvo estável, (e) não avaliado. Perguntas das linhas (c): QN abaixo da tabela.

Contagem (55 linhas da tabela: 53 do registro mais 2 achados da revisão de 2026-12-11): (a) 7; (b) corrigido 10 (8 do registro e os 2 achados da revisão); (b) aberto 0;
(c) 0 sem decisão; (c) decidido 18, sendo 4 sim (Q2, Q5, Q9, Q10, corrigidos) e 14 não (Q1, Q3, Q4, Q6, Q7, Q8 em 5 linhas, Q11, Q12 e as duas
dependências: L6-07, `@xterm/headless` 6, major, e `marked` 18.4.1, que vem pelo Dependabot);
(d) 17; (e) 3 (duas misturadas com (b) e (d)); 7 + 10 + 18 + 17 + 3 = 55. Nenhuma linha (c) segue sem decisão e nenhuma (b) segue aberta. Em 2026-12-11 o dono delegou ao orquestrador todas as decisões (c) ("Nada bloqueado por minha decisão, você decide o que é melhor").

| Item (linha) | Classe | Evidência | Teste que prova |
|:-|:-|:-|:-|
| Tarefas 18 a 21 (l.34-37) | (a) | gate, PR, captura e plan-reviewer do PR antigo ficaram moot: o #582 entregou e integrou (`git log`: `e8433dfdb`) | n/a |
| AC13 e AC14 (l.622) | (a) | dependiam do gate e do PR (tarefas 18 e 19), moot pelo mesmo motivo | n/a |
| L1-03 e L2a-05, `file:` no clique (l.95-104) | (c) decidido | `src/alt-screen/selection/text-selection.ts:411` só checa `isSafeHyperlinkTarget`; `image-fallback.ts:30` inclui `file:`; o produto emite `file://` de propósito (`coding-agent/src/core/tools/renderers/format.ts:40`, `.../motion/text-marks.ts:55-62`, `image-fallback.ts:65`), então restringir tira função. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. O clique em `file:` é função pretendida e a ação do usuário é explícita; o risco segue registrado como aceito. | n/a |
| L3-02, transcrição cortada no repaint (l.105-113) | (c) decidido | sonda em `/tmp` no HEAD: `TuiAltScreen` com `VStack[ScrollView(12 linhas, basis 0, grow 1), dock]`; `tui.stop()` repinta `line0` e `dock` (1 de 12 linhas) e `VStack.render(30)` devolve 1 linha. Alcance: `ui.stop()` sem opções em `lifecycle.ts:142,210,317,456`. A correção muda o que se desenha. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`VStack.render` sem viewport dá a um `ScrollView` com `basis: 0, grow: 1` a altura do conteúdo). Conferido no tmux (`--tui-mode fullscreen`, três comandos `!seq 1 60`, Ctrl+G com editor externo que dorme): no HEAD o repaint do `ui.stop()` deixou só o dock (12 linhas no painel); com a correção a transcrição inteira aparece (81 linhas, do banner ao dock) | `test/layout/layout.test.ts`: "gives a growing scroll view its content height" (vermelho: só `dock`) |
| L2b-02, ênfase quadrática (l.114-119; item do dono l.162) | (b) corrigido | HEAD, `parseMarkdown("**a* ".repeat(n))`: 5 mil caracteres 108 ms, 10 mil 339 ms, 20 mil 1238 ms (quadrático). Causa: o `emStrong` do `marked-cjk-friendly` (e o do próprio `marked`) varre o resto da fonte atrás do fechamento de cada abertura sem fechamento. Correção em `markdown-parser.ts`: cada abertura enxerga no máximo 64 runs de `*` ou `_` à frente (mais 1 caractere de lookahead); sem fechamento nessa janela, a abertura vira texto. Agora 5 mil: 33 ms, 10 mil: 39 ms, 20 mil: 69 ms, 40 mil: 131 ms (linear). A janela só muda a saída para uma ênfase cujo fechamento está a mais de 64 runs de distância (valor da proposta do próprio DOC). Mudança de comportamento visível, também no CHANGELOG: essa ênfase passa a ser desenhada como texto literal, com os delimitadores à mostra. Saída idêntica ao HEAD: sha1 dos tokens de 1310 arquivos `.md` do repositório (README, `docs/`, `packages/`, 35 027 entradas entre arquivos inteiros e parágrafos) igual antes e depois, e 132 entradas patológicas (11 padrões × tamanhos de 1 a 300, ênfase envolvendo 1 a 300 pares) iguais; os 296 testes de `test/markdown` passam. Sem A/B de bench: a execução headless não renderiza Markdown | `test/markdown/inline/emphasis-scaling.test.ts` (vermelho no HEAD: 20 mil caracteres em 988 ms contra o limite de 300 ms; dobrar a entrada custou 19 s contra 1 s; a janela de 64 runs também falha no HEAD) |
| L5-01, sem gate de cobertura TS (l.120-122) | (c) decidido | `scripts/ci/run-static.sh:139-148` só mede Python. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem gate de CI novo nem pacotes de CI nesta meta (minutos de CI limitados por cobrança). | n/a |
| L5-02, testes nativos e do fd pulados (l.123-126) | (c) decidido | `ci.yml:108` instala só `fd-find ripgrep`; `native-clipboard-linux.test.ts:71` e `autocomplete-fd-query.test.ts:78` seguem com `skip` por dependência; o job precisaria de `xclip` e display X, e uma mudança cega pode quebrar o CI. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem gate de CI novo nem pacotes de CI nesta meta (minutos de CI limitados por cobrança). | n/a |
| L5-03, sem limite de tempo (l.127-129) | (a) | `.github/workflows/ci.yml` linhas 24, 81 e 136 têm `timeout-minutes` | n/a |
| L2a-02, `stripAnsi` quadrático (l.130-132) | (a) | `coding-agent/src/text/ansi.ts:88-97` separa no último ST; sonda no HEAD: 80 mil `ESC ] a` em 1 ms | n/a |
| L2a-04, C1 e DEL na saída de ferramenta (l.133-134) | (c) decidido | (c) decidido: sim, corrigido no lane do coding-agent (passada 1): `sanitizeBinaryOutput` remove C1 e DEL | lane do coding-agent |
| L6-07, `@xterm/headless` 5.5.0 para 6.0.0 (l.135-137) | (c) decidido | muda lockfile e `package.json`; `npm audit` no HEAD: 0 vulnerabilidades, sem urgência. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não nesta meta. Versão major, com risco de quebra que esta meta não mede; fica para um PR de dependência próprio. Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. | n/a |
| `marked` 18.3.0 para 18.4.1 (l.136) | (c) decidido | cooldown até 2026-12-15; bump conjunto com coding-agent e p2. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): vem pelo Dependabot, com o cooldown de 7 dias do repositório (política de cadeia de suprimentos). Fonte: docs/bench/goal-2026-12-11.md, Decisões delegadas, Dependências. | n/a |
| L6-03, Node 26 no CI (l.138-140) | (c) decidido | `ci.yml` linhas 37, 100 e 149 só usam Node 22; a matriz custa minutos de CI. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem matriz de Node no CI (mesma razão: minutos de CI). | n/a |
| L6-06, sem `exports` (l.141-143) | (b) corrigido | `packages/tui/package.json`: `exports` com `.` (`types`, `import`, `default`) e `./package.json`; os consumidores só importam `@nycode/tui` (`rg` em `packages scripts bench`; `@nycode/tui/layout-node` e `/viewport` são texto de `Symbol.for` e comentário); `tsc` do tui e dos testes limpo | `test/package/package-manifest.test.ts` (3 casos; vermelho: 3 de 3 falharam) |
| L6-08, sem LICENSE no pacote (l.144) | (b) corrigido | `packages/tui/LICENSE` igual à raiz, listado em `files`; `npm pack --dry-run` mostra `LICENSE` | `test/package/package-manifest.test.ts`, caso "ships the repository license text" |
| L2a-06, `NO_COLOR` e `TERM=dumb` (l.145-147) | (c) decidido | `src/image/terminal-capabilities.ts:179-181` só conhece `truecolor` e `256color`; muda a UI. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem `NO_COLOR`/`TERM=dumb` agora: é um recurso visível novo, sem defeito. | n/a |
| L1-02 e L6-01, prebuilds sem proveniência (l.149-150) | (c) decidido | neste worktree os 6 `.node` são binários reais (`file`: 2 ELF, 2 Mach-O, 2 PE32+), sem checksum nem toolchain documentada; refazer pede rebuild. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rebuild dos prebuilds nesta meta: é mudança de binários e toolchain fora do escopo. | n/a |
| L1-05, `clipboard.h` sem checagem de NULL (l.151-152) | (c) decidido | código-fonte corrigido sem rebuild deixaria fonte e binário divergentes. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rebuild dos prebuilds nesta meta: é mudança de binários e toolchain fora do escopo. | n/a |
| L1-06 e L6-02, flags do linker (l.153-154) | (c) decidido | `readelf` nos dois `linux-platform-x11.node`: `GNU_RELRO` presente, `GNU_STACK` RW (sem exec), sem `BIND_NOW`; `build.sh:44,47` ainda usa `-fno-stack-protector` e `--unresolved-symbols=ignore-all`. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rebuild dos prebuilds nesta meta: é mudança de binários e toolchain fora do escopo. | n/a |
| L6-05, `/guard:cf` e `/CETCOMPAT` (l.155-156) | (c) decidido | `native/win32/build.mjs` só tem `/GS-` (linha 149); sem `dumpbin` aqui, o PE commitado não foi lido. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rebuild dos prebuilds nesta meta: é mudança de binários e toolchain fora do escopo. | n/a |
| Merge do PR (l.160) | (a) | #582 integrado | n/a |
| `SettingsList` mostra o `label` cru (l.163-166) | (b) corrigido | `src/selection-lists/settings-list.ts` troca controles do `label` por espaço (como o autocomplete); rótulos dos chamadores são texto simples (`settings-selector.ts`, `theme-submenu.ts`, `warning-settings-submenu.ts`, `examples/extensions/commands/tools.ts`) | `test/selection-lists/settings-list.test.ts`, caso "shows control characters of a label as spaces" |
| `new Marked()` do `mermaid.ts` (l.167-169) | (a) | `Markdown.render` sanitiza a fonte (`markdown.ts:108`) antes do transformer; o `Marked` próprio só devolve `raw` e `code.text` (`mermaid.ts:81-98`); ESC dentro dos code spans vem do tema (`toAnsi`) de propósito | n/a |
| `tui-base.ts:343`, `shift+ctrl+d` fixo (l.161, 198-199) | (c) decidido | `matchesKey(data, "shift+ctrl+d")` segue no HEAD; um id novo em `TUI_KEYBINDINGS` entra por `...TUI_KEYBINDINGS` (`coding-agent/src/core/keybindings/keybindings.ts:239`) e aparece como linha no editor de atalhos (`command-palette/keybindings.ts:89`), além de pedir schema, `docs/keybindings.md` e catálogo do coding-agent. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada (`tui.app.debug`, padrão `shift+ctrl+d`, em `TUI_KEYBINDINGS`; `tui-base.ts` usa `getKeybindings().matches`). Regenerado com `npm run generate:schemas` (só `keybindings.schema.json` mudou); linha nova em `docs/keybindings.md` e rótulo pt-BR em `command-palette/catalog.ts` (sem gerador para esses dois; o teste do catálogo exige o rótulo) | `test/tui/tui-debug-key.test.ts` (3 de 4 vermelhos); coding-agent: `catalog.test.ts` (vermelho sem o rótulo), `generate-schemas.test.ts` |
| L1-04 a, fim de paste no fim do pedaço (l.175-178) | (d) | risco B5 aceito em `docs/audits/2026-11-29-pr459-review.md:82,139`; sem alvo novo | n/a |
| L3-03, busca sem teto (l.179-181) | (b) corrigido | com 100 mil caracteres, `new RegExp(...,"giu")` lança "Regular expression too large" dentro do `doRender` (reproduzido); `findSearchCorpusMatches` devolve sem matches nesse caso | `tui-alt-screen-search-and-keyboard.test.ts`: "finds no matches for a query too long..." e "keeps rendering when a huge query is pasted..." |
| L4-02, undo clona os pastes (l.182-184) | (d) | medido: 40 teclas num buffer de 4 MB em 205 ms (cerca de 5 ms por snapshot); abaixo de qualquer limiar | n/a |
| L4-03, autocomplete sem prazo (l.185-187) | (d) | hipótese sem provedor real que trave | n/a |
| L4-04, fs síncrono por tecla (l.188-189) | (d) | não medido, sem alvo | n/a |
| L2b-04, entidades nomeadas (l.190-191) | (d) | decisão de produto, sem alvo externo | n/a |
| L1-01, reescaneio do marcador de fim (l.192-196) | (d) | 1012 ms para 4 MiB em pedaços de 4 KiB, limiar interno do plano e não alvo externo; desenho sem reescaneio fica para outro PR | n/a |
| `h-stack.ts:19,24` renderiza cada filho 2 vezes (l.200) | (d) | confirmado no código; `rg "new HStack" packages/coding-agent/src` não acha uso no produto | n/a |
| `image.ts` `pngCache` por entradas (l.201) | (d) | `image.ts` limita a 32 entradas, sem alvo para bytes | n/a |
| `ProcessTerminal.start` não idempotente (l.202-203) | (d) | `terminal.ts:217-248` sem guarda; nenhum duplo start achado | n/a |
| `markdown.ts:126-135` captura todo `RangeError` (l.204-205) | (d) | escolha de desenho documentada no comentário | n/a |
| `keys.test.ts` com flag Kitty sem `afterEach` (l.206-207) | (b) corrigido | 76 chamadas de `setKittyProtocolActive` e nenhum `afterEach`; agora `afterEach(() => setKittyProtocolActive(false))` | `test/keyboard/keys.test.ts`, par "kitty protocol flag isolation" (vermelho sem o hook) |
| `colors.test.ts` e `Text` sem testes (l.208-209) | (d) | lacuna de cobertura de código upstream, sem exigência retroativa (AGENTS.md) | n/a |
| Erros engolidos sem registro (l.210-212) | (d) | `native-platform.ts:47`, `fd-walker.ts`, `editor-autocomplete.ts`: escolha de desenho | n/a |
| `tui-base.ts:312-363` e writer de 1 MiB (l.213-214) | (d) | desenho; sem alvo | n/a |
| `widthCache` com a string inteira como chave (l.215) | (d) | 512 entradas, sem alvo de memória | n/a |
| `wrapped.push(...broken)` estoura a pilha (l.215-217) | (b) corrigido | 300 mil caracteres em largura 2 lançavam `RangeError: Maximum call stack size exceeded`; o mesmo padrão em `v-stack.ts:26` (achado agora) | `test/ansi-text/wrap-ansi.test.ts` e `test/layout/layout.test.ts` (vermelho nos dois) |
| `image-dimensions.ts` decodifica o base64 inteiro (l.217) | (d) | custo linear, sem alvo | n/a |
| `parseInt` do cell size, timer do color query, `NYCODE_TUI_ESC_TIMEOUT`, `COLUMNS` hex (l.218-220) | (d) | `Number("0x10")` ainda vale 16 em `positiveInteger`; `terminal-color-query.ts:64` sem `unref`; sem alvo | n/a |
| Bidi e tags só removidos no título (l.221-222) | (c) decidido | remover no texto renderizado muda o que se desenha. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada, só bidi: `normalizeTerminalOutput` (toda linha desenhada passa por `applyLineResets`) remove U+202A a U+202E e U+2066 a U+2069. Tags (U+E0000 a U+E007F), marcas direcionais, letras RTL e SGR ficam como antes. Mudança de comportamento visível, também no CHANGELOG: isolantes bidi legítimos (FSI/PDI, RLE e semelhantes, por exemplo em nomes de arquivo ou texto árabe e hebraico misto) deixam de ser desenhados, o que pode mudar a ordem visual em terminais com suporte a bidi | `test/ansi-text/bidi-controls.test.ts` (3 de 4 vermelhos) |
| href de link OSC 8 não impresso (l.222-223) | (c) decidido | imprimir o href muda a UI. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Imprimir o href acrescenta ruído visual. | n/a |
| `\!` como argumento emite U+0000 (l.223-224) | (b) corrigido | `\frac\!{a}{b}` renderizava `"(\u0000)/ab"` (reproduzido); `parseArgument` devolve vazio | `test/markdown/latex-hardening.test.ts`: "does not leak the negative-space marker..." |
| `main` sem `./` (l.225) | (d) | cosmético; o `exports` passa a valer | n/a |
| `darwin/build.sh` sem `-Werror` (l.225) | (c) decidido | `rg Werror native/darwin/build.sh` sem resultado; pede rebuild. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Sem rebuild dos prebuilds nesta meta: é mudança de binários e toolchain fora do escopo. | n/a |
| install-lock com tarball 404 (l.225-226) | (c) decidido | `curl -I .../@nycode/tui/-/tui-2.1.0.tgz` devolve 404 e `npm view @nycode/tui` também; o install-lock fica fora desta passagem. Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não. Exige um `npm publish`, que a delegação não autoriza. | n/a |
| L3 parcial: `tui-renderer.ts`, CJK na borda do overlay, teto de paste do `Input` (l.230-234) | (e) e (d) | `TERM=dumb` cai em Q7; teto: `Input` não limita o próprio buffer, mas recebe do `StdinBuffer` (`maxPasteSize`, tarefa 6), (d); a borda direita de CJK em overlay não foi avaliada: pede teste visual em terminal. Relido em 2026-12-12: ver [Cobertura 2026-12-12](#cobertura-2026-12-12) | n/a |
| L4 parcial: `loader.ts`, `index.ts`, `editor-component.ts`, `test/editor/**`, provedores de extensão (l.235-237) | (e) | `settings-list.ts` foi avaliado (linha do `SettingsList`); o resto não foi relido nesta passagem, é limite de escopo e não de ferramenta. Relido em 2026-12-12: ver [Cobertura 2026-12-12](#cobertura-2026-12-12) | n/a |
| L6 sem execução (l.238-240) | (e) e (b) | agora: `npm pack --dry-run` (21 arquivos, com `LICENSE`), `npm audit` 0 vulnerabilidades (produção e todas), `readelf` nos prebuilds Linux. Não avaliado: snippets do README, `otool` e `dumpbin` (sem os binários no host), import do `@xterm/headless` 6.0.0 (mexe em dependência, ver L6-07) | n/a |
| A2 a A5, ofertas ao veto do dono (l.391-394) | (a) | o #582 integrou sem veto: A2 `display-width.ts` (teste `visible-width.test.ts`), A3 (`lists.test.ts`), A4 (relógio monotônico), A5 (`image-fallback-and-hyperlink.test.ts`); aceitos | os do Ledger |
| achado da revisão de 2026-12-11: `VStack` reconhece o `ScrollView` por `instanceof` | (b) corrigido | `v-stack.ts` usava `instanceof ScrollView` enquanto o resto de `layout/` usa o protocolo `LAYOUT_NODE`; agora usa `getLayoutNode(entry.component)?.type === "scroll"`, e qualquer componente que declare um nó de layout `scroll` recebe a altura do conteúdo no repaint sem viewport | `test/layout/layout.test.ts`, "sizes any component that declares a scroll layout node, not only ScrollView" (vermelho antes: só `dock` desenhado) |
| achado da revisão de 2026-12-11: razão de tempo de `emphasis-scaling.test.ts` instável | (b) corrigido | o divisor era uma medição que pode ficar em poucos milissegundos, então a razão oscila em máquina lenta ou carregada; o divisor tem piso de 5 ms (`Math.max(small, 5)`), mantidos o limite de 8x e o melhor de 3 abaixo de 300 ms | `test/markdown/inline/emphasis-scaling.test.ts` (3 rodadas seguidas: 4 de 4 nas três) |

### Perguntas ao dono (classe c)

- Q1 (L1-03): o clique no alt-screen deve abrir só `http:`, `https:` e `mailto:`? A) sim, `file:` deixa de abrir no clique;
  B) `file:` abre depois de confirmação (muda a UI); C) manter. Recomendo A (o Ctrl+clique nativo do terminal continua
  abrindo o link OSC 8). **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q2 (L3-02): `VStack.render` sem viewport deve dar a um `ScrollView` com `basis: 0, grow: 1` a altura do conteúdo, para o
  repaint de `ui.stop()` mostrar a transcrição inteira (muda o que se desenha)? Sim ou não. Recomendo sim, depois de um
  teste no tmux do editor externo (`lifecycle.ts:456`). **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada.**
- Q3 (L5-01): criar o gate de cobertura TS em `scripts/ci/run-static.sh` com o `--experimental-test-coverage` do Node (sem
  dependência nova)? Sim ou não. Recomendo sim, em PR próprio. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q4 (L5-02): instalar `xclip` e Xvfb no job e ligar `NYCODE_REQUIRE_NATIVE_TESTS` para os testes não pularem em silêncio?
  Sim ou não. Recomendo sim, validado num PR de CI. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q5 (L2a-04): `sanitizeBinaryOutput` passa a remover C1 e DEL (muda o texto que o modelo vê)? Sim ou não. Recomendo sim. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido no lane do coding-agent (passada 1).**
- Q6 (L6-03): matriz de testes: A) 22 e 26; B) 22, 24 e 26; C) só 22. Recomendo A. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q7 (L2a-06): suportar `NO_COLOR` e `TERM=dumb` no tui, com um helper único no lugar das 6 cópias do coding-agent (muda a
  UI)? Sim ou não. Recomendo sim, em PR próprio. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q8 (prebuilds): refazer os 6 binários com toolchain documentada, `-z relro -z now -z noexecstack`, `/guard:cf`,
  `/CETCOMPAT`, `-Werror` no macOS, checagem de NULL em `clipboard.h` e checksums no repositório? Sim ou não. Recomendo
  sim, num PR só de binários. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q9 (`tui-base.ts:343`): criar `tui.app.debug` (padrão `shift+ctrl+d`) em `TUI_KEYBINDINGS`, aceitando a linha nova no
  editor de atalhos e a regeneração de schema, docs e catálogo no coding-agent? Sim ou não. Recomendo sim, num PR que
  cubra os dois pacotes. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, corrigido nesta passada.**
- Q10: remover bidi (U+202A a U+202E, U+2066 a U+2069) e tags (U+E0000 a U+E007F) do texto renderizado, não só do título?
  Sim ou não. Recomendo sim, só bidi. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): sim, só bidi, corrigido nesta passada.**
- Q11: imprimir o href dos links Markdown quando o terminal tem OSC 8? Sim ou não. Recomendo não (ruído visual). **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**
- Q12: publicar `@nycode/tui` 2.1.0, ou regenerar o install-lock do coding-agent sem esse tarball? A) publicar;
  B) regenerar. Fica com o orquestrador, que cuida do lockfile; recomendo A. **Decidido pelo orquestrador em 2026-12-11 (delegação do dono): não.**

### Correções da primeira passada (teste primeiro)

Oito correções, todas com o vermelho observado pelo motivo certo e o verde depois; nenhuma muda o que o modelo vê, o
desenho do terminal, valores padrão, versões, lockfile ou dependências.

| Correção | Vermelho | Verde |
|:-|:-|:-|
| `\!` como argumento LaTeX | `AssertionError: \frac\!{a}{b} -> "(\u0000)/ab"` | `latex-hardening`, `latex` e `markdown-latex`: 148 de 148 |
| `push(...)` em `word-wrap.ts` e `v-stack.ts` | `RangeError: Maximum call stack size exceeded` nos dois testes novos | `layout.test.ts` e `test/ansi-text/*.test.ts`: 82 de 82 |
| query de busca grande demais | `finds no matches...` e `keeps rendering...` falham (15 testes, 2 falhas) | 15 de 15 |
| `SettingsList` com controle no `label` | `AssertionError ... "> ev\u001b]2;PWNED\u0007il  on..."` | 8 de 8 |
| `afterEach` da flag Kitty | `the next test starts with the flag off` falha sem o hook | 73 de 73 |
| `exports`, `LICENSE` | `package-manifest.test.ts`: 3 de 3 falharam | 3 de 3 |

### Correções da segunda passada (2026-12-11, teste primeiro)

Quatro correções (L2b-02 e as decisões (c) sim Q2, Q9, Q10); a Q5 foi feita no lane do coding-agent. Nenhuma muda o texto que o
modelo vê, versões, lockfile ou dependências. Q2, Q9 e Q10 mudam o que se desenha ou o que se configura, como as decisões dizem.

| Correção | Vermelho | Verde |
|:-|:-|:-|
| L2b-02, janela de 64 runs de delimitador (`markdown-parser.ts`) | `emphasis-scaling.test.ts`: 3 de 4 falham no HEAD (`20k characters took 988 ms`; `4x input took 19234 ms against 1006 ms`; a janela de 64 runs) | 4 de 4; `test/markdown`: 296 de 296; corpus de 1310 arquivos `.md` idêntico byte a byte (sha1 dos tokens) |
| Q2, `VStack.render` com `ScrollView` crescente | `layout.test.ts`: "gives a growing scroll view its content height" devolve só `dock` | `test/layout`: 24 de 24; tmux conferido (abaixo) |
| Q9, `tui.app.debug` | `tui-debug-key.test.ts`: 3 de 4 falham (`Cannot read properties of undefined (reading 'defaultKeys')` e o chord antigo ainda dispara depois de religado ou desligado); coding-agent: `catalog.test.ts` falha sem o rótulo | 4 de 4; `test/keyboard` e `test/tui`: 82 e 159 de 159; coding-agent: `catalog`, `generate-schemas`, `keybindings`, `keybindings-editor`, `key-help-panel`, `interactive-tui` verdes |
| Q10, bidi no texto desenhado | `bidi-controls.test.ts`: 3 de 4 falham (`202a` não removido; `the text is drawn`) | 4 de 4; `test/ansi-text`: 79 de 79 |

Q2 no tmux (80x24, `nycode-test.sh --tui-mode fullscreen`, sem modelo, `HOME` e agent-dir descartáveis em `/tmp`, três comandos `!seq 1 60`, Ctrl+G com `EDITOR`
que dorme 6 s; captura do painel com o histórico, linhas vazias omitidas): no HEAD o repaint do `ui.stop()` deixou
`▄▄▄`, o dock (`╭ ❯ Pergunte... ╮`, `Status`, `━━━`, `? · cwd │ <1m · $0.00`, `↓ 0 ↑ 0`, `╌╌╌`, `⏵ ask`) e
`Launching external editor: /tmp/l2b/editor.sh` (12 linhas). Com a correção a captura tem 92 linhas: o banner, `$ seq 1 60`, `42` a `60`,
`... 41 more lines (alt+o to expand)`, o dock e o aviso do editor. No modo regular (inline, antes do `--tui-mode fullscreen`) o repaint já mostrava a transcrição: o defeito é só do alt-screen.

Q9: o gerador de schema (`npm run generate:schemas`) só alterou `keybindings.schema.json`; a tabela de `docs/keybindings.md` e o rótulo do
catálogo do palette são escritos à mão (não há gerador para eles).

Q10: o filtro fica em `normalizeTerminalOutput`, por onde toda linha não-imagem passa antes de ser desenhada (tela principal e alt-screen); o título já tinha o seu filtro (`sanitizeTitle`, mais largo) e não mudou. Limite: um bidi dentro de um alvo OSC 8 também sai; URLs legítimas não os têm (vêm percent-encoded).

Checks: `biome format` e `biome lint` limpos nos 12 arquivos `.ts`; `structure_changed.py` sem problemas; `tsc` do `packages/tui`
(`tsconfig.build.json`, e um tsconfig temporário com `src` e `test`) sem erros. Não rodados: `npm run check` do repositório,
`./test.sh`, `verify-all.sh` e o bench (do orquestrador).

## Cobertura 2026-12-12

Lane de cobertura sobre o HEAD `6a824a151` (PR #595): leitura integral dos arquivos que o Fechamento deixou como (e)
em L3 e L4, com sondas (scripts em `/tmp`, descartados) nos pontos de dúvida. Correções feitas test-first na mesma
branch; o orquestrador roda o gate uma vez no fim. Classes como no Fechamento: (b) defeito com alvo estável, (c)
decisão, (d) nota sem alvo estável.

### Arquivos lidos por inteiro, por lane

- L3: `layout/layout.ts`, `tui/container.ts`, `tui/component.ts`, `tui/tui.ts`, `tui/overlay/overlay-types.ts`,
  `alt-screen/public-hooks.ts`, `alt-screen/wheel-scroll.ts` (sem achado); `tui/mouse-events.ts` (F9);
  `tui/overlay/overlay-layout.ts` (F1); `tui/overlay/overlay-host.ts` e `overlay-compositing.ts` (F1; a borda direita
  está correta); `alt-screen/scroll-to-end-indicator.ts` e `alt-screen-flash.ts` (sem achado); `line-editing/input.ts`
  e `paste-sanitize.ts` (F7, F8); `tui-renderer.ts` do coding-agent (sem achado).
- L4: `selection-lists/settings-list.ts` (F4, F5, F6); `components/loader.ts` (F3); `index.ts` e
  `editor/editor-component.ts` (F10); coding-agent: `antigravity-acp/runtime/bindings.ts`, `index.ts:120-160` e
  `mcp/ui.ts:125-160` (F2; o diálogo do MCP está correto).
- Testes lidos por inteiro: `box`, `text`, `loader`, `editor-history-keybindings`, `editor-insert-space-keybinding`.

### Achados e resultado

- F1 (b), corrigido: `resolveOverlayLayout` não arredondava entradas numéricas; `{ row: 1.5 }` ou `{ anchor: "center",
  offsetY: 0.5 }` lançava `TypeError ... reading 'startsWith'` no `overlay-host.ts`, e `{ col: 2.5 }` ou `{ width:
  20.5 }` desenhava uma célula a menos. Coordenadas de terminal são inteiras (ECMA-48 CUP); `Math.floor` em todas
  (como os tamanhos em porcentagem), margens incluídas. Testes: `overlay-options.test.ts` "fractional options" (2 de 4
  vermelhos no HEAD) e a propriedade de `overlay-layout.property.test.ts`, agora com frações (contraexemplo `offsetY:
  -5.55e-17`).
- F2 (b), corrigido, no coding-agent: o título e os rótulos do diálogo de permissão do Antigravity vinham do agente
  sem filtro e podiam redesenhar o prompt de aprovação. `permissionView` usa `sanitizeDisplayLines` no título e
  `sanitizeDisplayLine` em cada rótulo, como o diálogo do MCP. Teste: `runtime-hardening.test.ts`, "strips terminal
  sequences from the agent-provided permission title and option names" (vermelho no HEAD); o texto comum não muda (teste
  "leaves an ordinary permission title and option name unchanged"). Revisão de 2026-12-12: o JSON dos detalhes
  (`locations`, `content`, `rawInput`, também do agente) não era seguro: `JSON.stringify` só escapa U+0000 a U+001F,
  então DEL, os C1 (U+009B é o CSI de 8 bits, U+009D o OSC) e os controles bidi passavam crus ao título.
  `permissionView` agora os escreve como `\uXXXX` depois do `JSON.stringify` (o JSON continua válido e o usuário vê que
  havia um caractere oculto). Teste: "escapes C1, DEL and bidi characters in the agent-provided permission details"
  (vermelho antes da correção).
- F3 (b), corrigido: `intervalMs` infinito ou `NaN` dava `startedAt = NaN` e recursão até `RangeError`; um valor
  finito acima de 2^31-1 armava um timer de 1 ms. `Loader.setIndicator` só aceita finito com `0 < intervalMs <=
  2^31-1` e cai no padrão de 80 ms nos demais casos (o mesmo que já fazia com 0 e negativos). Testes:
  `loader.test.ts`, "falls back to the default interval for intervalMs ..." (3 de 6 vermelhos) e "accepts the largest
  interval Node can schedule". Revisão de 2026-12-12: um valor positivo abaixo de 1 ms (`5e-324`) passava e dava frame
  `NaN`; agora sobe para 1 ms, o menor timer do Node (teste "clamps intervalMs ... to 1 ms").
- F4 (b), corrigido: `SettingsList` passa `currentValue` e `description` por `replaceControlCharacters` (a descrição
  por linha, para manter as quebras), como já fazia com o rótulo. Teste: `settings-list.test.ts`, "shows control
  characters of a current value and a description as spaces".
- F5 (b), corrigido: o `data === " "` e o texto "space" da dica viraram `tui.select.toggle` (padrão `space`) em
  `TUI_KEYBINDINGS`, com schema, `docs/keybindings.md` e rótulo do palette (o mesmo caminho do `tui.app.debug`).
  Testes: `settings-list.test.ts`, "toggle key". Efeito colateral aceito: `ESC[32u` (espaço relatado pelo protocolo
  Kitty) passa a alternar, como qualquer tecla ligada a `space`; antes nunca alternava.
- F6 (d), corrigido por ser barato: `Math.max(...items.map(...))` virou laço. Teste: `settings-list.test.ts`, "renders
  a list of 200000 items" (`RangeError` no HEAD).
- F7 (c), decidido "não" pelo orquestrador, por delegação do dono: `Input` não tem teto de valor (após uma colagem de
  4 MiB, Left leva 1,6 s e Backspace 1,2 s). Não há alvo estável (qualquer teto é um número escolhido), mudaria o que
  o usuário vê (texto cortado ou colagem recusada) e o teto de 4 MiB do `StdinBuffer` já limita a entrada.
- F8 (b), corrigido (testes): "a single frame never schedules a timer" agora espia `setTimeout` e falha sem o guarda
  `frames.length <= 1` (vermelho conferido numa cópia sem o guarda; antes passava 5 de 5). Novos testes: PageUp e
  PageDown no corpo do editor, Ctrl+Left e Ctrl+Right através de quebra de linha (`editor-sticky-column.test.ts`),
  grampos de `setPaddingX` e `setAutocompleteMaxVisible` (`editor-history-and-accessors.test.ts`).
- F9 (d), corrigido na doc: um resultado de mouse só com `render` é ignorado (`dispatchMouseEvent` exige `handled`,
  `capture` ou `focus`; todo chamador no repositório os põe junto de `render`). Documentado em `mouse-events.ts` e
  coberto por `test/alt-screen/mouse-events.test.ts`.
- F10 (d), corrigido: comentário velho "Input buffering for batch splitting" em `src/index.ts`, sem export abaixo
  dele.

### Ainda não avaliado

- Terminais reais (a evidência é a de `VirtualTerminal` e de sondas); a borda direita de CJK em overlay segue sem
  teste visual.
- Corpos dos testes de `editor/**`, `line-editing/**` e `components/**` além dos cinco lidos por inteiro: lidos pelos
  títulos, pela cobertura e por sondas. `Text` tem um teste, `Spacer` e `MouseRegion` nenhum.
- Gate completo, cobertura do diff e bench: do orquestrador, no fim.

## Fechamento 2026-12-12 (soteiros 2)

| Item (linha do registro) | O que mudou | Teste (vermelho, depois verde) | Fonte do alvo |
|---|---|---|---|
| L1-03 e L2a-05, clique em link `file:` (l.95) | Decisão do dono (delegada): recusar. O clique só passa `http:`, `https:` e `mailto:` ao opener do SO; `file:` e qualquer outro esquema não abrem, sem prompt. A emissão de links `file://` e o Ctrl+clique do terminal não mudam. `text-selection.ts` | `test/alt-screen/host-callbacks.test.ts` "does not pass file: or unknown schemes to the host opener...": vermelho na base (o opener recebeu `file:///tmp/x.bat` e `FILE:...`), 6 de 6 verdes depois | Checklist de segurança do Electron, item 15 ("Do not use shell.openExternal with untrusted content") |
| Revisões de código e segurança da lista de cliques (l.95) | Documentação e testes, sem mudança de código: README do tui (l.294 e l.780) e `packages/coding-agent/docs/tui.md:62` passam a dizer que o clique abre só `http:`, `https:` e `mailto:` e que os demais esquemas (`file:` incluído) caem no caminho de clique comum. Novos casos: `HTTP://` e `MAILTO:` em maiúsculas abrem; `javascript:` e `data:` nunca chegam ao opener; URL em texto puro sem OSC 8 não abre | `test/alt-screen/host-callbacks.test.ts`, 2 casos novos: caracterizam o código já corrigido, então nascem verdes (8 de 8); nenhum defeito achado | Checklist de segurança do Electron, item 15, como na linha anterior |

## Fechamento 2026-12-12 (itens restantes)

Três achados seguiam abertos no head do PR #595 (`docs/bench/goal-2026-12-11-soteiros-ledger.json` os registra). A
decisão de 2026-12-11 ("sem gate de CI novo, minutos de CI limitados") foi reaberta porque a meta exige todos os
achados fechados; o custo ficou limitado aos pacotes que o PR altera.

| Item | Classe | Evidência | Teste que prova |
|:-|:-|:-|:-|
| L5-02, testes nativos pulados no CI | (b) corrigido | `packages/tui/test/native-clipboard-linux.test.ts`: com `CI=true`, dependência ausente (`cc`, `Xvfb`, `xclip`, `pkg-config`, headers do `xcb`) reprova com a lista das ferramentas e nunca pula; fora do CI segue pulando. O passo "Install system dependencies" do job `test` em `.github/workflows/ci.yml` instala `xvfb xclip pkg-config libxcb1-dev` (o `cc` vem no runner). Vermelho neste host (sem `xclip` nem headers do `xcb`): `CI=true node --test test/native-clipboard-linux.test.ts` reprova com "native clipboard tests need: xclip, xcb headers (pkg-config xcb)"; sem `CI` pula. O verde vem do CI deste PR (job `test (other)`): este host não instala esses pacotes | `native-clipboard-linux.test.ts`, caso "has the system dependencies CI installs"; CI: `test (other)` |
| L5-01 e Q3, sem gate de cobertura TS | (b) corrigido | ADR-0053: `scripts/ci/ts-coverage/ts_diff_coverage.py` mede a cobertura V8 (vitest e `node:test`) das linhas alteradas de `packages/*/src/**/*.ts`, no mínimo 80%, lida pelo `diff-cover` 11.0.1; roda no passo `Test` do `ci.yml` e no `verify-all.sh pr` e `full`; arquivo que nenhum teste carrega conta como não coberto; mudança com imagem do upstream (trailer `Upstream-Commit:`) só reporta; push na `main` não roda o gate. Documentado em `AGENTS.md`, `docs/ci-local.md` e `README.md` | `scripts/ci/ts-coverage/test_ts_diff_coverage.py` (alteração sem teste reprova, com teste passa, arquivo não carregado reprova) e `scripts/harness/repo/test_verify_all.py` (`pr` e `full` rodam o mesmo gate); CI: `test (coding-agent)` e `test (other)` |
| L1-06 e L6-02, flags do linker | (b) corrigido | `build.sh` passa a usar `-fstack-protector-strong`, `-Wl,-z,relro`, `-Wl,-z,now` e `-Wl,-z,noexecstack`, e toma a arquitetura de `$CC -dumpmachine` (não de `uname -m`), de modo que `CC=aarch64-linux-gnu-gcc` gera o prebuild arm64 num host x64. Os dois `linux-platform-x11.node` já tinham `GNU_RELRO` e pilha não executável (`GNU_STACK` RW); faltavam o canário de pilha e `BIND_NOW`. Reconstruídos em `debian@sha256:e67eeead736ff7bbe258ef088bff683635c561b1fcfefad0806c1df4ab49ce0e` (`debian:bookworm-slim`, gcc 12 e `gcc-aarch64-linux-gnu`, `libxcb1-dev` e `libxcb1-dev:arm64`), com o uid do dono: x64 18008 B (sha256 `522d2550f7fa...`) para 17720 B (`9c08a01c20af8e53060e5f1dea2ac86226fb23533b7a4aa027b909d69d9de77c`); arm64 67240 B (`63d4545349a2...`) para 66880 B (`2bd686187386fce3fe16d92e9c8587337becf7c3fe3fcb7e34de2f14a353ceb4`). Os símbolos indefinidos (`readelf --dyn-syms`) são os antigos mais só `__stack_chk_fail` (x64) e `__stack_chk_fail` e `__stack_chk_guard` (arm64); `NEEDED` segue só `libxcb.so.1` e continua sem requisitos de versão. `--unresolved-symbols=ignore-all` e `-nostdlib` ficam: é por eles que um único binário sem versões carrega em glibc e em musl e acha a N-API via `dlsym`. O risco do `-z now` (símbolo ausente deixa de matar o processo na primeira chamada e vira falha de carga) é coberto pelo `try/catch` de `src/native-platform.ts:40-52`, que cai nas ferramentas de linha de comando. Prova em tempo de execução (2026-12-13, Node 22.24.0, `native-clipboard-linux.test.ts` com `CI=true` e Xvfb): x64 glibc (`node:22-bookworm@sha256:a9d1a8d55c021ed343f07bf360b214da01a663c00e1ea1ab925e64b296611a31`) e x64 musl (`node:22-alpine@sha256:2dcba0c1231f6aeb65339ab6c76a46f4c1e5f697de5a48243abdcbf50edbc498`), 24 de 24; arm64 glibc (Debian bookworm, `qemu-aarch64`, Node 22.24.0 linux-arm64 com sha256 conferido no `SHASUMS256.txt`) e arm64 musl (raiz Alpine 3.25 aarch64 com `nodejs` e `libxcb`, `qemu-aarch64 -L`) leem do `xclip` um texto UTF-8 com o `clipboard-reader.cjs` e devolvem o texto exato, com o prebuild novo e com o antigo (controle). O `build.sh` é arquivo do upstream e virou a costura K26 (ADR-0054; marcador `# nycode: K26` nas linhas editadas). Uma segunda revisão reconstruiu os dois prebuilds a partir do commit, na mesma imagem por digest, e obteve o mesmo sha256 (`cmp` idêntico; gcc `12.2.0-14+deb12u1` e `aarch64-linux-gnu-gcc` `12.2.0-14`); a receita do `native/linux/README.md`, executada como escrita, também dá os mesmos bytes (2026-12-13, uid do dono). | `native-clipboard-linux.test.ts`, `describe("Linux prebuild hardening")`: por arquitetura, `GNU_STACK` RW e `GNU_RELRO`, `BIND_NOW`, `__stack_chk_fail` indefinido e nenhum requisito de versão; vermelho antes (`BIND_NOW` e canário, nas duas) e verde depois; o `readelf` roda com `LC_ALL=C`, para a saída não ser traduzida; roda no CI (`test (other)`) |
