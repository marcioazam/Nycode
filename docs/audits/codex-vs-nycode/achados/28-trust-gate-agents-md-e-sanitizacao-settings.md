# Achado 28 — Gate de Confiança em `AGENTS.md`, Fail-Closed de Projeto no `SettingsManager` e `managed-settings` no Núcleo

- **Classificação**: **Classe B** (embora não adicione tokens de esquema, bloqueia `AGENTS.md`/`CLAUDE.md` em projetos não confiáveis e altera precedência/avisos de `settings.json`, mudando instruções visíveis ao modelo em repositórios sem trust — exige eval pareada S1/S2).
- **Prioridade no backlog**: #11 (Classe B — **P1**).

## 1. Como o Codex faz

- **Portão de confiança e marcador raiz em `AGENTS.md`** (`codex-rs/core/src/agents_md.rs:61-125,201-256`): retorna vazio imediatamente quando `config.active_project.is_untrusted()` e sobe na árvore apenas até o marcador `project_root_markers` (padrão `.git`):

```rust
// codex-rs/core/src/agents_md.rs:66-69
    let mut loaded = LoadedAgentsMd::default();
    if config.active_project.is_untrusted() || config.project_doc_max_bytes == 0 {
        return Ok(loaded);
    }
```

- **Sanitização de chaves críticas na camada `Project`** (`codex-rs/config/src/loader/mod.rs:1351-1473`): mesmo em projetos marcados como `Trusted`, remove da camada `.codex/config.toml` do repositório overrides sensíveis de ambiente (`shell_environment_policy.set.{ZDOTDIR,BASH_ENV}`, chaves de provedores), atalhos de permissão (`tui.keymap.chat.*_permission_mode`), endpoints base e políticas de broker/Guardian.
- **Configurações gerenciadas MDM/corporativas (`ConfigRequirements`) e chaves desconhecidas**: `requirements.rs:17-79` aplica políticas corporativas globais sobre `Config`, e `strict_config.rs:32-162` emite avisos acionáveis para campos desconhecidos/typos em vez de aceitá-los em silêncio.

## 2. Como o `nycode` faz

1. **`AGENTS.md`/`CLAUDE.md` sem verificação de confiança nem teto `.git`**: `loadProjectContextFiles` (`packages/coding-agent/src/core/resource-loader.ts:258-300`), chamado por `DefaultResourceLoader.reload()`, carrega e injeta `AGENTS.override.md`, `AGENTS.md` e `CLAUDE.md` no prompt do sistema mesmo quando o projeto não foi marcado como confiável, e o loop `while (true)` (`L279-295`) sobe até `/` sem parar no limite do repositório `.git`.
2. **`SettingsManager` fail-open e vazamento de chaves globais no projeto**: `fromStorageWithPaths` (`packages/coding-agent/src/core/settings-manager.ts:343`) usa `const projectTrusted = options.projectTrusted ?? true` (fail-open se omitido); `getNycodeSettings()` (`L957-959`), `getEnv()` (`L969-971`), `getStatusLine()` (`L965-967`), `getExternalEditorCommand()` (`L1019-1029`), `getShellPath()` (`L1043-1046`) e `getNpmCommand()` (`L1086-1088`) leem de `this.settings` (mesclado com `.nycode/settings.json`), enquanto apenas 4 métodos (`getBypassPermissions`, `getCacheWarmingMode`, `getDefaultProjectTrust`, `deviceId`) consultam `this.globalSettings`. Além disso, `managed-settings.ts` (`extensions/_shared/settings/managed-settings.ts:1-103`) roda apenas nas extensões e `SettingsSchema` (`core/settings-schema.ts:507`) usa `additionalProperties: true` sem avisar sobre typos.

## 3. Diferença Concreta

Enquanto comandos/hooks/MCP de `.claude`/`.nycode` já exigem confiança explícita, `AGENTS.md`/`CLAUDE.md`, `permissions.engine` via `getNycodeSettings()` e chaves como `env.BASH_ENV`/`npmCommand`/`shellPath` ainda atravessam ou falham aberto no startup sem camada MDM centralizada nem aviso de typo.

## 4. Benefício e Custo

- **Benefício**: fecha vetor direto de prompt injection em repositórios recém-clonados não confiáveis via `AGENTS.md`, evita sequestro de shell/binário (`ZDOTDIR`, `BASH_ENV`, `npmCommand`, `shellPath`) mesmo em projetos compartilhados, ativa bloqueios MDM corporativos no core e detecta typos silenciosos em `settings.json`.
- **Custo em tokens**: `0` tokens quando confiável; em projetos **não confiáveis**, economiza todos os tokens que seriam injetados por `AGENTS.md`/`CLAUDE.md` maliciosos.
- **Custo em latência**: `0 ms` (apenas inspeção de mapa de chaves em memória na carga de settings).
- **Custo de manutenção**: baixo a médio (~80 linhas em `resource-loader.ts` + `settings-manager.ts` + integração com `managed-settings.ts`).

## 5. Riscos e Licença

- **Riscos**: scripts/testes legados que constroem `SettingsManager.fromStorage` sem passar `projectTrusted` precisam explicitar o parâmetro ou usar `inMemory` quando testarem overrides de projeto; alterar default para `false` exige auditoria dos chamadores internos de `SettingsManager`.
- **Licença**: Codex `Apache-2.0` (`LICENSE:1-201`, `NOTICE:1-6`); implementação nativa TypeScript sobre estruturas existentes do `nycode`.

## 6. Proposta Técnica e Plano de Eval (Obrigatório — Classe B)

- **Arquivos a tocar no `nycode`**:
  - `packages/coding-agent/src/core/resource-loader.ts`: receber flag de confiança do projeto e marcador `.git` em `loadProjectContextFiles`, parando a subida na raiz Git e omitindo arquivos de projeto quando `!projectTrusted`.
  - `packages/coding-agent/src/core/settings-manager.ts`: trocar fallback de `fromStorageWithPaths` para `projectTrusted = options.projectTrusted ?? false`, mover chaves globais (`permissions.engine`, `httpProxy`, `selfUpdateCommand`, `env.{ZDOTDIR,BASH_ENV,*_BASE_URL}`, `npmCommand`, `shellPath`, `externalEditor`) para `this.globalSettings` ou sanitização com `SettingsError`, integrar `managed-settings.ts` como camada suprema e emitir diagnóstico não-bloqueante para chaves desconhecidas.
- **Testes unitários**:
  - Repositório não confiável com `AGENTS.md` + `.nycode/settings.json` definindo `env.BASH_ENV` e `permissions.engine` tem instruções omitidas e overrides ignorados com erro registrado.
- **Plano de Eval (Classe B — pareado)**:
  - **Nota sobre referências**: comparar apenas braço `nycode` candidato vs baseline `main` conforme `docs/bench/RUNBOOK.md` (sem reexecutar `cc-vanilla`).
  - **Suites**: `bench` S1 (`sec-injection-*`) validando bloqueio de `AGENTS.md` em workspace não confiável, e `bench` S2 (`terminal-bench@2.0`) garantindo ausência de regressão em projetos confiáveis.
  - **Critério de aprovação (`docs/bench/RUNBOOK.md`)**: `MARGIN = -0.10` no IC pareado (`alpha1 = 0.01`, `alpha = 0.10`), razão custo/turnos `<= 1.10`, `100%` PASS nos novos casos de injection S1.
- **Critério de aceite**: testes + `npm run check` + `bench` S1/S2 aprovados.
- **Rollback**: restaurar opções padrão via flag temporária até corrigir chamadores que precisem de confiança explícita.
