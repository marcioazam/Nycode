# Ficha 10 — pi-markdown-preview (0.28.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-markdown-preview@0.28.0` (`omaclaren/pi-markdown-preview`, `head_oid: 3433d6d965`)
- **Autor / Licença**: omaclaren / `MIT` (`package.json:29,35`; sem arquivo `LICENSE` separado no tarball)
- **Tarball / Integridade**: `sha256: d62d276011c0163391fb4c0fecb2674d85f9d3a0476ba10bc5e93f08dba459c5` (`tar_regular_files: 54`, `extracted_files: 54`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/10-pi-markdown-preview/pkg/package/`
- **Categoria / Score R2**: `git-pr-review` / `59.92`
- **Manifesto Pi (`package.json:37-42`)**: `{"extensions": ["./index.ts"]}`; `dependencies` diretas: 3 (`micromark@^4.0.2`, `puppeteer-core@^25.7.0`, `yaml@^2.9.0`), além de depender externamente de **Pandoc**, **Chromium/Chrome**, **TeX Live (`xelatex`)** e **Mermaid CLI**; scripts de lifecycle npm: nenhum.
- **Reconciliação de arquivos (54 arquivos regulares; 43 arquivos de código, 14.887 LOC; 1 doc; 10 auxiliares/screenshots)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Entrypoint principal (`index.ts`) | 1 | 6.236 | **Inspecionado integralmente** quanto a ferramentas (`L6112-6201`), comandos (`L6203-6235`), hooks (`L5938-5974`), spawns (`pandoc`, `xelatex`, `puppeteer`, browser opener) e URLs/CSP (`L98-111,3551,4418,4719`) |
| Servidor HTTP local e ações nativas (`shared/browser-watch-server.js`, `shared/native-path-action.js`, demais `shared/*`) | 30 | 6.530 | `browser-watch-server.js:1-120` e `native-path-action.js:1-45` lidos na íntegra; demais 28 arquivos (incl. 3 filtros Lua para Pandoc) reconciliados no inventário |
| Scripts client-side do browser (`client/*`) | 14 | 2.121 | Reconciliado 100% no inventário |
| Metadados e screenshots (`package.json`, `README.md`, `screenshots/*.png`, outros) | 9 | — | `package.json:1-63` e `README.md:1-180` lidos na íntegra |

## 2. Função, Arquitetura e Superfície Pi

Extensão de pré-visualização e exportação de documentos Markdown/LaTeX/código no terminal (via imagem rasterizada por Chromium headless), no navegador (servidor HTTP local com modo `--watch`/`--live`/`--working`/`--repl`) ou em PDF (via Pandoc + `xelatex`).

- **Ferramentas registradas (1)**: `preview_export` (`index.ts:6112-6201`, condicional a `shouldRegisterPreviewExportTool()`; registra `promptSnippet`, 3 `promptGuidelines` e exporta Markdown/LaTeX/última resposta para PDF, HTML ou PNGs).
- **Comandos registrados (4)** em `index.ts:6203-6235`: `/preview`, `/preview-browser`, `/preview-pdf`, `/preview-clear-cache`.
- **Hooks Pi (3)** em `index.ts:5938-5974`: `agent_end`, `agent_settled`, `session_shutdown`.
- **Pipeline técnico**:
  - Converte Markdown/LaTeX em HTML usando `pandoc` + 3 filtros Lua (`shared/pandoc-{figure-crossrefs,details,safe-html}.lua`, `index.ts:92-94,2749-2765`).
  - Para preview no terminal ou exportação PNG, inicializa um Chromium headless via `puppeteer-core` (`index.ts:1920`) para renderizar o HTML e capturar imagens compatíveis com terminais gráficos (Ghostty/Kitty/iTerm2/WezTerm).
  - Para preview no navegador, sobe servidor HTTP local (`shared/browser-watch-server.js`) que serve histórico de respostas, prompts, chamadas/saídas de ferramentas (`--working`/`--live`), sessões `tmux` de REPL (`--repl`) e ações nativas de sistema de arquivos (`/__pi_markdown_preview_native_action__/`).

## 3. Trechos Técnicos Relevantes

### 3.1 Carregamento de scripts em runtime via CDNs externos (`cdn.jsdelivr.net` e `unpkg.com`)

```ts
// ~/source/pi-ext-ref-r2/10-pi-markdown-preview/pkg/package/index.ts:98,110-111,3551,4418,4719
const PDFJS_BROWSER_BASE_URL = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${PDFJS_BROWSER_VERSION}/`;
// ...
{ name: "lucide", url: "https://unpkg.com/@iconify-json/lucide@1/icons.json" },
{ name: "logos", url: "https://unpkg.com/@iconify-json/logos@1/icons.json" },
// ...
const { default: mermaid } = await import(`https://cdn.jsdelivr.net/npm/mermaid@${MERMAID_BROWSER_VERSION}/dist/mermaid.esm.min.mjs`);
const MATHJAX_CDN_URL = 'https://cdn.jsdelivr.net/npm/mathjax@3/es5/tex-chtml.js';
```

### 3.2 Abertura/execução de arquivos locais via endpoint HTTP local

```js
// ~/source/pi-ext-ref-r2/10-pi-markdown-preview/pkg/package/shared/native-path-action.js:16-38
  if (platform === "darwin") {
    return { file: "/usr/bin/open", args: action === "reveal" ? ["-R", "--", path]
      : kind === "directory" ? ["-a", "Finder", "--", path] : ["--", path] };
  }
  if (platform === "win32") {
    return { file: win32.join(process.env.SystemRoot || "C:\\Windows", "explorer.exe"), args: action === "reveal" ? [`/select,${path}`] : [path] };
  }
  if (platform === "linux") {
    return { file: "xdg-open", args: [action === "reveal" ? pathApi.dirname(path) : path] };
  }
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `0` high, `3` medium (`pi-package-manifest`, `pi-extension-code` e `spawns-process` em `package/index.ts:16`), `1` low (`network-hosts`: `cdn.jsdelivr.net`, `unpkg.com`, `www.w3.org`).
- **Riscos identificados na auditoria manual**:
  1. **Exposição de segredos sem redação no servidor local (`README.md:90,102`)**: o próprio autor documenta que os modos `--working`, `--live` e `--repl` servem prompts, saídas de ferramentas, imagens gravadas e código/saída de REPLs sem nenhuma redação de segredos para qualquer portador da URL/token.
  2. **Execução de aplicativos locais via endpoint HTTP (`shared/native-path-action.js:11-45`, `README.md:120`)**: embora use `execFile(..., { shell: false })` e valide caminho absoluto sem NUL, permite abrir qualquer arquivo associado no host via `open`/`xdg-open`/`explorer.exe` a partir do navegador.
  3. **Execução de código JS remoto de CDNs**: páginas HTML geradas carregam Mermaid, MathJax, PDF.js e ícones dinamicamente de `cdn.jsdelivr.net` e `unpkg.com` (`index.ts:98,110-111,3551,4418,4719`) com CSP permissivo (`'wasm-unsafe-eval' https://cdn.jsdelivr.net https://unpkg.com`), violando operação offline-first.
  4. **Lifecycle / credenciais**: nenhum script de lifecycle npm, nenhum roubo de credenciais nem bypass de ToS/CAPTCHA.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo por turno: ~**300–360 tokens/turno** quando `preview_export` está registrado (`index.ts:6113-6124`, `promptSnippet` + 3 `promptGuidelines` + schema; inventário estima `356` tokens).
- **Latência**: alta — spawn de `pandoc` + Lua filters + boot de Chromium headless (`puppeteer-core`) ou compilação `xelatex` (timeout padrão de 120s para PDF, `README.md:179`), mais fetches de CDN na primeira carga.
- **Manutenção**: alta — 14.887 LOC (6.236 LOC em um único `index.ts`) + dependência de 3 pacotes npm (`puppeteer-core`, `micromark`, `yaml`) + cadeia externa pesada (Pandoc + Chromium + TeX Live + Mermaid CLI).

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` declarada em `package.json:29` (arquivo `LICENSE` não incluído no tarball).
- **Viabilidade**: permissiva, porém tecnicamente incompatível com o perfil enxuto e offline-first do Nycode.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-markdown-preview@0.28.0` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Renderização Markdown e Mermaid no terminal | Exige Pandoc + Chromium headless (`puppeteer-core`) + terminal gráfico para rasterizar PNG. | **Nativo, instantâneo e 0 deps externas**: `packages/tui/src/components/markdown.ts:1-1165` + blocos de código destacados e Mermaid lazy em `PR #464 (packages/coding-agent/src/extensions/code-blocks/mermaid.ts:1-686)` + abertura de imagem em `packages/coding-agent/src/extensions/image-open/`. |
| Exportação HTML / visualização em navegador | Servidor local com CDNs externos (`cdn.jsdelivr.net`/`unpkg.com`) e dados sem redação. | **Mais seguro e autocontido**: `packages/coding-agent/src/core/export-html/` (HTML autocontido) e cockpit web completo em `apps/p2/src/web/{Markdown,ElanorMarkdown,Viewer}.tsx` sem Pandoc nem `puppeteer-core`. |
| Revisão de diffs / PR | Apenas renderiza arquivos `.diff` estáticos via Pandoc. | **Superior**: `/diff` interativo em `packages/coding-agent/src/extensions/ui/diff.ts` + habilidade `pr-review` + `code-reviewer`. |

## 8. Veredito, Ação e Classe

- **Ação**: **REJEITAR**
- **Classe**: **C**
- **Justificativa objetiva**: Ferramenta de nicho acadêmico/editorial (LaTeX/Pandoc/xelatex/PDF) que exige cadeia externa pesada (`pandoc`, Chromium via `puppeteer-core`, TeX Live), carrega JS em runtime de CDNs públicos (`cdn.jsdelivr.net`, `unpkg.com`), expõe um servidor HTTP local com saídas sem redação e ações nativas de abertura de arquivos, e cobra ~356 tokens/turno na ferramenta `preview_export`. O Nycode (`main` + PR #464 + `apps/p2`) já cobre renderização de Markdown, Mermaid, diffs, imagens e exportação HTML de forma nativa e offline-first.
