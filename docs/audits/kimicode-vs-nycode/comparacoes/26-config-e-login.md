# 26. Configuração, login, atualização e migração: Kimi Code x nycode

Escopo: arquivos de configuração e sua escrita, overlays de ambiente, OAuth de provedor e de MCP, diagnóstico de config,
auto-update e migração de dados.

## Kimi Code

1. `config.toml` com escrita cirúrgica por chave que preserva comentários, espaçamento e CRLF, verificada por reparse
   (`packages/agent-core-v2/src/app/config/tomlWriteback.ts:689`); concorrência otimista por `expectedValues` e bloqueio
   `CONFIG_PERSIST_BLOCKED` quando a leitura falhou (`app/config/configService.ts:937`, `:973`, `:986`).
2. Overlay de ambiente `KIMI_MODEL_*` que cria provedor e modelo efêmeros e nunca os grava (`app/kosongConfig/envOverlay.ts:87`,
   `:147`, `:193`); credencial OAuth não segue para endpoint customizado definido por ambiente (`app/auth/configSection.ts:82`).
3. `packages/oauth`: login de dispositivo, região e conta gerenciada Kimi (específico do serviço).
4. OAuth de MCP com renovação proativa 120 s antes de expirar, fluxo interativo compartilhado e janela de graça contra
   grant concorrente (`packages/agent-core-v2/src/mcpCore/oauth/service.ts`).
5. `kimi doctor` valida `config.toml` e `tui.toml` com caminho do campo e chaves obsoletas
   (`apps/kimi-code/src/cli/sub/doctor.ts`).
6. Auto-update em segundo plano com rollout por bucket, SHA-256 no stream, smoke `--version`, `.bak` e rollback
   (`apps/kimi-code/src/cli/update/*`); migração `~/.kimi` → `~/.kimi-code` (`packages/migration-legacy`).

## nycode

1. `settings.json` reescrito inteiro sob `proper-lockfile`, com merge dos campos alterados; não grava quando a leitura
   global falhou (`globalSettingsLoadError`, `packages/coding-agent/src/core/settings-manager.ts:297`, `:317`); escrita
   atômica desde o #460 (codex achado 23).
2. Chaves por ambiente resolvidas na leitura (`packages/ai/src/env-api-keys.ts`); sem overlay de modelo efêmero.
3. OAuth de provedores em `packages/ai/src/auth` e `core/auth-storage.ts`; OAuth de MCP renova sob demanda com skew de 30 s
   ou em 401, com lock entre processos (`packages/mcp/src/oauth/auth-provider.ts`, `extensions/mcp/oauth/oauth.ts`).
4. `/doctor` existe na camada de compatibilidade (`extensions/claude-compat/commands/skills/doctor.ts:93`) e o codex
   achado 35 propõe o subcomando passivo.
5. Checagem da última release (`packages/coding-agent/src/utils/version-check.ts:7`); sem auto-update. Migrações em
   `packages/coding-agent/src/migrations.ts`.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Escrita de config | por chave, preserva formato | JSON inteiro, atômico | Kimi em TOML editável à mão; empate em segurança |
| Leitura falhou | bloqueia escrita | não grava | empate |
| Overlay de ambiente | modelo efêmero | chaves só | Kimi para CI que escolhe modelo por variável |
| OAuth MCP | proativo | sob demanda + lock | empate funcional |
| Auto-update | rollout gradual com rollback | só aviso | Kimi em distribuição; fora do foco do harness |

## Candidatos a achado

1. **KD29. Modelo efêmero por variável de ambiente** (A): `NYCODE_MODEL`/`NYCODE_PROVIDER_BASE_URL` criam a escolha da
   sessão sem gravar em `settings.json`. Custo: P (`core/settings-manager.ts`, `core/model-resolver.ts`). Novo; confirmar
   antes se `--model` já cobre o caso de CI.
2. **KD30. Renovação proativa de OAuth MCP** (C): o sob demanda com lock já funciona; ganho marginal.
3. **KD31. Escrita de config preservando formato** (C): JSON não tem comentários; sem ganho.
4. **KD32. Auto-update com rollout gradual** (C): infraestrutura de distribuição; codex achado 25 cobre a segurança do
   self-update.
5. **KD33. `doctor` de config** (C, duplicado): codex achado 35.

## Veredito

O nycode já cobre a parte de segurança (escrita atômica, trust, lock); o Kimi é mais completo em distribuição, que não é o
foco desta auditoria.
