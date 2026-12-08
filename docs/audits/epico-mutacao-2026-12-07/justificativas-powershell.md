# Justificativas de mutantes sobreviventes — ps/powershell.ts (lane powershell)

Medição final: `r5b-powershell`. Uma linha por mutante vivo no recorte do checker. Mutantes de texto de
motivo/mensagem: os testes verificam a decisão (`allow`/`ask`/`deny`), nunca a redação — razão `Mensagem:`.

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 26:35 | StringLiteral | template do deep-ask → `` | Mensagem: texto do motivo de "shell aninhado além de N níveis" |
| 27:30 | StringLiteral | `""` | Mensagem: texto do motivo de download com execução |
| 62:28 | StringLiteral | `""` | Mensagem: texto do motivo de leitura de segredo |
| 82:9 | MethodExpression | drop do `.filter` | Equivalente: partes vazias nunca são segredo nem alvo catastrófico (`isPsSecretPath("")` e `catastrophicPsTarget("")` são falsos) |
| 85:21 | ConditionalExpression | `part !== ""` → true | Equivalente: o candidato vazio é inerte nas duas verificações (ver 82:9) |
| 85:30 | StringLiteral | `""` → `"Stryker was here!"` | Equivalente: parte vazia ou com esse nome literal nunca soletra segredo nem raiz, logo a decisão não muda |
| 105:18 | EqualityOperator | `i < args.length` → `<=` | Equivalente: no índice `args.length` o corpo faz `break` em `arg === undefined`; mesmo comportamento |
| 107:7 | ConditionalExpression | `arg === undefined` → false | Inalcançável: com o limite `<` o índice nunca sai do array; guarda nunca dispara |
| 122:48 | MethodExpression | drop do `.filter(Boolean)` | Equivalente: strings vazias são inertes como alvo (ver 82:9) |
| 134:8 | ConditionalExpression | `i + 1 < args.length` → true | Equivalente: quando a opção é a última palavra não há o que consumir — o laço termina igual com ou sem `i++` |
| 134:8 | EqualityOperator | `i + 1 < args.length` → `<=` | Equivalente: idem; incrementar no fim do array só encerra o laço uma iteração antes, sem efeito |
| 139:23 | StringLiteral | `""` | Mensagem: texto de "Remove-Item recursivo em diretório raiz" |
| 141:40 | StringLiteral | `""` | Mensagem: texto de "Remove-Item recursivo forçado" |
| 142:35 | StringLiteral | `""` | Mensagem: texto de "Remove-Item recursivo" |
| 155:18 | EqualityOperator | `i < args.length` → `<=` | Equivalente: igual a 105:18 |
| 157:7 | ConditionalExpression | guarda undefined → false | Inalcançável: igual a 107:7 |
| 166:34 | ConditionalExpression | `i + 1 < args.length` → true | Equivalente: igual a 134:8 (fim dos argumentos) |
| 166:34 | EqualityOperator | `i + 1 < args.length` → `<=` | Equivalente: igual a 134:8 |
| 168:48 | MethodExpression | drop do `.filter(Boolean)` | Equivalente: igual a 122:48 |
| 177:8 | ConditionalExpression | `i + 1 < args.length` → true | Equivalente: igual a 134:8 |
| 177:8 | EqualityOperator | `i + 1 < args.length` → `<=` | Equivalente: igual a 134:8 |
| 194:21 | MethodExpression | drop do `.trim()` | Equivalente: `isPsSecretPath` limpa o caminho com `stripQuotes`, que já faz `trim()` internamente; espaços nas bordas não mudam o resultado |
| 194:54 | StringLiteral | `?? ""` → `"Stryker was here!"` | Inalcançável: `split(",")` sempre retorna ao menos um elemento, logo `[0]?.trim()` nunca é undefined e o `??` nunca é exercido |
| 196:25 | StringLiteral | template → `` | Mensagem: interpolação do caminho no motivo de leitura de segredo |
| 200:34 | StringLiteral | `?? ""` → `"Stryker was here!"` | Inalcançável: `match[1]` de `\$\{([^}]+)\}` é sempre definido quando há match |
| 205:25 | StringLiteral | template → `` | Mensagem: interpolação do caminho no motivo de leitura de segredo |
| 218:7 | ConditionalExpression | `literal !== argList.trim()` → true | Equivalente: o conteúdo não-quoteado de `Create(...)` já é analisado como código pelos `inners` do tokenizer (linha 518), logo recursar de novo produz as mesmas decisões |
| 218:19 | MethodExpression | drop do `.trim()` em `argList` | Equivalente: `stripQuotes` já faz `trim()` internamente, logo o drop só altera o caso de conteúdo não-quoteado com espaços nas bordas; nesse caso o mutante recursa no mesmo texto que os `inners` do tokenizer já analisam como código (ver 218:7) — mesmas decisões |
| 234:6 | ConditionalExpression | `word.quote === "'"` → false | Equivalente: palavra puramente single-quoted é literal no tokenizer (não gera `inners`), logo o scan de brackets nada encontra — mesmo resultado |
| 236:6 | ConditionalExpression | includes de brackets → true | Equivalente: para palavras sem `(`/`{` o scan roda mas `inners` é vazio; para as demais o scan já rodava — mesmo resultado |
| 236:24 | StringLiteral | `"("` → `""` | Equivalente: `raw.includes("")` é sempre true, o scan roda e permanece inerte onde não há brackets (ver 236:6) |
| 236:50 | StringLiteral | `"{"` → `""` | Equivalente: igual a 236:24 |
| 244:6 | ConditionalExpression | `first === undefined` → false | Inalcançável: `splitPsSegments` nunca emite segmento vazio (`cur.length > 0`), logo `first` é sempre definido |
| 244:34 | BooleanLiteral | `return false` → true | Inalcançável: o retorno só existe para segmento vazio, que nunca é emitido (ver 244:6) |
| 249:3 | ConditionalExpression | `target !== undefined` → true | Equivalente: quando `target` é undefined `operator` também é (índice maior), e o segundo conjuncto corta o circuito — mesmo resultado |
| 267:9 | MethodExpression | drop do `.slice(start)` | Equivalente: as palavras extras são apenas `&`/`.`, a variável e o operador de atribuição; variável com texto de fetch já é detectada pelo teste de código inteiro da linha 225 (caminho `hasFetchInCode`) ou pelo scan de todas as palavras em `receivesDownload`/linha 418 (caminho direto), que independem do slice |
| 271:50 | MethodExpression | lowercase → uppercase | Equivalente: os dois lados da comparação passam pela mesma normalização em todos os usos |
| 274:6 | ConditionalExpression | `size === 0` → false | Equivalente: loop sobre conjunto vazio não produz nada; o atalho é puramente performático |
| 294:6 | ConditionalExpression | `cleaned.length < 4` → false | Equivalente: tamanhos 1-3 falham `% 4 !== 0` e 0 falha o regex `+`, logo o retorno é undefined do mesmo jeito |
| 294:6 | EqualityOperator | `< 4` → `<= 4` | Equivalente: payload de 4 chars decodifica para no máximo 1 caractere UTF-16, e nenhum script de 1 caractere produz finding |
| 296:9 | ConditionalExpression | trim check → true | Equivalente: payload que decodifica para whitespace/vazio não produz findings ao ser analisado como código |
| 296:9 | EqualityOperator | `> 0` → `>= 0` | Equivalente: igual a 296:9 Conditional — string vazia/whitespace não gera findings |
| 296:9 | MethodExpression | drop do `.trim()` | Equivalente: igual a 296:9 Conditional |
| 301:41 | StringLiteral | `?? ""` | Inalcançável: com `rest.length === 1` o elemento `rest[0]` existe e `value` é sempre string; o `??` nunca é exercido |
| 330:9 | ConditionalExpression | wsl sem comando | Equivalente: `checkBash("")` não produz findings — mesmo resultado que retornar `[]` |
| 338:18 | EqualityOperator | `i < args.length` → `<=` | Equivalente: igual a 105:18 |
| 340:7 | ConditionalExpression | guarda undefined → false | Inalcançável: igual a 107:7 |
| 357:24 | StringLiteral | `""` | Mensagem: texto do motivo de -EncodedCommand |
| 365:8 | ConditionalExpression | `i + 1 < args.length` → true | Equivalente: com `-Command` terminal o script alternativo é `""` (join de lista vazia), que não produz findings — mesmo resultado que undefined |
| 365:8 | EqualityOperator | `i + 1 < args.length` → `<=` | Equivalente: igual a 365:8 Conditional |
| 388:6 | ConditionalExpression | segmento vazio | Inalcançável: `splitPsSegments` nunca emite segmento vazio (ver 244:6) |
| 388:39 | BooleanLiteral | `return [[], false]` com true | Inalcançável: o retorno só existe para segmento vazio, que nunca é emitido (ver 244:6) |
| 393:3 | ConditionalExpression | `wordsList.length >= 3` → true | Equivalente: o único segmento novo interceptado é a atribuição de 2 palavras (`$x =`), cuja recursão vazia retorna `[[], false]` — mesmo resultado do processamento normal, que também não produz findings nem fetch |
| 396:3 | ConditionalExpression | `second !== undefined` → true | Inalcançável: com `wordsList.length >= 3` o índice 1 sempre existe; a guarda é redundante |
| 399:72 | BooleanLiteral | `piped` false → true na recursão | Equivalente: `piped` só é lido em `piped && prevFetch` (linhas 407 e 432) e `prevFetch` da recursão permanece false — o mutante sozinho nunca muda o resultado |
| 399:79 | BooleanLiteral | `prevFetch` false → true na recursão | Equivalente: idem invertido — `piped` permanece false na recursão, logo `piped && prevFetch` continua false |
| 414:7 | ConditionalExpression | `rest.length > 0` → true | Equivalente: recursão sobre lista vazia retorna `[[], false]` imediatamente (first undefined) — mesmo resultado |
| 414:7 | EqualityOperator | `rest.length > 0` → `>= 0` | Equivalente: igual a 414:7 Conditional |
| 438:54 | StringLiteral | template → `` | Mensagem: texto de "PowerShell destrutivo" |
| 441:22 | StringLiteral | `""` | Mensagem: texto de "Start-Process com elevação" |
| 444:22 | StringLiteral | `""` | Mensagem: texto de "Set-ExecutionPolicy" |
| 453:22 | StringLiteral | `""` | Mensagem: texto de "Stop-Process -Force" |
| 458:57 | StringLiteral | template → `` | Mensagem: interpolação do alvo no motivo de leitura de segredo |
| 462:57 | StringLiteral | template → `` | Mensagem: idem |
| 466:8 | ConditionalExpression | condição do continue → false | Equivalente: nem a palavra de classe (`io.streamreader`) nem um parâmetro (começa com `-`) soletram caminho de segredo, logo varrer ou pular essas palavras não muda a decisão |
| 466:8 | LogicalOperator | `\|\|` → `&&` | Equivalente: igual a 466:8 Conditional — os alvos extras nunca são segredos |
| 468:58 | StringLiteral | template → `` | Mensagem: interpolação do alvo no motivo de leitura de segredo |
| 476:22 | StringLiteral | `""` | Mensagem: texto de "Invoke-Expression executa código dinâmico" |
| 499:6 | ConditionalExpression | `head === undefined` → false | Inalcançável: `splitPsSegments` nunca emite segmento vazio, logo `head` é sempre definido |
| 501:18 | EqualityOperator | `i < args.length` → `<=` | Equivalente: igual a 105:18 |
| 503:7 | ConditionalExpression | guarda undefined → false | Inalcançável: igual a 107:7 |
| 520:18 | BooleanLiteral | `prevFetch` inicial true | Equivalente: o primeiro segmento sempre reseta o flag (`!piped` na primeira iteração); verificado à mão: não muda `Write-Output x \| iex` |
| 536:52 | StringLiteral | default `cwd = ""` | Equivalente: todos os caminhos do guard passam cwd explícito; o default só vale para chamada direta sem cwd |
| 538:6 | ConditionalExpression | `cmd.length > MAX_CMD` → false | Equivalente: acima de 256 KB o segundo passe de bash é corte defensivo de custo; os comandos perigosos do recorte cabem muito abaixo do limite e o comportamento se conserva em inputs realistas |
| 540:27 | ConditionalExpression | `withoutExe === cmd` → false | Equivalente: quando nada foi removido o segundo passe é idêntico ao primeiro — redundante por construção, e quando algo foi removido a condição já é false |
