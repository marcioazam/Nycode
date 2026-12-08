# Justificativas da fase 2, grupo c (`guard/ps/`, `guard/rules/`, `py-path`, `index-at`)

Mutantes vivos dos operadores do escopo nas medições integradas `p2-int-c-py`, `p2-int-c-ps` e `p2-int-c-rules` (`rules/edit.ts`: `envc-edit`, depois da regra de cópia para `.env`), um arquivo por seção. O grupo c foi medido com `--ignoreStatic` (o tempo estourava sem ele): mutantes estáticos aparecem como Ignored e não têm linha.

## `py-path.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 46:6 | ConditionalExpression | `false` | Equivalente: para `path === ""` o laço não produz componentes e a expressão final `comps.join("/") \|\| "."` já devolve `"."`, o mesmo valor do retorno antecipado. |
| 46:15 | StringLiteral | `"Stryker was here!"` | Equivalente: trocar a constante vazia faz a entrada vazia seguir o caminho comum, mas esse caminho termina em `"."` pelo `\|\| "."` da linha 54. |
| 52:12 | ConditionalExpression | `true` | Equivalente: executar `comps.pop()` quando a pilha está vazia é uma ausência de efeito em JavaScript; quando há item, o caminho já é igual ao original. |
| 52:12 | EqualityOperator | `comps.length >= 0` | Equivalente: `length` nunca é negativo, e o único caso incluído a mais (`0`) chama `pop()` num array vazio, que não altera `comps`. |
| 72:10 | BlockStatement | `{}` | Equivalente: o `catch` vazio sai da função com `undefined` implícito, exatamente o valor que o `return undefined` removido produzia. |
| 77:29 | ConditionalExpression | `true` | Ambiente: só uma linha malformada de `/etc/passwd` com o usuário procurado e cinco campos ou menos distingue o guarda; entradas reais de passwd têm sete campos. |
| 77:29 | EqualityOperator | `fields.length >= 5` | Ambiente: a diferença aparece apenas para uma entrada passwd truncada com exatamente cinco campos, algo que exige controlar o arquivo de usuários do hospedeiro. |
| 86:14 | EqualityOperator | `slash <= 0` | Equivalente: `indexOf("/", 1)` nunca retorna a posição zero porque a busca começa em 1; portanto `< 0` e `<= 0` separam o mesmo conjunto de caminhos. |
| 96:6 | ConditionalExpression | `true` | Equivalente: para `head === ""` o `replace` final opera na string vazia e continua vazio, de modo que permitir o ramo não muda o par devolvido. |
| 96:15 | StringLiteral | `"Stryker was here!"` | Equivalente: quando `head` é vazio a segunda condição `head !== "/".repeat(head.length)` já é falsa (`repeat(0)` também é vazio), então a primeira comparação não decide nada. |
| 102:43 | StringLiteral | `""` | Mensagem: somente o texto da exceção de byte nulo muda; a função continua lançando `Error` no mesmo caminho. |
| 105:10 | BlockStatement | `{}` | Equivalente: `isSymlink` é privada e usada apenas em contexto booleano; o `catch` vazio produz `undefined`, tão falso quanto o `false` explícito. |
| 115:10 | MethodExpression | `rest` | Equivalente: a barra inicial não removida vira um componente vazio no começo de `rest`, e o laço descarta componentes vazios antes de processar nomes. |
| 140:58 | BooleanLiteral | `true` | Equivalente: ao detectar o ciclo, todo o restante já é incorporado em `join(newpath, rest)`; o marcador `ok` só evita recálculo/cache e não altera o primeiro elemento finalmente normalizado. |
| 147:7 | ConditionalExpression | `false` | Equivalente: propagar ou não a falha de ciclo não muda a string retornada porque `rest` já foi preservado no ponto do ciclo e os componentes restantes do alvo já foram consumidos. |
| 147:38 | BooleanLiteral | `true` | Equivalente: no retorno recursivo o caminho carrega o sufixo ainda não resolvido; marcar essa resolução parcial como bem-sucedida só muda o registro em `seen`, não a forma alcançada por `realpath`. |
| 165:49 | StringLiteral | `""` | Mensagem: a mutação esvazia apenas a mensagem da exceção lançada para byte nulo em `nativeRealpath`. |
| 174:21 | ConditionalExpression | `false` | Ambiente: sem o laço a função usa o `realpath` lexical; em Linux as formas coincidem nos caminhos exercitados, e a diferença nativa depende de caixa/montagem do sistema de arquivos hospedeiro. |
| 174:21 | EqualityOperator | `step >= MAX_NATIVE_REALPATH_ANCESTORS` | Ambiente: inverter o limite suprime a subida de ancestrais; isso só é observável onde `realpathSync.native` difere do resolvedor lexical, como caixa insensível ou montagem específica. |
| 174:21 | EqualityOperator | `step <= MAX_NATIVE_REALPATH_ANCESTORS` | Ambiente: a iteração extra na fronteira de 128 ancestrais exige uma árvore profunda e um resolvedor nativo que difira do lexical; ambos são propriedades do hospedeiro. |
| 174:67 | BlockStatement | `{}` | Ambiente: remover a tentativa nativa inteira cai no fallback lexical; o resultado diverge apenas em plataformas/montagens onde a forma nativa canônica não é a lexical. |
| 176:7 | ConditionalExpression | `true` | Equivalente: empurrar também o `name` vazio da raiz só acrescenta um componente vazio ao fim reconstruído; `join` produz uma barra final que `normpath` remove. |
| 176:16 | StringLiteral | `"Stryker was here!"` | Equivalente: a comparação alterada deixa o nome vazio entrar em `tail`, mas esse componente vazio vira apenas separador final e desaparece na normalização. |
| 177:7 | ConditionalExpression | `true` | Ambiente: quebrar antes da tentativa nativa escolhe o fallback lexical; a saída muda somente em hospedeiros onde a forma nativa canônica difere da lexical. |
| 177:7 | ConditionalExpression | `false` | Equivalente: a parada de segurança da raiz não é necessária porque a raiz é tentada na iteração anterior, quando o primeiro ancestral existente é alcançado. |
| 177:7 | ConditionalExpression | `false` | Inalcançável: `cur` nasce absoluto e, ao subir por `split`, seu pai nunca é a string vazia; o primeiro termo da disjunção não tem caminho de execução. |
| 177:7 | EqualityOperator | `parent !== ""` | Inalcançável: em caminhos POSIX absolutos `split(cur)[0]` conserva pelo menos `"/"`; comparar o pai com vazio é uma condição morta. |
| 177:7 | LogicalOperator | `parent === "" && parent === cur` | Inalcançável: as duas igualdades só seriam verdadeiras juntas para `cur === ""`, mas `cur` é sempre absoluto e nunca chega a vazio. |
| 177:18 | StringLiteral | `"Stryker was here!"` | Inalcançável: a constante vazia comparada com `parent` representa um pai inexistente em caminho absoluto; esse pai não ocorre na subida POSIX. |
| 177:24 | ConditionalExpression | `false` | Equivalente: ignorar `parent === cur` não repete a raiz no caminho normal, pois a tentativa nativa da raiz já ocorreu ao descer do primeiro filho para `/`. |
| 177:24 | EqualityOperator | `parent !== cur` | Ambiente: a inversão pode interromper antes da resolução nativa do ancestral; distinguir o fallback lexical depende de caixa ou montagem do sistema de arquivos. |
| 179:7 | BlockStatement | `{}` | Ambiente: esvaziar o `try` faz todos os ancestrais falharem silenciosamente até o fallback; só um hospedeiro com canonicalização nativa diferente expõe a mudança. |
| 193:85 | StringLiteral | `""` | Ambiente: `/var/tmp` só é alcançado se `/tmp` estiver inutilizável; distinguir a remoção desse candidato exige controlar permissões do temporário do sistema. |
| 193:97 | StringLiteral | `""` | Ambiente: `/usr/tmp` é o último candidato e só aparece depois de `/tmp` e `/var/tmp` falharem, uma condição administrada do hospedeiro. |

## `index-at.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 4:43 | StringLiteral | `""` | Mensagem: o mutante só troca o texto do erro interno de índice fora do invariante; o lançamento e o ponto de falha continuam os mesmos. |

## `ps/syntax.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 39:30 | StringLiteral | `"Stryker was here!"` | Equivalente: o valor inicial de `quote` é apenas o sentinel “fora de string”; qualquer valor diferente de `'` e `"` segue o mesmo ramo neutro do scanner. |
| 43:8 | ConditionalExpression | `false` | Equivalente: num par `''` dentro de string simples, fechar na primeira aspa e reabrir imediatamente na segunda preserva o mesmo estado; nenhum caractere estrutural existe entre as duas. |
| 43:14 | StringLiteral | `""` | Equivalente: perder a comparação com a primeira aspa do par produz o mesmo close/reopen adjacente descrito para `''`, sem alterar a profundidade final. |
| 43:36 | StringLiteral | `""` | Equivalente: a segunda comparação vazia também só desloca o tratamento para a aspa seguinte; como as aspas são coladas, o resultado balanceado é idêntico. |
| 43:41 | BlockStatement | `{}` | Equivalente: remover o salto de dois caracteres faz o scanner processar as duas aspas separadamente; elas fecham e reabrem a string sem consumir conteúdo intermediário. |
| 47:27 | StringLiteral | `"Stryker was here!"` | Equivalente: ao fechar uma string simples, `quote` vira um valor que não é `'` nem `"`; o mutante escolhe outro sentinel com a mesma propriedade. |
| 49:21 | ConditionalExpression | `true` | Equivalente: um backtick final dentro de grupo não escapa nada e também não altera abertura/fechamento; consumi-lo ou ignorá-lo termina no mesmo índice do grupo. |
| 49:21 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: o caso incluído na fronteira é o backtick sem caractere seguinte, que não modifica `depth` nem `quote` nas duas leituras. |
| 53:27 | StringLiteral | `"Stryker was here!"` | Equivalente: depois do fechamento de string dupla só importa não estar mais em aspa simples/dupla; o texto exato do sentinel não é observado. |
| 55:21 | ConditionalExpression | `true` | Equivalente: fora de string um backtick no fim não tem carácter a proteger e não casa abertura de grupo; o avanço extra termina igualmente a varredura. |
| 55:21 | EqualityOperator | `i + 1 <= cmd.length` | Equivalente: a igualdade na fronteira só ocorre quando já não há próximo carácter para escapar, mantendo o mesmo ponto final. |
| 81:18 | EqualityOperator | `close <= 0` | Inalcançável: a procura do fechamento começa no newline do abridor, no mínimo depois de `@'` e da quebra; `indexOf` não pode retornar posição zero nesse intervalo. |
| 83:8 | EqualityOperator | `close <= 0` | Inalcançável: o fechamento `\n'@` nunca começa na coluna inicial do comando porque a busca parte após a linha de abertura. |
| 95:7 | ConditionalExpression | `true` | Equivalente: em `at === 0`, `charAt(-1)` devolve string vazia e nunca backtick; reforçar `at > 0` não muda o resultado da conjunção. |
| 95:7 | EqualityOperator | `at >= 0` | Equivalente: incluir zero ainda falha na segunda condição porque não existe caractere anterior a um `$(` no início do texto. |
| 113:34 | StringLiteral | `"Stryker was here!"` | Equivalente: o `quoteKind` inicial é regravado para vazio no primeiro caractere comum (`parts === 0`), antes de influenciar qualquer token. |
| 123:15 | StringLiteral | `"Stryker was here!"` | Equivalente: após `flush`, um novo trecho comum entra no ramo que zera `quoteKind`; o sentinel mutante não sobrevive até a formação do token. |
| 141:7 | ConditionalExpression | `true` | Equivalente: `ASSIGN_HEAD_RE` é ancorada em `$`; executá-la para outro caractere apenas produz `null`, como o ramo não executado. |
| 141:7 | ConditionalExpression | `true` | Equivalente: permitir a tentativa mesmo quando `active` é verdadeiro não casa porque a regex começa obrigatoriamente no `$` da posição atual. |
| 141:7 | LogicalOperator | `c === "$" \|\| !active` | Equivalente: a disjunção mais ampla ainda é filtrada pela regex ancorada em cifrão; caracteres diferentes de `$` nunca viram assignment. |
| 155:8 | EqualityOperator | `end <= 0` | Inalcançável: `indexOf("#>", i + 2)` começa depois do `<` e não pode encontrar o fechamento na posição zero. |
| 158:8 | EqualityOperator | `end <= 0` | Inalcançável: a procura por newline em comentário começa após o `#`, portanto um retorno zero é impossível. |
| 187:11 | EqualityOperator | `i <= cmd.length` | Equivalente: a volta extra em string simples usa `cmd.charAt` no fim, concatenando `""` a valor e raw, e incrementa `i` até a saída. |
| 208:11 | EqualityOperator | `i <= cmd.length` | Equivalente: na string dupla a iteração limite só lê `""`; nenhum ramo de escape, subexpressão ou fechamento altera o token nessa volta. |
| 231:14 | ConditionalExpression | `false` | Equivalente: sem o atalho, `$` vira parte comum e o `(` seguinte ainda é consumido como grupo no mesmo token, produzindo raw, valor e `inners` iguais. |
| 231:20 | StringLiteral | `""` | Equivalente: não reconhecer o cifrão explicitamente deixa-o no buffer comum; a varredura seguinte do parêntese reconstrói o mesmo `$(...)`. |
| 231:42 | StringLiteral | `""` | Equivalente: mesmo sem reconhecer `(` no teste do atalho, o ramo geral de grupos consome os parênteses balanceados no mesmo lugar. |
| 234:16 | StringLiteral | `"Stryker was here!"` | Equivalente: `quoteKind` para um grupo bare só precisa ser diferente das duas aspas; o sentinel vazio e o mutante têm esse mesmo papel. |
| 238:38 | StringLiteral | `"Stryker was here!"` | Inalcançável: quando `assign` não é nulo, o grupo 1 da regex `ASSIGN_HEAD_RE` obrigatoriamente capturou a variável. |
| 238:65 | StringLiteral | `"Stryker was here!"` | Inalcançável: a mesma correspondência também obriga o grupo 2 (`=` ou `+=`); o fallback vazio nunca é selecionado. |
| 256:8 | ConditionalExpression | `true` | Equivalente: incrementar `parts` em cada caractere comum só muda um contador que já está acima de um; a decisão `parts === 1` continua falsa para tokens não citados. |
| 256:37 | StringLiteral | `"Stryker was here!"` | Equivalente: nesse trecho `quoteKind` funciona como sentinel não-aspa; trocar vazio por outro sentinel não altera `quoted` nem as transições. |
| 294:9 | EqualityOperator | `colon > 0` | Equivalente: `parseParam` só continua para palavras iniciadas por `-`, logo `indexOf(":")` nunca retorna zero. |
| 310:9 | ConditionalExpression | `true` | Equivalente: strings de zero ou um caractere não podem começar com `(` e terminar com `)` ao mesmo tempo; as duas comparações seguintes já impõem o comprimento útil. |

## `ps/paths.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 30:44 | StringLiteral | `"Stryker was here!"` | Inalcançável: `ADMIN_SHARE_RE` só casa quando o grupo `([a-z])` captura a letra do compartilhamento; o fallback do primeiro grupo nunca executa. |
| 30:62 | StringLiteral | `""` | Equivalente: sem sufixo o compartilhamento vira `C:` em vez de `C:/`, e as duas formas são lidas como raiz de drive pelo restante de `catastrophicPsTarget`; caminhos com sufixo já trazem o grupo 2. |
| 46:7 | ConditionalExpression | `true` | Equivalente: com `end === 0`, `text[end - 1]` é `undefined` e nunca igual a `"/"`; a guarda numérica não muda quando o laço para. |
| 47:12 | ConditionalExpression | `true` | Equivalente: abaixo de dois caracteres pelo menos uma das posições `end - 1`/`end - 2` é indefinida, então o par `/*` não pode casar. |
| 56:6 | ConditionalExpression | `false` | Equivalente: um alvo limpo vazio não é raiz, home, drive nem diretório de sistema nas comparações seguintes; mesmo sem o retorno ele termina `false`. |
| 56:18 | StringLiteral | `"Stryker was here!"` | Equivalente: a constante errada só faz a string vazia atravessar o pipeline, onde `stripped` vazio continua falhando em `cleaned.startsWith("/")` e em todas as listas. |
| 57:39 | StringLiteral | `""` | Equivalente: usar `startsWith("")` só coloca relativos no ramo de `normpath`; para os alvos que esta função classifica como catastróficos, essa normalização adicional não altera raiz, home, drive nem as raízes POSIX reconhecidas. |
| 60:42 | StringLiteral | `""` | Equivalente: `stripped` só fica vazio para grafias compostas de barras ou do par final `/*`; essas grafias já começam com `/`, então tornar o segundo teste sempre verdadeiro não cria novo caso. |
| 74:40 | StringLiteral | `"Stryker was here!"` | Equivalente: `expanduser("~")` já devolve a home sem barras finais (ou apenas `/`), portanto o `replace` posterior normalmente não tem sufixo para remover. |
| 75:24 | StringLiteral | `""` | Equivalente: `startsWith("")` chama `expanduser` também para caminhos comuns, mas `expanduser` devolve inalterado todo caminho que não começa com `~`. |
| 108:6 | ConditionalExpression | `false` | Equivalente: todo basename aceito por `ENV_GLOB_RE` (`^\.env[*?]`) também é um componente glob que `secretGlobComponent` reconhece na linha seguinte. |
| 110:6 | ConditionalExpression | `true` | Equivalente: quando `base` já é minúsculo, repetir `readDenied(join(cwd, base))` não acrescenta evidência à forma resolvida que acabou de ser testada; quando difere, o ramo executa como no original. |
| 112:95 | StringLiteral | `"Stryker was here!"` | Inalcançável: `WIN_USER_PATH_RE` exige `\/(.+)$`, então o grupo 1 existe sempre que `winUserMatch` não é nulo. |

## `ps/cmd-exe.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 18:27 | MethodExpression | `segment` | Equivalente: remover `trim()` não muda os tokens porque o `split(/\s+/)` cria pedaços vazios nas bordas e o `filter((token) => token !== "")` posterior os remove antes de `head` e `rest` serem usados. |
| 29:77 | StringLiteral | `"Stryker was here!"` | Inalcançável: `matchAll(/\/([a-z])/gi)` sempre produz o grupo 1 quando há correspondência; o fallback `?? ""` nunca é usado nessa expressão regular. |
| 34:25 | StringLiteral | <code>``</code> | Mensagem: o mutante apaga só a explicação do alvo catastrófico; o nível `deny` e a condição que dispara o achado não mudam. |
| 35:62 | StringLiteral | <code>``</code> | Mensagem: apenas o texto de `/s forçado` some; a decisão `deny` para `q`/`f` permanece a mesma. |
| 36:28 | StringLiteral | <code>``</code> | Mensagem: o texto de `/s recursivo` é a única diferença; o nível `ask` e a entrada no ramo continuam iguais. |
| 38:24 | StringLiteral | <code>``</code> | Mensagem: o mutante remove a descrição do comando destrutivo, sem alterar o `deny` nem a lista de comandos coberta. |

## `rules/edit.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 130:19 | StringLiteral | <code>``</code> | Mensagem: só o texto do achado de política administrada some; o nível `deny` e a comparação com `managedFiles`/`managedDirs` continuam iguais. |
| 132:19 | StringLiteral | <code>``</code> | Mensagem: a descrição do arquivo crítico do agente é a única alteração; a decisão `deny` não depende desse texto. |
| 144:19 | StringLiteral | <code>``</code> | Mensagem: o mutante esvazia a explicação de credenciais em lugar protegido, sem alterar o retorno de nível `deny`. |
| 171:19 | StringLiteral | <code>``</code> | Mensagem: `auth.json`/`.credentials.json` continuam negados pelo basename; apenas a frase entregue ao usuário é perdida. |
| 174:19 | StringLiteral | <code>``</code> | Mensagem: a classificação de chave/certificado continua `deny`; o template vazio altera somente a justificativa textual. |
| 188:16 | MethodExpression | `path.split("/")` | Equivalente: `sensitiveFile` recebe formas já normalizadas por `abspath`/`realpath`; segmentos vazios internos não existem e o segmento inicial vazio da raiz nunca está em `ASK_PATH_DIR_SEGMENTS`. |
| 193:18 | StringLiteral | <code>``</code> | Mensagem: diretórios sensíveis continuam produzindo `ask`; o mutante remove apenas o rótulo legível do diretório. |
| 204:86 | StringLiteral | `"Stryker was here!"` | Equivalente: para um caminho terminado em `/.git`, tanto `""` quanto a string mutante fogem de `config` e `hooks`, caindo no mesmo achado genérico de metadados. |
| 207:19 | StringLiteral | <code>``</code> | Mensagem: hooks/config de `.git` seguem com nível `deny` e tag `fs.git-hooks`; só a explicação em português é apagada. |
| 208:17 | StringLiteral | <code>``</code> | Mensagem: o achado genérico de metadados permanece `ask` com a mesma tag; o texto é a única diferença. |
| 216:67 | MethodExpression | `path` | Equivalente: o caminho completo de `STANDING.md` sempre contém `/memory/` quando o arquivo está nesse diretório, então o regex casa com ou sem remover o sufixo do nome. |
| 218:18 | StringLiteral | <code>``</code> | Mensagem: a proteção de `STANDING.md` continua `deny` e sua tag estável permanece; apenas a frase explicativa é zerada. |
| 238:32 | ConditionalExpression | `false` | Equivalente: quando `real === p`, incluir o mesmo caminho duas vezes em `candidates` não muda nenhum `some`/`every` nem a primeira finding escolhida. |
| 243:70 | BooleanLiteral | `true` | Equivalente: `isSensitivePath` reduz o achado a booleano; para `.env` o bypass escolhe entre `ask` e `deny`, mas ambos contam igualmente como sensível. |
| 263:21 | StringLiteral | <code>``</code> | Mensagem: a negação de escrita fora da worktree isolada permanece `deny`; somente a explicação com a raiz é removida. |
| 269:6 | ConditionalExpression | `true` | Equivalente: com `excludes` vazio o corpo passa a executar, mas `matchesPathRules` sobre uma lista vazia é falso para todo candidato, levando ao mesmo fluxo. |
| 269:6 | EqualityOperator | `excludes.length >= 0` | Equivalente: `length` nunca é negativo; a inclusão do caso zero só avalia regras vazias, que não podem casar. |
| 273:17 | StringLiteral | <code>``</code> | Mensagem: a exclusão bloqueada continua `deny`; o template vazio atinge só a justificativa. |
| 274:16 | StringLiteral | <code>``</code> | Mensagem: a exclusão não bloqueada continua `ask`; a decisão não usa o texto fora do projeto. |
| 282:20 | StringLiteral | <code>``</code> | Mensagem: o bloqueio de escrita fora dos diretórios permanece `deny`, com apenas a frase removida. |
| 284:32 | StringLiteral | `""` | Ambiente: troca a raiz `/tmp` por `""` (o diretório do processo, via `relative`); quando `tempDir()` já é `/tmp` a raiz literal só repete a seguinte e o mutante não muda nada. O teste "allows temp writes" o mata quando o `TMPDIR` do runner aponta para outro lugar (medição da lane), e não na medição integrada, em que `tmpdir()` é `/tmp` |
| 286:38 | ConditionalExpression | `true` | Mensagem: escolher sempre `p` em vez de incluir `-> real` muda só a representação do caminho na mensagem de `ask`. |
| 286:38 | ConditionalExpression | `false` | Mensagem: escolher sempre a forma composta altera apenas como o mesmo destino é descrito na finding de fora do projeto. |
| 286:38 | EqualityOperator | `real !== p` | Mensagem: inverter a comparação troca as duas grafias da mesma rota na mensagem; o nível `ask` e o alcance da regra não mudam. |
| 286:55 | StringLiteral | <code>``</code> | Mensagem: o mutante esvazia a forma composta `p -> real`, mas não altera quando esse achado `ask` é emitido. |

## `rules/read.ts`

| linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 64:9 | ConditionalExpression | `true` | Equivalente: quando `end` chega a zero, `charCodeAt(-1)` é `NaN`, diferente de 47; o laço para na mesma fronteira mesmo sem o teste explícito. |
| 64:9 | EqualityOperator | `end >= 0` | Equivalente: a iteração extra em `end === 0` avalia `NaN === 47` como falso e não consome mais barras. |
| 69:50 | StringLiteral | `"Stryker was here!"` | Equivalente: o `cwd` padrão mutante não começa com `/`, então a montagem de caminho continua caindo no mesmo caso vazio para alvos relativos. |
| 71:68 | StringLiteral | `""` | Equivalente: tratar alvo relativo como absoluto por `startsWith("")` não lhe acrescenta barra; depois de `normpath` ele ainda não começa com `/dev/`. |
| 71:95 | StringLiteral | `"Stryker was here!"` | Equivalente: um `cwd` vazio ou relativo combinado por causa de `startsWith("")` continua produzindo caminho sem barra inicial, que `devBlocked` rejeita do mesmo modo. |
| 72:6 | ConditionalExpression | `false` | Equivalente: deixar `absolute === ""` prosseguir faz `normpath("")` virar `"."`, que não é `/dev/*`; o retorno continua falso. |
| 72:19 | StringLiteral | `"Stryker was here!"` | Equivalente: a string vazia só é produzida para alvo/cwd relativos; compará-la errado ainda leva a um caminho relativo normalizado fora de `/dev`. |
| 98:42 | BooleanLiteral | `false` | Equivalente: o filtro exige dois caracteres literais antes do curinga, portanto um glob que atinge `.env`/`.ssh` já traz o ponto explicitamente e não depende de `dot: true`. |
| 144:50 | StringLiteral | <code>``</code> | Mensagem: a leitura negada continua `deny` com tag `secret.read`; apenas a frase da finding some. |
| 150:23 | MethodExpression | `p.endsWith("/proc/")` | Ambiente: em procfs real cada `/proc/<pid>` listado contém `environ`, que a varredura posterior já nega; só um `/proc` hospedeiro sem essa estrutura separaria os caminhos. |
| 151:33 | StringLiteral | `"Stryker was here!"` | Inalcançável: os candidatos chegam a `coversSecret` normalizados por `abspath`/`realpath`, sem barra final repetida para esse `replace` remover. |
| 151:40 | StringLiteral | `""` | Inalcançável: o fallback `"/"` só importaria para uma raiz de barras, mas `grepDenied` retorna antes para `p === "/"`. |
| 156:23 | MethodExpression | `[...secrets]` | Mensagem: a ordenação só escolhe qual segredo aparece primeiro no fragmento `ancestral de ...`; a presença da cobertura e a decisão não mudam. |
| 157:7 | ConditionalExpression | `true` | Equivalente: se `secret === root`, `secret` não pode começar com `${root}/`; a segunda metade da conjunção já exclui esse caso. |
| 165:10 | BlockStatement | `{}` | Equivalente: `isDirectory` é interna e consumida como booleano; o `catch` vazio devolve `undefined`, que tem a mesma falsidade de `false`. |
| 166:10 | BooleanLiteral | `true` | Ambiente: um `stat` que falha normalmente faz `opendir` falhar no mesmo caminho e retornar vazio; separar isso exige uma corrida ou permissão mutável do hospedeiro. |
| 176:6 | ConditionalExpression | `false` | Equivalente: para arquivo inexistente ou comum, continuar até `opendirSync` apenas produz a exceção capturada e o mesmo retorno vazio. |
| 185:30 | LogicalOperator | `readDenied(realpath(full)) && readDenied(nativeRealpath(full))` | Ambiente: `realpath` não estrito e `nativeRealpath` divergem em alvo ausente, caixa ou montagem; no Linux das fixações os dois resolvedores chegam à mesma forma. |
| 189:13 | BlockStatement | `{}` | Ambiente: não fechar o diretório só é observável por esgotamento de descritores ou inspeção de recursos; uma única decisão de Grep retorna igual. |
| 192:10 | BlockStatement | `{}` | Equivalente: o `catch` vazio produz `undefined` e o original `""`; ambos são falsos no único consumidor `if (why)`. |
| 193:10 | StringLiteral | `"Stryker was here!"` | Ambiente: o retorno não vazio só ocorre quando `opendirSync` falha depois de `isDirectory` confirmar o diretório, uma condição de permissão/corrida do hospedeiro. |
| 203:29 | StringLiteral | <code>``</code> | Mensagem: o Grep em área de segredos continua `deny`; a interpolação removida é somente a explicação. |
| 218:18 | EqualityOperator | `cut <= 0` | Equivalente: o padrão já passou no teste de começar por `~/` ou `/`, logo o primeiro metacaractere não pode estar no índice zero. |
| 234:49 | StringLiteral | <code>``</code> | Mensagem: listar área negada segue `deny`; apenas o texto com o rótulo LS/Glob é apagado. |
