# E2E live opt-in

## O que é

Uma rodada curta de smokes reais do produto: o `nycode` do checkout (braço `bench/arms/nycode`) fala com o modelo de verdade e cada smoke checa, de forma determinista, uma saída observável. É o complemento pago da suíte E2E offline (`docs/specs/0013-suite-e2e.md`), que roda contra um LLM falso. Não é benchmark de qualidade: não pontua o modelo, só prova que o caminho real (autenticação, provedor, streaming, ferramentas, sessão) funciona.

Dez smokes, cada um com o cwd num diretório temporário com seus fixtures:

| Smoke | O que prova | Checagem |
|---|---|---|
| `text_exact` | resposta de texto no `-p` | stdout é exatamente o texto pedido |
| `json_events` | `--mode json` | JSONL puro, cabeçalho `session`, `agent_start`, `message_end`, `agent_end`, `agent_settled` e o texto no `message_end` do assistente |
| `tool_write` | ferramenta write | o arquivo existe com o conteúdo pedido |
| `tool_read` | ferramenta read | a palavra-código do fixture aparece na resposta |
| `tool_edit` | read e edit | o arquivo do fixture foi alterado como pedido |
| `tool_bash` | ferramenta bash | o comando deixou o arquivo no disco |
| `tool_grep` | grep | a resposta nomeia só o arquivo com a ocorrência |
| `session_continue` | `-c` | a segunda execução lembra a palavra-código da primeira |
| `thinking_low` | `--thinking low` | a resposta aritmética está certa |
| `rpc_prompt` | `--mode rpc` | `prompt` aceito, `agent_settled` e o texto no `message_end` |

Toda falha é fail-closed: saída de código diferente de zero, tempo esgotado (300 s por passo), checagem que falha ou smoke sem custo legível contam como falha.

## Comando

```bash
NYCODE_E2E_LIVE=1 python3 -m bench.e2e_live --budget-usd 2 [--model anthropic/claude-haiku-5-5] [--out DIR] [--dry-run]
```

- Sem `NYCODE_E2E_LIVE=1`, sai com código 2 e uma mensagem.
- `--budget-usd` é obrigatório; acima de 2 ou não positivo, código 2.
- `--dry-run` lista os smokes e o orçamento, sem chamar nada e sem gastar.
- Código de saída 0 quando todos passam, 1 quando algum falha ou fica "não rodado".

Cada execução passa ao braço `--session-dir` dentro do diretório temporário do smoke, `--max-budget-usd` igual ao saldo restante menos o que os passos anteriores do mesmo smoke já gastaram e `--bypass` (o cwd é descartável, cada smoke restringe `--tools` e o braço descarta `--settings`). O braço monta o stage com HOME descartável, faz o build se faltar e lê o token OAuth em tempo de execução; o runner nunca lê nem copia credenciais.

## Orçamento e custo

- Teto duro de US$ 2 por rodada (`--budget-usd`).
- O custo vem dos arquivos de sessão: soma de `usage.cost.total` das mensagens do assistente (mais entradas `usage` avulsas, que a sessão também cobra).
- Antes de cada smoke, se o gasto acumulado já atingiu o orçamento, os restantes viram "não rodado" e o código de saída é 1.
- Antes de cada passo depois do primeiro, o runner lê o gasto do smoke nos arquivos de sessão: se é ilegível ou já cobre o saldo, o smoke para e falha. Um passo que retoma a sessão (`-c`) tem o gasto anterior contado de novo pelo próprio braço: o teto fica mais estrito, nunca acima do saldo.
- Gasto desconhecido é fail-closed: um smoke cujo custo não se lê conta como o orçamento inteiro, e os restantes viram "não rodado" (motivo "spend of <smoke> unknown").
- Relatório JSON em `--out`, ou em `~/.local/state/bench/e2e-live/<data>.json`: modelo (e se foi sobrescrito), versão (`git rev-parse HEAD`), orçamento, total e, por smoke, `ok`, `status`, segundos, custo e motivo. O resumo vai ao stdout.

## Modelo

Fixado na constante `PINNED_MODEL` (`bench/e2e_live/smokes.py`): `anthropic/claude-haiku-5-5`. `--model` o troca, e o relatório registra `model_overridden: true`.

## Por que fica fora do CI

Gasta tokens reais e depende de uma conta OAuth do dono. O CI nunca recebe credencial nem define `NYCODE_E2E_LIVE`. Os testes do runner (`bench/e2e_live/test_e2e_live.py`) rodam offline com um braço falso (`BENCH_E2E_LIVE_ARM`) e entram no pytest do bench sem gasto.

## Execuções

Preenchida pela sessão principal depois de cada rodada paga. O custo é o preço de catálogo das mensagens
(`usage.cost.total`); a conta `claude` é OAuth de assinatura, sem cobrança por token.

| Data | Versão (HEAD) | Modelo | Passou | Custo (US$) | Relatório |
|---|---|---|---|---|---|
| 2026-12-11 14:25 a 14:27 UTC | `afc7c4a1e` | `anthropic/claude-haiku-5-5` (fixado) | 10 de 10 | 0,0077 de 2 | `~/.local/state/bench/e2e-live/20261211T142751Z.json` (local, não versionado; resumo abaixo) |

Rodada de 2026-12-11, por smoke (segundos e custo em US$):

| Smoke | Segundos | Custo |
|---|---|---|
| `text_exact` | 39,7 | 0,00075 |
| `json_events` | 4,7 | 0,00009 |
| `tool_write` | 12,8 | 0,00092 |
| `tool_read` | 45,5 | 0,00094 |
| `tool_edit` | 11,5 | 0,00132 |
| `tool_bash` | 4,1 | 0,00089 |
| `tool_grep` | 3,3 | 0,00106 |
| `session_continue` | 9,3 | 0,00017 |
| `thinking_low` | 17,6 | 0,00009 |
| `rpc_prompt` | 3,8 | 0,00147 |

Notas da rodada: carga da máquina 41 no início (24 threads). Os tempos de `text_exact` e `tool_read` incluem a
montagem de um stage do braço (`npm ci` e build no checkout): o primeiro para o HEAD limpo e o segundo, `-dirty`,
porque um arquivo de teste rastreado foi editado durante a rodada. O `src` era o do HEAD nos dois stages e o overlay
foi o mesmo (`63926cbe08a87904`).
