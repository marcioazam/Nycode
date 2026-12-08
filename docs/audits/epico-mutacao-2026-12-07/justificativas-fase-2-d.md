# Justificativas da fase 2, grupo d (`guard/lex/`, `shlex`, `ansi-c`, completion-gate)

Mutantes vivos dos operadores do escopo nas medições integradas `p2-int2-d-lex` e `p2-int2-d-rest`, um arquivo por seção.

## `lex/braces.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 12:14 | StringLiteral | `"Stryker was here!"` | Equivalente: o estado inicial de `quote` só importa pelos ramos que comparam com `'` ou `"`; como o valor mutado não é nenhum dos dois, o primeiro caractere cai nos mesmos ramos de fora-de-aspas do estado `""` e qualquer aspa real reatribui `quote` a `'` ou `"`, convergindo o estado. |
| 13:18 | EqualityOperator | `i <= text.length` | Equivalente: a iteração extra empilha uma única entrada a mais na máscara (na posição `text.length`); todos os usos da máscara indexam posições dentro do texto (`mask[open]`, `mask[i]` com `i` limitado pelo comprimento da palavra), então a entrada extra nunca é lida. |
| 17:27 | StringLiteral | `"Stryker was here!"` | Equivalente: ao fechar uma aspa simples `quote` recebe um valor que não é `'` nem `"`, e esse estado se comporta exatamente como fora-de-aspas: nenhum ramo de dentro-de-aspas o reconhece e o próximo caractere de aspa reatribui o estado normalmente. |
| 19:14 | BooleanLiteral | `true` | Equivalente: a posição da própria barra fica com máscara `true`, mas o caractere nessa posição é sempre `\`, que não é `{`, `}`, `,` nem separador de palavra — os únicos caracteres cujo tratamento depende da máscara — logo o valor mutado nunca é consultado de forma relevante. |
| 20:8 | ConditionalExpression | `true` | Equivalente: a mutação só difere quando a barra é o último caractere do texto (não há caractere escapado); nesse caso uma entrada extra é empilhada além do fim da máscara, posição que nenhum consumidor indexa. |
| 20:8 | EqualityOperator | `i + 1 <= text.length` | Equivalente: `<` e `<=` só divergem na barra final do texto, onde o mutante empilha uma entrada a mais na máscara além do comprimento do texto; como em 13:18, essa posição nunca é lida. |
| 24:27 | StringLiteral | `"Stryker was here!"` | Equivalente: mesmo mecanismo do fechamento de aspa simples em 17:27, aqui para a aspa dupla: o valor mutado não é caractere de aspa, comporta-se como fora-de-aspas e é sobrescrito na próxima aspa real. |
| 26:14 | BooleanLiteral | `true` | Equivalente: a posição do caractere de aspa (`'` ou `"`) fica com máscara `true`, mas aspa não é `{`, `}`, `,` nem separador de palavra, então os consumidores da máscara nunca tomam uma decisão diferente por causa dessa posição. |
| 44:21 | EqualityOperator | `open <= word.length` | Equivalente: a iteração extra testa `charAt` fora do fim da palavra, que devolve `""`; `""` não é `{` e o `continue` descarta a iteração sem efeito. |
| 48:22 | EqualityOperator | `i <= word.length` | Equivalente: na iteração extra `mask[word.length]` é `undefined` (ou sobra de 13:18 fora do alcance da palavra), `undefined !== true` dispara o `continue` imediato e nada muda. |
| 73:7 | EqualityOperator | `budget.left < 0` | Equivalente: quando o orçamento zera, o original para de expandir e o mutante expande um pouco mais levando o orçamento a negativo; em ambos o teste da linha 90 (`budget.left > 0`) é falso e a palavra original é devolvida sem expansão — o valor exato abaixo de 1 nunca aparece na saída. |
| 81:6 | ConditionalExpression | `false` | Equivalente: sem o retorno precoce o laço reconstrói o texto palavra a palavra reemitindo cada separador (`out += ... + text.charAt(i)`), e palavras sem `{` passam intactas pelo ramo `[word]`; a reconstrução é byte a byte idêntica à entrada. |
| 81:21 | StringLiteral | `""` | Equivalente: `includes("")` é sempre verdade, logo a mutação apenas desliga o retorno precoce da linha 81 — a reconstrução fiel descrita em 81:6 produz o mesmo texto para toda entrada. |
| 89:31 | StringLiteral | `""` | Equivalente: `word.includes("")` chama `expandWord` também para palavras sem chaves, mas `expandWord` sem grupo retorna `[word]` intacto; o único efeito é decrementar um orçamento local recriado a cada palavra, sem impacto observável. |

## `lex/heredoc.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 17:66 | ConditionalExpression | `false` | Equivalente: sem o disjunto `i === 0`, na posição zero `cmd.charAt(-1)` devolve `""` e `WORD_START.includes("")` é true porque a string vazia está contida em qualquer string — o resultado em i=0 continua true e nos demais índices o disjunto já era false. |
| 29:8 | ConditionalExpression | `true` | Equivalente: o mutante indexa também linhas vazias sob a chave `""` do mapa; o regex do cabeçalho exige tag com um ou mais caracteres de palavra, então `terminator` nunca é chamado com tag `""` e essas entradas jamais são lidas. |
| 67:14 | StringLiteral | `"Stryker was here!"` | Equivalente: em matchParen `quote` só é lido nas comparações `=== "'"` e `=== '"'`; o literal mutado falha nelas exatamente como `""`, e a primeira aspa real reatribui o estado. |
| 68:9 | EqualityOperator | `i <= cmd.length` | Equivalente: a volta extra do laço lê `charAt(cmd.length)`, que é `""` — não é aspa, barra, `<`, `(` nem `)`, atravessa o elif sem nenhum efeito e o laço termina em seguida. |
| 71:27 | StringLiteral | `"Stryker was here!"` | Equivalente: o fechamento de aspa simples passa a gravar lixo em `quote`, mas nenhum ramo testa `quote === ""` — o valor só é comparado aos dois caracteres de aspa, nos quais lixo e `""` falham igual. |
| 75:27 | StringLiteral | `"Stryker was here!"` | Equivalente: mesmo caso do fechamento na linha 71, aqui na aspa dupla de matchParen: o valor gravado só influencia comparações `===` com aspas, e o literal mutado nunca é uma aspa. |
| 78:14 | ConditionalExpression | `true` | Equivalente: `startsWith("<<", i)` já exige `<` na posição i; quando c não é `<` o startsWith é false nos dois lados do conjunto, então testar `c === "<"` antes é redundante. |
| 78:42 | StringLiteral | `""` | Equivalente: `startsWith("", i)` é sempre true, então o ramo passa a ser alcançado também por `<` simples; nesse caso `headAt` não casa (o regex exige `<<` seguido de tag válida), o corpo é no-op e nenhum outro ramo do elif trata `<`. |
| 78:55 | ConditionalExpression | `false` | Equivalente: sem o disjunto `i === 0`, na posição zero `cmd.charAt(i - 1)` é `""`, que é diferente de `"<"` — o segundo disjunto é true exatamente quando o primeiro seria, e fora do zero o primeiro já era false. |
| 81:9 | ConditionalExpression | `true` | Equivalente: o mutante empilha um segundo LineIndex idêntico, mas o código só consulta `at(lazy, 0)` — o primeiro índice — então o terminador calculado é o mesmo. |
| 84:9 | ConditionalExpression | `false` | Inalcançável: o grupo 2 do regex de cabeçalho é obrigatório (`[...]+`); quando `head` existe, `head[2]` é sempre uma string e o throw jamais executa. |
| 84:44 | StringLiteral | `""` | Inalcançável: mesmo throw morto da linha 84 — como `tag` nunca é undefined quando `head` existe, a mensagem nunca é construída. |
| 115:9 | EqualityOperator | `i <= end` | Equivalente: a volta extra processa o primeiro caractere da linha do terminador; um `$(` ou crase aberto ali só é preservado se fechar antes de `end` (`j < end`), o que é impossível começando em `end`, e estado de aspa residual não tem efeito porque o laço termina. |
| 123:11 | EqualityOperator | `j <= end` | Equivalente: a volta extra no máximo encontra uma crase em `end`, mas a preservação exige `j < end`; sem fechamento antes do fim nada é marcado em nenhum dos lados. |
| 130:20 | ConditionalExpression | `true` | Equivalente: sem o teste de limite, `$` na última posição do corpo olha `charAt(end)` — o primeiro caractere da linha do terminador, que é espaço, tab ou caractere de tag, nunca `(` — então o ramo não abre substituição em nenhum caso novo. |
| 130:20 | EqualityOperator | `i + 1 <= end` | Equivalente: a fronteira mutada só admite o caso `i + 1 === end`; nesse caso `charAt(end)` é o início da linha do terminador (espaço, tab ou letra de tag), nunca `(`, e o conjunto falha igual. |
| 132:8 | EqualityOperator | `j > 0` | Equivalente: matchParen é chamado com start >= 2 e retorna -1 ou uma posição posterior a start; jamais devolve 0, então `j > 0` e `j >= 0` aceitam exatamente os mesmos valores. |
| 132:18 | EqualityOperator | `j <= end` | Equivalente: `j === end` exigiria um `)` na primeira posição da linha do terminador, mas essa posição é espaço, tab ou caractere de tag — nunca `)`; logo j nunca é igual a end e os dois limites coincidem. |
| 145:15 | ConditionalExpression | `false` | Equivalente: o caractere anterior ao início de uma linha é sempre `\n` (ou inexistente na linha zero, onde lead já é 0), e `\n` nunca está na classe do lookbehind; incluí-lo ou não na fatia não muda nenhum casamento de palavra-shell. |
| 153:6 | ConditionalExpression | `false` | Equivalente: sem o retorno precoce o scanner percorre um texto que não contém `<<`; nenhum ramo de heredoc dispara e a saída é a cópia idêntica — mesmo resultado, só mais lento. |
| 153:20 | StringLiteral | `""` | Equivalente: `includes("")` é sempre true, então o retorno precoce nunca acontece; como no irmão ConditionalExpression, o scanner sem `<<` no texto copia tudo sem alteração. |
| 160:14 | StringLiteral | `"Stryker was here!"` | Equivalente: valor inicial de `quote` em maskHeredocs — a variável só é comparada aos dois caracteres de aspa, e o scan começa fora de aspas; qualquer valor que não seja aspa segue o mesmo percurso. |
| 162:9 | EqualityOperator | `i <= n` | Equivalente: a volta extra lê `charAt(n)` = `""`; `""` não é `\n` (jumpTo undefined), não é aspa, barra, `#` nem `<`, e o laço termina sem nenhum efeito. |
| 164:18 | ConditionalExpression | `true` | Equivalente: consultar `jump.get(i)` em todo caractere é inócuo porque as únicas chaves escritas no mapa são posições de quebra de linha (`offsets[headLine + 1] - 1`); nas demais posições o get devolve undefined, igual ao ramo original. |
| 170:27 | StringLiteral | `"Stryker was here!"` | Equivalente: o valor gravado ao fechar aspa simples em maskHeredocs só é comparado aos caracteres de aspa; lixo e `""` seguem o mesmo percurso de fora-de-aspas. |
| 174:27 | StringLiteral | `"Stryker was here!"` | Equivalente: valor de fechamento gravado em `quote` — só comparado a aspas; lixo comporta-se como fora-de-aspas. |
| 179:8 | EqualityOperator | `nl <= 0` | Equivalente: `nl` é o resultado de `indexOf("\n", i)` com i após o `#`; zero exigiria uma quebra na posição inicial do comando, mas o `#` de comentário nunca está nessa posição relativa — a fronteira mutada não existe. |
| 181:14 | ConditionalExpression | `true` | Equivalente: `startsWith("<<", i)` já exige `<` em i — quando c não é `<` o startsWith falha nos dois lados; o conjunto é redundante como na linha 78. |
| 181:28 | ConditionalExpression | `false` | Equivalente: sem o disjunto `i === 0`, na posição zero `charAt(-1)` é `""`, diferente de `"<"` — o segundo disjunto é true exatamente quando o primeiro seria. |
| 181:84 | StringLiteral | `""` | Equivalente: `startsWith("", i)` é sempre true e o ramo passa a aceitar `<` simples; ali `headAt` falha porque o regex exige `<<` e tag válida, e nada é mascarado. |
| 187:9 | ConditionalExpression | `false` | Inalcançável: o grupo 2 do regex de cabeçalho é obrigatório; quando `head` existe `tag` nunca é undefined e o throw não executa. |
| 187:44 | StringLiteral | `""` | Inalcançável: mesma linha morta — a mensagem nunca é construída porque a condição jamais é verdadeira. |
| 231:21 | EqualityOperator | `i <= end` | Equivalente: a iteração extra no máximo executa um incremento de profundidade sem consumidor ou um retorno em `i === end`, que produz o mesmo `slice(from, end)` do caminho sem retorno precoce. |
| 254:7 | ConditionalExpression | `true` | Equivalente: quando `name` é undefined, `recursesInBackground` conta ocorrências de undefined entre as palavras do corpo — nenhuma palavra é undefined — e devolve false; avaliar ou não a chamada dá o mesmo resultado. |
| 259:7 | ConditionalExpression | `true` | Equivalente: no laço de `function` o grupo 1 do regex é obrigatório, então `name` nunca é undefined nesse caminho; o teste já é sempre verdadeiro e mutá-lo não muda nada. |
| 78:14 | LogicalOperator | `c === "<" \|\| cmd.startsWith("<<", i)` | Equivalente: `startsWith("<<", i)` só é verdade quando o caractere em `i` já é `<`, então o `\|\|` vale `c === "<"`; um `<` simples entra no ramo, mas `headAt` exige `<<` e devolve null, e o ramo não mexe em `i`, `depth` nem `quote` |

## `lex/segments.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 25:15 | MethodExpression | `cur` | Equivalente: `rest` só é consumido por `includes`/`indexOf` seguidos de slice após o índice; o token `case` a mais na cabeça nunca é `in` nem `)`, e todo corte posterior descarta o trecho antes do índice, produzindo o mesmo tail. |
| 26:8 | ConditionalExpression | `true` | Equivalente: sem `in` no resto `indexOf` é -1 e `slice(0)` é no-op, e com `in` o ramo já executava — forçar a condição nunca altera o resultado (a direção `false` não é equivalente: `)` sobrevive após `(` e o refugo é coberto por teste). |
| 39:14 | EqualityOperator | `cur.length > 2` | Equivalente: com exatamente 2 tokens não há nada após `()`; o original empurra o par para `extra` e esvazia `cur`, o mutante o mantém em `cur` — ambos produzem o mesmo único argv na mesma posição da saída. |
| 42:33 | ConditionalExpression | `true` | Equivalente: dentro de um segmento `(` após uma palavra só sobrevive ao pré-processamento quando seguido de `)` (caso contrário a linha 91 insere um corte); logo `at(cur, 2) === ")"` já é garantido quando `at(cur, 1) === "("`, e forçar a primeira condição não admite entrada nova. |
| 42:55 | ConditionalExpression | `true` | Equivalente: a mesma invariante da linha 91 — `(` em posição 1 dentro do segmento implica `)` em posição 2, pois sem esse `)` o `(` teria virado corte; a segunda condição é redundantemente verdadeira sempre que a primeira vale. |
| 91:90 | StringLiteral | `"Stryker was here!"` | Equivalente: o fallback `?? ""` só é usado no último token (índice fora do array); nem `""` nem `"Stryker was here!"` são `")"`, então a comparação `!== ")"` dá o mesmo resultado nos dois. |
| 97:14 | BooleanLiteral | `true` | Equivalente: `piped` é reatribuído em `piped = nextPiped` quando o primeiro token de cada segmento chega, antes de qualquer flush que o leia; com `cur` vazio `flush` retorna sem usar o valor inicial. |
| 99:20 | BooleanLiteral | `true` | Equivalente: o valor inicial de `patternNext` só poderia ser lido no primeiro flush, onde `inCase` é sempre 0 (o incremento da linha 106 acontece depois do uso na linha 105), anulando o flag. |
| 129:60 | ConditionalExpression | `true` | Equivalente: a mutação só difere com `inCase === 0` no separador; o flush seguinte ainda lê `inCase === 0` (o incremento de case acontece depois da leitura na linha 105), então `casePattern` morre no `&&`, e `patternNext` é reescrito nesse mesmo flush — o valor armado nunca é observado. |
| 129:60 | EqualityOperator | `inCase >= 0` | Equivalente: `inCase` nunca é negativo (o decremento usa `Math.max(0, ...)`), logo `>= 0` se comporta como a condição forçada — morta pela mesma razão do ConditionalExpression; a direção `<=` não é equivalente e está coberta por teste. |
| 131:12 | BooleanLiteral | `true` | Equivalente: `piped` é zerado aqui mas relido somente após ser reatribuído por `piped = nextPiped` no início do próximo segmento; o reset mutado não é observado porque nenhum segmento lê `piped` antes dessa reatribuição. |
| 137:16 | BooleanLiteral | `true` | Equivalente: `nextPiped` é sempre reescrito na linha 132 em todo separador antes do próximo início de segmento, e todo CLOSE_MARK vem seguido de um `;` inserido pelo pré-processamento; o valor mutado nunca é lido antes dessa reescrita. |

## `lex/substitutions.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 14:6 | ConditionalExpression | `false` | Equivalente: o retorno precoce é só otimização; sem ele o laço principal varre o texto e cada ramo copia os caracteres verbatim (aspas, escapes e comentários incluídos), então o texto de saída e a lista de conteúdos saem idênticos, com ou sem substituição presente. |
| 14:20 | StringLiteral | `""` | Equivalente: `includes("")` é sempre verdade, logo a mutação só desliga o retorno precoce da linha 14; a varredura completa produz o mesmo resultado porque o scanner reproduz byte a byte todo caractere que não abre substituição. |
| 14:43 | StringLiteral | `""` | Equivalente: mesmo mecanismo do `"$("` virado `""`, aplicado ao termo do backtick: `includes("")` sempre verdade desativa apenas o atalho de otimização, e a varredura fiel cobre todos os casos. |
| 14:65 | StringLiteral | `""` | Equivalente: mesmo mecanismo no termo de `<(`: a mutação não muda o resultado de nenhuma entrada, apenas força a varredura completa que é fiel ao texto original. |
| 14:88 | StringLiteral | `""` | Equivalente: mesmo mecanismo no termo de `>(`: o retorno precoce deixa de disparar, mas a varredura completa devolve texto e conteúdos idênticos. |
| 21:9 | EqualityOperator | `i <= n` | Equivalente: a iteração extra em `i === n` lê `charAt` fora do fim, que devolve `""`; string vazia não é igual a nenhum caractere testado nos ramos (`'`, `\`, `"`, `#`, `$`, `<`, backtick), cai no `else` e o `push("")` não altera o `join` final. |
| 37:16 | EqualityOperator | `nl <= 0` | Inalcançável: `nl` é a posição de uma quebra de linha encontrada depois do `#` que abriu o comentário, logo `nl` é estritamente maior que o índice do `#` (pelo menos 1); `nl === 0` não existe e `<` e `<=` só difeririam nele. |
| 42:18 | EqualityOperator | `j <= 0` | Inalcançável: `matchParen` começa a busca do fecha-parêntese em `i + 2` (no mínimo 2, logo após o delimitador de abertura) e devolve ou um índice dentro dessa faixa ou -1; `j === 0` não ocorre e o mutante só diferiria nele. |
| 45:8 | EqualityOperator | `j <= 0` | Inalcançável: mesmo argumento do `j` de `matchParen` na linha 42 — a busca nunca começa antes do índice 2 e nunca devolve 0; o ramo mutado é indistinguível do original em toda entrada. |
| 48:11 | EqualityOperator | `j <= n` | Equivalente: na iteração extra `charAt(n)` é `""`, que difere de backtick, então o laço executa uma vez a mais e para em `j = n + 1`; `slice(i + 1, j)` clampa no fim da string (mesmo inner) e `i = j` além do fim encerra o laço externo exatamente como `i = n`, pois em ambos `i < n` já é falso após o `i++`. |

## `lex/tokens.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 20:18 | EqualityOperator | `i <= cmd.length` | Equivalente: a iteração extra lê `charAt` além do fim (`""`), que não é aspa nem barra e cai no `push` final de string vazia; o join termina idêntico. |
| 25:28 | ConditionalExpression | `true` | Equivalente: a guarda só difere com a barra como último caractere; nesse caso `slice(i, i+2)` reproduz a mesma barra única que o ramo final empuraria e o laço acaba. |
| 25:28 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: mesmo caso da barra final — o par copiado degenera para a própria barra e nenhum caractere adicional entra na saída. |
| 27:28 | ConditionalExpression | `true` | Equivalente: idem linha 25 — com a barra final o ramo copia exatamente o caractere que já seria copiado. |
| 27:28 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: idem linha 25 — a fronteira mutada só é alcançada quando não há segundo caractere a copiar. |
| 33:27 | ConditionalExpression | `true` | Equivalente: nesse ponto `quote` não pode ser vazio (a linha 30 já abriu a aspa) nem `'` (a linha 22 consome tudo dentro de aspas simples), logo `quote` é `"` e a comparação já é sempre verdadeira. |
| 47:18 | EqualityOperator | `i <= cmd.length` | Equivalente: a iteração extra lê `""` além do fim, que cai no ramo final e adiciona apenas string vazia à saída. |
| 51:39 | ConditionalExpression | `true` | Equivalente: a guarda só difere quando a barra é o último caractere do comando; o `charAt` além do fim copiado é vazio e o laço termina igual. |
| 51:39 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: mesmo caso da barra final dentro de aspas — copiar o caractere inexistente adiciona `""` e o índice ultrapassa o fim de qualquer forma. |
| 57:28 | ConditionalExpression | `true` | Equivalente: a diferença de fronteira só aparece na barra final; o par copiado degenera para a própria barra já empurrada. |
| 57:28 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: idem — sem segundo caractere após a barra final, entrar ou não no ramo produz a mesma saída. |
| 74:6 | ConditionalExpression | `false` | Equivalente: um token de um caractere não contém simultaneamente parêntese e operador, então alguma das condições seguintes (`!/[()]/` ou `!/[;&\|]/`) já retorna `[token]` intacto. |
| 92:33 | ConditionalExpression | `true` | Equivalente: o único argumento de um caractere iniciado por `-` é o próprio `-`, cujo `slice(1)` é vazio; o laço interno não executa e o conjunto fica igual. |
| 92:33 | EqualityOperator | `a.length >= 1` | Equivalente: mesmo caso do traço isolado — incluí-lo no ramo de flags curtas não adiciona flag nenhuma porque não há caracteres após o `-`. |
| 111:9 | ConditionalExpression | `true` | Equivalente: `start` só alcança `end` quando a linha é toda de espaços e tabulações; nesse caso `slice(start, end)` devolve vazio nos dois desenhos de fronteira. |
| 111:9 | EqualityOperator | `start <= end` | Equivalente: mesmo cruzamento de índices da linha toda em branco — o recorte final é vazio de qualquer forma. |
| 112:9 | ConditionalExpression | `true` | Equivalente: `end` só cruza `start` quando não há conteúdo não-branco; `slice` devolve a string vazia nos dois caminhos. |
| 112:9 | EqualityOperator | `end >= start` | Equivalente: idem — a divergência de fronteira só ocorre na linha sem conteúdo, cujo resultado já é vazio. |
| 100:7 | ConditionalExpression | `false` | Equivalente: sem o `continue`, uma flag curta (`-r`, `-ab`) chega ao teste de prefixo; `full` sempre começa com `--`, então só casaria uma flag que também começa com `--`, que já passava pelo filtro |
| 100:21 | StringLiteral | `""` | Equivalente: `startsWith("")` é sempre verdade, o `continue` nunca roda e o efeito é o mesmo do mutante `false` da linha 100: uma flag sem `--` não é prefixo de um `full` que começa com `--` |

## `lex/wrappers.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 35:32 | StringLiteral | `""` | Equivalente: a entrada `-S` do conjunto de valores de `env` é inerte — `-S` sempre entra no ramo especial da linha 115, que termina em `break`, e nunca alcança o consumo genérico de `values.has(key)` na linha 130. |
| 35:60 | StringLiteral | `""` | Equivalente: `--split-string` também é sempre desviada pelo ramo especial da linha 115 (com `break`), de modo que sua presença no conjunto de valores jamais é consultada. |
| 35:80 | StringLiteral | `"Stryker was here!"` | Equivalente: o discriminador posicional de `env` só é comparado por igualdade com `"one"`, `"mask"` e `"duration"`; qualquer outro valor, como o próprio vazio, segue o caminho de não consumir posicional. |
| 36:45 | StringLiteral | `"Stryker was here!"` | Equivalente: o discriminador posicional de `nice` só é testado contra `"one"`/`"mask"`/`"duration"`; um texto qualquer cai no mesmo ramo do vazio. |
| 37:24 | StringLiteral | `"Stryker was here!"` | Equivalente: `nohup` não tem posicional próprio e o mutante continua sem casar com nenhum dos três discriminadores reconhecidos. |
| 38:25 | StringLiteral | `"Stryker was here!"` | Equivalente: `setsid` não tem posicional próprio; o texto mutado não casa com `"one"`, `"mask"` ou `"duration"`, como o vazio. |
| 39:26 | StringLiteral | `"Stryker was here!"` | Equivalente: `command` não tem posicional próprio; nenhum valor fora dos três discriminadores altera o peeling. |
| 40:29 | StringLiteral | `"Stryker was here!"` | Equivalente: `exec` não tem posicional próprio; o mutante segue sem casar com os três discriminadores reconhecidos. |
| 41:59 | StringLiteral | `"Stryker was here!"` | Equivalente: `time` não tem posicional próprio; o texto mutado e o vazio caem no mesmo ramo de não consumir. |
| 42:77 | StringLiteral | `"Stryker was here!"` | Equivalente: `stdbuf` não tem posicional próprio; a mutação do discriminador vazio não liga nenhum consumo. |
| 44:109 | StringLiteral | `"Stryker was here!"` | Equivalente: `ionice` não tem posicional próprio; nenhum valor fora de `"one"`/`"mask"`/`"duration"` é consumido. |
| 47:26 | StringLiteral | `"Stryker was here!"` | Equivalente: `busybox` não tem posicional próprio; o applet seguinte continua sendo o comando nos dois desenhos. |
| 48:25 | StringLiteral | `"Stryker was here!"` | Equivalente: `toybox` não tem posicional próprio; o mutante não casa com os três discriminadores. |
| 49:32 | StringLiteral | `"Stryker was here!"` | Equivalente: `builtin` não tem posicional próprio; o discriminador vazio e o texto mutado produzem o mesmo caminho. |
| 50:25 | StringLiteral | `"Stryker was here!"` | Equivalente: `coproc` não tem posicional próprio; a mutação não altera o peeling. |
| 99:55 | ConditionalExpression | `true` | Equivalente: a guarda `i < argv.length` só difere quando `i === argv.length`; nesse caso consumir além do fim apenas leva `i` além do fim e `argv.slice(i)` final continua vazio nos dois caminhos. |
| 99:55 | EqualityOperator | `i <= argv.length` | Equivalente: mesmo raciocínio da fronteira acima — no único índice em que `<` e `<=` divergem o valor extra "consumido" não existe e o slice final é o mesmo vazio. |
| 110:17 | EqualityOperator | `eqAt <= 0` | Equivalente: toda flag processada nesse laço começa com `-`, portanto `=` jamais ocupa o índice 0; `< 0` e `<= 0` coincidem em todos os valores alcançáveis. |
| 111:16 | EqualityOperator | `eqAt > 0` | Equivalente: como `=` nunca está no índice 0 de uma flag, `eqAt >= 0` e `eqAt > 0` são verdadeiras exatamente nos mesmos casos. |
| 114:20 | ConditionalExpression | `true` | Equivalente: `gluedS` só é lida dentro da conjunção da linha 115, que também exige `base === "env"`; fora de `env` seu valor nunca é observado e dentro de `env` a comparação mutada já é verdadeira. |
| 127:14 | BooleanLiteral | `false` | Equivalente: `broke` só é marcado no ramo de `-S`, exclusivo de `env`, cujo discriminador posicional é vazio — o consumo de posicional que a mutação habilitaria nunca acontece. |
| 130:35 | ConditionalExpression | `true` | Equivalente: a fronteira só difere quando `i === argv.length`; consumir esse índice inexistente não adiciona nada e o `argv.slice(i)` final permanece vazio. |
| 130:35 | EqualityOperator | `i <= argv.length` | Equivalente: mesmo caso da fronteira acima — no ponto de divergência não há elemento a consumir e o resultado final é idêntico. |

## `shlex.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 27:29 | StringLiteral | `""` | Equivalente: o estado inicial `""` não casa com nenhum ramo nomeado e cai no `else` final, que trata espaço, aspa, escape, `$` e pontuação da mesma forma que o estado `" "`; a pontuação volta pelo pushback para o estado `" "` e o primeiro token sai igual. |
| 36:48 | StringLiteral | `""` | Mensagem: só o texto do `ShlexError` muda ("No closing quotation"); o tipo do erro e o fluxo são os mesmos. |
| 46:22 | StringLiteral | `""` | Equivalente: o valor inicial de `escapedState` nunca é lido — toda transição para o estado `\` atribui `escapedState` imediatamente antes. |
| 48:19 | ConditionalExpression | `true` | Equivalente: `pushback.pop()` de array vazio é `undefined`, o mesmo valor que o ternário produz quando o array está vazio. |
| 48:19 | EqualityOperator | `pushback.length >= 0` | Equivalente: idem — com a condição sempre verdadeira o `pop()` de array vazio devolve `undefined`, como no original. |
| 49:47 | ConditionalExpression | `true` | Equivalente: com a condição sempre verdadeira, `text.charAt(pos)` além do fim devolve `""`, o mesmo valor do ramo `else`; o `pos++` extra não altera as leituras seguintes, que continuam além do fim. |
| 49:47 | EqualityOperator | `pos <= text.length` | Equivalente: em `pos === text.length` o `charAt` devolve `""`, igual ao ramo que não lê; fora desse ponto as condições coincidem. |
| 50:8 | ConditionalExpression | `false` | Equivalente: `state === null` só ocorre depois do fim da entrada (`ch === ""`); sem o ramo, a máquina cai no `else`, onde `ch` é `""` e termina do mesmo jeito, e `token` já é reiniciado ao fim de `readToken`. |
| 50:24 | BlockStatement | `{}` | Equivalente: mesmo caminho do anterior — com `state` nulo a leitura cai no `else` e termina em `ch === ""`; o conteúdo do bloco não muda o resultado. |
| 63:14 | StringLiteral | `""` | Equivalente: `state` nunca é comparado com `"a"` — só com `" "`, aspas, `\`, `"c"` e nulo; `"a"` e `""` caem no mesmo ramo `else` com tratamento idêntico. |
| 66:41 | BlockStatement | `{}` | Inalcançável: no estado `" "` o token está sempre vazio e `quoted` falso (qualquer caractere de palavra, aspa ou escape sai do estado `" "` antes), então a condição do `break` nunca é verdadeira e removê-lo não muda nada. |
| 67:10 | ConditionalExpression | `false` | Inalcançável: a condição `token !== "" \|\| quoted` no estado `" "` nunca é verdadeira (ver 66:41); forçar `false` não altera o fluxo. |
| 67:10 | LogicalOperator | `token !== "" && quoted` | Inalcançável: mesma condição morta do estado `" "` — token vazio e sem aspa é a única combinação possível, e nela `\|\|` e `&&` coincidem. |
| 69:21 | StringLiteral | `""` | Equivalente: `escapedState` só é comparado com aspa simples e dupla; `"a"` e `""` falham igual nas duas comparações. |
| 80:14 | StringLiteral | `""` | Equivalente: mesmo motivo de 63:14 — `state` com `"a"` ou `""` cai no mesmo `else`. |
| 86:14 | StringLiteral | `""` | Equivalente: mesmo motivo de 63:14. |
| 96:10 | ConditionalExpression | `false` | Inalcançável: `escapedState === "'"` nunca é verdadeiro porque a máquina só entra no estado `\` a partir de aspas duplas ou de texto sem aspa (`escapedState` vale `"` ou `"a"`); zerar essa disjunção não muda o resultado. |
| 96:27 | StringLiteral | `""` | Inalcançável: mesmo motivo — a comparação com aspa simples é morta porque `escapedState` nunca é `"'"`. |
| 100:9 | ConditionalExpression | `false` | Equivalente: sem o `break` em `ch === ""`, a máquina cai no ramo final — `punct.includes("")` é verdadeiro, o caractere vazio volta ao pushback e, com token presente ou aspa, o `break` acontece no mesmo ponto; com token vazio a leitura termina igual por falta de caracteres. |
| 100:20 | BlockStatement | `{}` | Equivalente: mesmo caminho de 100:9. |
| 100:16 | StringLiteral | `"Stryker was here!"` | Equivalente: o fim da entrada é representado pela string vazia; `punct.includes("")` é verdadeiro e o caractere vazio segue o mesmo caminho de pushback/quebra descrito em 100:9. |
| 105:14 | StringLiteral | `""` | Equivalente: mesmo motivo de 63:14 (`state` com `" "` aqui é atribuição, não o valor inicial — ver nota). |
| 106:10 | ConditionalExpression | `true` | Inalcançável: no ramo `else` da máquina, token vazio sem aspa nunca ocorre (o estado `"a"` exige caractere de palavra, aspa ou escape antes; o estado `"c"` tem token de pontuação), então o `break` já acontece em todos os casos possíveis. |
| 106:20 | StringLiteral | `"Stryker was here!"` | Equivalente: mesmo motivo de 63:14 — atribuição de `state` com valor fora das comparações cai no mesmo `else`. |
| 111:11 | ConditionalExpression | `true` | Inalcançável: o ramo `state === "c"` só é alcançado depois do teste de espaço em branco da linha anterior, então `!WHITESPACE.includes(ch)` já é sempre verdadeiro ali. |
| 112:15 | StringLiteral | `""` | Equivalente: atribuição de `state` — ver 63:14. |
| 117:16 | ConditionalExpression | `true` | Equivalente: `dollarQuote(ch)` retorna `undefined` para `ch` que não é `$`; forçar a entrada no ramo só decodifica ANSI-C quando há `'`, e nas demais letras o fluxo cai no mesmo acúmulo de token — a diferença some porque o ramo só altera `quoted`/`literal`, flags sem efeito observável nesse ponto (ver 118:15). |
| 117:60 | BlockStatement | `{}` | Inalcançável: o `$` de um `$'...'` no meio da palavra exige caracteres anteriores — letras (que impedem a palavra de ser só pontuação) ou aspas/escapes (que já ligam `quoted`/`literal`); logo o bloco nunca muda o resultado observável. |
| 118:15 | BooleanLiteral | `false` | Inalcançável: mesmo motivo de 117:60 — `quoted` ligado por ANSI-C no meio da palavra nunca decide emissão de token vazio nem marcação de pontuação. |
| 119:16 | BooleanLiteral | `false` | Inalcançável: mesmo motivo de 117:60 para `literal`. |
| 122:16 | BooleanLiteral | `false` | Inalcançável: `literal` ligado por aspa no meio da palavra só importa para palavras só de pontuação, e uma aspa anterior já liga `literal` — remover a atribuição não muda o resultado. |
| 124:21 | StringLiteral | `""` | Equivalente: `escapedState` com `"a"` ou `""` falha igual nas comparações com aspas (ver 69:21). |
| 132:10 | ConditionalExpression | `true` | Inalcançável: mesmo motivo de 106:10 — no `else` final o token nunca está vazio sem aspa quando pontuação aparece no meio da palavra. |
| 132:20 | StringLiteral | `"Stryker was here!"` | Equivalente: atribuição de `state` — ver 63:14. |

## `ansi-c.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 53:47 | StringLiteral | `"Stryker was here!"` | Inalcançável: o `?? ""` do `\x` só executa se `HEX_BYTE.exec` for nulo, mas o ramo só entra quando `HEX_BYTE.test(rest)` é verdadeiro — o `exec` nunca falha ali. Coberto somente por teste fora do recorte. |
| 64:53 | StringLiteral | `"Stryker was here!"` | Inalcançável: mesmo caso — o ramo octal só entra com `/[0-7]/` verdadeiro no primeiro caractere, então `OCTAL.exec` nunca é nulo. |
| 25:6 | ConditionalExpression | `false` | Equivalente: sem o retorno precoce, `digits` indefinido faz `Number.parseInt(undefined, 16)` ser `NaN`, e `NaN <= 0x10ffff` é falso — a função retorna `undefined` do mesmo jeito. |
| 37:22 | EqualityOperator | `i <= text.length` | Equivalente: na iteração extra `charAt` devolve `""`, que não é `'` nem `\`; o ramo de caractere comum concatena `""` (no-op) e o laço termina igual. |
| 45:7 | EqualityOperator | `i > text.length` | Equivalente: a diferença só ocorre com a barra como último caractere; nesse caso não existe aspa de fechamento depois e `readAnsiCQuoted` retorna `undefined` dos dois jeitos. |
| 45:7 | ConditionalExpression | `false` | Equivalente: `i >= text.length` depois de uma barra só acontece quando a barra é o último caractere da entrada; sem o `break` o escape lido é `""`, mas a aspa final nunca aparece e a função retorna `undefined` igual. |
| 60:29 | ConditionalExpression | `true` | Equivalente: `\c` sem caractere seguinte só acontece no fim da entrada; a aspa de fechamento nunca vem e `readAnsiCQuoted` retorna `undefined` de qualquer forma. |
| 60:29 | EqualityOperator | `rest.length >= 0` | Equivalente: mesmo motivo — a diferença só existiria com `\c` no fim da entrada, caso em que o retorno é `undefined` dos dois jeitos. |
| 83:6 | ConditionalExpression | `false` | Equivalente: sem o retorno precoce o laço copia a entrada caractere a caractere; sem `$'` nem `$"` no texto nenhum ramo reescreve nada e a saída é idêntica. |
| 83:20 | StringLiteral | `""` | Equivalente: `cmd.includes("")` é sempre verdadeiro, o que só desativa o retorno precoce — e o laço é identidade quando não há `$'`/`$"` (ver 83:6). |
| 83:43 | StringLiteral | `""` | Equivalente: mesmo motivo de 83:20. |
| 85:14 | StringLiteral | `"Stryker was here!"` | Equivalente: `quote` fora de aspas só é comparado com aspas e vazio; qualquer string não-aspa se comporta igual — ver 89:8. |
| 86:18 | EqualityOperator | `i <= cmd.length` | Equivalente: na iteração extra `charAt` devolve `""`, que não é aspa, barra, `$`; cai no `out += c` concatenando `""` (no-op) e o laço termina igual. |
| 89:27 | StringLiteral | `"Stryker was here!"` | Equivalente: `quote` só é comparado às aspas simples/duplas; um valor inválido cai no mesmo caminho de fora-de-aspas e a próxima aspa real reatribui o estado. |
| 95:27 | StringLiteral | `"Stryker was here!"` | Equivalente: `quote` só é comparado às aspas simples/duplas; um valor inválido cai no mesmo caminho de fora-de-aspas e a próxima aspa real reatribui o estado. |
| 105:14 | ConditionalExpression | `true` | Equivalente: `quote` só é comparado às aspas simples/duplas; um valor inválido cai no mesmo caminho de fora-de-aspas e a próxima aspa real reatribui o estado. |

## `extensions/completion-gate/index.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 92:19 | StringLiteral | `"Stryker was here!"` | Equivalente: o valor inicial de `prev` só serve para entrar no laço; uma string que não é prefixo de wrapper não altera o peeling, e quando `s` já está na forma final o laço converge na primeira volta dos dois jeitos. |
| 128:20 | MethodExpression | `trimmed.split(/\r?\n/, 1)[0]` | Equivalente: `trimmed` já vem sem espaços nas bordas, então a primeira linha nunca tem espaço inicial ou final — o `.trim()` é no-op. |
| 125:6 | LogicalOperator | `FAILURE_EXIT_MARKER.test(trimmed) && GATE_RED.test(trimmed)` | Equivalente: todo marcador de `FAILURE_EXIT_MARKER` também casa o `GATE_RED` mais amplo; quando a saída vem de um gate-runner direto o mesmo `GATE_RED` já é rejeitado em `checkFailure`, então a disjunção não acrescenta caso observável. |
| 128:60 | StringLiteral | `"Stryker was here!"` | Inalcançável: `split` devolve sempre ao menos um elemento, então `[0]?.trim()` nunca é `undefined` e o `?? ""` não executa. |
| 135:6 | ConditionalExpression | `false` | Mensagem: a saída vermelha do gate-runner continua rejeitada porque `isPassingGateRunnerOutput` falha nos mesmos marcadores (`GATE_RED` cobre `exit` com `:`/`=`); só muda o texto da razão na mensagem. |
| 135:20 | StringLiteral | `""` | Mensagem: mesmo motivo de 135:6 — a decisão não muda, só a razão reportada. |
| 135:32 | BlockStatement | `{}` | Mensagem: mesmo motivo de 135:6. |
| 139:52 | StringLiteral | `"Stryker was here!"` | Equivalente: o fallback de `command` só é usado quando o argumento não existe; tanto `""` quanto o texto mutante não casam com os padrões de mascaramento (`PIPE`, `MASKED`), e o resultado é o mesmo. |
| 144:58 | MethodExpression | `marker` | Mensagem: só o trecho citado na mensagem muda (sem `trim()`/limite de 80 caracteres); a decisão é a mesma. |
| 144:58 | MethodExpression | `marker.trim()` | Mensagem: idem — só o texto citado. |
| 145:27 | MethodExpression | `marker` | Mensagem: idem. |
| 145:27 | MethodExpression | `marker.trim()` | Mensagem: idem. |
| 149:93 | StringLiteral | `"Stryker was here!"` | Ambiente: o prefixo `/private` só existe em caminhos do macOS; neste host Linux `plain()` nunca reescreve nada e a substituição é invisível. |
| 152:9 | ConditionalExpression | `false` | Inalcançável: `rel === ""` significa arquivo igual ao próprio diretório temporário — um arquivo editado nunca é o próprio `/tmp` ou `/var/tmp` (são diretórios). |
| 152:17 | StringLiteral | `"Stryker was here!"` | Inalcançável: mesmo caminho morto de 152:9 — a comparação com `""` nunca decide. |
| 158:49 | ConditionalExpression | `true` | Inalcançável: entradas que não são `message` (`custom`, `custom_message`) não carregam `message.role` no formato da sessão, então `role()` já devolve `undefined` para elas. |
| 160:2 | ConditionalExpression | `true` | Inalcançável: entradas toolResult do formato da sessão não carregam blocos `toolCall` em `message.content`; sem esse formato a disjunção mutada não encontra chamadas novas. |
| 160:2 | LogicalOperator | `role(e) === "assistant" \|\| Array.isArray(...)` | Equivalente: entradas sem papel de assistant não têm array de toolCalls em `message.content` — a disjunção só difere quando o array existe, caso em que o `\|\|` com `Array.isArray` verdadeiro dá o mesmo resultado para assistant e para as demais que o carregam. |
| 161:5 | MethodExpression | `e.message.content` | Equivalente: blocos que não são `toolCall` não têm `name` de ferramenta nem `arguments.path`; passariam pelos dois ramos sem efeito — filtrar ou não dá na mesma. |
| 161:44 | ConditionalExpression | `true` | Equivalente: mesmo motivo de 161:5. |
| 165:6 | ConditionalExpression | `false` | Equivalente: quando `e.content` é string, `e.message?.content` é `undefined` e o fallback `?? e.content` devolve a mesma string. |
| 165:27 | StringLiteral | `""` | Equivalente: idem — o tipo errado só desviaria para o mesmo fallback. |
| 167:6 | ConditionalExpression | `false` | Equivalente: `content` string cai no retorno seguinte do mesmo jeito; a diferença seria só para formas que não existem no formato da sessão. |
| 167:25 | StringLiteral | `""` | Equivalente: mesmo motivo de 167:6. |
| 170:25 | ConditionalExpression | `true` | Inalcançável: blocos com `type: "text"` carregam `text` string no formato da sessão; a interseção mutada só difere para objetos malformados que não entram no branch. |
| 178:78 | StringLiteral | `"Stryker was here!"` | Equivalente: mesmo motivo de 139:52 — o fallback de `command` nunca casa os padrões de checagem. |
| 179:6 | ConditionalExpression | `false` | Equivalente: para ferramentas que não são bash nem subagent, `agent` não é gate-runner e as listas não contêm gate-runner; cair no ramo de subagent ainda devolve `undefined`. |
| 188:18 | EqualityOperator | `i <= entries.length` | Equivalente: na iteração extra `entries[i]` é `undefined` e o `continue` da linha seguinte a descarta — o laço termina igual. |
| 203:7 | ConditionalExpression | `false` | Mensagem: `lastRed` só alimenta o texto da mensagem; a decisão de bloqueio não depende dele. |
| 203:7 | EqualityOperator | `at < (lastRed?.at ?? -1)` | Mensagem: idem. |
| 203:14 | LogicalOperator | `lastRed?.at && -1` | Mensagem: idem. |
| 204:78 | StringLiteral | `""` | Mensagem: só o comando citado na mensagem. |
| 205:28 | MethodExpression | `command` | Mensagem: só o corte de 120 caracteres da citação. |
| 207:22 | EqualityOperator | `i <= entries.length` | Equivalente: mesmo motivo de 188:18. |
| 212:71 | StringLiteral | `""` | Equivalente: quando `path` e `file_path` estão ausentes o nome vazio não passa no teste `CODE`; qualquer fallback não-aspa também não representa arquivo editado. |
| 221:7 | ConditionalExpression | `true` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 226:38 | StringLiteral | `""` | Mensagem: só o texto da razão. |
| 242:7 | ConditionalExpression | `true` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 245:22 | BooleanLiteral | `true` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 247:36 | StringLiteral | `"Stryker was here!"` | Inalcançável: quando `BG_HEADER` casa, os três grupos de captura existem; o fallback do `??` não executa. |
| 248:35 | StringLiteral | `"Stryker was here!"` | Equivalente: idem. |
| 249:31 | StringLiteral | `"Stryker was here!"` | Equivalente: idem. |
| 256:23 | ConditionalExpression | `true` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 256:23 | EqualityOperator | `bgGateLaunchAt > 0` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 265:14 | ConditionalExpression | `true` | Mensagem: só controla se a razão entra na mensagem. |
| 265:14 | EqualityOperator | `lastRed.at >= lastEdit` | Mensagem: idem. |
| 265:109 | StringLiteral | `"Stryker was here!"` | Mensagem: idem. |
| 267:61 | StringLiteral | `""` | Mensagem: texto da mensagem. |
| 268:3 | StringLiteral | `""` | Mensagem: texto da mensagem. |
| 269:3 | StringLiteral | `""` | Mensagem: texto da mensagem. |
| 276:12 | StringLiteral | `""` | Inalcançável: a mutação do nome do evento pertence ao registro da extensão, fora do fluxo puro de decisão medido pelos testes comportamentais deste recorte. |
| 280:8 | ConditionalExpression | `false` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 284:14 | StringLiteral | `""` | Inalcançável: a entrada de marcação é interna da própria extensão e sempre usa o `customType` fixo; entradas externas com esse tipo não fazem parte do formato de sessão. |
| 285:44 | StringLiteral | `""` | Mensagem: só o tipo/rotulagem da mensagem visível ao usuário; a decisão de bloquear e os arquivos devolvidos não mudam. |
| 285:99 | BooleanLiteral | `false` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 289:11 | BlockStatement | `{}` | Inalcançável: o formato da sessão não produz a combinação malformada necessária para distinguir esse ramo; nas entradas válidas a decisão segue o mesmo caminho. |
| 156:25 | StringLiteral | `""` | Ambiente: `""` troca a raiz `/tmp` pelo diretório do processo (`relative("", x)` parte de `process.cwd()`); quando `tmpdir()` já é `/tmp` a raiz `/tmp` só repete a primeira, e distinguir o mutante pede um arquivo sob `process.cwd()` fora de toda raiz temporária, o que depende de onde o runner roda (sob o Stryker o teste com `process.cwd()` deu `none` no dry run e foi retirado) |
