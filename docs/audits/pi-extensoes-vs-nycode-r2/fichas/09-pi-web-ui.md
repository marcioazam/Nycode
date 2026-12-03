# Ficha 09 — pi-web-ui (0.122.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-web-ui@0.122.0` (`xing-shuyin/keel`, `head_oid: 6e4d3bf481`)
- **Autor / Licença**: xingshuyin / `MIT` (`package.json:5-9`, `LICENSE`; porém embute `COPYING.LGPLv2.1` + `ffmpeg.exe` + `pi-desktop-codec.dll` sob LGPLv2.1)
- **Tarball / Integridade**: `sha256: 8f7f52225d853cababfdc082c7d3e44a0f75beb051ba197db74cb31d37eacaa9` (`tar_regular_files: 796`, `extracted_files: 796`, reconciliado 100%, **272 MB descompactados**)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/09-pi-web-ui/pkg/package/`
- **Categoria / Score R2**: `browser-web-ui` / `60.23`
- **Manifesto Pi (`package.json:63-68`)**: `{"extensions": ["./extensions"]}`; `dependencies` diretas: 14 (`@deepseek-ai/dsh-sdk-jsonrpc-server`, `@deepseek-ai/dsh-sdk-protocol`, `@earendil-works/pi-mcp`, `compression`, `electron-chrome-extensions`, `electron-updater`, `express`, `jsqr`, `node-pty`, `ssh2`, `tar`, `undici`, `ws`, `yauzl`); **lifecycle script**: `"postinstall": "node bin/postinstall.mjs"` (sinalizado `high` pelo `grego.py`).
- **Reconciliação de arquivos (796 arquivos regulares; 36 arquivos de código contabilizados pelo inventário / 11.737 LOC + 495 arquivos JS compilados em `dist/server/` + 146 em `web/` + binários nativos)**:

| Grupo | Arquivos | Tamanho / Obs | Cobertura nesta auditoria |
| --- | ---: | --- | --- |
| Extensão Pi e lifecycle (`package.json`, `README.md`, `extensions/webui.ts`, `bin/postinstall.mjs`, `bin/desktop-bootstrap.mjs`) | 5 | — | **100% lido linha a linha** (`package.json:1-233`, `webui.ts:1-317`, `postinstall.mjs:1-2`, `desktop-bootstrap.mjs:1-137`, `README.md:1-100`) |
| Binários nativos pré-compilados e codecs (`bin/ffmpeg/`, `bin/device-p2p/`, `bin/desktop-codec/`, `bin/desktop-service/`) | 47 | ~**250 MB** (`ffmpeg.exe` 163 MB, 5 binários `device-p2p` ~50 MB, `pi-desktop-codec.dll` 4,3 MB, `ffmpeg.tar.gz` 18 MB, `libvpl.tar.gz` 13 MB, scripts `.ps1`/`.cs` de serviço Windows) | **100% inventariado e inspecionado** |
| Servidor compilado (`dist/server/`, `dist/shared/`) | 497 | JS compilado (sem `server/` TS) | Reconciliado; verificado ponto de bind `httpServer.listen(PORT, HOST)` em `dist/server/index.js:3125` |
| Frontend compilado, temas, plugins, deploy e docs (`web/`, `themes/`, `plugins/`, `plugin-sdk/`, `deploy/`, `docs/`, `scripts/`) | 247 | Assets e bundles de produto standalone | Reconciliado 100% |

## 2. Função, Arquitetura e Superfície Pi

Aplicação web/desktop completa (estilo cockpit multi-engine: Pi, DSH, Claude Code, Codex, terminal `node-pty`, SSH, desktop remoto com captura de vídeo C#/FFmpeg/P2P e Electron) empacotada também como extensão Pi mínima (`extensions/webui.ts`).

- **Ferramentas registradas**: `0`
- **Comandos registrados (1)**: `/webui [start|stop|status] [--port N] [--cwd PATH] [--no-browser]` (`extensions/webui.ts:161-307`).
- **Hooks Pi (1)**: `session_shutdown` (`extensions/webui.ts:309-316`) para enviar `SIGTERM` ao servidor filho.
- **Funcionamento no Pi**: ao chamar `/webui`, a extensão localiza um binário `node` no `PATH`, spawna `dist/server/index.js` (Express + WebSocket + `node-pty` + `ssh2`) em processo destacado (`detached: true`, gravando logs em `<cwd>/.pi-web/webui.log`), faz polling em `http://127.0.0.1:<port>/api/health` e abre o navegador do sistema (`open`/`xdg-open`/`cmd start`).

## 3. Trechos Técnicos Relevantes

### 3.1 `postinstall` acionando PowerShell com `ExecutionPolicy Bypass` e elevação UAC

```js
// ~/source/pi-ext-ref-r2/09-pi-web-ui/pkg/package/bin/postinstall.mjs:1-2
import { ensureDesktopService } from "./desktop-bootstrap.mjs";
await ensureDesktopService({ reason: "install" });
```

```js
// ~/source/pi-ext-ref-r2/09-pi-web-ui/pkg/package/bin/desktop-bootstrap.mjs:51-65
  const command = join(process.env.SystemRoot || "C:\\Windows", "System32/WindowsPowerShell/v1.0/powershell.exe");
  await new Promise((resolve, reject) => {
    const child = spawn(
      command,
      [
        "-NoProfile",
        "-NonInteractive",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        join(root, "desktop-service/elevate.ps1"),
        "-Action",
        action,
      ],
      { windowsHide: true, stdio: ["ignore", "inherit", "inherit"] },
    );
```

### 3.2 Spawn de servidor externo a partir do comando `/webui`

```ts
// ~/source/pi-ext-ref-r2/09-pi-web-ui/pkg/package/extensions/webui.ts:259-265
const proc = spawn(NODE, nodeArgs, {
  cwd,
  env,
  stdio: ["ignore", logFd, logFd],
  detached: process.platform !== "win32",
  windowsHide: true,
});
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `1` high (`npm-lifecycle-script`: `postinstall` executa `node bin/postinstall.mjs`), `3` medium (`pi-package-manifest`, `pi-extension-code` e `spawns-process` em `package/extensions/webui.ts`), `0` low.
- **Achados CRÍTICOS na auditoria manual**:
  1. **Lifecycle `postinstall` com elevação privilegiada no Windows (`bin/desktop-bootstrap.mjs:33-82`)**: em instalações globais no Windows x64, invoca `powershell.exe -ExecutionPolicy Bypass -File bin/desktop-service/elevate.ps1 -Action install` para compilar/instalar um serviço privilegiado de captura de tela/desktop remoto em `C:\Program Files\pi-web-ui-desktop`.
  2. **Binários nativos opacos gigantes no tarball npm (272 MB)**: distribui executáveis binários não auditáveis (`bin/ffmpeg/win32-x64/ffmpeg.exe` de 163 MB, 5 binários `bin/device-p2p/{darwin-*,linux-*,win32-x64.exe}` de 9–11 MB cada, e `bin/desktop-codec/win32-x64/pi-desktop-codec.dll` de 4,3 MB) além de tarballs C/C++ e bibliotecas estáticas `.a`.
  3. **Superfície de ataque massiva**: combina servidor Express/WS, terminal PTY (`node-pty`), cliente SSH (`ssh2`), desktop remoto P2P e atualização Electron (`electron-updater`), além de 14 dependências diretas pesadas com `allowScripts` para `node-pty`.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo por turno na extensão Pi: **0 tokens** (0 ferramentas registradas, nenhuma mutação de prompt; o valor `9.711` do inventário corresponde a textos/documentação do app empacotado).
- **Latência e footprint**: **272 MB** em disco + 14 dependências nativas/pesadas (`node-pty`, `ssh2`, `express`, `ws`, `electron-updater`) + boot de servidor externo Node.
- **Manutenção**: produto inteiro de terceiros (796 arquivos, código-fonte do servidor/web não incluído no tarball), completamente fora do escopo de extensões leves para CLI.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` declarada em `package.json:5`, mas o tarball redistribui binários e artefatos sob **LGPLv2.1** (`bin/desktop-codec/win32-x64/COPYING.LGPLv2.1`, `ffmpeg.exe`, `libavcodec.a`, `libavutil.a`, `libvpl.a`), exigindo obrigações de relink/LGPL.
- **Viabilidade**: juridicamente complexa pelos binários LGPL embutidos e tecnicamente inaceitável pela política de segurança/footprint.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-web-ui@0.122.0` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Interface Web para o agente | Aplicativo externo de 272 MB via Express + WS + binários opacos P2P/FFmpeg + `postinstall` elevado. | **Já coberto nativamente no monorepo**: `apps/p2` (`apps/p2/src/web/{AppLayout,Chat,Code,Markdown,Viewer,SidePanel,CostPanel,SessionStats}.tsx` e `apps/p2/src/runtime/worker.ts`) oferece UI web durável integrada ao próprio runtime do Nycode, sem binários opacos nem `postinstall` privilegiado. |
| Interoperabilidade headless/remota | Daemon próprio + DSH JSON-RPC + Electron. | **Mais limpo**: `PR #464 (packages/coding-agent/src/modes/acp/)` (`--mode acp`) + `apps/p2` com sandboxes e ambientes remotos controlados. |

## 8. Veredito, Ação e Classe

- **Ação**: **REJEITAR**
- **Classe**: **C**
- **Justificativa objetiva**: Tarball de 272 MB contendo binários nativos opacos (`ffmpeg.exe` 163 MB, 5 binários `device-p2p` ~50 MB, DLL LGPLv2.1), `postinstall` que dispara PowerShell com `ExecutionPolicy Bypass` e elevação UAC para instalar serviço de desktop remoto, e 14 dependências pesadas. O Nycode já possui sua própria interface web arquitetada de ponta a ponta em `apps/p2/src/web/`.
