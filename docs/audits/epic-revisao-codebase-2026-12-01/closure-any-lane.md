# closure-any lane report

Scope: packages/coding-agent/src, examples, packages/ai, agent, evals, apps/p3, apps/p4 (exc. coding-agent/test).

## Diário

- 2026-12-05 início: 87 hits. Estratégia: `Model<any>`/`AgentTool<any>` são tipos genuinamente heterogêneos (o próprio types.ts público do agent os usa com justificativa; `unknown` não satisfaz `extends Api` e `Model<Api>` resolve o conditional `compat` por distribuição incluindo o branch fallback de `string & {}`, tipo errado) -> justificativa de uma linha, sanctionada pelo brief opção 4. Correções reais onde triviais e seguras.
- todos os 87 hits resolvidos (scan 0 no prefixo). Model<any> -> Model<Api> real (padrão do próprio pacote ai); casts removidos onde o SDK/tipos reais cobrem; justificativas onde o tipo é genuinamente heterogêneo/beta. Falta: biome + tsc + testes.
- verificação completa: scan 0/87 no escopo; biome limpo; tsc examples 0 erros; tsc root 0 erros fora de test file alheio quebrado por outra lane; testes focados verdes (agent 22, evals 3, ai validation 179, completion-gate+copy-code 45, agent-session 191, modes 844). Lane completa.
