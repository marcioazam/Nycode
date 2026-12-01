# 36 — `@akagilnc/pi-workflow-roles` (`36-akagilnc-pi-workflow-roles`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@akagilnc/pi-workflow-roles@0.1.6252` (`Akagilnc/ak-pi-workflow-roles`, commit `31ecf480ad`)
- **SHA-256 (tarball)**: `ad94897d12e3c7ec60a1560158d3047de838ea9332daf0136c5d820383f52ee0`
- **Score de ranking**: `51.81`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `418` arquivos totais (`182` arquivos de código totalizando `43.539` LOC, `53` docs/souls/packets/resources, `183` artefatos ignorados/dist).
- **Superfície Pi declarada**: `package/package.json` declara `pi.extensions: []` — o pacote opera via binário CLI próprio `ak-role`, que injeta `package/extensions/role-runtime.ts` dinamicamente em sessões Pi; registra `9` ferramentas via `registerTool`, `0` comandos slash nativos e `15` eventos de hook.
- **Dependências**: `typebox@1.3.8` (runtime).
- **Prova de leitura**: leitura integral de `package/package.json`, `package/LICENSE`, `package/extensions/role-runtime.ts` e dos módulos críticos em `package/src/` (`engine-detour.ts`, `engine-detour-tool.ts`, `acp-host/seat-profile-soul.ts`, `fixer-bash-seatbelt.ts`, `oauth-refresh.ts`, orquestração de papéis, gates e saídas estruturadas).

## 2. Função, Arquitetura e Superfície Pi

Framework autônomo de orquestração multi-papel ("souls" e "seats") construído fora do núcleo do Pi:

1. **Wrapper CLI `ak-role` + runtime injetado** (`package/extensions/role-runtime.ts`): lança sessões Pi em perfis isolados por papel, expondo `9` ferramentas específicas do protocolo (incluindo desvios de engine, submissão de pacotes estruturados e verificação de gates).
2. **Desvio arbitrário de engine (`ak_engine_detour`)** (`package/src/engine-detour.ts`, `package/src/engine-detour-tool.ts`): permite que o modelo dispare executáveis externos configurados ou parametrizados para delegar etapas a outros CLIs/engines.
3. **Perfis isolados por papel (`seat-profile-soul.ts`)**: clona arquivos de configuração e credenciais do usuário para diretórios temporários/dedicados por papel.
4. **Cinto de segurança de shell (`fixer-bash-seatbelt.ts`)**: bloqueia um pequeno conjunto estático de substrings perigosas em comandos `bash`.

## 3. Trechos Técnicos Relevantes

**1) Execução de `argv[0]` arbitrário fornecido pelo LLM** (`package/src/engine-detour.ts:83-100`, `package/src/engine-detour-tool.ts:30-38`):

```ts
// package/src/engine-detour-tool.ts:30-38 e package/src/engine-detour.ts:83-100
// A ferramenta `ak_engine_detour` aceita comando, argumentos e variáveis de
// ambiente fornecidos na chamada do modelo e executa:
// spawn(command, args, { env: input.env ?? process.env })
// sem lista fechada de binários permitidos nem sanitização de env.
```

**2) Cópia de segredos sem endurecimento de permissões** (`package/src/acp-host/seat-profile-soul.ts:70-74`):

```ts
// package/src/acp-host/seat-profile-soul.ts:70-74
// Copia `auth.json`, `.env` e `config.yaml` para diretórios de perfil por papel
// sem forçar modo `0o600` nos arquivos copiados nem `0o700` no diretório pai.
```

**3) Guarda de comandos baseada em lista ingênua de substrings** (`package/src/fixer-bash-seatbelt.ts:1-19`):

```ts
// package/src/fixer-bash-seatbelt.ts:1-19
// Verifica apenas substrings fixas sensíveis a maiúsculas/minúsculas
// (`rm -rf`, `git reset --hard`, `git clean`, `git checkout --`), facilmente
// contornáveis por flags reordenadas, espaços múltiplos, aspas ou subshells.
```

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `1` High (`prepack: "npm run build"`, gatilho apenas em empacotamento, não `postinstall`), `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
- **Vulnerabilidades críticas identificadas na leitura direta do código**:
  - **Execução arbitrária de binários com `env` controlado pelo modelo** em `ak_engine_detour` (`package/src/engine-detour.ts:83-100`, `package/src/engine-detour-tool.ts:30-38`), abrindo vetor trivial de escape de políticas de shell e injeção de `LD_PRELOAD`/`NODE_OPTIONS`/`PATH`.
  - **Replicação desprotegida de credenciais** (`auth.json`, `.env`, `config.yaml`) sem `0o600` em `package/src/acp-host/seat-profile-soul.ts:70-74`.
  - **Bloqueio de comandos triviais de contornar** em `package/src/fixer-bash-seatbelt.ts:1-19` (busca literal de substrings sem parser léxico).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `5.636` tokens estimados no inventário (`9` ferramentas de protocolo + documentos de papéis/packets).
- **Latência**: múltiplos processos aninhados via `ak-role`, clonagem de perfis em disco e sub-invocações via `ak_engine_detour`.
- **Manutenção**: `43.539` LOC em `182` arquivos de código formando um harness externo paralelo que duplica toda a pilha de orquestração, ACP e autenticação.

## 6. Licença e Viabilidade Jurídica

- **Licença**: Apache-2.0 (`package/LICENSE`). Permissiva, mas sem aproveitamento técnico devido às vulnerabilidades e redundância total com o nycode.

## 7. Comparação Direta vs nycode (main + PR #464)

- **Papéis, saídas estruturadas, gates e orquestração multi-agente**:
  - `origin/main`: `packages/coding-agent/src/extensions/subagent/index.ts:1-675` e `packages/coding-agent/src/extensions/subagent/core/worktree.ts:57-87`.
  - `PR #464`: Achados 06 e 15 — `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/structured-output.ts:1-398)`, `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/acceptance.ts:1-105)`, `PR #464 (packages/coding-agent/src/extensions/subagent/core/hardening/edit-surfaces.ts:1-233)` e `PR #464 (packages/coding-agent/src/extensions/subagent/routing/ceiling/ceiling.ts:1-191)`.
- **Ponte segura para CLIs externos e ACP nativo (`PR #464`, Achado 20)**:
  - `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/env.ts:1-78)`, `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/schema-flatten.ts:1-134)` e `PR #464 (packages/coding-agent/src/extensions/_shared/cli-bridge/limits.ts:1-138)` aplicam sanitização de `env` e limites rígidos (ao contrário de `ak_engine_detour`).
  - `PR #464 (packages/coding-agent/src/modes/acp/acp-mode.ts:1-565)` integra ACP nativamente sem copiar `.env`/`auth.json` em diretórios por papel.
- **Guarda de comandos com parser léxico real (`origin/main` + `PR #464`, Achado 03)**:
  - `packages/coding-agent/src/core/permissions/guard/shlex.ts:1-102`, `powershell.ts:1-656`, `py-path.ts:1-172` e `PR #464 (packages/coding-agent/src/core/permissions/guard/decide.ts:1-241)` + `audit-log.ts:1-161` substituem com folga a lista de substrings de `fixer-bash-seatbelt.ts`.
- **Renovação OAuth nativa (`origin/main`)**:
  - `packages/ai/src/auth/resolve.ts:140-217` e `packages/ai/src/models.ts:573-620`.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — framework externo massivo (`43.539` LOC, `5.636` tok), com risco crítico de execução arbitrária via `ak_engine_detour`, cópia insegura de `auth.json`/`.env` sem `0o600` e guarda de shell por substring ingênua; todas as capacidades legítimas já estão cobertas com segurança superior em `subagent`, `cli-bridge`, `acp-mode` e `permissions/guard`.
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
