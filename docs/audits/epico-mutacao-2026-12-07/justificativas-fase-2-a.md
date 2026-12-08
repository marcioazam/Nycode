# Justificativas da fase 2, grupo a (`guard/bash/`)

Mutantes vivos dos operadores do escopo na medição final `p2-a-fin` (`bash/protected-writes.ts`: `envc-pw`, depois da regra de cópia para `.env`), um arquivo por
seção.

## `bash/read-scan.ts`

| linha:col | Operador | mutação | motivo |
|---|---|---|---|
| 170:6 | ConditionalExpression | `true` | Equivalente: `raw.replace(HOME_VAR_RE, ...)` sem casamento do regex é identidade, então testar sempre é igual a testar o regex. |
| 177:18 | MethodExpression | `raw` | Equivalente: o marcador QUOTED_PUNCT só marca palavras de pontuação pura entre aspas (`';'`), que nunca são caminhos de segredo; o strip não muda o resultado para nenhuma entrada real. |
| 180:43 | StringLiteral | `""` | Equivalente: `startsWith("")` é sempre verdade, mas `expanduser` devolve o texto inalterado quando não começa com `~`. |
| 183:19 | StringLiteral | `` `` `` | Mensagem: texto da negação de leitura de segredo. |
| 185:6 | ConditionalExpression | `true` | Equivalente: para um caminho sem mágica `globPaths` devolve apenas o próprio caminho (já verificado acima) ou nada, então entrar sempre no ramo não muda o resultado. |
| 186:19 | MethodExpression | `globPaths(abs)` | Ambiente: o corte em 200 só difere quando há mais de 200 expansões e a ordem de `readdir` coloca o segredo depois do limite; a ordem depende do sistema de arquivos hospedeiro. |
| 189:21 | StringLiteral | `` `` `` | Mensagem: texto da negação com o caminho expandido do glob. |
| 19:32 | StringLiteral | `""` | Equivalente: `<` é redirecionamento de entrada, verificado na varredura de argv (INPUT_REDIRECTS) independentemente do strip. |
| 19:37 | StringLiteral | `""` | Equivalente: `<>` idem — a varredura de entrada em argv já cobre o alvo. |
| 235:15 | EqualityOperator | `eq > 0` | Equivalente: eq só é 0 quando o token começa com `=`, e então a key vazia nunca casa com nenhuma opção. |
| 236:15 | EqualityOperator | `eq > 0` | Equivalente: mesmo caso — key vazia não entra em nenhum ramo. |
| 238:50 | ConditionalExpression | `true` | Equivalente: quando val é undefined o token é `--url` solto no fim; nem val nem a são file: URLs, então o resultado é o mesmo. |
| 241:8 | ConditionalExpression | `false` | Equivalente: não consumir o valor de --url só o re-varre como token; sendo file: URL o achado é o mesmo, e não sendo não há achado nos dois casos. |
| 241:27 | EqualityOperator | `eq <= 0` | Equivalente: dentro do ramo a key é `--url`, não vazia, então eq nunca é 0. |
| 250:8 | EqualityOperator | `eq <= 0` | Equivalente: eq nunca é 0 dentro do ramo (key não vazia). |
| 256:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 261:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 266:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 277:15 | EqualityOperator | `eq > 0` | Equivalente: key vazia não está em WGET_FILE_OPTS. |
| 279:15 | EqualityOperator | `eq > 0` | Equivalente: idem. |
| 284:7 | EqualityOperator | `eq <= 0` | Equivalente: idem — key de opção wget nunca é vazia. |
| 310:15 | EqualityOperator | `eq > 0` | Equivalente: key vazia não casa nenhum ramo do scanPatternFirst. |
| 311:15 | EqualityOperator | `eq > 0` | Equivalente: idem. |
| 315:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 321:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 334:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 338:8 | EqualityOperator | `eq <= 0` | Equivalente: idem. |
| 373:13 | ConditionalExpression | `false` | Equivalente: o token `-` não é segredo nem entra em outro ramo; tratá-lo ou não como operando dá no mesmo. |
| 373:19 | StringLiteral | `""` | Equivalente: mesmo caso do token `-`. |
| 392:52 | ConditionalExpression | `true` | Equivalente: consumir no fim dos argumentos só avança o índice além do fim e o laço termina do mesmo jeito. |
| 392:52 | EqualityOperator | `i + 1 <= args.length` | Equivalente: idem — no limite o incremento não consome nada e o laço acaba. |
| 397:36 | ConditionalExpression | `true` | Equivalente: mesmo caso do limite de argumentos. |
| 397:36 | EqualityOperator | `i + 1 <= args.length` | Equivalente: idem. |
| 241:16 | StringLiteral | `""` | Equivalente: key vazia só ocorre com eq 0, onde `eq < 0` é falso e o ramo de consumo não executa; sem consumo o valor file: é revarrido como token com o mesmo achado. |
| 253:72 | ConditionalExpression | `true` | Equivalente: val undefined só ocorre com a opção solta no fim; o regex de form não casa em "undefined" e nada mais acontece no ramo. |

## `bash/self-kill.ts`

| linha:col | Operador | mutação | motivo |
|---|---|---|---|
| 24:2 | StringLiteral | `` `` `` | Mensagem: texto da negação do auto-kill (primeira parte). |
| 25:2 | StringLiteral | `""` | Mensagem: texto da negação do auto-kill (segunda parte). |
| 93:81 | StringLiteral | `""` | Mensagem: o nome `pgrep` só compõe o texto da mensagem. |
| 47:28 | ConditionalExpression | `true` | Equivalente: quando o grupo é undefined (sem vírgula), `Number(undefined)` é NaN e `NaN > MAX_REPEAT` já é falso nos dois casos. |
| 79:7 | ConditionalExpression | `false` | Inalcançável: a regex PGREP_KILL_RE sempre produz o grupo 1, então `m[1]` nunca é undefined. |
| 79:48 | StringLiteral | `""` | Inalcançável: mesma guarda do ramo que nunca executa (grupo 1 sempre presente). |
| 89:8 | ConditionalExpression | `false` | Inalcançável: `shlexSplit` só lança `ShlexError` ("No closing quotation"/"No escaped character"), então o relançamento de outro erro nunca executa. |

## `bash/inline-code.ts`

| linha:col | Operador | mutação | motivo |
|---|---|---|---|
| 35:6 | ConditionalExpression | `false` | Equivalente: sem família reconhecida `flags` e `shortChars` ficam vazios, nenhum ramo do laço casa e o retorno é undefined do mesmo jeito. |
| 43:29 | EqualityOperator | `eq >= 0` | Equivalente: eq só é 0 quando o argumento começa com `=`, mas então `a.startsWith("--")` é falso e o ramo nem é avaliado. |
| 52:19 | EqualityOperator | `k <= a.length` | Equivalente: na iteração extra `charAt` devolve `""`, que nunca está em shortChars, e o laço continua sem efeito. |
| 70:85 | StringLiteral | `"Stryker was here"` | Inalcançável: se a regex casou, ao menos um dos três grupos participou, então o fallback `?? ""` nunca é usado. |
| 74:7 | ConditionalExpression | `false` | Equivalente: o literal vazio cai em `secretReadFinding("")`, que devolve undefined pela guarda de entrada vazia, sem achado nos dois casos. |
| 74:15 | StringLiteral | `"Stryker was here"` | Equivalente: mesmo efeito da linha anterior — o literal vazio nunca produz achado em `secretReadFinding`. |
| 76:32 | StringLiteral | `` `` `` | Mensagem: texto da negação de leitura de segredo pelo interpretador. |
| 82:24 | StringLiteral | `` `` `` | Mensagem: texto/regra do achado de execução em shell. |
| 85:47 | StringLiteral | `` `` `` | Mensagem: texto do pedido de confirmação de remoção de arquivos. |

## `bash/protected-writes.ts`

| linha:col | Operador | mutação | motivo |
|---|---|---|---|
| 46:22 | StringLiteral | <code>``</code> | Mensagem: esvazia o texto do motivo da cópia para `.env`; o nível continua `ask`. |
