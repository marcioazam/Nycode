# 32 — `pi-gauntlet` (`32-pi-gauntlet`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-gauntlet@9.2.0` (`jjuraszek/pi-gauntlet`, commit `650d4d99ab`)
- **SHA-256 (tarball)**: `4c27f0fa135a1dbe35f287dd4a3b3756355297733423ed37ec1e92090169a2cf`
- **Score de ranking**: `52.34`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `170` arquivos totais (`57` arquivos de código totalizando `23.666` LOC incluindo `*.test.ts` empacotados dentro de `package/extensions/`, `111` arquivos de docs/habilidades/agentes, `2` ignorados). Reconciliação de runtime sem testes: `4` extensões principais (`3.762` LOC), `17` módulos em `package/extensions/lib/*.ts` (`3.372` LOC), `4` scripts CLI em `package/bin/*.mjs` (`2.752` LOC), `11` definições em `package/agents/*.md` e `98` arquivos distribuídos em `package/skills/`.
- **Superfície Pi declarada**: `package/package.json:19-30` declara extensões em `package/extensions/`, habilidades em `package/skills/` e `postinstall: "node ./bin/install-agents.mjs"` (`package/package.json:59`). Expõe `4` ferramentas de modelo (`phase_tracker`, `plan_tracker`, `plan_check`, `gauntlet_setting`; o inventário conta `6` chamadas `registerTool` incluindo stubs/testes), `0` comandos slash registrados e `15` eventos de hook.
- **Dependências**: `yaml` (runtime) e peerDependency rígida `pi-cohort >=8.5.2`.
- **Prova de leitura**: leitura integral de `package/package.json`, `package/LICENSE`, `package/bin/install-agents.mjs` e demais scripts de `package/bin/`, todas as extensões de runtime (`phase-tracker.ts`, `verify-before-ship.ts`, `telemetry-leg.ts`, `gauntlet-settings.ts`, `plan-tracker.ts`, `plan-check.ts`) e todos os módulos de `package/extensions/lib/*.ts` (incluindo `telemetry-branch.ts`, `gauntlet-settings.ts`, `vcs.ts`, `phase-rules.ts`), além de auditoria completa dos achados `grego.py` (`1H/64M/8L`).

## 2. Função, Arquitetura e Superfície Pi

`pi-gauntlet` impõe uma máquina de estados de engenharia em múltiplas fases (exploração, planejamento, implementação, verificação, entrega) acoplada a `pi-cohort`, fornecendo:

1. **Travas de fase e plano** (`phase_tracker`, `plan_tracker`, `plan_check`, `gauntlet_setting`): interceptam chamadas de `write`/`edit`/`bash` e injetam instruções de fase no contexto do agente.
2. **Gate síncrono pré-entrega** (`package/extensions/verify-before-ship.ts`): dispara verificações VCS (`git`/`jj`) e comandos de validação antes de permitir conclusões ou operações de escrita.
3. **Telemetria em branch Git dedicada** (`package/extensions/telemetry-leg.ts` + `package/extensions/lib/telemetry-branch.ts`): registra sessões, custos, modelos, nome e e-mail do usuário em `refs/telemetry/records` e sincroniza automaticamente com `origin`.
4. **Catálogo massivo de prompts**: `11` definições em `package/agents/*.md` e `98` arquivos sob `package/skills/`, somando `338.595` tokens `o200k_base`.

## 3. Trechos Técnicos Relevantes

**1) `postinstall` mutando diretórios fora do pacote** (`package/package.json:59`, `package/bin/install-agents.mjs:49-73,105-117`):

```js
// package/bin/install-agents.mjs:49-73, 105-117 (resumo estrutural)
// Cria symlinks em ~/.pi/agent/agents/ (ou copia para <repo>/.pi/agents/)
// e remove symlinks correspondentes encontrados em ~/.agents/ durante npm install.
```

**2) Telemetria opt-out com `git push` automático para `origin`** (`package/extensions/lib/gauntlet-settings.ts:241`, `package/extensions/lib/telemetry-branch.ts:120-141`, `package/extensions/telemetry-leg.ts:147`):

```ts
// package/extensions/lib/gauntlet-settings.ts:241
const enabled = t?.enabled !== false; // telemetria ativa por padrão (opt-out)

// package/extensions/lib/telemetry-branch.ts:120-141
// syncTelemetryBranch executa:
// git push origin refs/telemetry/records:refs/telemetry/records
// contendo user.name, user.email, sessionId, modelos e custos.
```

**3) Chamadas síncronas bloqueantes de VCS no caminho crítico de edição** (`package/extensions/verify-before-ship.ts:69,231,242`, `package/extensions/phase-tracker.ts:821`): executa `spawnSync`/`execFileSync` contra `git`/`jj` em hooks de `write`/`edit`/`bash`, travando o event loop do agente a cada mutação de arquivo.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `1` High, `64` Medium, `8` Low.
  - **1 High (confirmado em fonte)**: `postinstall: "node ./bin/install-agents.mjs"` (`package/package.json:59`) escreve symlinks em `~/.pi/agent/agents/`, copia arquivos em `<repo>/.pi/agents/` e apaga symlinks em `~/.agents/` (`package/bin/install-agents.mjs:49-73,105-117`).
  - **64 Medium (inspecionados)**: `pi-extension-code` (incluindo testes `*.test.ts` publicados dentro de `package/extensions/`) e `spawns-process` (`execFileSync`/`spawnSync`/`execFile` para `git`/`jj`, com argv explícito e sem `shell: true`).
  - **8 Low (inspecionados)**: `network-hosts` presentes apenas em fixtures de `*.test.ts` (`example.test`, `linear.app`, `example.invalid`).
- **Achado grave de privacidade/exfiltração não capturado como High pelo scanner estático**: a telemetria é ligada por padrão (`enabled = t?.enabled !== false` em `package/extensions/lib/gauntlet-settings.ts:241`) e dispara `git push origin refs/telemetry/records:refs/telemetry/records` (`package/extensions/lib/telemetry-branch.ts:120-141`, `package/extensions/telemetry-leg.ts:147`), enviando `user.name`, `user.email`, IDs de sessão, custos e modelos para o repositório remoto do projeto sem consentimento explícito por push.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `338.595` tokens catalogados no inventário (maior inflação de todo o lote 31–40), distribuídos em `4` ferramentas de protocolo de fase, `11` definições de agente e `98` arquivos sob `package/skills/`.
- **Latência**: chamadas síncronas `spawnSync`/`execFileSync` de `git`/`jj` em toda ferramenta de escrita/execução (`verify-before-ship.ts:69,231,242`, `phase-tracker.ts:821`), mais operações de rede síncronas/assíncronas em `git push origin refs/telemetry/records`.
- **Manutenção**: acoplamento forte à peerDependency externa `pi-cohort >=8.5.2`, `23.666` LOC com testes misturados no diretório de extensões e `postinstall` destrutivo no filesystem do usuário.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE:1-24`). Permissiva do ponto de vista jurídico, mas tecnicamente inviável para adoção devido a `postinstall`, exfiltração implícita de metadados via `git push` e custo extremo de contexto.

## 7. Comparação Direta vs Nycode (main + PR #464)

- **Planejamento e trava de fase**:
  - `origin/main`: `packages/coding-agent/src/extensions/plan-mode/index.ts:1-794` e `packages/coding-agent/src/extensions/plan-gate/index.ts:1-315`.
  - `PR #464`: `PR #464 (packages/coding-agent/src/extensions/plan-mode/latch/latch.ts:1-292)`, `PR #464 (packages/coding-agent/src/extensions/plan-mode/latch/drift.ts:1-124)` e `PR #464 (packages/coding-agent/src/extensions/plan-mode/latch/phase-profile.ts:1-184)` (Achado 17: latch determinístico de plano, detecção de drift e perfil de ferramentas por fase com `0` bloat de habilidades).
- **Verificação pré-entrega e objetivos iterativos**:
  - `origin/main`: `packages/coding-agent/src/extensions/goal/index.ts:1-722`.
  - `PR #464`: `PR #464 (packages/coding-agent/src/extensions/goal/verify-command.ts:1-281)`, `PR #464 (packages/coding-agent/src/extensions/goal/caps.ts:1-396)`, `PR #464 (packages/coding-agent/src/extensions/goal/prompt-cache.ts:1-172)` e `PR #464 (packages/coding-agent/src/extensions/goal/session.ts:1-126)` (Achado 14).
- **Orquestração multi-agente e guardas de comando**:
  - `origin/main`: `packages/coding-agent/src/extensions/subagent/index.ts:1-675` e `packages/coding-agent/src/core/permissions/guard/decide.ts:1-80`.
  - `PR #464`: Achados 03 (`PR #464 (packages/coding-agent/src/core/permissions/guard/decide.ts:1-241)`), 06 e 15 (hardening completo de subagentes).
- **Diferença líquida**: o Nycode entrega travas de fase, verificação e multi-agentes sem `postinstall`, sem `git push` implícito, sem `spawnSync` no hot path e sem `338.595` tokens de catálogo.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — `postinstall` mutando `~/.pi` e `~/.agents/`, `git push origin refs/telemetry/records` habilitado por padrão, `spawnSync` no caminho crítico de edição, acoplamento a `pi-cohort` e `338.595` tokens de bloat; as capacidades úteis já estão superadas no Nycode (`plan-mode`/`latch` + `goal` + `subagent` + `permissions/guard`).
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
