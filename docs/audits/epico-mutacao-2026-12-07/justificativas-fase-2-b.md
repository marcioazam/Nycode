# Justificativas da fase 2, grupo b (`guard/modes/`, `decide`, `audit`, `fail-open`)

Mutantes vivos dos operadores do escopo na medição integrada `p2-int-b` (`decide.ts`: `p2-int3-b-decide`, depois da decisão sobre `> $OUT`), um arquivo por seção.

## `modes/classify.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 51:3 | StringLiteral | `""` | Equivalente: as opções de sort com prefixo têm a raiz exata em BANNED_ARGS; como sort está em GNU_LONG, a abreviação captura todas as formas com `=` — confirmado por sonda (`sort --output=x` continua rejeitado sem a chave) |
| 52:3 | StringLiteral | `""` | Equivalente: idem para wc — `--files0-from` está em BANNED_ARGS e wc em GNU_LONG |
| 53:3 | StringLiteral | `""` | Equivalente: idem para du |
| 54:3 | StringLiteral | `""` | Equivalente: idem para file |
| 113:82 | BooleanLiteral | `false` | Inalcançável: dentro do escopo um alvo crítico é sempre diretório existente ou inexistente (raiz, ancestral ou home); filePairOk rejeita fonte que não é arquivo regular e destino que é diretório, logo o caso crítico nunca altera o resultado final |
| 114:88 | BooleanLiteral | `true` | Inalcançável: idem para cp — o operando crítico cai sempre numa rejeição posterior de filePairOk nos dois cotejos |
| 126:10 | ConditionalExpression | `true` | Equivalente: com tokens vazios nenhum segmento se forma e splitSegments retorna undefined ou a lista vazia, ambos rejeitados em analyze antes de qualquer uso — a convergência é no undefined final |
| 126:10 | EqualityOperator | `out.length >= 0` | Equivalente: com tokens vazios nenhum segmento se forma e splitSegments retorna undefined ou a lista vazia, ambos rejeitados em analyze antes de qualquer uso — a convergência é no undefined final |
| 127:18 | BlockStatement | `{}` | Equivalente: o bloco vazio cai no fim da função com o mesmo undefined; shlexSplit só lança ShlexError, então nenhum erro escapa da convergência |
| 128:7 | ConditionalExpression | `true` | Equivalente: idem — tratar qualquer erro como ShlexError não muda o fluxo porque shlexSplit não lança outro tipo |
| 138:8 | ConditionalExpression | `false` | Equivalente: um segmento vazio desalinha a contagem de flags em pipedFlags (confirmado por mutação aplicada à mão: o retorno vira undefined antes de o segmento ser usado), o mesmo resultado final |
| 146:9 | ConditionalExpression | `true` | Inalcançável: com tokens não vazios ao menos um segmento sempre se forma (separador inicial retorna undefined antes), logo a lista nunca está vazia nesse ponto |
| 146:9 | EqualityOperator | `segs.length >= 0` | Inalcançável: com tokens não vazios ao menos um segmento sempre se forma (separador inicial retorna undefined antes), logo a lista nunca está vazia nesse ponto |
| 151:6 | ConditionalExpression | `false` | Equivalente: sem o ramo de `--` o argumento cai no ramo de traço simples, cujo laço de caudas percorre todas as posições e alcança o mesmo valor negado — confirmado por sonda com `--out=.ssh/id` em lista exata |
| 151:6 | MethodExpression | `arg.endsWith("--")` | Equivalente: sem o ramo de `--` o argumento cai no ramo de traço simples, cujo laço de caudas percorre todas as posições e alcança o mesmo valor negado — confirmado por sonda com `--out=.ssh/id` em lista exata |
| 154:36 | EqualityOperator | `arg.length >= 2` | Equivalente: para argumentos de tamanho 2 o laço de caudas começa além do fim e não executa — incluí-los não muda nada |
| 154:36 | ConditionalExpression | `true` | Equivalente: para argumentos de tamanho 2 o laço de caudas começa além do fim e não executa — incluí-los não muda nada |
| 155:19 | EqualityOperator | `i <= arg.length` | Equivalente: a iteração extra no limite produz cauda vazia, que é falsy e pulada no mesmo `if` — o laço termina no mesmo resultado |
| 157:8 | ConditionalExpression | `true` | Equivalente: caudas vazias são falsy e caudas com traço entram na recursão e voltam falsas pelo mesmo caminho de flags; a cauda não-traço que alcança o segredo é verificada nos dois cotejos |
| 157:8 | LogicalOperator | `tail \|\| !tail.startsWith("-")` | Equivalente: a cauda vazia é falsy e uma cauda com traço entra em `readBlocked`, que devolve falso para flag curta ou só bloqueia `--x=<segredo>`, valor que o cotejo final de `=` do próprio argumento já bloqueia |
| 157:17 | MethodExpression | `tail.endsWith("-")` | Equivalente: idem — `endsWith` nunca é verdade para as caudas relevantes e a convergência se mantém |
| 159:10 | ConditionalExpression | `false` | Equivalente: o laço de caudas já verifica o valor depois do `=` (toda posição é tentada e o valor não começa com traço), então a verificação explícita é redundante — confirmado por sonda com `-w=.ssh/id` |
| 159:65 | StringLiteral | `""` | Equivalente: idem — sem localizar o `=` o fatiamento cobre o mesmo sufixo que as caudas já verificaram |
| 160:13 | ConditionalExpression | `false` | Equivalente: sem o ramo de traço simples o argumento cai no valor literal, resolvido e verificado da mesma forma; as caudas internas já cobriram as formas com segredo |
| 160:13 | MethodExpression | `arg.endsWith("-")` | Equivalente: sem o ramo de traço simples o argumento cai no valor literal, resolvido e verificado da mesma forma; as caudas internas já cobriram as formas com segredo |
| 160:34 | BlockStatement | `{}` | Equivalente: idem — o bloco vazio converge no mesmo caminho de valor literal |
| 164:6 | ConditionalExpression | `false` | Equivalente: com val vazio resolve retorna undefined (caminho inexistente fora de qualquer raiz) e o resultado é false nos dois cotejos |
| 166:6 | ConditionalExpression | `true` | Equivalente: tratar todo valor como glob só adiciona expansões que não casam arquivo algum (padrão literal sem curingas), convergindo no candidato direto já verificado |
| 184:88 | StringLiteral | `""` | Equivalente: a chave da abreviação sempre começa com `--` (derivada de argumento `--`) e as entradas curtas de BANNED_ARGS não, logo o filtro `b.startsWith("--")` nunca exclui um acerto real |
| 186:27 | ConditionalExpression | `true` | Equivalente: argumentos de tamanho 2 ou menos não têm cauda de bundle e caem no mesmo false final |
| 186:27 | EqualityOperator | `a.length >= 2` | Equivalente: argumentos de tamanho 2 ou menos não têm cauda de bundle e caem no mesmo false final |
| 186:43 | ConditionalExpression | `true` | Equivalente: os argumentos `--` longos são tratados antes pela regra de abreviação e as formas restantes convergem no bundle — confirmado por sonda |
| 186:43 | MethodExpression | `a` | Equivalente: os argumentos `--` longos são tratados antes pela regra de abreviação e as formas restantes convergem no bundle — confirmado por sonda |
| 186:59 | StringLiteral | `""` | Equivalente: idem 186:19 |
| 188:4 | ConditionalExpression | `true` | Equivalente: find não tem opção curta banida de tamanho 2 na lista, logo a exceção nunca muda o resultado — confirmado pela lista de banned de find |
| 188:13 | StringLiteral | `""` | Equivalente: idem |
| 189:28 | LogicalOperator | `b.length === 2 && !b.startsWith("--") \|\| a.slice(1).includes(b.charAt(1))` | Equivalente: as entradas de tamanho 2 nunca começam com `--` e os argumentos longos já foram tratados pela abreviação, então o filtro extra não muda o conjunto de acertos |
| 189:28 | ConditionalExpression | `true` | Equivalente: as entradas de tamanho 2 nunca começam com `--` e os argumentos longos já foram tratados pela abreviação, então o filtro extra não muda o conjunto de acertos |
| 189:47 | MethodExpression | `b.endsWith("--")` | Equivalente: idem — endsWith `--` é sempre falso para entradas curtas |
| 189:69 | MethodExpression | `a` | Equivalente: o caractere banido nunca é o traço inicial, então incluir ou não o primeiro caractere no includes não muda o resultado |
| 198:10 | BlockStatement | `{}` | Equivalente: erro de stat em caminho inexistente retorna undefined no dois cotejos — undefined é falsy como false em todos os usos |
| 205:10 | BlockStatement | `{}` | Equivalente: idem para lstat/isLink |
| 212:10 | BlockStatement | `{}` | Equivalente: idem para isDir |
| 227:6 | ConditionalExpression | `false` | Equivalente: `a.includes("recurse")` já cobre a igualdade exata — a primeira comparação é redundante |
| 227:12 | StringLiteral | `""` | Equivalente: idem — a string vazia nunca casa e o includes domina |
| 232:30 | ConditionalExpression | `true` | Equivalente: o argumento `-` sozinho tem slice vazio, sem r/R — incluí-lo no teste não muda o resultado |
| 232:30 | EqualityOperator | `a.length >= 1` | Equivalente: o argumento `-` sozinho tem slice vazio, sem r/R — incluí-lo no teste não muda o resultado |
| 232:50 | MethodExpression | `a` | Equivalente: o primeiro caractere é sempre o traço, que nunca é r nem R — incluir ou não não muda o some |
| 269:16 | EqualityOperator | `eqAt <= 0` | Equivalente: os argumentos começam com `-`, então `=` na posição 0 é impossível e os limites `< 0`/`<= 0` coincidem |
| 271:30 | ConditionalExpression | `true` | Equivalente: idem 269:16 — o `=` nunca está na posição 0 |
| 271:30 | EqualityOperator | `eqAt <= 0` | Equivalente: idem 269:16 — o `=` nunca está na posição 0 |
| 277:20 | EqualityOperator | `j <= chars.length` | Equivalente: a iteração extra lê charAt fora do fim, que é vazio — `""` não está em valueShort e `"cdDiuz".includes("")` é verdade, continuando o laço até o mesmo fim |
| 357:28 | StringLiteral | `""` | Equivalente: o retorno vazio de sedKind entra em kinds como valor que não é undefined nem edit, e analyze converte no mesmo readonly final — confirmado por mutação aplicada à mão |
| 364:6 | ConditionalExpression | `false` | Inalcançável: targetsOk executa antes de filePairOk e rejeita qualquer operando que resolve não consegue resolver — src e dst nunca são undefined aqui |
| 364:6 | LogicalOperator | `src === undefined && dst === undefined` | Inalcançável: targetsOk executa antes de filePairOk e rejeita qualquer operando que resolve não consegue resolver — src e dst nunca são undefined aqui |
| 364:27 | ConditionalExpression | `false` | Inalcançável: idem |
| 389:36 | ConditionalExpression | `true` | Equivalente: `-r`, `-R` e `--recursive` só constam na especificação de rm, logo recursive nunca é verdade para os demais comandos e a conjunção coincide |
| 394:6 | ConditionalExpression | `true` | Equivalente: idem — a varredura recursiva só se aplica quando recursive é verdade, o que só acontece para rm |
| 397:8 | ConditionalExpression | `false` | Inalcançável: o mesmo resolve já passou por targetsOk neste mesmo operando — undefined não ocorre aqui |
| 397:41 | StringLiteral | `""` | Mensagem: só o texto do erro de invariante, inalcançável em operação normal |
| 413:6 | ConditionalExpression | `false` | Equivalente: um nome com `/` ou `=` não consta em FS_FLAGS nem em READONLY, caindo no mesmo undefined do fim — a convergência é no resultado |
| 413:6 | LogicalOperator | `name.includes("/") && name.includes("=")` | Equivalente: um nome com `/` ou `=` não consta em FS_FLAGS nem em READONLY, caindo no mesmo undefined do fim — a convergência é no resultado |
| 417:82 | StringLiteral | `""` | Equivalente: idem 357:28 — o vazio converge no readonly final de analyze |
| 424:16 | BooleanLiteral | `true` | Inalcançável: o valor inicial de started só importa antes do primeiro token, e entradas com separador inicial morrem em splitSegments antes de pipedFlags executar |
| 427:8 | ConditionalExpression | `true` | Inalcançável: idem — para entradas válidas started é sempre verdade ao alcançar um separador; separadores duplos ou iniciais morrem em splitSegments |
| 433:9 | ConditionalExpression | `true` | Inalcançável: para entradas que passam por splitSegments as contagens sempre coincidem — o desalinhamento só viria de separadores vazios, rejeitados antes |
| 442:6 | ConditionalExpression | `false` | Inalcançável: idem — pipedFlags nunca retorna undefined para as entradas que chegam aqui |

## `modes/paths.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 94:18 | ConditionalExpression | `false` | Equivalente: com a condição falsa o fluxo cai em `matchesPathRules` com a lista vazia, que não casa nenhum caminho — o retorno é `false` nos dois cotejos |
| 103:59 | StringLiteral | `"Stryker was here!"` | Equivalente: o `replace` de barras finais só altera a raiz quando ela termina em `/`; as raízes vêm de `realpath` (que remove a barra final) e a própria `/` é excluída em `scopeRoots`, então a substituição nunca encontra o que trocar |
| 107:75 | ConditionalExpression | `false` | Ambiente: a dobra de caixa só se aplica em darwin/win32; os testes rodam em linux, onde a condição já é falsa nos dois cotejos |
| 107:96 | StringLiteral | `""` | Ambiente: idem — só um host win32 distinguirá a comparação; em linux o resultado não muda |
| 111:16 | MethodExpression | `folded.split("/")` | Equivalente: os caminhos chegam normatizados e absolutos (sem barras duplas ou final); o único componente vazio possível é o inicial e manter ou remover o filtro só desloca os índices uniformemente — parte-e-sucessor e o último elemento não mudam de relação |
| 111:48 | ConditionalExpression | `true` | Equivalente: idem 111:16 — o componente vazio inicial não está nas listas protegidas e as relações parte-e-sucessor se preservam |
| 111:54 | StringLiteral | `"Stryker was here!"` | Equivalente: idem — nenhum componente de um caminho normatizado é vazio além do inicial, que nunca casa nome protegido |
| 124:6 | ConditionalExpression | `false` | Equivalente: para `/` a segunda condição (`dirname(path) === "/"`) também é verdadeira, pois `dirname("/")` é `/` — o resultado é o mesmo nos dois cotejos |
| 124:15 | StringLiteral | `""` | Equivalente: idem — mesmo que `/` não case a primeira comparação, `dirname("/")` é `/` e a segunda captura |
| 156:7 | ConditionalExpression | `false` | Equivalente: o laço só desempilha quando `stack.length > 0`, logo `dir` nunca é undefined — a condição já é sempre falsa |
| 156:42 | StringLiteral | `""` | Mensagem: só o texto do erro de invariante da pilha de varredura, inalcançável em operação normal |

## `modes/glob.ts`

| linha:col | Operador | mutação | motivo |
|---|---|---|---|
| 22:8 | ConditionalExpression | `true` | Equivalente: fora do fim `charAt` retorna `""`, que nunca é `"!"`; a guarda de índice é redundante. |
| 22:8 | EqualityOperator | `j <= pattern.length` | Equivalente: `charAt` além do fim da string retorna `""`, que nunca é `"!"`; com `<=` o caso extra (j == length) avalia o mesmo falso. |
| 23:8 | ConditionalExpression | `true` | Equivalente: pular ou não o primeiro caractere não muda o `j` final — o scan para no mesmo `]` e o slice começa em `i+1` independentemente; quando o caractere é `]` o original também pula. |
| 23:8 | LogicalOperator | `j < pattern.length \|\| pattern.charAt(j) === "]"` | Equivalente: mesmo raciocínio do salto irrelevante; fora do índice `charAt` retorna `""` e os dois lados dão falso. |
| 23:8 | EqualityOperator | `j <= pattern.length` | Equivalente: `charAt` além do fim retorna `""`, que nunca é `"]"`. |
| 23:30 | ConditionalExpression | `true` | Equivalente: mesmo raciocínio do salto do primeiro caractere (não altera a posição final do `]`). |
| 24:11 | EqualityOperator | `j <= pattern.length` | Equivalente: `charAt` além do fim retorna `""`, diferente de `"]"`; a condição de parada é idêntica. |
| 33:20 | EqualityOperator | `k <= body.length` | Equivalente: a iteração extra só acrescentaria o par de strings vazias, e `one()` é chamado apenas com caracteres reais não vazios, então esse par nunca altera um match. |
| 35:10 | ConditionalExpression | `true` | Equivalente: um range invertido (lo > hi) nunca casa caractere algum em `one()`, então empurrá-lo ou não para `items` não muda nenhum match; o avanço `k += 2` é o mesmo nos dois caminhos. |
| 49:6 | ConditionalExpression | `true` | Inalcançável: em `one()` os kinds `one` e `char` retornam antes e `star` nunca é passado (matchComponent trata `star` antes de chamar `one`), logo `t.kind` é sempre `"set"` nessa linha. |
| 50:9 | BooleanLiteral | `true` | Inalcançável: o retorno final de `one()` só seria alcançado por `kind: "star"`, que matchComponent nunca passa a `one()` (trata `star` em branch anterior). |
| 62:7 | ConditionalExpression | `false` | Inalcançável: o laço garante `n < chars.length`, então `chars[n]` nunca é `undefined` e o throw nunca executa. |
| 62:41 | StringLiteral | `""` | Mensagem: só muda o texto da exceção interna, que nunca é lançada em uso real. |
| 84:21 | MethodExpression | `parts` | Equivalente: o componente extra é `""` inicial de caminho absoluto; `join("/", "")` retorna `"/"` (a termina com `/`), que existe sempre, reproduzindo exatamente a base inicial que o slice pularia. |
| 88:23 | ConditionalExpression | `false` | Equivalente: `join("", part)` retorna `"" + part` === `part` (regra de `a === ""` em py-path join), idêntico ao branch removido. |
| 88:32 | StringLiteral | `"Stryker was here!"` | Equivalente: com `base` nunca igual à string mutada o branch sempre usa `join(base, part)`, e quando `base === ""` o join retorna o próprio part — mesmo resultado. |
| 101:47 | ConditionalExpression | `false` | Equivalente: `join("", name)` === `name` pela regra de `a === ""` do join; o branch ternário é redundante. |
| 101:56 | StringLiteral | `"Stryker was here!"` | Equivalente: mesmo raciocínio — o join com base vazia retorna o próprio nome, igualando os dois branches. |
| 112:10 | BlockStatement | `{}` | Equivalente: quando `lstatSync` lança, o fluxo alcança o `return false` logo abaixo do catch nos dois formatos. |

## `modes/decide.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 7:3 | StringLiteral | `""` | Equivalente: sem a chave `default` o `get` falha e o fallback já é `"default"` — o modo retornado é o mesmo |
| 8:3 | StringLiteral | `""` | Equivalente: idem — `manual` mapeia para `default`, que é exatamente o fallback quando a chave some |
| 9:3 | StringLiteral | `""` | Equivalente: idem — `ask` mapeia para `default`, igual ao fallback |
| 28:74 | StringLiteral | `""` | Mensagem: só o separador dos motivos na mensagem de confirmação, não a decisão |
| 35:71 | StringLiteral | `` ` `` | Mensagem: só o texto do deny em modo dontAsk |
| 56:6 | ConditionalExpression | `false` | Equivalente: `bypassPermissions` não casa nenhuma comparação posterior (`plan`, `acceptEdits`, `auto`, `dontAsk`), exatamente como `default` — a conversão não muda nenhuma decisão |
| 56:15 | StringLiteral | `""` | Equivalente: idem — mesmo sem converter, `bypassPermissions` cai nos mesmos caminhos de `default` em todas as ramificações |
| 56:43 | StringLiteral | `""` | Equivalente: o valor substituto vazio falha nas mesmas comparações que `default` falharia; só o texto interpolado do modo na mensagem muda |
| 65:37 | ConditionalExpression | `true` | Equivalente: com padrões vazios `isExcludedTarget` retorna cedo (`patterns.length === 0`) e nada é excluído — criar ou não o objeto de exclusão não muda o resultado |
| 65:37 | EqualityOperator | `call.workingDirectoriesExclude.length >= 0` | Equivalente: idem — a lista vazia nunca exclui, com ou sem o objeto |
| 74:4 | ConditionalExpression | `true` | Equivalente: um `path` que não é string é rejeitado em `resolve` dentro de `scopedTarget` (que exige string), caindo no mesmo ask/deny dos dois lados |
| 79:4 | ConditionalExpression | `true` | Mensagem: a escolha só muda o texto do motivo anexado, não a decisão de ask/deny |
| 79:4 | LogicalOperator | `mode === "acceptEdits" && mode === "auto"` | Mensagem: idem — só o texto do motivo muda |
| 79:4 | EqualityOperator | `mode !== "acceptEdits"` | Mensagem: idem — só o texto do motivo muda |
| 79:13 | StringLiteral | `""` | Mensagem: idem — a comparação só escolhe o texto do motivo |
| 79:30 | ConditionalExpression | `false` | Mensagem: idem |
| 79:30 | EqualityOperator | `mode !== "auto"` | Mensagem: idem |
| 79:39 | StringLiteral | `""` | Mensagem: idem |
| 80:7 | StringLiteral | `""` | Mensagem: só o texto do motivo de edição fora do escopo |
| 81:7 | StringLiteral | `""` | Mensagem: só o texto do motivo de edição requer confirmação |
| 87:16 | ConditionalExpression | `true` | Equivalente: `analyze` rejeita não-strings já na entrada (`typeof cmd !== "string"` retorna undefined), então `kind` é undefined nos dois cotejos |
| 89:61 | ConditionalExpression | `true` | Equivalente: fora de acceptEdits um comando edit nunca é `proven`, então o ask/deny sai pelo motivo genérico independentemente de o motivo `rm recursivo` ser filtrado — a decisão é a mesma |
| 91:57 | StringLiteral | `""` | Mensagem: só o texto do motivo de comando não comprovadamente seguro |
| 95:33 | StringLiteral | `""` | Mensagem: só o texto do motivo de PowerShell |
| 102:23 | StringLiteral | `` ` `` | Mensagem: só o texto do deny de ferramenta sem permissão em dontAsk |

## `decide.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 78:53 | StringLiteral | `` ` `` | Mensagem: só o texto do TypeError de campo malformado; o tipo do erro e o fluxo fail-closed não mudam |
| 82:74 | StringLiteral | `""` | Mensagem: só o separador `"; "` que junta os motivos na razão de ask/deny, não a decisão |
| 113:4 | StringLiteral | `""` | Mensagem: o rótulo `"Find"` só aparece interpolado na mensagem de deny de listagem (`${label} em área de segredos`), não na decisão |
| 118:85 | StringLiteral | `""` | Mensagem: idem para o rótulo `"LS"` — só texto da mensagem |
| 141:8 | ConditionalExpression | `false` | Inalcançável: a subida de `canonicalOrNearest` para em `realpathSync("/")`, que sempre tem sucesso em Linux, antes de `parent === cur` poder disparar — o retorno de fallback nunca executa nos dois cotejos |
| 218:9 | ConditionalExpression | `true` | Equivalente: sem alvo, `noteUnknown(undefined)` testa a regex contra `"undefined"`, que não começa com `$`, e um alvo vazio também não casa; nada muda. |
| 225:9 | ConditionalExpression | `false` | Equivalente: a regex `/^(?:\d\|&)?(?:>>\|>\|\|<>\|>)(.+)$/` sempre captura um grupo não-vazio quando casa, então `attachedTarget === undefined` já é sempre falso — forçar `false` não muda nada |
| 225:55 | StringLiteral | `""` | Inalcançável: o throw nunca dispara porque `(.+)` da regex sempre captura; o texto (vazio ou não) nunca aparece |
| 243:8 | EqualityOperator | `eq >= 0` | Equivalente: só difere de `eq > 0` quando `eq === 0` (token começa com `=`), caso em que a chave `tok.slice(0, 0)` é `""` e falha no regex `/^[A-Za-z_]\w*$/` do mesmo jeito — a ramificação não é tomada nos dois cotejos |
| 288:38 | ConditionalExpression | `true` | Equivalente: o comprimento extra só importaria para `a === "-C"` exato, capturado pela primeira ramificação antes deste `else if`; nos argumentos que aqui chegam o length já é maior que 2 |
| 288:38 | EqualityOperator | `a.length >= 2` | Equivalente: só difere de `> 2` para `a.length === 2` com prefixo `-C`, ou seja `a === "-C"` exato — que é capturado pela primeira ramificação (`a === "-C"`) e nunca chega ao `else if` |
| 333:12 | ConditionalExpression | `false` | Equivalente: `a === "-i"` é redundante com o disjunto seguinte `a.startsWith("-i")`, que já cobre o `-i` exato — o `inPlace` é detectado nos dois cotejos |
| 367:6 | ConditionalExpression | `false` | Equivalente: com `worktreeRoot === mainRoot` a conjunção `isWithinDir(abs, mainRoot) && !isWithinDir(abs, worktreeRoot)` é sempre falsa (todo alvo dentro de um está dentro do outro), então nenhum deny sairia de qualquer forma — o early-return não muda decisão |
| 384:7 | ConditionalExpression | `false` | Equivalente: para comando vazio `shellEscapesWorktree("")` não produz segmentos (`tokenize("")` é `[]`), o laço não executa e a função retorna `false`, caindo no mesmo `return undefined` final |
| 395:13 | StringLiteral | <code>``</code> | Mensagem: esvazia o texto do motivo do `ask`; o tipo da decisão continua `ask`. |
| 413:10 | ConditionalExpression | `true` | Equivalente: o único veredito não-array que `findings` produz é o deny de ação desconhecida da tool `run` — `found.kind` já é sempre `"deny"` nesse ponto |
| 425:36 | ConditionalExpression | `true` | Equivalente: todas as regras de `CHILD_NON_WAIVABLE` disparam só em nível ask e sempre com id (verificado em `rules/git.ts` e `rules/edit.ts`), então `CHILD_NON_WAIVABLE.has(f[2])` implica `f[0] === "ask" && f[2] !== undefined` — forçar os operandos internos não muda o filtro |
| 425:36 | LogicalOperator | `f[0] === "ask" \|\| f[2] !== undefined` | Equivalente: pela mesma invariante, quando `CHILD_NON_WAIVABLE.has(f[2])` é verdade os dois primeiros operandos também são — `(A \|\| B) && C` e `(A && B) && C` coincidem para todo finding que o guard produz |
| 425:54 | ConditionalExpression | `true` | Equivalente: idem — `has(f[2])` verdadeiro implica `f[2]` definido, então o operando do meio é redundante no filtro |
| 427:19 | StringLiteral | `` ` `` | Mensagem: só o texto da razão de deny em subagente, não a decisão |
| 376:13 | StringLiteral | `` ` `` | Mensagem: só o texto da razão de deny de escrita no checkout principal |
| 389:13 | StringLiteral | `` ` `` | Mensagem: só o texto da razão de deny de comando no checkout principal |

## `audit.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 44:6 | ConditionalExpression | `true` | Equivalente: podar de novo no mesmo dia é idempotente — os arquivos fora da retenção já foram removidos na primeira poda e o resultado observável é o mesmo |
| 55:7 | ConditionalExpression | `true` | Equivalente: com a condição sempre verdadeira, `Date.parse(undefined)` é NaN para os arquivos que não casam com o padrão e `NaN < cutoff` é falso — nada é removido, como no original |
| 55:90 | BooleanLiteral | `false` | Equivalente: `force` só importa para alvo inexistente; o laço só remove nomes que o `readdirSync` acabou de listar, então o arquivo existe nos dois cotejos |

## `fail-open.ts`

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 6:9 | ConditionalExpression | `false` | Ambiente: com a variável ausente a condição já é falsa; distinguir o mutante exige NYCODE_GUARD_FAIL_OPEN=1 em process.env, estado global fora do recorte |
| 6:48 | StringLiteral | `""` | Ambiente: idem — só com NYCODE_GUARD_FAIL_OPEN=1 o valor deixa de ser "" ou undefined; escrever process.env é estado global excluído do recorte |
