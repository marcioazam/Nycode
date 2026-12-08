# Justificativas — bash/commands.ts (lane bash-commands)

Mutantes de `StringLiteral` de texto de mensagem/motivo justificados em bloco: 28
(os testes conferem a decisão `ask`/`deny`, nunca a redação).

| Linha:col | Operador | Mutação | Motivo |
|---|---|---|---|
| 33:2 | StringLiteral | `"Stryker was here!"` | Ambiente: sem o membro vazio a raiz ainda é coberta quando home é absoluta; só difere quando a home expandida não é absoluta. |
| 55:22 | StringLiteral | `""` | Equivalente: normPath só recebe caminhos já absolutos neste fluxo; para eles `startsWith("")` e `startsWith("/")` são ambos verdadeiros. |
| 72:7 | ConditionalExpression | `true` | Equivalente: com `end < 1`, `charAt(end - 1)` devolve `""`, nunca `"/"`, então o laço para no mesmo ponto. |
| 72:19 | MethodExpression | `t` | Equivalente: normpath já remove barras finais antes; a exceção é a raiz, caso em que `t === "/"` ainda remove como o original. |
| 73:12 | ConditionalExpression | `true` | Equivalente: com `end < 2`, `charAt(end - 2)` devolve `""`, nunca `"/"`, então o laço para no mesmo ponto. |
| 84:44 | StringLiteral | `""` | Equivalente: o fallback `"/"` só ocorre com base de só barras e resto vazio; normalizeAbsolute reduz `"/"` e `""` ao mesmo resultado catastrófico. |
| 88:9 | ConditionalExpression | `false` | Equivalente: um candidato vazio já foi aceito antes por CATASTROPHIC_ROOTS, portanto essa disjunção é redundante. |
| 88:23 | StringLiteral | `"Stryker was here!"` | Equivalente: o candidato vazio deixaria de ser reconhecido aqui, mas já foi aceito antes por CATASTROPHIC_ROOTS. |
| 110:6 | BlockStatement | `{}` | Ambiente: só difere quando o usuário corrente não está em /etc/passwd mas os.userInfo expõe home absoluta para ele. |
| 112:7 | ConditionalExpression | `false` | Ambiente: só difere quando o usuário corrente não tem entrada em /etc/passwd e é consultado por `~usuário`. |
| 112:33 | MethodExpression | `info.homedir.endsWith("/")` | Ambiente: exige o usuário corrente ausente de /etc/passwd; só então startsWith e endsWith da home podem divergir. |
| 112:57 | StringLiteral | `""` | Ambiente: exige o usuário corrente ausente de /etc/passwd; nesse host uma home relativa passaria a ser aceita. |
| 116:6 | ConditionalExpression | `false` | Ambiente: o fallback de root só é distinguível se /etc/passwd não tiver uma entrada utilizável para root. |
| 116:15 | StringLiteral | `""` | Ambiente: trocar `root` só é distinguível se /etc/passwd não resolver root antes desse fallback. |
| 116:30 | StringLiteral | `""` | Ambiente: o caminho fallback `/root` só importa se /etc/passwd não resolver root antes desse fallback. |
| 123:6 | ConditionalExpression | `true` | Ambiente: com normHome undefined a chamada passa a acessar startsWith de undefined; só se alcança quando a home expandida não é absoluta. |
| 129:6 | ConditionalExpression | `false` (guarda inteira) | Equivalente: inputs fora de `/~$` que ela rejeita também chegam ao fim sem casar prefixo e devolvem false. |
| 129:6 | ConditionalExpression | `false` (igualdade com vazio) | Equivalente: para input vazio o restante da função também devolve false porque nenhum prefixo `/`, `~` ou `$HOME` casa. |
| 129:6 | LogicalOperator | `&&` | Equivalente: input vazio e caractere inicial fora de `/~$` são condições mutuamente exclusivas no resultado false. |
| 129:16 | StringLiteral | `"Stryker was here!"` | Equivalente: se o input vazio não for interceptado, nenhum ramo posterior casa e a função devolve false do mesmo jeito. |
| 131:38 | StringLiteral | `""` | Ambiente: só difere quando HOME ou a entrada passwd da home não é absoluta; no ambiente dos testes ela é absoluta. |
| 137:15 | EqualityOperator | `slash <= 0` | Equivalente: indexOf começa na posição 1, portanto slash nunca é 0; `< 0` e `<= 0` coincidem. |
| 140:7 | ConditionalExpression | `false` | Equivalente: ao desviar, resolveTildeUser("") devolve a mesma home absoluta ou undefined; undefined cai no mesmo retorno fail-closed do ramo removido. |
| 140:15 | StringLiteral | `"Stryker was here!"` | Equivalente: desviar a tag vazia leva ao mesmo resolveTildeUser("") e, para home não absoluta, ao mesmo retorno fail-closed. |
| 140:19 | BlockStatement | `{}` | Equivalente: remover o ramo da tag vazia leva ao mesmo resolveTildeUser("") e, para home não absoluta, ao mesmo retorno fail-closed. |
| 141:8 | ConditionalExpression | `false` | Ambiente: esse ramo de falha fechada só existe quando a home expandida não começa por `/`. |
| 141:28 | StringLiteral | `""` | Ambiente: startsWith("") suprime a falha fechada só no host com home não absoluta. |
| 141:41 | BooleanLiteral | `staysStrictlyInsideAnchor(rest)` | Ambiente: inverter a negação só é observável no host com home não absoluta, único caminho desse ramo. |
| 161:7 | ConditionalExpression | `false` | Ambiente: esse ramo de falha fechada só existe quando a home expandida não começa por `/`. |
| 161:27 | StringLiteral | `""` | Ambiente: startsWith("") suprime a falha fechada só no host com home não absoluta. |
| 161:40 | BooleanLiteral | `staysStrictlyInsideAnchor(rest)` | Ambiente: inverter a negação só é observável no host com home não absoluta, único caminho desse ramo. |
| 391:12 | StringLiteral | `""` | Equivalente: `-t` de cp já é tratado antes pelo ramo especial de target-directory; a entrada em COPY_VALUE_OPTS nunca é alcançada. |
| 391:18 | StringLiteral | `""` | Equivalente: `--target-directory` de cp já é tratado antes pelo ramo especial; a entrada em COPY_VALUE_OPTS nunca é alcançada. |
| 427:47 | StringLiteral | `"Stryker was here!"` | Ambiente: só difere quando expanduser("~") termina em `/`; o HOME controlado pelo runner não termina assim. |
| 427:82 | StringLiteral | `""` | Ambiente: o fallback só é observável com HOME formado só por barras, condição que exige controlar o ambiente do processo. |
| 429:47 | StringLiteral | `"Stryker was here!"` | Ambiente: só difere quando expanduser("~") termina em `/`; o HOME controlado pelo runner não termina assim. |
| 429:85 | StringLiteral | `""` | Ambiente: o fallback só é observável com HOME formado só por barras, condição que exige controlar o ambiente do processo. |
| 431:76 | StringLiteral | `""` | Equivalente: com cwd de só barras, o caminho vazio é reconstituído como raiz por join/abspath; nenhum dos dois resultados é segredo. |
| 432:13 | ConditionalExpression | `true` | Equivalente: para todo raw que não começa com `~`, expanduser(raw) é identidade; entrar sempre no ramo não muda candidate. |
| 432:28 | StringLiteral | `""` | Equivalente: startsWith("") entra no mesmo ramo, mas para raw sem `~` expanduser(raw) é identidade. |
| 442:41 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny e a regra secret.bash-read permanecem. |
| 446:20 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny e a regra secret.bash-read permanecem. |
| 449:45 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny e a regra secret.bash-read permanecem. |
| 443:6 | ConditionalExpression | `true` | Equivalente: sem glob o caminho existente expande para ele mesmo; se for segredo já foi negado antes, e se não for nenhum match novo é segredo. |
| 480:51 | ConditionalExpression | `true` | Equivalente: quando já há posicional ele é o script; pular outro subcomando posterior não altera o conjunto de operandos retornados. |
| 493:16 | EqualityOperator | `eqAt <= 0` | Equivalente: tokens desse ramo começam com `--`, então `=` nunca está no índice 0; `< 0` e `<= 0` coincidem. |
| 494:16 | EqualityOperator | `eqAt <= 0` | Equivalente: tokens desse ramo começam com `--`, então `=` nunca está no índice 0; `< 0` e `<= 0` coincidem. |
| 499:30 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 499:30 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 508:30 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 508:30 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 511:30 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 511:30 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 512:9 | ConditionalExpression | `true` | Equivalente: na fronteira não há segundo argumento real para consumir; o incremento extra só ultrapassa o fim e o laço termina igual. |
| 512:9 | EqualityOperator | `i + 1 <= args.length` | Equivalente: na fronteira não há segundo argumento real para consumir; o incremento extra só ultrapassa o fim e o laço termina igual. |
| 514:30 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 514:30 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 518:17 | MethodExpression | `a` | Equivalente: manter o `-` inicial só adiciona um caractere desconhecido no início do cluster; as letras seguintes e seus valores colados ficam nas mesmas posições relativas. |
| 524:24 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 524:24 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 539:24 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 539:24 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 578:28 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 578:28 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 604:29 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 604:29 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 607:31 | MethodExpression | `a` | Equivalente: nesse ramo `a` começa com `-`, nunca com `t`; incluir esse primeiro caractere não altera o contains("t"). |
| 609:28 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 609:28 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 615:16 | EqualityOperator | `eqAt <= 0` | Equivalente: tokens analisados nesse ramo começam com `-`, então `=` nunca está no índice 0; `< 0` e `<= 0` coincidem. |
| 617:15 | EqualityOperator | `eqAt > 0` | Equivalente: tokens analisados nesse ramo começam com `-`, então `=` nunca está no índice 0; `>= 0` e `> 0` coincidem. |
| 622:27 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 622:27 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando a opção já é o último argumento; incrementar ou não não muda operandos porque o laço termina. |
| 624:7 | ConditionalExpression | `true` | Equivalente: hasTargetDir só pode ser verdadeiro para cp ou mv porque o parsing que o define está restrito a esses comandos. |
| 625:24 | ConditionalExpression | `true` | Equivalente: com zero ou um posicional, slice(0, -1) também devolve lista vazia; o resultado é o mesmo do fallback vazio. |
| 635:37 | ConditionalExpression | `true` | Equivalente: a diferença só ocorre quando `-o`/`+o` já é o último argumento; incrementar ou não não muda o resultado porque o laço termina. |
| 635:37 | EqualityOperator | `i + 1 <= args.length` | Equivalente: a diferença só ocorre quando `-o`/`+o` já é o último argumento; incrementar ou não não muda o resultado porque o laço termina. |
| 661:61 | ConditionalExpression | `true` | Equivalente: tratar o primeiro `--` como opção de sinal já avança o índice para depois dele; o salto posterior produz os mesmos targets. |
| 661:77 | StringLiteral | `""` | Equivalente: o primeiro `--` é pulado por um dos dois caminhos, e um `--` retido nunca é target `1`/`-1` consultado depois. |
| 662:6 | ConditionalExpression | `false` | Equivalente: não pular `--` só o mantém na lista; a decisão consulta apenas os alvos `1` e `-1`, que continuam presentes. |
| 662:41 | StringLiteral | `""` | Equivalente: não reconhecer `--` só o mantém na lista; a decisão consulta apenas os alvos `1` e `-1`, que continuam presentes. |
| 712:3 | ConditionalExpression | `true` | Equivalente: com positional vazio positional[0] é undefined e nunca é `"0"` nem `"6"`; a última conjunção falha igual. |
| 712:3 | EqualityOperator | `positional.length >= 0` | Equivalente: com positional vazio positional[0] é undefined e nunca é `"0"` nem `"6"`; a última conjunção falha igual. |
| 674:41 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 675:36 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 677:24 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 679:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 681:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 683:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 689:23 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 691:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 693:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 695:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 697:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 699:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 705:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 707:23 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 709:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 715:23 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 718:79 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 719:36 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 721:22 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 727:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 730:67 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
| 733:81 | StringLiteral | `""` | Mensagem: o argumento só compõe a redação de selfKillMessage; a decisão deny permanece. |
| 736:23 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 738:22 | StringLiteral | `` | Mensagem: só muda a redação do motivo; a decisão ask permanece. |
| 747:23 | StringLiteral | `""` | Mensagem: só muda a redação do motivo; a decisão deny permanece. |
