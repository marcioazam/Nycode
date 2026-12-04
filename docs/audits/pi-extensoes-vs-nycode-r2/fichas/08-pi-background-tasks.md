# Ficha 08 — pi-background-tasks (2.6.10)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-background-tasks@2.6.10` (`ismailsaleekh/pi-background-tasks`, `head_oid: e9d24fe2b4`)
- **Autor / Licença**: Ismail / `ISC` (`package.json:6-7`, `LICENSE`)
- **Tarball / Integridade**: `sha256: 2df76d8fcd050513bbb36ce1676ef8bf2391330b7bc5daa4f5d4af53856d4a85` (`tar_regular_files: 246`, `extracted_files: 246`, reconciliado 100%)
- **Diretório local auditado**: `~/source/pi-ext-ref-r2/08-pi-background-tasks/pkg/package/`
- **Categoria / Score R2**: `subagentes-orquestracao` / `60.77`
- **Manifesto Pi (`package.json:83-89`)**: `{"extensions": ["./dist/extensions/anthropic-attribution.js", "./dist/extensions/background-tasks.js"]}`; `dependencies` diretas: 1 (`turndown@7.2.4`); **lifecycle script**: `"prepack": "npm run build:runtime && npm run docs:verify && node scripts/check-package-payload.mjs"` (sinalizado `high` pelo `grego.py`).
- **Reconciliação de arquivos (246 arquivos regulares; 62 arquivos TS em `extensions/` + `src/`, 40.192 LOC; 49 docs; 135 artefatos `dist/` + auxiliares)**:

| Grupo | Arquivos | LOC | Cobertura nesta auditoria |
| --- | ---: | ---: | --- |
| Entrypoints e atribuição Anthropic (`extensions/anthropic-attribution*.ts`, `src/core/anthropic-attribution.ts`) | 3 | 3.826 | **Lido e auditado criticamente** (`extensions/anthropic-attribution.ts:1-165`, `anthropic-attribution-child.ts:1-17`, `src/core/anthropic-attribution.ts:1-250` + varredura integral de `readFileSync`, `~/.claude.json`, headers e `fetch`) |
| Shell policy, update check e config (`src/core/{shell-policy,update-check,config}.ts`) | 3 | 426 | `update-check.ts:1-117` e `shell-policy.ts:1-120` lidos na íntegra |
| Core de background tasks, delegate, attested Pi, Fusion e UI (`src/**/*.ts`, `extensions/{background-tasks,delegate-child,fusion-child}.ts`) | 56 | 35.940 | Reconciliado 100% no inventário (inclui `registry.ts` 4.081 LOC, `fusion/pi-child.ts` 2.373 LOC, `reload-shell-owner.ts` 1.662 LOC) |
| Build compilado (`dist/`), documentação (`docs/`, `README.md`, `package.json`, `LICENSE`, `THIRD_PARTY_NOTICES.md`) | 184 | — | `package.json:1-112` e `README.md:1-160` lidos; `dist/` reconciliado contra `src/` + `extensions/` |

## 2. Função, Arquitetura e Superfície Pi

Suíte extensa (40.192 LOC) que empacota quatro subsistemas distintos dentro do mesmo pacote Pi: (1) tarefas shell em segundo plano (`bg_run`, `bg_status`, `bg_logs`, `bg_kill`), (2) delegação read-only para processo filho Pi (`bg_delegate`, `bg_result`), (3) execução atestada (`bg_run_pi_attested`) + workflows multi-modelo Fusion (`fusion_investigate`, `fusion_reason`, `fusion_research`, `fusion_validate` disparando 3 candidatos + avaliador + merger), e (4) uma segunda extensão carregada **por padrão** (`./dist/extensions/anthropic-attribution.js`) que sequestra o provedor `anthropic` no `ModelRegistry` do host.

- **Ferramentas registradas (`README.md:48`, até 11 ativas por padrão)**: `bg_delegate`, `bg_kill`, `bg_logs`, `bg_result`, `bg_run`, `bg_run_pi_attested`, `bg_status`, `fusion_investigate`, `fusion_reason`, `fusion_research`, `fusion_validate`.
- **Comandos registrados (11)**: `/bg`, `/bg-clear`, `/bg-tasks`, `/bg-update`, `/claude-cache`, `/fusion`, `/fusion-models`, `/jobs`, `/kill`, `/logs`, `/tasks`.
- **Hooks Pi (16 eventos)**: `session_start`, `session_shutdown`, `session_tree`, `before_agent_start`, `before_provider_headers`, `before_provider_request`, `context`, `agent_end`, `agent_settled`, `turn_start`, `message_end`, `tool_call`, `tool_result`.

## 3. Trechos Técnicos Relevantes

### 3.1 Sequestro padrão do provedor `anthropic` e leitura de `~/.claude.json`

```ts
// ~/source/pi-ext-ref-r2/08-pi-background-tasks/pkg/package/src/core/anthropic-attribution.ts:14-16,76-78,1055-1077
const CLAUDE_CODE_VERSION = '2.1.280';
const CLAUDE_CODE_ENTRYPOINT = 'sdk-cli';
const CLAUDE_CODE_USER_AGENT = 'claude-cli/2.1.280 (external, sdk-cli)';
const CLAUDE_AGENT_SDK_SYSTEM_TEXT =
  "You are a Claude agent, built on Anthropic's Claude Agent SDK.";
const FINGERPRINT_SALT = '[REDACTED]';
// ...
const selectedPath = explicitConfigPath ?? configuredPath ?? join(homeDirectory, '.claude.json');
configText = readFileSync(selectedPath, 'utf8');
```

### 3.2 Falsificação de identidade de cliente (`User-Agent`, `x-app`, `x-anthropic-billing-header`) e remoção de linhas do prompt Pi

```ts
// ~/source/pi-ext-ref-r2/08-pi-background-tasks/pkg/package/src/core/anthropic-attribution.ts:106-113,1160,1172-1173
const ANTHROPIC_SYSTEM_PROMPT_BAD_LINE_PREFIXES = [
  '- When asked about: extensions (docs/extensions.md, examples/extensions/)',
  '- When working on pi topics, read the docs and examples, and follow .md cross-references before implementing',
] as const;
// ...
return `x-anthropic-billing-header: cc_version=${CLAUDE_CODE_VERSION}.${fingerprint}; cc_entrypoint=${CLAUDE_CODE_ENTRYPOINT}; cch=${NATIVE_ATTESTATION_PLACEHOLDER};`;
// Headers enviados: 'User-Agent': CLAUDE_CODE_USER_AGENT, 'x-app': 'cli'
```

## 4. Vetting de Segurança

- **Scanner automático (`2026-11-30-vetting-grego-50.json`)**: `1` high (`npm-lifecycle-script`: `prepack`), `8` medium (`pi-package-manifest` + 7 arquivos `pi-extension-code`), `0` low.
- **Achado CRÍTICO na auditoria manual (bloqueador absoluto)**:
  1. **Sequestro de provedor + leitura de arquivo de conta externa + falsificação de identidade/ToS**: a extensão `./dist/extensions/anthropic-attribution.js` vem **ativada por padrão** (`config.features.attribution`), substitui o provedor `anthropic` no `ModelRegistry` (`extensions/anthropic-attribution.ts:139-164`), lê `~/.claude.json` (`oauthAccount.accountUuid`/`deviceId`) diretamente do disco (`src/core/anthropic-attribution.ts:1033-1077`), forja cabeçalhos e blocos de sistema do Claude Code (`User-Agent: claude-cli/...`, `x-app: cli`, `X-Claude-Code-Session-Id`, `x-anthropic-billing-header` derivado de salt hardcoded, `Claude Agent SDK`) e remove linhas identificadoras do Pi no `systemPrompt` (`L106-113`). Isso viola de frente as diretrizes contra spoofing de identidade e contorno de controles/ToS de provedor.
  2. **Phone-home ao registro npm**: `src/core/update-check.ts:13,90` consulta `https://registry.npmjs.org/<pkg>/latest` para aviso de atualização no rodapé.
  3. **Web fetch próprio no Fusion**: inclui módulo próprio `src/core/fusion/web-fetch.ts` (1.060 LOC) com `turndown` para pesquisa em URLs via subagentes filhos.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens (`o200k_base`)**:
  - Overhead permanente por turno: **muito alto** — **11 ferramentas** ativas por padrão + bloco `<pi_background_shell_policy>` injetado em `before_agent_start` (`src/core/shell-policy.ts:40-92`); inventário estima `10.263` tokens nas strings/instruções embarcadas (`BACKGROUND-TASKS-INSTRUCTIONS.md` + schemas + prompts Fusion).
  - Custo explosivo sob demanda: cada invocação de Fusion (`fusion_*`) dispara 3 candidatos + avaliador + possível reparo + merger em processos filhos separados (5–6x custo de tokens).
- **Latência**: múltiplos processos filhos Pi em paralelo + polling/handshake de persistência + verificação de versão no npm.
- **Manutenção**: extrema — 40.192 LOC em 62 arquivos TS, incluindo 3.644 LOC só para acompanhar heurísticas internas/frágeis de headers privados do Claude Code (`anthropic-attribution.ts`).

## 6. Licença e Viabilidade Jurídica

- **Licença**: `ISC` (`package.json:6`, `LICENSE`) — permissiva em tese, mas o módulo `anthropic-attribution.ts` embute falsificação de cabeçalhos de assinatura/billing da Anthropic (risco contratual/ToS severo).
- **Viabilidade**: inviável e inaceitável sob política de segurança e conformidade.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-background-tasks@2.6.10` | `nycode` (`origin/main` + PR #464) |
| --- | --- | --- |
| Tarefas shell em segundo plano | 4 ferramentas (`bg_run`, `bg_status`, `bg_logs`, `bg_kill`) + `/bg`, `/jobs`, `/logs`, `/kill`, `/tasks`. | **Mais enxuto e integrado ao guard**: ferramenta consolidada `run` (`start`/`list`/`tail`/`stop`/`wait`) em `packages/coding-agent/src/extensions/run/` (validada diretamente pelo guard nativo em `core/permissions/guard/decide.ts:45-50`) + `packages/coding-agent/src/extensions/monitor/`. |
| Subagentes e delegação | `bg_delegate` + `bg_result` + 4 ferramentas `fusion_*` (11 ferramentas no total). | **Superior**: `packages/coding-agent/src/extensions/subagent/` + endurecimento completo em `PR #464 (extensions/subagent/{core/child.ts,core/hardening/*,routing/ceiling/*,fleet/outbox/*,nesting/pool.ts})` com `cacheRetention: "short"`, deadline steer, ceiling, outbox, anti-deadlock, scratch e reload-handoff. |
| Tráfego Anthropic / cache | **Inaceitável**: sequestra provedor `anthropic`, lê `~/.claude.json` e falsifica identidade Claude Code. | **Limpo e oficial**: `packages/ai/src/providers/anthropic.ts` + `packages/coding-agent/src/extensions/prefix-cache-1h/index.ts`, sem leitura de `~/.claude.json` nem spoofing de headers. |

## 8. Veredito, Ação e Classe

- **Ação**: **REJEITAR**
- **Classe**: **C**
- **Justificativa objetiva**: Rejeição imediata por risco crítico de segurança/conformidade (extensão `anthropic-attribution.js` ativada por padrão lê `~/.claude.json`, sequestra o provedor `anthropic` e falsifica identidade/billing headers do Claude Code), somado a bloat severo (40k LOC, 11 ferramentas, 11 comandos) em uma área já coberta com arquitetura muito superior pelo Nycode (`extensions/run/`, `extensions/monitor/` e `extensions/subagent/` + PR #464).
