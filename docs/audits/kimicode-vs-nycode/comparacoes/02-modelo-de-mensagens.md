# 02. Modelo de mensagens e mídia: Kimi Code x Nycode

Escopo: como o histórico vira requisição (projeção, reparo, mídia, truncamento de resultados, estimativa de tokens).

## Kimi Code

1. Projeção antes da chamada: reordena resultados, sintetiza resultados interrompidos, remove órfãos, duplicados e
   vazios e funde assistentes consecutivos (`packages/agent-core-v2/src/agent/loop/projection.ts:65`,
   `projectionPolicy.ts:42`); se o provedor rejeita a estrutura (`request_structure`), refaz em modo estrito.
2. Mídia fora do journal: data URIs a partir de 4 KiB viram `blobref:<mime>;<sha256>`
   (`packages/agent-core-v2/src/agent/blob/agentBlobServiceImpl.ts:12`) com cache LRU por bytes.
3. Política de mídia por modelo (`packages/agent-core-v2/src/agent/loop/mediaPolicy.ts:95`): esconde `ReadMediaFile`
   para modelos sem visão (`:29`) e, em `request_too_large`, troca mídias antigas por placeholder mantendo as 2 mais
   recentes (`MEDIA_DEGRADE_KEEP_RECENT`, `packages/core/src/llm/builtin/policy/media-degrade.ts:18`); em erro de
   formato remove todas (`:26`). A reescrita fica lembrada por rota e é reaplicada nos turnos seguintes.
4. Truncamento central: `ToolResultTruncationService`
   (`packages/agent-core-v2/src/agent/toolResultTruncation/toolResultTruncationService.ts:37`) corta qualquer resultado
   acima de 50.000 caracteres, inclusive MCP, com spill em `tool-results/` e prévia cabeça/cauda.
5. Estimativa de tokens separa ASCII de não-ASCII (`countTokenChars`,
   `packages/agent-core-v2/src/llm-adapter/contract/tokens.ts:10`) e usa teto fixo para imagem, áudio e vídeo
   (`MEDIA_TOKEN_ESTIMATE = 2000`, `:75`).

## Nycode

1. `transformMessages` (`packages/ai/src/api/transform-messages.ts:91`) normaliza, degrada imagens só para modelos sem
   visão (`downgradeUnsupportedImages`, `:62`) e, desde o #460, sintetiza resultados de chamadas órfãs e descarta
   `toolResult` órfão ou duplicado (`:179-180`). Não refaz em modo estrito quando o provedor rejeita a estrutura.
2. Imagens ficam em base64 dentro das mensagens; não há blob store.
3. Guarda contra bomba de descompressão já existe (`MAX_DECODED_IMAGE_PIXELS`,
   `packages/coding-agent/src/utils/image-process.ts:28`, `:96`), entregue pelo #460. Correção da Fase 1: a nota de
   `inventario/agent-core-v2-14.md` dizia que faltava.
4. Sem degradação de mídia por 413 nem memória por rota.
5. Truncamento por ferramenta: `truncateHead` com 2.000 linhas e 50 KB (`packages/coding-agent/src/core/tools/truncate.ts:11-12`,
   `:82`), `OutputAccumulator` no bash e `limitMcpContent` no MCP (`packages/coding-agent/src/extensions/mcp/tools.ts`).
6. Estimativa com divisor único `CHARS_PER_TOKEN = 3.5` e `ESTIMATED_IMAGE_CHARS = 4800`
   (`packages/ai/src/utils/estimate.ts:15-16`), sem caso para não-ASCII.

## Diferenças

| Aspecto | Kimi Code | Nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Reparo estrutural | projeção + retry estrito em `request_structure` | projeção única, órfãos tratados | Kimi tem a segunda chance; o Nycode já cobre o caso comum |
| Mídia em 413 | degrada antigas, mantém 2, lembra por rota | sem tratamento | Kimi: sessão com muitas imagens não morre em 413 |
| Mídia no journal | `blobref:` por hash | base64 inline | Kimi em tamanho de sessão; Nycode em simplicidade |
| Truncamento | camada central para toda tool | por ferramenta | Kimi: protege contra tool externa sem limite |
| Estimativa CJK | 1 token por code point não-ASCII | 3,5 chars por token | Kimi: o Nycode subestima texto CJK em 3-4x e pode atrasar a compactação |
| Bomba de pixels | guarda por cabeçalho | guarda por cabeçalho | empate após #460 |

## Impacto

- Tokens: degradar mídia antiga em 413 economiza milhares de tokens por imagem; estimativa CJK não muda tokens
  enviados, só quando a compactação dispara.
- Assertividade: neutra, salvo retry estrito (evita falha dura).
- Latência: neutra.
- Manutenção: baixa para estimativa e degradação; média para blob store.

## Candidatos a achado

1. **KA8. Degradação de mídia em 413 com memória por rota** (B): manter as 2 mídias mais recentes e trocar as outras
   por placeholder que pede releitura. Custo: M (`packages/coding-agent/src/core/agent-session.ts`,
   `packages/ai/src/api/transform-messages.ts`). Novo.
2. **KA9. Estimativa de tokens sensível a não-ASCII** (A): contar code points não-ASCII como 1 token e cachear por
   mensagem em `WeakMap`. Custo: P (`packages/ai/src/utils/estimate.ts`). Novo; não muda o que o modelo vê, só quando
   compactar.
3. **KA10. Truncamento central de resultados** (A): teto único para resultados de tools de extensão sem limite
   próprio, com spill em arquivo. Custo: M (`packages/agent/src/agent-loop.ts` ou `agent-session.ts`). Relacionado ao
   codex achado 31 (spill de hooks), não duplica.
4. **KA11. Retry estrito em `request_structure`** (A): segunda passada que descarta prefixo não-usuário e funde
   assistentes. Custo: P-M (`transform-messages.ts`). Novo.
5. **KA12. Blob store `blobref:`** (C): ganho só em tamanho de arquivo de sessão; custo alto e quebra o JSONL legível.
6. **KA13. Teto de tokens para áudio e vídeo** (C): o Nycode não envia áudio nem vídeo hoje.

## Veredito

O Nycode já cobre órfãos e bomba de pixels; faltam a degradação de mídia em 413, a estimativa CJK e um teto central de
resultado.
