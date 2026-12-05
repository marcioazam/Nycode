# Fechamento: TODO/FIXME sem dono, issue e prazo (2026-12-05)

Varredura: `rg -n '\b(TODO|FIXME|XXX|HACK)\b'` em `packages apps scripts .nycode bench`, sem `node_modules`, `dist`,
`*.generated.ts` e `*.md`. Restaram 9 marcadores de primeira parte sem dono, issue e prazo; o resto eram dados de teste
(strings `"TODO"`, moeda `"XXX"`), fixtures e artefatos de build (`packages/env/daemon/target/`, cabeçalhos do aws-lc).

| Local | Decisão |
|---|---|
| `apps/p2/plugins/subagents/tools.ts:368` | Trabalho real com issue a montante: `TODO(maintainers, earendil-works/pi#10395, expires 2027-06-30)`. |
| `apps/p2/src/runtime/main-conversation.ts:66`, `apps/p2/plugins/subagents/contract.worker.ts:70` | Notas de desenho ("poderia virar documento por sessão"), sem compromisso de fazer: viraram `Design note:`. |
| 8× `FIXME(xiaomi)` em `packages/ai/test/provider-conformance/{usage-and-limits/tokens,message-replay/image-tool-result}.test.ts` | Motivo de `it.skip` por limitação do provedor externo, sem ação nossa: viraram `Known provider limitation (xiaomi), skip reason:`. |
| `apps/p2/voice-server/supertonic_helper.py:26` | Código de terceiro vendorizado (Supertone, MIT, cabeçalho no arquivo): fora de "primeira parte", mantido igual à origem. |
