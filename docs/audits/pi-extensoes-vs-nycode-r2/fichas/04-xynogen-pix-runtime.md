# Ficha 04 — @xynogen/pix-runtime (0.24.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@xynogen/pix-runtime@0.24.0` (`xynogen/pix-mono`, `head_oid: 89ccd39e85`, diretório `packages/pix-runtime`)
- **Autor / Licença**: xynogen / `MIT` (`package.json:69-70`, `LICENSE`)
- **Tarball / Integridade**: `sha256: 4430ca07675ef463fda24af9e8796029fe3d10207c2eb3e1f8908d8b290ec51b` (`tar_regular_files: 69`, `extracted_files: 69`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/04-xynogen-pix-runtime/pkg/package/`
- **Categoria / Score R2**: `workflow` / `62.11`
- **Manifesto Pi (`package.json:16-20`)**: `{"extensions": ["src/extension.ts"]}`; `dependencies` diretas: 2 (`systeminformation@5.33.19`, `xxhash-wasm@1.1.0`), `peerDependencies` opcional `@ast-grep/napi`; scripts de lifecycle npm: nenhum.
- **Reconciliação de arquivos (69 arquivos regulares; 65 arquivos de código, 8.593 LOC; 2 docs; 2 auxiliares)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Entrypoint e shell (`src/extension.ts`, `src/user-shell.ts`, `src/safe-path.ts`, `src/persistence.ts`) | 4 | 495 | **100% lido** |
| Gerenciador e downloader de binários (`src/binaries/{catalog,ensure,index,resolve,store}.ts`) | 5 | 1.019 | **100% inspecionado** (`ensure.ts:1-160` lido na íntegra, demais mapeados) |
| Seções de configuração e AST (`src/sections/*.ts`, `src/ast/*.ts`) | 12 | 940 | **100% inspecionado** (varredura de LOC e efeitos colaterais) |
| Runtime, comando `/pix`, exec, os, sftp, sysstat e utilitários (`src/*.ts`) | 44 | 6.139 | **100% inspecionado** (varredura completa de LOC, `child_process`, `fetch` e I/O) |
| Metadados e documentação (`package.json`, `README.md`, `DESIGN.md`, `LICENSE`) | 4 | — | **100% lido** (`package.json`, `README.md`) e reconciliado |

## 2. Função, Arquitetura e Superfície Pi

Biblioteca fundacional compartilhada pela distribuição de extensões `xynogen/pix-mono` (`pix-core`, `pix-pretty`, `pix-notify`, `pix-gate`, `pix-subagent`). Centraliza um arquivo de configuração versionado (`~/.pi/agent/pix.json`), um modal de configurações/binários `/pix`, um catálogo/downloader de binários externos (`rtk`, `hunk`, `aria2c`, `ffmpeg`), um barramento de estado do agente (`pix:agent-state`) e o shell do usuário para comandos `!`.

- **Ferramentas registradas**: `0`
- **Comandos registrados (1)**: `/pix` (`src/extension.ts:26`, `src/pix-command.ts` — 1.122 LOC).
- **Hooks Pi (`src/extension.ts:40-68`)**: `user_bash`, `session_start`, `session_shutdown`.
- **Subsistema principal**:
  - `src/persistence.ts`: leitura/escrita atômica com fila em processo e lock entre processos (`LOCK_STALE_MS = 4000`, verificação de PID morto via `process.kill(pid, 0)`).
  - `src/binaries/ensure.ts`: resolve `binary.json` -> `<agentDir>/bin` -> sistema -> `PATH` e baixa releases do GitHub (`rtk`, `hunk`, `aria2c` no Windows, `ffmpeg` ~120 MB).
  - `src/safe-path.ts`: pré-validação de caminhos de escrita rejeitando `/etc`, `/proc`, `/sys`, `/boot`, `.ssh`, `.aws`, `.gnupg`, `.config/gh`, symlinks e prefixos `\\?\` no Windows.
  - `src/user-shell.ts`: em Windows troca `!` para PowerShell; em POSIX com `zsh`, envolve o comando em `. ~/.zshrc 2>/dev/null; eval '...'` para expandir aliases.

## 3. Trechos Técnicos Relevantes

### 3.1 Registro de hooks na entrada da extensão

```ts
// ~/source/pi-ext-ref-r2/04-xynogen-pix-runtime/pkg/package/src/extension.ts:29-41
    const shell = userShell();
    const inner =
      shell?.kind === "powershell"
        ? createLocalPowerShellOperations?.()
        : shell && createLocalBashOperations({ shellPath: shell.shellPath });
    if (shell && inner) {
      const operations: BashOperations = {
        exec: (command, cwd, options) => inner.exec(shell.wrap(command), cwd, options),
      };
      pi.on("user_bash", () => ({ operations }));
    }
```

### 3.2 Pré-validação de caminho de escrita contra symlinks e prefixos Windows

```ts
// ~/source/pi-ext-ref-r2/04-xynogen-pix-runtime/pkg/package/src/safe-path.ts:53-63
  if (absPath.includes("\0")) return { ok: false, reason: "path contains a null byte" };
  if (host.os === "win32" && /^[\\/]{2}[?.][\\/]|^\\\?\?\\/.test(absPath))
    return { ok: false, reason: `refusing a Windows device or namespace path: ${absPath}` };

  for (const prefix of sensitivePrefixes({ ...opts, host })) {
    if (isUnder(absPath, prefix, host))
      return { ok: false, reason: `refusing to write under ${prefix}` };
  }
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/src/extension.ts`), `0` low.
- **Lifecycle npm**: nenhum script de instalação.
- **Downloads de binários externos (`src/binaries/ensure.ts:110-136`, `README.md:128-133`)**: baixa executáveis diretamente de `/releases/latest` no GitHub (`rtk`, `hunk`, `ffmpeg` ~120 MB e `aria2c` no Windows); `aria2c` **não possui verificação de checksum** (`README.md:132`). Respeita `PI_OFFLINE`.
- **Spawns de processo**: executa `tar`/`unzip` na extração de downloads, `git`, `ssh`/SFTP (`src/sftp.ts`), `which`, `open`/`xdg-open` e coleta de sistema via dependência `systeminformation`.
- **Credenciais / `eval`**: `0` exfiltração de credenciais ou bypass de ToS. Em `src/user-shell.ts:49`, usa `eval` de shell POSIX (com escape de aspas simples) apenas para comandos `!` digitados diretamente pelo usuário no zsh.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead fixo por turno: **0 tokens** (0 ferramentas registradas, nenhuma injeção de `systemPrompt`; `119` tokens no inventário vêm de strings estáticas).
- **Latência**: baixa no carregamento; downloads sob demanda podem levar minutos (`DOWNLOAD_TIMEOUT_MS = 10 min` para `ffmpeg`).
- **Manutenção**: 8.593 LOC de infraestrutura proprietária específica da distro Pix (`pix.json` com 12 seções de outros pacotes `@xynogen/pix-*`) + 2 dependências externas (`systeminformation` e `xxhash-wasm`), sendo irrelevante fora daquela suíte.

## 6. Licença e Viabilidade Jurídica

- **Licença**: `MIT` (`package.json:70`, `LICENSE`).
- **Viabilidade**: permissiva, porém sem utilidade prática para o Nycode.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@xynogen/pix-runtime@0.24.0` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Persistência de configurações | `pix.json` com lock manual e migrações (`src/persistence.ts:1-260`). | **Já coberto melhor**: `packages/coding-agent/src/core/settings-manager.ts:1-1507` (escopos global/projeto/managed, locking maduro) + `packages/coding-agent/src/extensions/_shared/util/atomic-write.ts`. |
| Resolução de binários auxiliares | Catálogo + download de `rtk`/`hunk`/`ffmpeg`/`aria2c` (sem checksum para `aria2c`). | **Já coberto com escopo enxuto**: `packages/coding-agent/src/utils/tools-manager.ts` e `packages/coding-agent/src/utils/shell.ts` cobrem `fd`/`rg` e detecção de shell sem baixar binários de 120 MB. |
| Estado de agente / bloqueio no terminal | Eventos `pix:agent-state` (`src/herdr-state.ts`). | **Já coberto nativamente**: `packages/coding-agent/src/modes/interactive/program-status-reporter.ts` + OSC 7501 integrado na pilha de diálogos (`extension-dialogs.ts:117`). |
| Proteção de caminhos sensíveis | `validateOutputPath` (`src/safe-path.ts:47-101`, 7 prefixos). | **Muito superior**: `packages/coding-agent/src/core/permissions/guard/rules/{edit,read,git,bash-secrets}.ts` (+ `PR #464`) cobre leitura, escrita, Bash, PowerShell, symlinks, `/dev/*` e credenciais de múltiplos CLIs. |

## 8. Veredito, Ação e Classe

- **Ação**: **JÁ COBERTO MELHOR**
- **Classe**: **C**
- **Justificativa objetiva**: `@xynogen/pix-runtime` é uma biblioteca de cola interna da distribuição externa `pix-mono`, trazendo dependências supérfluas (`systeminformation`, `xxhash-wasm`) e um downloader de binários (incluindo `aria2c` sem checksum). Todos os primitivos equivalentes (gerenciamento atômico de settings, estado de terminal OSC 7501, resolução de binários/shell e guarda de caminhos) já existem de forma nativa, mais enxuta e mais segura no core do Nycode (`main` + PR #464).
