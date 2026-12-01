# 01. Edit recusa arquivo não UTF-8 e read decodifica UTF-16

- Classe: **A** · Prioridade: P1 · Tamanho: P · Candidatos: KB1, KB5
- Área: [03. Edit](../comparacoes/03-edit.md), [04. Read, Write e mídia](../comparacoes/04-read-write.md)

## O que o Kimi Code faz

`FileEditService` lê o arquivo com `errors: 'strict'` e `preserveBOM: true`
(`packages/agent-core-v2/src/app/edit/fileEditService.ts:22`): se os bytes não são UTF-8 válido, a edição é recusada e o
arquivo fica intacto. O `Read` detecta BOM e distribuição de bytes nulos de UTF-16 e transcodifica até 10 MiB
(`packages/agent-core-v2/src/_base/text/encoding.ts`, `packages/agent-core-v2/src/agent/tools/os/read/readTool.ts`).

## Como o nycode faz

`edit` lê com `buffer.toString("utf-8")` (`packages/coding-agent/src/core/tools/edit.ts:211`), separa o BOM (`:215`),
aplica as trocas e regrava o arquivo inteiro. Qualquer byte inválido vira U+FFFD no arquivo todo, inclusive fora do trecho
editado. `read` usa UTF-8 não fatal (`packages/coding-agent/src/core/tools/read.ts:165`); UTF-16 sai ilegível.

Exemplo: um `.properties` em Latin-1 com `ação` editado numa linha qualquer volta ao disco com `a\uFFFD\uFFFDo` em todas
as linhas que tinham acento.

## Benefício

Elimina corrupção silenciosa de dados; o modelo recebe um erro claro em vez de "sucesso". UTF-16 (comum em arquivos do
Windows, `.reg`, alguns `.csv`) passa a ser legível.

## Custo e riscos

Muito baixo. Risco: arquivos que hoje são "editados" com perda passam a falhar; é o comportamento correto. Zero tokens no
prompt; a mensagem de erro só aparece no caso de falha.

## Licença

Comportamento reimplementado; nenhum código do Kimi copiado.

## Spec de execução

1. `edit.ts`: decodificar com `new TextDecoder("utf-8", { fatal: true, ignoreBOM: true })`; em `TypeError`, devolver erro
   `File is not valid UTF-8 (<encoding guess>); edit refused to avoid corrupting it. Use bash with iconv if conversion is
   intended.` sem escrever.
2. `write.ts`: sem mudança (o conteúdo vem do modelo em UTF-8).
3. `read.ts`: antes do decode, se os 2 primeiros bytes forem `FF FE` ou `FE FF`, decodificar com `utf-16le`/`utf-16be` e
   anotar `[decoded from UTF-16]` no cabeçalho do resultado.
4. Testes em `packages/coding-agent/test/` (vitest): edit em arquivo Latin-1 recusa e mantém o hash do arquivo; edit em
   UTF-8 com BOM continua igual; read de UTF-16 LE e BE com e sem BOM.

## Aceite

- Arquivo Latin-1: `edit` devolve erro e o SHA-256 do arquivo não muda.
- Regressões de `edit` existentes passam; `npm run check` e `./test.sh` verdes.

## Rollback

Reverter o commit; não há dado persistido.
