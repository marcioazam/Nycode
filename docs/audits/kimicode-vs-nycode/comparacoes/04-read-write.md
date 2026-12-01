# 04. Read, Write e mídia: Kimi Code x nycode

Escopo: leitura de texto (paginação, codificação, teto), leitura de mídia e escrita.

## Kimi Code

1. `Read` (`packages/agent-core-v2/src/agent/tools/os/read/readTool.ts`) aceita `line_offset` negativo (cauda, com
   checagem de `size`/`mtimeMs`/`ino` contra mudança concorrente), `column_offset` para linhas longas sem partir pares
   UTF-16 (`:253`), transcodifica UTF-16 LE/BE e devolve a sugestão `Next Read` com os argumentos exatos (`:128`).
2. Teto por leitura de 100.000 caracteres ou cerca de 25.000 tokens, configurável em `[read] max_chars`
   (`readTool.ts:241`; `apps/kimi-code/CHANGELOG.md`, 2.4.1).
3. Binário e codificação detectados por amostra (`packages/agent-core-v2/src/_base/text/encoding.ts`, nota da Fase 1
   em `inventario/agent-core-v2-01.md`).
4. `ReadMediaFile` separado (`packages/agent-core-v2/src/agent/tools/read-media-file/readMediaFileTool.ts:56`, `:83`):
   imagem e vídeo, recorte `region` em resolução nativa e `full_resolution`; escondido para modelos sem visão
   (`packages/agent-core-v2/src/agent/loop/mediaPolicy.ts:29`).
5. `Write` com `mode: overwrite | append` (`packages/agent-core-v2/src/agent/tools/os/write/write.ts:17-21`) e criação de
   diretórios pais.

## nycode

1. `read` com `path`, `offset`, `limit` (`packages/coding-agent/src/core/tools/read.ts:15-18`), 152 tokens; imagens
   pelo mesmo `read` (`:36`, `:312`), sem vídeo nem recorte.
2. Teto 2.000 linhas ou 50 KB (`packages/coding-agent/src/core/tools/truncate.ts:11-12`); linha longa leva à sugestão de
   usar `sed`/`head` no bash.
3. Decodifica UTF-8 não fatal mantendo BOM (`read.ts:165`); UTF-16 sai ilegível.
4. Sem leitura de cauda nem detecção de mudança concorrente (existe só em `packages/durable/src/tools/read.ts`).
5. `write` com `path` e `content` (`packages/coding-agent/src/core/tools/write.ts:11-13`), 84 tokens; sem `append`.

## Diferenças

| Aspecto | Kimi Code | nycode | Quem faz melhor e por quê |
|---|---|---|---|
| Cauda | `line_offset < 0` | não | Kimi: ler o fim de log sem saber o tamanho poupa uma chamada `wc` |
| Linha longa | `column_offset` | sugere bash | Kimi: JSON minificado lido sem shell |
| UTF-16 | transcodifica | ilegível | Kimi |
| Teto | 100k chars / ~25k tokens | 2.000 linhas / 50 KB (~12k tokens) | nycode mais conservador em tokens |
| Mídia | tool própria, crop, vídeo | `read` única, imagem | Kimi em detalhe visual; nycode mais barato em schema |
| Append | sim | não | Kimi; o nycode cobre com `bash` |
| Schema | read.md 298 + write.md 177 tokens (só descrição) | 152 + 84 tokens com schema | nycode muito mais barato |

## Impacto

- Tokens: adicionar `line_offset` negativo e `column_offset` ao schema do nycode custa cerca de 40-60 tokens fixos por
  sessão; o Kimi gasta pelo menos 239 tokens a mais só em descrição.
- Assertividade: cauda e coluna reduzem chamadas de bash auxiliares.
- Manutenção: baixa.

## Candidatos a achado

1. **KB4. Cauda e paginação por coluna no `read`** (B): `offset` negativo e `columnOffset`, com sugestão de próxima
   leitura. Custo: P-M (`packages/coding-agent/src/core/tools/read.ts`). Novo; muda schema, exige eval.
2. **KB5. Decodificação UTF-16 por BOM no `read`** (A): detectar BOM UTF-16 e transcodificar. Custo: P (`read.ts`).
   Novo.
3. **KB6. `ReadMediaFile` com recorte e vídeo** (C): custo de schema alto e só útil com modelos de visão fortes; o
   nycode já lê imagens no `read`.
4. **KB7. `append` no `write`** (C): coberto por `bash` e `edit`; somaria tokens ao schema de toda sessão.

## Veredito

O nycode é mais barato e suficiente; vale a cauda/coluna (B, com eval) e o UTF-16 (A).
