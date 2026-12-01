# 13. Compactação: Kimi Code x nycode

Escopo: quando e como o histórico é resumido, recuperação de overflow e o que o modelo recebe depois.

## Kimi Code

1. `AgentFullCompactionService` (`packages/agent-core-v2/src/agent/fullCompaction/fullCompactionService.ts:131`) com
   estratégia configurável (`strategy.ts:40`, `:105`).
2. O pedido de resumo reaproveita o prefixo do último turno (system, tools, histórico, estado de mídia) para ler do cache
   e mede `prompt_cache_probe` (nota de `inventario/agent-core-v2-13.md`).
3. Overflow durante a compactação encolhe o histórico em 0,7, 0,5 e 0,35 (`COMPACTION_OVERFLOW_SHRINK_RATIOS`,
   `fullCompactionService.ts:83`) e memoriza o teto efetivo por modelo (`observedMaxContextTokensByModel`, `:115`, `:210`).
4. As mensagens reais do usuário têm orçamento próprio de 20.000 tokens, 2.000 de cabeça e o resto de cauda
   (`packages/agent-core-v2/src/agent/contextMemory/compactionHandoff.ts:10-11`, `:64`).
5. O resumo recebe o rodapé `## Context Recovery` com o caminho do `wire.jsonl` e as faixas de linhas compactadas, para o
   modelo reler sob demanda (`renderContextRecoveryPointer`,
   `packages/agent-core-v2/src/agent/fullCompaction/contextRecovery.ts:13`); TODO e goal ativos são reinjetados.
6. Trocar de modelo ou de esforço numa sessão com histórico oferece "compactar e continuar"
   (`apps/kimi-code/src/tui/commands/config.ts`, `compactForModelSwitch`), porque a troca perde o cache.

## nycode

1. `compact` (`packages/coding-agent/src/core/compaction/compaction.ts:962`) com corte que mantém cerca de 20.000 tokens
   recentes literais (`keepRecentTokens`, `:129`, `:135`) e listas de arquivos lidos e modificados.
2. Pedido textual com `cacheRetention: "none"` (`compaction.ts:639`); desde o zcode achado 22 há reaproveitamento do
   prefixo (`NYCODE_COMPACT_CACHE_REUSE=1`) e corte progressivo em overflow (`NYCODE_COMPACT_PTL_RETRY=1`), ambos atrás de
   flag (`compaction/summary-recovery.ts:1-15`).
3. Disjuntor contra recompactação em laço (`compaction/auto-compact-breaker.ts`), microcompact determinístico de
   resultados antigos (`compaction/microcompact.ts`) e extração segura do resumo (`compaction/summary-checkpoint.ts`),
   todos do zcode.
4. Recuperação de overflow no turno uma vez por ciclo (`_overflowRecoveryAttempted`,
   `packages/coding-agent/src/core/agent-session.ts:509`); não memoriza o teto observado.
5. O resumo não aponta linhas do JSONL; troca de modelo aplica na hora, sem oferta de compactar
   (`packages/coding-agent/src/modes/interactive/mode-actions/selectors.ts`).

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Reuso de cache no resumo | padrão | atrás de flag | Kimi por padrão; o nycode já tem o código |
| Overflow no resumo | 3 razões + teto memorizado | corte progressivo (flag) sem memória | Kimi evita repetir o mesmo erro no próximo ciclo |
| Mensagens do usuário | orçamento dedicado 20k | dentro dos 20k recentes | Kimi preserva pedidos antigos do usuário |
| Releitura após compactar | ponteiro para linhas do journal | não | Kimi: o modelo recupera detalhe perdido lendo o arquivo |
| Laço de recompactação | não visto | disjuntor | nycode |
| Microcompact | não | sim | nycode |
| Troca de modelo | oferece compactar | troca direta | Kimi poupa um prefixo inteiro sem cache |

## Impacto

- Tokens: o ponteiro custa cerca de 40-80 tokens por resumo; oferecer compactar na troca de modelo evita reenviar o
  histórico inteiro sem cache (dezenas de milhares de tokens).
- Assertividade: ponteiro e orçamento de mensagens do usuário melhoram continuidade (exigem eval).
- Manutenção: baixa a média.

## Candidatos a achado

1. **KA14. Ponteiro de recuperação no resumo** (B): anexar o caminho do JSONL da sessão e as faixas de linhas resumidas.
   Custo: P (`compaction/compaction.ts`). Novo.
2. **KA15. Teto de contexto observado por modelo** (A): após overflow, guardar o limite efetivo e usar no limiar dos
   próximos ciclos. Custo: P (`agent-session.ts`, `compaction/threshold.ts`). Novo; não muda prompt.
3. **KA16. Orçamento dedicado às mensagens do usuário na compactação** (B): manter cabeça e cauda das mensagens reais do
   usuário fora do resumo. Custo: M (`compaction.ts`). Novo.
4. **KA17. Oferecer compactar na troca de modelo ou esforço** (A): diálogo com "compactar e trocar", "trocar direto",
   "cancelar". Custo: P-M (`modes/interactive/mode-actions/selectors.ts`). Novo; relacionado ao codex achado 10
   (compactação ao reduzir modelo), que trata janela menor, não custo de cache.
5. **KA18. Ligar por padrão o reuso de cache e o corte progressivo** (B, duplicado): decisão do zcode achado 22; o Kimi
   serve de evidência a favor, sem achado novo.

## Veredito

O nycode já tem mais guardas (disjuntor, microcompact); os ganhos do Kimi são o ponteiro de recuperação, o teto
observado e a oferta de compactar na troca de modelo.
