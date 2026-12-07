Mutantes `StringLiteral` de texto de mensagem têm linha própria abaixo (motivo `Mensagem:`): os testes verificam decisão e ids de regra, não a redação das mensagens.

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 22:10 | BlockStatement | `{}` | Equivalente: o `catch` passa a retornar `undefined`, falso como `false`, e `isFile` só é usada em teste de verdade. |
| 30:10 | BlockStatement | `{}` | Equivalente: o `catch` passa a retornar `undefined`, falso como `false`, e `isDir` só é usada em teste de verdade. |
| 44:18 | StringLiteral | `"Stryker was here!"` | Inalcançável: `text.split(...)` sempre retorna ao menos um elemento, então o default de `first` nunca é usado. |
| 46:12 | BlockStatement | `{}` | Equivalente na decisão: remover o corpo do `finally` não muda o conteúdo lido nem o retorno para nenhuma entrada; a única diferença é a liberação do descritor, fora do comportamento decisório do guard. |
| 52:6 | ConditionalExpression | `false` | Equivalente: quando `gitDir` não é diretório não existe `HEAD` legível dentro dele — `firstLine` lança e o `catch` retorna `undefined`, mesmo resultado do retorno antecipado. |
| 56:10 | BlockStatement | `{}` | Equivalente: com o `catch` vazio a função cai no fim e retorna `undefined`, exatamente o retorno removido. |
| 63:6 | ConditionalExpression | `false` | Equivalente: `join(base, expanded)` já descarta `base` e devolve `expanded` quando ele é absoluto (`py-path` imita `os.path.join`), e o `abspath` seguinte normaliza igual. |
| 64:48 | StringLiteral | `"Stryker was here!"` | Ambiente: com `base` vazio o retorno mutado é um caminho relativo que só produz diferença se existir um diretório `Stryker was here!` com `HEAD` válido sob o `process.cwd()` dos testes — exige controlar o hospedeiro. |
| 68:6 | ConditionalExpression | `false` | Equivalente: para `dir` vazio `resolveFrom(base, "")` normaliza de volta para a própria `base` (`join` + `abspath`), e com `base` vazio ambos produzem `""`. |
| 70:38 | StringLiteral | `"Stryker was here!"` | Ambiente: o cwd mutado é um caminho relativo inexistente; distinguir exige que `Stryker was here!` exista como diretório sob o `process.cwd()` dos testes com conteúdo git válido — controle do hospedeiro. |
| 75:31 | StringLiteral | `"Stryker was here!"` | Ambiente: a subida de diretório a partir do caminho relativo mutado só difere se `Stryker was here!` existir sob o `process.cwd()` dos testes — controle do hospedeiro. |
| 131:35 | ConditionalExpression | `true` | Equivalente: o único caso novo é `-` sozinho; o laço interno começa no índice 1 e termina sem iterar. |
| 131:35 | EqualityOperator | `a.length >= 1` | Equivalente: incluir tamanho 1 (`-`) não muda nada porque o laço interno não itera nessa entrada. |
| 132:20 | EqualityOperator | `k <= a.length` | Equivalente: a iteração extra lê `charAt(length)`, string vazia, que não é `n` nem opção com valor. |
| 145:14 | MethodExpression | `rest` | Equivalente: flags incluídas em `pos` nunca viram `main`, `master` ou `:main` depois de `stripRef`/`lstripPlus`, então não alteram a decisão. |
| 145:34 | MethodExpression | `a.endsWith("-")` | Equivalente: os únicos positivos que mudariam a decisão (`main`, `master`, `:main`) não terminam com `-`; flags passam a integrar `pos` mas continuam inertes (ver 145:14). |
| 175:85 | StringLiteral | `"Stryker was here!"` | Inalcançável: `split(":")` sempre retorna ao menos um elemento, então `.at(-1)` nunca é `undefined` e o fallback do `??` não executa. |
| 176:27 | StringLiteral | `"Stryker was here!"` | Equivalente: o texto mutado não é branch protegida nem contém `*`, e o fail-closed de branch desconhecida usa `head === undefined` separadamente. |
| 179:47 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 180:29 | ConditionalExpression | `false` | Equivalente: a igualdade exata com `--mirror` é redundante porque a segunda condição já aceita o próprio `--mirror` como prefixo (tamanho 8 >= 5). |
| 180:35 | StringLiteral | `""` | Equivalente: a igualdade exata é redundante; o teste de prefixo ao lado já cobre `--mirror` completo. |
| 181:20 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 184:20 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 187:20 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 188:44 | MethodExpression | `refspecs.every(...)` | Equivalente: qualquer refspec `HEAD`/`@` que torne `implicit` verdadeiro também coloca `HEAD`/`@` em `targets`, ativando `targetsHead`, que compensa nas duas únicas linhas que usam `implicit`. |
| 188:65 | ConditionalExpression | `false` | Equivalente: um refspec `HEAD` coloca `HEAD` em `targets` (`targetsHead`), e `targetsHead` cobre o uso de `implicit` nas linhas 190/193 com a mesma decisão final. |
| 188:65 | LogicalOperator | `lstripPlus(a) === "HEAD" && lstripPlus(a) === "@"` | Equivalente: a disjunção `HEAD`/`@` em `implicit` é redundante com `targetsHead` para os mesmos refspecs. |
| 188:83 | StringLiteral | `""` | Equivalente: `HEAD` em `implicit` é redundante porque o mesmo refspec já faz `targets.has("HEAD")` ser verdadeiro. |
| 188:93 | ConditionalExpression | `false` | Equivalente: um refspec `@` coloca `@` em `targets` (`targetsHead`), que cobre o uso de `implicit` com a mesma decisão final. |
| 188:111 | StringLiteral | `""` | Equivalente: `@` em `implicit` é redundante porque o mesmo refspec já faz `targets.has("@")` ser verdadeiro. |
| 189:52 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 191:20 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 194:20 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 196:18 | StringLiteral | `` ` `` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 196:37 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 196:50 | StringLiteral | `"Stryker was here!"` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 201:43 | StringLiteral | `"Stryker was here!"` | Ambiente: o cwd mutado é um caminho relativo inexistente; distinguir exige que `Stryker was here!` exista sob o `process.cwd()` dos testes com conteúdo git válido — controle do hospedeiro. |
| 219:23 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 223:64 | StringLiteral | `"Stryker was here!"` | Equivalente: o fallback de `-C` sem valor só ocorre quando não há subcomando depois; nesse caso `checkGit` retorna antes de usar `cwd`. |
| 224:36 | ConditionalExpression | `true` | Equivalente: o único argumento de tamanho 2 que começa com `-C` é o próprio `-C`, capturado pelo ramo anterior e inalcançável aqui. |
| 224:36 | EqualityOperator | `a.length >= 2` | Equivalente: a fronteira extra é `-C` exato, já capturado pelo ramo anterior. |
| 229:53 | StringLiteral | `"Stryker was here!"` | Equivalente: o fallback de `--git-dir` sem valor só ocorre quando não há subcomando depois; nesse caso a decisão retorna antes da resolução. |
| 246:33 | StringLiteral | `` ` `` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão, não a redação. |
| 253:76 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.reset-hard` coberto em teste próprio. |
| 255:29 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.clean-force` coberto em teste próprio. |
| 257:69 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.branch-force-delete` coberto em teste próprio. |
| 259:29 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.checkout-discard` coberto em teste próprio. |
| 267:19 | StringLiteral | `` ` `` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.stash-drop` coberto em teste próprio. |
| 269:19 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.restore` coberto em teste próprio. |
| 271:19 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.switch-discard` coberto em teste próprio. |
| 273:19 | StringLiteral | `""` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.worktree-remove-force` coberto em teste próprio. |
| 275:19 | StringLiteral | `` ` `` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `git.reflog-delete` coberto em teste próprio. |
| 292:41 | ConditionalExpression | `false` | Equivalente: quando `:` é o último caractere o caminho depois dele é vazio e `checkRead("")` retorna sem achado, como o `continue`. |
| 295:24 | StringLiteral | `` ` `` | Mensagem: só o texto da mensagem muda; os testes verificam a decisão e o id `secret.git-blob`, não a redação. |
