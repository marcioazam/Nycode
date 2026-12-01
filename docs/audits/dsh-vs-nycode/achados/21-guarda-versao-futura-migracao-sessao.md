# Achado 21: Guarda estrita contra versão futura e reescrita atômica de sessão

## O que o `dsh` faz

Em `packages/session/session-format/src/catalog.ts:25-120` e `packages/session/session-format/src/chain.ts:45-87`, o `dsh` trata formatos persistidos de sessão de forma fail-closed:
1. O catálogo classifica explicitamente o arquivo em `'current' | 'migration-required' | 'unsupported' | 'malformed'`, recusando qualquer versão superior à versão suportada pelo binário atual.
2. Em `CompiledSessionFormatChain.plan(fromVersion)` (`chain.ts:79-87`), versões futuras lançam erro explícito em vez de tentar ler ou sobrescrever dados desconhecidos:

```ts
// packages/session/session-format/src/chain.ts:79-87
private plan(fromVersion: number): readonly SessionFormatMigration[] {
  const from = sessionFormatVersion(fromVersion, 'stored Session format version')
  if (from > this.currentVersion) {
    throw new SessionFormatUnsupportedMigrationError(
      `stored Session uses newer format v${from}; this build writes v${this.currentVersion}`,
    )
  }
  return Object.freeze(this.migrations.slice(from))
}
```

## Como o `nycode` faz hoje

1. Em `packages/coding-agent/src/core/session-manager.ts:285-350`, `migrateToCurrentVersion` verifica apenas `if (version >= CURRENT_SESSION_VERSION) return false` (`session-manager.ts:342`). Uma sessão gerada por versão mais nova (`version > 3`, p.ex. após rollback de CLI ou sincronização entre máquinas) é aceita silenciosamente como se estivesse no formato v3 atual e continua recebendo appends incompatíveis. *(Em contraste, `packages/durable/src/storage/jsonl/storage.ts:31-64` já fixa `FORMAT_VERSION = 1` estrito para markers duráveis.)*
2. Na migração v1->v3 (`session-manager.ts:1103-1105,1135-1145`), `_rewriteFile()` abre `openSync(this.sessionFile, "w")` truncando o arquivo original no lugar antes de concluir a gravação, sem arquivo temporário, `fsyncSync`, cópia de backup nem `renameSync` atômico.

## Diferença concreta

1. **Guarda de versão futura**: `dsh` falha de forma controlada com `SessionFormatUnsupportedMigrationError` quando `from > currentVersion`; `nycode` trata `version >= CURRENT_SESSION_VERSION` como sucesso sem migração (`session-manager.ts:342`).
2. **Atomicidade da migração**: `nycode` trunca o arquivo ativo in-place em `_rewriteFile()` (`session-manager.ts:1137`); uma queda ou erro de disco durante o loop apaga a sessão inteira.
3. **Sem múltiplos arquivos por época**: rejeitamos a complexidade de cadeias streaming multi-arquivo `session.vN.jsonl` do `dsh`, corrigindo apenas a validação fail-closed e a escrita atômica dentro do próprio `SessionManager`.

## Classificação

**Classe A** — Apenas validação de header na abertura e escrita segura de migração; `0` tokens e `0` impacto no fluxo nominal de sessão.

## Benefício esperado

- Protege sessões futuras contra corrupção silenciosa em downgrades da CLI.
- Evita perda total do histórico `.jsonl` se houver crash ou disco cheio durante `migrateToCurrentVersion()`.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: negligenciável (1 verificação inteira na abertura + temp/rename somente em migrações legadas v1/v2 -> v3).
- **Manutenção**: baixíssima — alteração pontual em `packages/coding-agent/src/core/session-manager.ts`.

## Riscos e modos de falha

- Sessão criada por build experimental futuro fica explicitamente bloqueada até o usuário atualizar ou criar nova sessão — comportamento fail-closed desejável com mensagem orientativa no CLI.
- Permissão/rename em sistemas de arquivo especiais: gravar arquivo temporário e `.v{version}.bak` no **mesmo diretório** de `this.sessionFile` evita `EXDEV` cross-device (em linha com [03](03-escrita-atomica-fs-locks.md)).

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática sobre `SessionManager`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/core/session-manager.ts:285-350`: validar que `header.version` é inteiro seguro `>= 1` e rejeitar `header.version > CURRENT_SESSION_VERSION` com erro explícito (mensagem indicando versão do arquivo vs versão suportada), alinhado à rigidez de `FORMAT_VERSION` em `packages/durable/src/storage/jsonl/storage.ts:31-64`.
2. Em `_rewriteFile()` (`session-manager.ts:1135-1145`): escrever para arquivo temporário no mesmo diretório (`0o600`), executar `fsyncSync`, preservar backup `.v{oldVersion}.bak` antes da primeira migração e efetivar com `renameSync` atômico (reutilizando primitiva de [03](03-escrita-atomica-fs-locks.md)).

## Testes necessários

- Testes unitários Vitest em `packages/coding-agent/test/`:
  - sessão sintética com `"version": 99` ou `"version": -1` falha na abertura sem anexar nem modificar o arquivo;
  - simulação de erro antes do `renameSync` em migração `v1 -> v3` preserva arquivo original intacto.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e suítes Vitest de `session-manager`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e testes Vitest verdes; cobertura >= 80% no diff.
- **Rollback**: reverter validação de versão e `_rewriteFile` em `session-manager.ts`.

## Prioridade

**Média (Classe A)** — Proteção barata de integridade em disco e compatibilidade de versões.
