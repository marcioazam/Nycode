# Ficha 45 — @bacnh85/pi-selfskills (0.4.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#45` | `45-bacnh85-pi-selfskills` | Score `48.97` | Categoria: `edit-ast`
- **Pacote npm:** `@bacnh85/pi-selfskills@0.4.0` | Repositório: `bacnh85/pi-extensions` | `head_oid`: `1d47daee81`
- **Tarball local:** `~/source/pi-ext-ref-r2/45-bacnh85-pi-selfskills/pkg` | `tarball_sha256`: `4008395a854a93f4c72882f1eadfdf2086aa400f743c3935e0841979a25bf94d`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `10` arquivos regulares extraídos (`reconciled_100pct: true`), `5` arquivos de código TS (`1.669` LOC sob `package/extensions/`), `3` docs/habilidades (`package/README.md`, `package/CHANGELOG.md`, `package/skills/selfskills/SKILL.md`), `2` arquivos ignorados (`package/package.json`, `package/extensions/package.json`). **Atenção:** não há arquivo `LICENSE` físico no tarball (apenas `"license": "MIT"` em `package.json:L5`).
- **Prova de leitura (100% do código runtime):** lidos integralmente **5/5** arquivos `.ts` (`1.669/1.669` LOC), além de `package/package.json` (56 L), `package/extensions/package.json` (1 L), `package/README.md` (110 L) e `package/skills/selfskills/SKILL.md` (80 L): `package/extensions/index.ts` (1.017 L), `package/extensions/lib/backup.ts` (206 L), `package/extensions/lib/config.ts` (129 L), `package/extensions/lib/paths.ts` (229 L) e `package/extensions/lib/skillfile.ts` (88 L).
- **Dependências npm (`package/package.json`):** `0` dependências de runtime (`dependencies` ausente; peer `@earendil-works/pi-coding-agent`, `typebox`). Manifesto Pi: `extensions: ["./extensions/index.ts"]`, `skills: ["./skills"]`.

## 2. Função, Arquitetura e Superfície Pi

`@bacnh85/pi-selfskills` permite que o agente de código liste, leia, aplique patches, crie, estenda, remova e restaure suas próprias habilidades (`SKILL.md` e arquivos anexos `references/*`) durante a sessão.

- **Arquitetura:**
  - **Ferramenta única `skill_manage` (`package/extensions/index.ts:L125-L210`):** registrada com `exposure: "deferred"` (ativa automaticamente `tool_search` em `session_start`, `L118-L122`), suportando ações `list`, `read`, `patch`, `create`, `write`, `delete`, `restore` e lote transacional `operations[]` planejado sobre um overlay em memória (`executeBatch`, `L840-L1017`).
  - **Política de raízes graváveis (`package/extensions/lib/paths.ts:L24-L132`):** restringe escrita a `<agentDir>/skills`, `<cwd>/.pi/skills` e `.agents/skills` (somente se `ctx.isProjectTrusted() === true`), `selfskills.skillsDir` e pacotes locais fora de `node_modules`.
  - **Pré-condições e validação (`package/extensions/index.ts:L367-L441`, `lib/skillfile.ts:L54-L88`):** exige leitura prévia na sessão (via `skill_manage read` ou hook `tool_result` de `read`), confere hash SHA-256 do conteúdo lido antes e dentro de `withFileMutationQueue`, valida o `SKILL.md` resultante via `loadSkillsFromDir` em diretório temporário e grava via `atomicWrite`.
  - **Backups endereçados por conteúdo (`package/extensions/lib/backup.ts:L114-L206`):** salva snapshots em `~/.pi/agent/selfskills/backups/<skill>/<relpath>/<stamp>-<sha256[:10]>.md` (teto padrão `backupCap: 10`) e snapshots de exclusão completa em `__deleted__`.
- **Superfície Pi:**
  - **Tools registradas (1):** `skill_manage` (`exposure: "deferred"`).
  - **Comandos slash (1):** `/selfskills` (exibe status e raízes graváveis).
  - **Hooks Pi (4 em `package/extensions/index.ts:L118-L254`):** dois `session_start` (ativa `tool_search` e limpa mapa `readThisSession`), `tool_result` (rastreia SHA-256 de arquivos lidos via `read`) e `before_agent_start` (insere `DISCIPLINE_BLOCK` no **início** de `event.systemPrompt` em todo turno).
  - **Habilidade empacotada:** `package/skills/selfskills/SKILL.md` (80 linhas).

## 3. Trechos Técnicos Relevantes

### Injeção fixa no início do system prompt em todo turno (`package/extensions/index.ts:L250-L254`)

```ts
  pi.on("before_agent_start", (event: any, ctx: any) => {
    const settings = readSelfSkillsSettings(ctx?.cwd, ctx?.isProjectTrusted?.() === true);
    if (!settings.enabled || !settings.inject) return;
    return { systemPrompt: `${DISCIPLINE_BLOCK}\n\n---\n\n${event.systemPrompt}` };
  });
```

Insere `DISCIPLINE_BLOCK` (2.371 caracteres, ~520 tokens) **antes** de `event.systemPrompt` em cada turno por padrão, pagando imposto permanente de tokens e perturbando o prefixo de prompt cache caso a configuração mude.

### Escrita autônoma em `SKILL.md` sem varredura de injeção de prompt ou segredos (`package/extensions/index.ts:L422-L431`)

```ts
    const validated = validateSkillContent(applied.content, t.name);
    if (!validated.ok) {
      result = err(`${validated.reason} — nothing was written. Adjust the patch so the result keeps valid frontmatter.`);
      return;
    }
    const backup = snapshot(skillName, current, settings.backupCap);
    atomicWrite(gate.realpath, applied.content);
    readThisSession.set(gate.realpath, contentHash(applied.content));
```

Valida apenas se o frontmatter YAML carrega no SDK (`loadSkillsFromDir`), sem escanear por caracteres Unicode invisíveis, diretivas de injeção de prompt ou vazamento de credenciais antes de persistir instruções que serão carregadas em sessões futuras.

### Pré-condição de leitura com re-hash dentro da fila de mutação (`package/extensions/index.ts:L413-L416`)

```ts
    if (readHash !== undefined && contentHash(current) !== readHash) {
      result = err("Refusing: the file changed on disk since it was read (hash mismatch). Re-read the skill, then re-apply the patch against the current content.");
      return;
    }
```

Engenharia limpa de concorrência contra lost updates, reutilizando `withFileMutationQueue`.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `6` medium (`pi-package-manifest` + `5` arquivos `pi-extension-code`), `0` low. Sem rede, sem `child_process`, sem `eval`, sem lifecycle scripts.
- **Auditoria manual de riscos arquiteturais:**
  - **Escalada persistente de injeção de prompt (risco estrutural):** habilidades (`SKILL.md`) são instruções executáveis injetadas no prompt de todas as sessões futuras (inclusive com suporte no `nycode` a `` !`cmd` `` e hooks declarados em frontmatter, `extensions/skills-compat/index.ts:L487-L506`). Permitir que o agente edite ou crie habilidades autonomamente **sem scanner de injeção/Unicode invisível/segredos** e **sem confirmação do usuário** transforma uma injeção indireta em arquivo ou página web em persistência cross-session em `~/.nycode/agent/skills/`.
  - **Contorno do guard de permissões do `nycode`:** no `nycode`, `packages/coding-agent/src/core/permissions/guard/decide.ts:L41-L42` protege escritas interceptando `Edit`/`Write`/`MultiEdit`. Uma ferramenta separada `skill_manage` escrevendo diretamente via `fs.writeFileSync`/`renameSync` contornaria o guard e o modo somente-leitura (`plan-mode`), salvo integração dedicada.
  - **Controle de confiança bem feito no escopo próprio:** honra `ctx.isProjectTrusted()` tanto na leitura de `.pi/settings.json` quanto na lista de raízes graváveis (`lib/config.ts:L53-L58`, `lib/paths.ts:L26-L50`) e bloqueia `node_modules` e traversal de path.
  - **Permissões de backup:** `snapshot()` (`lib/backup.ts:L126`) e `atomicWrite()` (`lib/skillfile.ts:L86`) gravam com umask padrão (sem `0o600`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** o inventário estima `1.345` tokens totais (somando `DISCIPLINE_BLOCK` ~520 tok injetado no system prompt **todo turno**, metadados de `skill_manage` e `package/skills/selfskills/SKILL.md`). Ainda que `skill_manage` seja `deferred`, o bloco `DISCIPLINE_BLOCK` no topo do system prompt custa ~520 tok/turno permanentemente.
- **Latência:** desprezível; apenas validação via `mkdtempSync` + `loadSkillsFromDir` no momento de patch/create.
- **Manutenção:** 1.669 LOC limpos, zero dependências, mas duplica um subconjunto inteiro de `read`/`edit`/`write`/backup exclusivamente para arquivos `SKILL.md`.

## 6. Licença e Viabilidade Jurídica

- `package/package.json:L5` declara `"license": "MIT"`, mas o tarball **não inclui arquivo `LICENSE` físico**.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@bacnh85/pi-selfskills@0.4.0` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Memória e aprendizado persistente | Edição autônoma de `SKILL.md` sem scanner de conteúdo nem aprovação humana | `packages/coding-agent/src/extensions/memory/index.ts:L1-L200` + PR #464 (`packages/coding-agent/src/extensions/memory/content-scanner.ts:L1-L160`, `standing.ts:L1-L160`, `fts-index.ts`): memória com scanner determinístico (Unicode invisível, 12 regras de injeção, 20 padrões de segredos) e `STANDING.md` estritamente **user-only** (imutável por tools) | `nycode` + PR #464 protege explicitamente a fronteira entre dados do agente e instruções permanentes |
| Edição e rollback de skills quando solicitado pelo usuário | Tool paralela `skill_manage` + backups em `~/.pi/agent/selfskills/backups/` | Ferramentas nativas `read`/`edit`/`write` sob `core/permissions/guard/decide.ts:L41-L42`, fila ordenada PR #464 (`core/tools/file-mutation-queue.ts:L41-L82`) e rollback via `extensions/git-checkpoint/index.ts:L1-L631` | Não há lacuna que justifique duplicar `edit`/`write`/backup numa tool separada |
| Custo de prompt | +~520 tok/turno fixos no início do system prompt (`DISCIPLINE_BLOCK`) | `0` tok/turno para edição de habilidades | Imposto injustificável para ação rara |
| Descoberta e validação de skills | Reimplementa descoberta parcial (não enxerga `--skill` nem arrays em settings, `index.ts:L43-L48`) | `packages/coding-agent/src/core/skills.ts:L1-L120` + `extensions/skills-compat/index.ts:L56-L314` com trust gating unificado | Nativo no `nycode` é fonte única da verdade |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. Apesar da boa higiene de código (zero deps, trust gating, pré-condição de hash SHA-256), permitir auto-edição autônoma de `SKILL.md` sem scanner de conteúdo/injeção nem aprovação humana contradiz diretamente a fronteira de segurança do `nycode` (onde até `STANDING.md` no PR #464 é imutável por ferramentas e memórias passam por `content-scanner.ts`). Além disso, impõe ~520 tok/turno permanentes no início do system prompt, duplica `read`/`edit`/`write`/`git-checkpoint` e contornaria o `guard` de permissões de arquivos do `nycode`.
