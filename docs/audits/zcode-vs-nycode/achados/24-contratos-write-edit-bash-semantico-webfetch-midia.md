# Achado 24: Contratos `Write`/`Edit` (`read-before-write`, Modo POSIX, `edit-matchers`), `exit 1` Semantico em Bash e `WebFetch`

- **Classe**: **B** (altera mensagens de erro e comportamento de sucesso/erro em ferramentas `write`, `edit`, `bash`, `read`, MCP e `web_fetch`; exige eval)
- **Prioridade**: **P2 (Previne sobrescritas cegas, falsos erros em `grep`/`diff` e melhora taxas de acerto em edicoes)**

## Problema

Cinco diferencas concretas nas ferramentas principais do `nycode` geram atrito e desperdicio de turnos em edicoes e buscas:

1. **`Write` sem leitura previa nem preservacao de permissao POSIX**: `core/tools/write.ts:57-89` sobrescreve qualquer arquivo existente com `fsWriteFile` sem verificar se o arquivo ja foi lido na sessao ou mudou no disco desde a leitura, e sem preservar bits executaveis (ex.: `0o755` em scripts que acabam perdendo `+x` dependendo da configuracao). Tambem nao verifica `lstat` contra escrita via symlink indesejado.
2. **`Bash` marca `exitCode === 1` de `grep`/`rg`/`diff`/`test` como erro**: `core/tools/bash.ts:469-477` retorna `isError: true` para todo `exitCode !== 0`, fazendo o modelo interpretar `"nenhuma ocorrencia no rg"` ou `"diff encontrou diferencas"` como falha de comando (ou disparar hooks `PostToolUseFailure`).
3. **`Edit` com 2 estagios vs 8 estagios**: `core/tools/edit-diff.ts` usa match exato + normalizacao unica, perdendo edicoes onde o modelo incluiu prefixo de numero de linha (`123|`), escapes literais ou bloco com indentacao divergente/ancora (`block_anchor` por Levenshtein), alem de nao sugerir arquivo parecido em erro `ENOENT`.
4. **Midia e leitura em texto/PDF**: `read.ts` nao pagina por orcamento de tokens (dependendo so de 2000 linhas / bytes) nem sugere caminho semelhante; MCP de imagem acima do teto (`tool-result-images.ts:46-52`) mantem payload gigante bruto em disco se falhar o resize em vez de descarregar para arquivo/omissao.
5. **`WebFetch` URLs com credenciais e IP interno**: `extensions/web/index.ts:196-207` faz pinagem DNS `resolveAndPin` **melhor** que a do ZCode (pois ZCode desabilitou DNS preflight), porem inclui o IP resolvido na mensagem de erro ao modelo e nao tem erro tipado especifico para credenciais (`user:pass@`) na URL antes do request.

## O que o ZCode faz (`~/source/zcode-ref`)

- **Arquivos e linhas**: `apps/zcode-cli/packages/core/src/tool/handlers/write.ts:93-165`, `apps/zcode-cli/packages/core/src/tool/handlers/edit.ts:451-535`, `apps/zcode-cli/packages/core/src/tool/edit-matchers.ts:3-95`, `apps/zcode-cli/packages/core/src/tool/handlers/bash-semantics.ts:239-316`, `apps/zcode-cli/packages/core/src/tool/handlers/read-text.ts:188-253`, `apps/zcode-cli/packages/core/src/mcp/image-normalization.ts:130-187` e `apps/zcode-cli/packages/core/src/tool/handlers/webfetch-egress-guard.ts:14-99` (`~/source/zcode-ref`).
- **Mecanismo concreto**:
  1. `writeHandler` (`write.ts:106-158`): exige `readFileState` (mesma guarda de `edit.ts:451-499` por `mtimeMs`/`sizeBytes`/hash UTF-16LE), grava com `expectedRevision`, atomicidade, preservacao de encoding/EOL e permissao POSIX (`0o755`), e checa `symlinkFreeBase` em caminhos sensiveis.
  2. `edit-matchers.ts:3-71`: cascata de 8 estrategias (`exact`, `quote_normalized`, `line_number_prefix_stripped`, `escape_normalized`, `unicode_escape_normalized`, `line_trimmed`, `indentation_flexible`, `block_anchor`) + `preserveQuoteStyle` ao gravar.
  3. `interpretBashReturnCode` / `statusCommandNameForExitOne` (`bash-semantics.ts:239-316`): analisa o **ultimo** comando da AST para tratar `exitCode === 1` em `grep`/`rg`/`git grep`/`diff`/`git diff`/`find`/`test`/`[` como `"No matches found"` / `"Files differ"` / `"Condition is false"` com `isBashProviderErrorStatus === false` (sem marcar `isError: true`).
  4. `createTokenCapPartialView` (`read-text.ts:188-253`): ajusta preview por token cap e sugere proxima faixa exata de pagina (`offset`, `limit`), enviando aviso fora do conteudo puro quando aplicavel.
  5. `normalizeMcpContentBlockForModel` (`mcp/image-normalization.ts:130-187`): se imagem externa passa de `200 KiB` base64 e nao comprime, salva em artefato no disco e devolve texto com o caminho em vez de derrubar a sessao com payload > limite da API.

```typescript
// ~/source/zcode-ref/apps/zcode-cli/packages/core/src/tool/handlers/bash-semantics.ts:297-303
function semanticExitOneInterpretation(commandName: string): string | undefined {
  if (SEMANTIC_NO_MATCH_COMMANDS.has(commandName)) return "No matches found";
  if (commandName === "find") return "Some directories were inaccessible";
  if (commandName === "diff") return "Files differ";
  if (commandName === "test" || commandName === "[") return "Condition is false";
  return undefined;
}
```

## Como o nycode faz hoje (`~/source/nycode-audit-zcode`)

- `packages/coding-agent/src/core/tools/write.ts:57-89`: usa `fsWriteFile` sem leitura previa nem preservacao explicita de modo (a escrita direta preserva o inode/modo existente se o arquivo ja existir, mas se trocar para escrita atomica via temp+rename como no `Achado 18/Write`, perde o `0o755` a menos que copie `stat.mode`, como ja faz `atomic-write.ts`).
- `packages/coding-agent/src/core/tools/edit.ts:154-213`: le do disco na hora e aplica BOM/EOL preserve + `edit-diff.ts`, sem exigir leitura previa pelo modelo nem staleness contra o `read` anterior.
- `packages/coding-agent/src/core/tools/bash.ts:469-477`: retorna `isError: true` para qualquer `exitCode !== 0`.
- `packages/coding-agent/src/extensions/web/index.ts:168-207`: protege contra DNS rebinding (melhor que o ZCode), mas retorna `(${address})` na mensagem de erro (`line 204`) sem barrar `user:pass@` especificamente na entrada.

## Diferenca concreta

- **Necessario testar com eval**:
  1. `bash.ts:469`: tratar `exitCode === 1` em comandos finais de consulta (`rg`/`grep`/`diff`/`test`/`[` — sem quebrar scripts encadeados com `; false`) como status neutro informativo (`isError` ausente/false) em vez de falha de tool.
  2. Avaliar em benchmark se exigir `read` previo no `edit`/`write` (e detectar alteracao externa apos `bash` ou usuario via mtime/size) evita sobrescritas acidentais sem gastar muitos turnos de erro `"Read file first"`.
  3. Ampliar `edit-diff.ts` para remover prefixos acidentais de numero de linha (`line_number_prefix_stripped`) e aspas curvas preservadas; descarregar imagens MCP > limite irreduziveis em `tool-result-images.ts` para arquivo em `/tmp` via `writeOutputFile` quando `processImage` falhar acima do limite maximo de API; redigir IP interno no erro de `resolveAndPin` (`web/index.ts:204`) e rejeitar URL com `username`/`password`.
- **Rejeitar do ZCode**: manter `resolveAndPin` DNS pinning do `nycode` (nao adotar a remocao do DNS preflight de `webfetch-egress-guard.ts:24-27`).

## Beneficio esperado

- Reduz retentativas inuteis e alarmes falsos quando `rg`/`diff` voltam codigo `1`.
- Impede perda silenciosa de edicoes concorrentes feitas fora da ferramenta `edit` e quedas de sessao por imagens MCP gigantes que falham `processImage`.

## Custo

- **Tokens/turno**: **0** em schemas de tools se mantidos identicos (mudam apenas respostas de erro/sucesso e o texto de retorno de `bash` exit `1` ou offload de imagem gigante). **Atencao**: exigir `read-before-edit/write` custa ~1 turno extra nas tarefas em que o modelo ja conhecia o arquivo ou quer sobrescrever sem ler.
- **Latencia**: desprezivel (<1 ms).
- **Manutencao**: baixa-media (~120 linhas distribuidas; menor se deixar `edit-matchers` avancado opt-in).

## Riscos e armadilhas

- Mudar `exitCode === 1` para nao-erro sem inspecionar corretamente pipelines/encadeamento (ex.: `rg foo && touch bar` ou `false; ...` ou `rg ...` com flag invalida que sai `2`) mascararia erros reais. Garantir checagem restrita ao `exitCode === 1` do ultimo comando simples.
- Exigir `read-before-write` pode quebrar scripts/workflows headless em que um prompt ja forneceu o caminho e mandou gerar arquivo novo/sobrescrito; o eval em `bench/` deve medir esse tradeoff objetivamente.

## Licenca e proveniencia

- Referencia ZCode **Apache-2.0** (`~/source/zcode-ref/LICENSE:1-202`). Implementacao nativa no `nycode`.

## Proposta de desenho no nycode

- `packages/coding-agent/src/core/tools/bash.ts:469-477`: helper pequeno verificando ultimo comando simples (`grep`/`rg`/`git grep`/`diff`/`git diff`/`test`/`[`) em `exitCode === 1`.
- `packages/coding-agent/src/core/tools/{write,edit,edit-diff}.ts`: adicionar `line_number_prefix_stripped`, preservacao de `stat.mode` se `write.ts` usar escrita atomica, e feature flag/candidato para `readFileState` (staleness + read-before-edit).
- `packages/coding-agent/src/extensions/web/index.ts:196-207`: bloquear `url.username || url.password` antes do fetch e nao expor o IP resolvido ao erro entregue ao modelo.

## Testes previstos

- `packages/coding-agent/test/`: `rg nonexistent` (`exit 1`) -> `isError` falso; `rg --bad-flag` (`exit 2`) -> `isError: true`; `edit` com prefixo `12| code` aplicando corretamente sem duplicar; `web_fetch` com URL contendo credenciais `userinfo` antes do host bloqueado e `http://127.0.0.1` omitindo IP concreto ou detalhando apenas host bloqueado se DNS externo resolver privado.

## Plano de eval (`packages/evals` / `bench/`)

- **Baseline vs Candidato** em `bench/` (`swebench` / `multi` / suite headless `-p`, sem re-rodar referencia vanilla per `docs/bench/RUNBOOK.md`):
  1. Comparar dois candidatos incrementais: **(A)** `bash` semantico exit `1` + `line_number_prefix_stripped` + offload de imagem MCP gigante; **(B)** adicionar `read-before-edit/write` + `staleness`.
  2. Medir `AHEAD_P`, taxa de `Edit` errors, contagem de turnos medios e custo total USD. So promover `read-before-edit` se melhorar ou empatar custo x acerto.

## Criterios de aceite e rollback

- **Aceite**: queda de falhas espureas em busca/edicao e nao-inferioridade estatistica em `bench/`.
- **Rollback**: reverter flags de `readFileState` e condicao `exitCode === 1` em `bash.ts`.
