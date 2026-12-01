# 24. Persistência e retomada de sessão: Kimi Code x nycode

Escopo: o arquivo de sessão (journal), durabilidade, migração de versão, lock entre processos, retomada e importação de
sessões de outros harnesses.

## Kimi Code

1. `WireService` (`packages/agent-core-v2/src/wire/wireService.ts:73`): journal `wire.jsonl` com versão mínima do leitor
   (`WIRE_MIN_READER_VERSION = '1.5'`, `wire/migration/migration.ts:19-25`), migrações `1.0 → 1.5` sob lock e reparo de
   linha final truncada que trunca no primeiro registro inválido e guarda `wire.jsonl.bak` (`wire/repair.ts:17-20`, `:57`);
   se o reparo falha, recusa novos appends.
2. Log append-only com fsync por lote, verificação do sufixo já gravado antes de continuar e leitura tolerante à última
   linha cortada (`packages/core/src/store/append-log.ts`, nota de `inventario/core-02.md`).
3. Lock entre processos por sessão com detecção de zumbi e reboot, `takeover` e `SESSION_STALE` quando o journal muda por
   fora (`persistence/backends/node-fs/sessionLockService.ts:156`, `session/sessionActivity/sessionRunGateService.ts:62`);
   desde a 2.8.0 reclama locks de outro hostname (CHANGELOG 2.8.0).
4. Retomada lê o journal de trás para frente em blocos de 4 MiB até as últimas N voltas (`packages/node-sdk/src/v2/resume-replay.ts`).
5. Goal retomado não conta o tempo offline (`wallClockResumedAt`, nota de `inventario/agent-core-v2-27.md`).
6. `packages/session-import` (`src/index.ts:1`, `packages/session-import/src/discover.ts:101`): importa sessões do Claude Code e do Codex
   (`.jsonl`, `.jsonl.zst`, `state*.sqlite`) com orçamento abaixo do limiar de compactação do modelo padrão, contrato
   `complete`/`partial`/`unreliable` e imagens por SHA-256; comando `/import-sessions` (CHANGELOG 2.4.0).

## nycode

1. `SessionManager` (`packages/coding-agent/src/core/session-manager.ts:1000`): JSONL em árvore por `id`/`parentId`,
   migração v1 → v3 em memória.
2. Gravação com `appendFileSync` sem fsync (`session-manager.ts:1200`); leitura pula linha malformada
   (`parseSessionEntryLine`, `:622`) e completa cauda sem `\n` (`:674`); sem `.bak` nem versão mínima do leitor.
3. Sem lock entre processos por sessão; o codex achado 04 (writer lock + zstd) já propõe isso.
4. Retomada lê o arquivo inteiro; o codex achado 37 já propõe leitura reversa da cauda.
5. Goal retomado reinicia os contadores, como o Claude Code (`extensions/goal/index.ts:704-705`).
6. Sem importação de sessões de outros harnesses; o nycode exporta (`core/session-export.ts:32`).

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Durabilidade | fsync por lote | sem fsync | Kimi: queda de energia perde menos |
| Linha corrompida | trunca, `.bak`, trava append | pula a linha | Kimi preserva causalidade; o nycode segue sem travar |
| Versão do leitor | mínimo declarado | não | Kimi: versão nova de journal não é lida errado por versão velha |
| Lock entre processos | sim | não (codex 04) | Kimi |
| Retomada | cauda reversa | arquivo inteiro (codex 37) | Kimi |
| Importar Claude Code/Codex | sim | não | Kimi: migração de usuário sem perder histórico |

## Candidatos a achado

1. **KA27. fsync por lote no append da sessão** (A): `fsyncSync` no fim de cada lote de entradas (não por entrada).
   Custo: P (`core/session-manager.ts:1200`); medir custo de latência no gate. Novo.
2. **KA28. Versão mínima do leitor no cabeçalho da sessão** (A): recusar com mensagem clara sessão gravada por versão de
   formato mais nova. Custo: P (`session-manager.ts`). Novo.
3. **KA29. Importar sessões do Claude Code** (B): converter `~/.claude/projects/*.jsonl` para o formato do nycode com
   orçamento abaixo do limiar de compactação. Custo: M-G (pacote novo ou extensão). Novo; MIT com atribuição se portar.
4. **KA30. Lock entre processos e leitura reversa na retomada** (C, duplicados): codex achados 04 e 37.
5. **KA31. Goal sem contar tempo offline** (C): o nycode reinicia como o Claude Code por compatibilidade deliberada.

## Veredito

O formato do nycode é mais simples; faltam durabilidade (fsync) e versão mínima do leitor, ambos classe A. A importação de
sessões do Claude Code é o único recurso novo com valor de adoção.
