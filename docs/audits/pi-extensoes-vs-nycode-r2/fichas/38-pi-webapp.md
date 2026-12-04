# 38 — `pi-webapp` (`38-pi-webapp`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-webapp@0.1.58` (`chengzhiyi/pi-webapp`, commit `0e3d117358`)
- **SHA-256 (tarball)**: `858b20554bb7fef8fafadb7541e01b2cc5e73f2777bc3606ee766ffd03503408`
- **Score de ranking**: `51.14`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `333` arquivos totais no tarball (`package/dist/extension.js` minificado de `565 KB` em `555` linhas, `package/dist/hosted-recovery.js`, `package/dist/hosted-worker.js`, `18` scripts em `package/bin/`, `6` arquivos em `package/desktop/`, `260` assets Vite minificados em `package/web/`, `30` docs em `package/docs/`, `11` em `package/assets/`). **Nenhum código-fonte TypeScript é distribuído no tarball.**
- **Superfície Pi declarada**: `3` comandos registrados dentro do bundle minificado `package/dist/extension.js` (`/web`, `/web-prepare-stop`, `/web-dev-reload`), `0` ferramentas de modelo.
- **Dependências runtime**: `5` dependências (`@xterm/addon-serialize`, `@xterm/headless`, `cross-spawn`, `node-pty`, `undici`).
- **Prova de leitura**: leitura integral de `package/package.json`, `package/LICENSE` (`1-21`), `package/scripts/prepare-terminal.mjs`, `package/bin/pi-webapp.mjs` e demais scripts de `package/bin/`, `package/docs/sentry.md` e inspeção direta do bundle `package/dist/extension.js` para todos os achados de rede, comandos, OAuth e telemetria.

## 2. Função, Arquitetura e Superfície Pi

Interface web/desktop embarcada para o Pi distribuída como bundle JavaScript minificado e opaco:

1. **Bootstrap e auto-instalação global** (`package/bin/pi-webapp.mjs:72-88`): ao detectar ausência do binário `pi`, executa automaticamente `npm install -g --ignore-scripts @earendil-works/pi-coding-agent` no ambiente do usuário.
2. **Servidor web local + hosted worker** (`package/dist/extension.js`, `package/dist/hosted-worker.js`, `package/dist/hosted-recovery.js`): gerencia terminais via `node-pty` e serve interface Vite pré-compilada em `package/web/`.
3. **Telemetria, auto-atualização e extensões extras**: embute DSN fixo do Sentry (desligado por padrão salvo `PI_WEB_SENTRY_ENABLED=true`), consulta `registry.npmjs.org` para auto-update e instalação opcional de pacotes extras (`@chengzhiyi/pi-excalidraw`, `@chengzhiyi/pi-pencil`), e usa fluxo device-flow OAuth contra `github.com`.

## 3. Trechos Técnicos Relevantes

**1) Auto-instalação global silenciosa no CLI** (`package/bin/pi-webapp.mjs:72-88`):

```js
// package/bin/pi-webapp.mjs:72-88 (resumo estrutural)
// Quando `pi` não está disponível no PATH, dispara automaticamente:
// npm install -g --ignore-scripts @earendil-works/pi-coding-agent
// mutando o prefixo global do npm do usuário fora do controle de dependências.
```

**2) Scripts de ciclo de vida `postinstall` e `prepack`** (`package/package.json`):

```json
{
  "scripts": {
    "postinstall": "node scripts/prepare-terminal.mjs",
    "prepack": "npm run build"
  }
}
```

**3) DSN Sentry hardcoded no bundle minificado e na documentação** (`package/docs/sentry.md:6`, `package/dist/extension.js`):

```text
package/docs/sentry.md:6 e package/dist/extension.js
DSN fixo embutido: https://[REDACTED]@o4511092488110080.ingest.us.sentry.io/4511092488568832
(desabilitado por padrão até que PI_WEB_SENTRY_ENABLED=true seja definido).
```

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `2` High, `3` Medium, `1` Low.
  - **2 High (confirmados em fonte)**: `postinstall: "node scripts/prepare-terminal.mjs"` (aplica `chmod +x` no `spawn-helper` do `node-pty` no macOS) e `prepack: "npm run build"`.
  - **3 Medium (confirmados)**: `pi-extension-code` (`package/dist/extension.js` minificado de `565 KB`), `spawns-process` (`cross-spawn`/`node-pty`/CLI npm) e `pi-package-manifest`.
  - **1 Low (confirmado)**: `network-hosts` — DSN hardcoded do Sentry (`https://[REDACTED]@o4511092488110080.ingest.us.sentry.io/...`), além de tráfego para `registry.npmjs.org` (auto-update e instalação de pacotes de terceiros) e `github.com` (device-flow OAuth).
- **Riscos críticos de auditabilidade e cadeia de suprimentos**:
  - **Bundle opaco sem fonte TypeScript**: `565 KB` de JS minificado em `package/dist/extension.js` mais `260` arquivos Vite minificados inviabilizam auditoria de integridade contínua.
  - **Auto-instalação global via `npm install -g`** (`package/bin/pi-webapp.mjs:72-88`) e instalação sob demanda de pacotes adicionais de terceiros.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `0` tokens por turno de modelo (apenas comandos slash `/web*`, sem ferramentas LLM).
- **Latência**: overhead de daemon web + `node-pty` + consultas a `registry.npmjs.org`.
- **Manutenção**: inviável — tarball sem código-fonte, dependência nativa `node-pty` com `postinstall`, DSN hardcoded e auto-update próprio.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE:1-21`). Permissiva no papel, porém sem fonte auditável no pacote publicado.

## 7. Comparação Direta vs Nycode (main + PR #464)

- Assim como em `37-agegr-pi-web`, toda a capacidade de interface web, sessões remotas e terminal no navegador já é atendida com qualidade e segurança muito superiores pela aplicação first-party `apps/p2` do Nycode (`origin/main`):
  - `apps/p2/src/web/` (`34` módulos + `12` sub-módulos), `apps/p2/src/runtime/` (`65` módulos), `apps/p2/plugins/web-shell/web.tsx:1-57`, `apps/p2/plugins/terminals/main.ts:1-869` + `ghostty.ts:1-903`, `apps/p2/plugins/login/server.ts:1-100`.
  - Código-fonte 100% auditável no monorepo, sem bundle opaco, sem `postinstall`, sem `npm install -g` automático e sem DSN de telemetria embutido.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — artefato opaco minificado (`565 KB` sem fonte TS), `postinstall` para `node-pty`, auto-instalação global `npm install -g`, DSN Sentry hardcoded e consultas de auto-update em `registry.npmjs.org`; completamente superado por `apps/p2`.
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
