Mutantes StringLiteral de texto de mensagem/motivo: cada um tem linha própria abaixo com motivo `Mensagem:` (os testes verificam a decisão, não a redação).

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 28:27 | StringLiteral | "" | Inalcançável: o token `;` sem escape é separador de segmento no lexer e nunca chega ao argv do find; só a forma com marcador existe como token |
| 91:34 | StringLiteral | `` | Mensagem: só o texto do ask de shell aninhado além de MAX_DEPTH níveis |
| 102:38 | ConditionalExpression | `true` | Equivalente: a diferença do par `-o` só aparece com `-o` como última palavra do -c, caso em que o laço termina sem script das duas formas |
| 102:38 | EqualityOperator | `i + 1 <= args.length` | Equivalente: idem — a diferença só existiria com `-o` como última palavra, e aí não há script a consumir nos dois cotejos |
| 123:34 | ConditionalExpression | `true` | Equivalente: a opção de valor como última palavra não tem valor a consumir: pular ou não produz o mesmo comando interno vazio |
| 123:34 | EqualityOperator | `i <= args.length` | Equivalente: idem — sem valor após a opção, pular ou não termina o laço com o mesmo resultado |
| 134:9 | ConditionalExpression | `true` | Equivalente: checkSegment de argv vazio retorna imediatamente sem findings; chamar ou não para cmdv vazio produz o mesmo resultado |
| 134:9 | EqualityOperator | `cmdv.length >= 0` | Equivalente: idem — o único caso em que a condição muda é cmdv vazio, que não produz findings nem retorna nome |
| 134:46 | BooleanLiteral | `true` | Equivalente: piped só é observado quando prevNames contém <fetch>; a chamada interna passa sempre um Set novo e vazio |
| 152:28 | ConditionalExpression | `false` | Inalcançável: `(` é sintaxe de subshell: o lexer não o entrega como palavra do argv do find |
| 152:34 | StringLiteral | "" | Inalcançável: idem — `(` nunca aparece como token de argumento do find |
| 156:23 | StringLiteral | "" | Mensagem: só o texto do deny de find -delete em diretório raiz, home ou sistema |
| 163:33 | StringLiteral | `` | Mensagem: só o texto do deny de find em área de segredos |
| 163:97 | LogicalOperator | `root && cwd` | Mensagem: o `??` mutado só altera o texto interpolado da mensagem (root ou cwd), não a decisão |
| 167:25 | StringLiteral | `` | Mensagem: só o texto do deny de find por nome de segredo |
| 180:15 | EqualityOperator | `eq <= 0` | Equivalente: na ramificação `--` o token começa com `-`, então `=` na posição 0 é impossível: `< 0` e `<= 0` coincidem |
| 181:46 | EqualityOperator | `eq <= 0` | Equivalente: idem — `eq` nunca é 0 dentro da ramificação `--` |
| 184:18 | EqualityOperator | `k <= token.length` | Equivalente: uma iteração extra com charAt vazio não casa x/X nem flag de valor; o laço termina com o mesmo resultado |
| 211:28 | StringLiteral | "" | Mensagem: só o texto do ask de fd com execução sem comando analisável |
| 226:7 | EqualityOperator | `eqAt >= 0` | Equivalente: o token começa com `-`, então `=` na posição 0 é impossível: `> 0` e `>= 0` coincidem |
| 239:31 | ConditionalExpression | `true` | Equivalente: a opção de valor como última palavra não tem valor a consumir: o laço termina igual |
| 239:31 | EqualityOperator | `i + 1 <= args.length` | Equivalente: idem — sem valor após a opção, consumir ou não termina o laço com o mesmo resultado |
| 249:23 | StringLiteral | `` | Mensagem: só o texto do deny de fd por nome de segredo |
| 255:32 | StringLiteral | `` | Mensagem: só o texto do deny de fd em área de segredos |
| 255:81 | LogicalOperator | `root && cwd` | Mensagem: o `??` mutado só altera o texto interpolado da mensagem |
| 257:24 | StringLiteral | "" | Mensagem: só o texto do deny de fd em diretório desconhecido |
| 263:28 | MethodExpression | `positionals` | Equivalente: o join(pattern, searchPath) só é secreto quando o searchPath já alcança a área de segredos — caso já negado na varredura de roots |
| 269:36 | BooleanLiteral | `true` | Equivalente: piped só é observado com <fetch> em prevNames; a chamada interna passa Set novo e vazio |
| 276:41 | BooleanLiteral | `true` | Equivalente: idem — piped irrelevante com prevNames vazio na chamada interna de fd |
| 301:9 | ConditionalExpression | `true` | Equivalente: o regex da isenção ancora o fim da linha logo após a substituição (`eval "$(ssh-agent)"` exato); qualquer argumento extra ou primeiro argumento diferente do marcador já quebra o casamento do regex, então a isenção não se aplica nos dois cotejos — confirmado por sonda |
| 301:9 | LogicalOperator | `args.length === 1 \|\| args[0] === PLAIN_SUBST` | Equivalente: idem — a ancoragem do regex torna as condições sobre os argumentos indistinguíveis nos insumos em que o regex casa |
| 301:30 | ConditionalExpression | `true` | Equivalente: idem 293:9 |
| 303:70 | StringLiteral | "" | Mensagem: só o texto do ask de eval de texto montado por substituição |
| 307:7 | ConditionalExpression | `true` | Equivalente: inner vazio não tem comando a analisar; checkSegment de argv vazio retorna sem findings nem nome |
| 307:7 | EqualityOperator | `inner.length >= 0` | Equivalente: idem — o único caso em que a condição muda é inner vazio, sem findings nos dois caminhos |
| 307:59 | BooleanLiteral | `true` | Equivalente: piped só é observado com <fetch> em prevNames; a chamada interna passa um Set novo e vazio |
| 314:26 | ConditionalExpression | `true` | Inalcançável: ação undefined só ocorre com trap sem argumentos, já excluído por rest.length > 1 |
| 314:50 | ConditionalExpression | `true` | Equivalente: a ação `-` nunca é texto executável e já é barrada por !action.startsWith("-") |
| 314:61 | StringLiteral | "" | Equivalente: `action !== "-"` é redundante com `!action.startsWith("-")` (o próprio `-` começa com `-`); o caso extra que o mutante bloqueia, ação vazia, não produz findings na recursão |
| 324:36 | StringLiteral | "" | Mensagem: só o texto do deny de execução de texto baixado ou decodificado |
| 329:34 | StringLiteral | "" | Equivalente: scanSegmentReads (read-scan.ts, não mutado) varre os mesmos input redirects com o mesmo deny; o laço de rules.ts é redundante |
| 329:39 | StringLiteral | "" | Equivalente: idem 321:34 |
| 338:7 | ConditionalExpression | `false` | Equivalente: argumentos de flag nunca normalizam para /dev/stdin e `-` já é coberto por readsStdin(); a varredura extra não observa diferença |
| 338:7 | MethodExpression | `arg.endsWith("-")` | Equivalente: idem — startsWith é o sentido observável; um token terminado em `-` sem começar com ele não é flag nem stdin |
| 354:7 | BooleanLiteral | `true` | Inalcançável: parâmetro default de checkSegment; todas as chamadas internas passam feeds explicitamente |
| 358:31 | StringLiteral | "" | Mensagem: só o texto do ask de comando com privilégio |
| 361:39 | BlockStatement | `{}` | Equivalente: scanSegmentReads (arquivo não mutado) já faz a mesma varredura de input redirects com o mesmo secretReadFinding; o laço é redundante |
| 362:7 | ConditionalExpression | `false` | Equivalente: idem 353:39 |
| 362:33 | ConditionalExpression | `true` | Equivalente: idem 353:39 |
| 362:33 | EqualityOperator | `i + 1 <= argv.length` | Equivalente: idem 353:39 |
| 362:33 | EqualityOperator | `i + 1 >= argv.length` | Equivalente: idem 353:39 |
| 362:54 | BlockStatement | `{}` | Equivalente: idem 353:39 |
| 364:8 | ConditionalExpression | `false` | Equivalente: idem 353:39 |
| 370:42 | MethodExpression | `real` | Equivalente: a recursão do rm-probe analisa os mesmos operandos; incluir ou não o primeiro token na contagem do slice não muda o scan de rm |
| 370:58 | BooleanLiteral | `true` | Equivalente: piped irrelevante com prevNames vazio (Set novo na chamada do probe) |
| 370:93 | BooleanLiteral | `true` | Equivalente: feeds só afeta find/fd; o rm-probe nunca é find nem fd |
| 371:8 | ConditionalExpression | `true` | Equivalente: o probe roda sempre `rm` sem sudo nem redirects, e qualquer finding não-deny que ele emita é no máximo ask — um ask já é emitido incondicionalmente na linha seguinte; os denies passam igual, então a decisão final não muda |
| 372:22 | StringLiteral | "" | Mensagem: só o texto do ask de palavra de comando vinda de expansão |
| 378:23 | StringLiteral | "" | Mensagem: só o texto do deny de download com pipe direto para shell |
| 383:24 | StringLiteral | `` | Mensagem: só o texto do deny de escrita direta em disco |
| 401:37 | MethodExpression | `real` | Equivalente: commandFindings (commands.ts, não mutado) nega o mesmo pkill auto-casado em todo segmento cujo comando é pkill — sonda com dez insumos auto-casados mostrou o deny duplicado em todos; a varredura por pedaços é defesa em profundidade redundante na decisão |
| 402:58 | StringLiteral | "" | Equivalente: o mesmo deny é emitido por commandFindings (commands.ts:733, arquivo não mutado) para o mesmo insumo; a decisão permanece deny |
| 402:82 | StringLiteral | "" | Mensagem: o argumento de selfKillMessage só compõe o texto da mensagem |
| 435:25 | MethodExpression | `t.endsWith("~-/")` | Equivalente: um alvo que termina em `~-/` sem começar com ele resolve, nos dois cotejos, para um diretório comum não secreto — o texto cortado não reproduz o prefixo com barra do diretório desconhecido nem área de segredos |
| 469:13 | ConditionalExpression | `false` | Equivalente: sem `=` no token, eq é -1 e slice(eq + 1) é slice(0), a própria string — os dois ramos produzem o mesmo valor |
| 470:8 | EqualityOperator | `eq <= 0` | Equivalente: `=` na posição 0 não ocorre em palavras de shell tokenizadas (seria prefixo de atribuição ou texto literal sem efeito), então `< 0` e `<= 0` coincidem |
| 472:21 | StringLiteral | `` | Mensagem: só o texto do deny de leitura de segredo em diretório desconhecido |
| 485:4 | MethodExpression | `v.split("/")` | Equivalente: o split mutado afetaria só a contagem de componentes; os casos de um e dois componentes são cobertos e componentes extras não mudam o some() |
| 490:21 | StringLiteral | `` | Mensagem: só o texto do deny de leitura de segredo com HOME reatribuído |
| 499:44 | StringLiteral | `` | Mensagem: só o texto do ask de comando maior que MAX_CMD |
| 502:42 | StringLiteral | "" | Mensagem: só o texto do deny de fork bomb |
| 505:22 | StringLiteral | "" | Mensagem: só o texto do ask de uso de $IFS |
| 515:31 | ConditionalExpression | `true` | Inalcançável: a reanálise de heredoc em substituição exige `<<` dentro do corpo e heredoc ausente no texto externo ao mesmo tempo; o primeiro checkBash do corpo já analisa o mesmo conteúdo, tornando a segunda passagem redundante nos casos alcançáveis |
| 535:90 | StringLiteral | "Stryker was here!" | Equivalente: nem `""` nem o texto mutado constam de PATH_CONSUMERS (xargs/read/parallel/shells); basename de qualquer um dos dois está fora do conjunto e feeds é false nos dois |
| 545:7 | ConditionalExpression | `false` | Equivalente: prevNames é reiniciado em todo segmento não piped; o nome só é lido pela regra de pipe de download, que depende de `<fetch>` adicionado dentro de checkSegment, não do nome adicionado aqui |
| 545:7 | ConditionalExpression | `true` | Equivalente: adicionar o nome mesmo quando undefined não muda o conjunto de nomes observado pela regra de pipe (undefined nunca é `<fetch>` nem comando) |
