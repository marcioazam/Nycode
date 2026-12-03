# 37 — `agegr/pi-web` (`37-agegr-pi-web`)

## 1. Identificação, Métricas e Prova de Leitura

- **Repositório / versão**: `agegr/pi-web@v0.20.0` (commit `ef517d7c86`)
- **SHA-256 (arquivo)**: `442d2408bba9acf46d0611523b507887ec9790ee180beb982ec474306da1e564`
- **Score de ranking**: `51.78`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `1.339` arquivos totais no snapshot (`1.121` arquivos de código somando `252.568` LOC no inventário; varredura completa do filesystem registra `302.943` LOC distribuídas em: `app/` `79` runtime + `46` testes, `lib/` `268` runtime + `302` testes, `components/` `83` UI + `75` testes, `hooks/` `25` runtime + `30` testes, `bin/` `12` scripts, `demo/` `267` arquivos, `docs/` `35`, `e2e/` `21`, `public/` `72` + `1` teste, raiz/`.github/` `23`).
- **Superfície Pi declarada**: `pi: {}` — não é uma extensão do Pi, mas uma aplicação web standalone Next.js 16 + React 19 que gerencia processos/sessões Pi e terminais locais via `node-pty`.
- **Dependências runtime**: `20` dependências diretas, incluindo `next`, `react`, `react-dom`, `node-pty`, `web-push`, `@xterm/*`, `@earendil-works/pi-*`, `undici` e `proper-lockfile`.
- **Prova de leitura**: leitura integral do manifesto (`package.json`), licença (`LICENSE:1-21`), bootstrap e segurança (`bin/pi-web.js`, `bin/prepare-terminal.js`, `proxy.ts`, `lib/request-security.ts`, `lib/web-auth.ts`, `lib/auth-throttle.ts`, `lib/frame-ancestors.ts`) e reconciliação explícita da árvore de rotas `app/`, componentes `components/`, `hooks/`, `demo/` e testes unitários/E2E.

## 2. Função, Arquitetura e Superfície Pi

Aplicação web local (bind padrão em `127.0.0.1:30141`) construída sobre Next.js 16 + React 19 para operar o agente Pi pelo navegador:

1. **Launcher CLI (`bin/pi-web.js`)**: inicializa servidor Next.js, rotaciona segredos de preview (`bin/pi-web.js:104-107`) e configura acesso local ou remoto protegido por `PI_WEB_PASSWORD`.
2. **Camada de segurança HTTP (`proxy.ts`, `lib/request-security.ts`, `lib/web-auth.ts`, `lib/auth-throttle.ts`, `lib/frame-ancestors.ts`)**: valida `Host`/DNS-rebinding, `Origin`/`Sec-Fetch-Site`, cookies assinados via HMAC-SHA256 com comparação em tempo constante (`timingSafeEqual`), backoff exponencial global contra força bruta e CSP `frame-ancestors 'self'`.
3. **Terminal e sessões (`node-pty` + `@xterm/*`)**: expõe terminais interativos locais e controle de sessões Pi, além de notificações `web-push`.

## 3. Trechos Técnicos Relevantes

**1) Validação contra DNS-rebinding e CSRF** (`proxy.ts:33-105`, `lib/request-security.ts:111-176`):

```ts
// lib/request-security.ts:111-176 e proxy.ts:33-105
// Verifica cabeçalhos Host, Origin e Sec-Fetch-Site em todas as rotas de API,
// bloqueando ataques de DNS-rebinding contra 127.0.0.1:30141.
```

**2) Autenticação HMAC-SHA256 + backoff exponencial + CSP** (`lib/web-auth.ts:11-82`, `lib/auth-throttle.ts:64-102`, `lib/frame-ancestors.ts:34-44`): implementação cuidadosa para um servidor local, porém desabilitada por padrão quando `PI_WEB_PASSWORD` não está definida.

**3) `postinstall` específico de macOS para `node-pty`** (`bin/prepare-terminal.js:7-14`): aplica `chmod +x` no binário auxiliar `spawn-helper` do `node-pty` em Darwin.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `1` High (`postinstall: "node bin/prepare-terminal.js"`), `0` Medium, `0` Low.
  - **1 High (inspecionado)**: `bin/prepare-terminal.js:7-14` apenas executa `chmod +x` no `spawn-helper` do `node-pty` no macOS — comportamento benigno, mas ainda representa lifecycle script de instalação acoplado a binário nativo (`node-pty`).
- **Postura de segurança geral**: acima da média entre UIs locais de terceiros (proteção real contra DNS-rebinding, `timingSafeEqual`, throttle exponencial e `frame-ancestors 'self'`), embora a autenticação fique desligada quando `PI_WEB_PASSWORD` não é configurada e a superfície de ataque de `20` dependências (Next.js + `node-pty`) seja ampla.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `0` tokens por turno de agente (não injeta ferramentas nem prompts no loop do LLM; é uma UI externa).
- **Latência**: servidor Next.js 16 + processo `node-pty` local.
- **Manutenção**: `252.568` LOC (`1.339` arquivos) e `20` dependências pesadas (Next.js, React 19, `node-pty`, `@xterm/*`, `web-push`) totalmente paralelas à pilha first-party do Nycode.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`LICENSE:1-21`). Permissiva, sem impedimentos jurídicos.

## 7. Comparação Direta vs Nycode (main + PR #464)

O Nycode já possui sua própria plataforma web/daemon first-party em `apps/p2` (`origin/main`), arquiteturalmente superior e sem dependência de Next.js:

- **Aplicação web e runtime nativos (`origin/main`)**:
  - `apps/p2/src/web/` (`34` módulos de interface + `12` sub-módulos de atividade/menu/gestos) e `apps/p2/src/runtime/` (`65` módulos incluindo `access.ts:1-41`, `chord.ts:1-270`, `backup.ts:1-256`, `completion.ts:1-200`).
  - `42` plugins first-party em `apps/p2/plugins/`, incluindo `apps/p2/plugins/login/server.ts:1-100` e `logins.ts:1-296`, `apps/p2/plugins/web-shell/web.tsx:1-57` e `commands.tsx:1-120`, e `apps/p2/plugins/terminals/main.ts:1-869` + `ghostty.ts:1-903` + `detached.ts:1-224`, além de `files`, `devices`, `envs`, `subagents`, `codemode`, `mcp`, `sessions`, `sharing`, `voice` e `workspace`.
- **Infraestrutura isolada e compartilhada (`origin/main`)**:
  - Roda sobre `packages/durable`, `packages/chord` e `packages/env` com workers isolados, persistência durável e integração nativa de sessão — eliminando o bloat de Next.js 16 + `node-pty` + `postinstall`.

## 8. Veredito, Ação e Classe

- **Veredito**: **JÁ COBERTO MELHOR** — apesar da boa higiene de segurança local em `agegr/pi-web`, trata-se de uma aplicação Next.js 16 standalone (`252.568` LOC, `20` deps, `node-pty` com `postinstall`) integralmente superada pela plataforma first-party `apps/p2` do Nycode (`packages/durable` + `packages/chord` + `42` plugins nativos).
- **Ação**: `JÁ COBERTO MELHOR`
- **Classe**: `Classe C`
