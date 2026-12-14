# Upstream do Pi depois do último sync: alavancas para o TB 2.1 (2026-12-14)

Pesquisa pedida durante o goal de 2026-12-13 (`docs/bench/goal-2026-12-13.md`, fase 2, passo 4, "repos de Pi"), feita
pelo `upstream-scout` (bg-367eef70) em 2026-12-14 por volta das 02:50. O relatório do pesquisador, em inglês, está em
`docs/bench/goal-2026-12-13/pesquisa/upstream-scout-handback.txt` e este arquivo o transcreve. O veredito do
pesquisador é `pending`. SHAs, caminhos, trechos e identificadores seguem o relatório, sem reescrita.

## Perguntas

Quais commits do Pi (upstream) que o Nycode ainda não sincronizou poderiam mudar o desempenho do agente headless em
tarefas curtas de terminal (Terminal-Bench 2.1, Claude Sonnet 5.5, esforço medium, `nycode -p` ou modo json)?

Faixa: o último commit sincronizado é U = `e4fb954553cc` (2026-12-03, primeira tag v1.9.0; título de
`docs/fork/syncs/2026-12-03-b31a891949ca.md`). O `upstream/main` é `e5f16d57a3` (2026-12-14, depois de v1.10.0).
`git rev-list --count U..upstream/main` dá 2551 commits depois de U (o pedido dizia 2446; o fetch moveu a ponta). Nos
caminhos centrais (`packages/agent/src`, `packages/coding-agent/src/core`, `packages/ai/src/providers`,
`packages/ai/src/api`) são 33.

Por que importa: o braço de referência é o Pi 1.8.0 e fica fixo. Uma correção do upstream que o Nycode não tem só é
alavanca onde o defeito dela atinge as tarefas.

## Achados verificados

"Tag" é a primeira tag que contém o commit. "Não lançado" é depois de v1.10.0. O `origin/main` do Nycode estava em
`6f66a75b17` (2026-12-13) e tem outra estrutura de diretórios (`core/tools/path-resolution.ts`,
`core/tools/read/read.ts`, `core/prompt-cache/cache-stats.ts`, `api/anthropic/anthropic-convert.ts`). O Nycode não tem
os pacotes `durable`, `chord` nem `apps/`. `packages/agent/src` não tem commit desde U além de release e changelog.
`src/modes` tem 12 commits, nenhum em `print-mode.ts`, `json-event.ts` nem `rpc/` (Radius intro, Mermaid, rank e
rótulo de modelo, atalhos e afins).

- `9a71cb5697` (12-10, v1.9.1), "name the model in the system prompt (#12969)", prompt de sistema.
  - O Nycode não tem: `git grep 'powered by the model\|<model>' origin/main -- packages/` não acha nada.
  - Efeito: cerca de 30 tokens a mais de entrada no prefixo fixo. Acerto: sem evidência para o Sonnet.
  - Evidência: o hunk `if (model) promptSections.model = renderModel(model)`, antes de `<cwd>`. Comentário no código:
    "Some models (Qwen4) reason far less on agent turns when the prompt does not name them."
- `ab248388f6` (12-11, v1.10.0), "name the current model in the prompt extensions see", prompt de sistema.
  - O Nycode não tem (depende de `9a71cb5697`). Efeito: nenhum.
  - Evidência: só importa para extensões que refazem o prompt depois de uma troca de modelo.
- `4377bdf8cc` (12-11, v1.10.0), "Anthropic OAuth requests can keep tool names" (`claudeCodeToolNames`), ai/anthropic.
  - Parcial: o Nycode renomeia as ferramentas só quando `isOAuthToken`, em `anthropic-convert.ts:24,47,274,362,540`, e
    não tem opção de desligar.
  - Efeito: nenhum com chave de API; só a autenticação OAuth (assinatura) é afetada.
  - Evidência: mensagem e hunks do commit: `claudeCodeToolNames = isOAuth && options.claudeCodeToolNames !== false`,
    padrão verdadeiro, "The coding agent keeps renaming". O pesquisador não verificou qual credencial as execuções do
    TB usam.
  - Nota do orquestrador: as execuções do bench usam o token OAuth da assinatura Claude (`BENCH_CC_CREDENTIALS`,
    `bench/arms/oauth-token.sh`), e o padrão do commit mantém a troca de nomes de ferramenta no estilo Claude Code que o
    Pi 1.8.0 e o Nycode já fazem sob OAuth. Logo o commit não muda nada para os braços.
- `7d0211f53a` (12-12, não lançado), arquivos completados com `@` entram como caminho simples; as ferramentas de
  arquivo deixam de tirar o `@` inicial (ferramentas read/edit/write, caminho).
  - O Nycode não tem: ele tira o `@` em `core/tools/path-resolution.ts:41,49` e `fs/paths.ts:135`.
  - Efeito: nenhum a incerto. Só afeta o modelo que copia `@` para o caminho de uma ferramenta.
  - Evidência: texto do PR: com 18 modelos, "claude-haiku-4-5, minimax-m3.1-flash and gpt-5.6-luna still sent
    `@src/...`". O Sonnet não é citado. Depois da mudança, uma chamada com `@path` falha com ENOENT.
- `74be1a0143`, `0eff2eb149`, `b6ec420980`, `53128d97f5`, `ef38d6842d` (12-13, não lançado), busca de caminho de
  ferramenta (ERNDL-1783): primeiro o caminho como escrito, depois variantes de macOS e de espaço Unicode; abortável;
  ordem da fila do edit; URLs de arquivo (read/edit/ls/grep/find).
  - O Nycode não tem: `resolveReadPath` e `resolveReadPathAsync` em `core/tools/path-resolution.ts:52,86` usam a
    ordem antiga, com a normalização de espaço Unicode primeiro.
  - Efeito: nenhum.
  - Evidência: os hunks só acrescentam sondas `lstat` quando o caminho tem mais de uma grafia. Mensagens e changelog
    miram nomes de macOS e Unicode. Caminhos de contêiner são ASCII simples.
- `d71e7d693e` (12-11, v1.10.0), "cache-miss detection compares served model IDs", estatísticas de cache.
  - O Nycode não tem: `core/prompt-cache/cache-stats.ts:235,263,315` usam a chave `provider/model`.
  - Efeito: nenhum. É um rótulo de diagnóstico, não o que se envia.
  - Evidência: corrige um rótulo "after model switch" errado no github-copilot (#13009). Não muda o conteúdo da
    requisição.
- `4d1a0f0fa4`, `41579bb079`, `3b308631dd`, `d3a56cf947` (12-05 a 12-11, v1.9.0 / v1.10.0), codemode: namespaces numa
  seção de prompt `codemode`, `api()`, namespaces pendentes.
  - O Nycode não tem, e a seção não se aplica: `codemode` não é ferramenta padrão (`cli/args/help.ts:186`, "Add
    codemode to the default tools: --tools +codemode").
  - Efeito: nenhum nas execuções padrão.
  - Evidência: o pesquisador não verificou se o harness do TB liga o codemode.
- `3775f0fa27` (12-05, v1.9.0), MCP: verificação de declarabilidade, resumos.
  - Não se aplica. Efeito: nenhum.
  - Evidência: o TB 2.1 não tem servidores MCP (suposto, não verificado).
- `f710a8ba58`, `e89292e28a` (12-13, não lançado), cache de busca do shell no Windows;
  `POWERSHELL_TELEMETRY_OPTOUT=1` (ferramentas bash/powershell).
  - O Nycode não tem (`git grep POWERSHELL_TELEMETRY` não acha nada). Efeito: nenhum, só Windows.
  - Evidência: o commit diz "Linux and macOS: the lookup is returned unchanged". A mudança de telemetria é só para a
    ferramenta `powershell`.
- `ef78485a9d` (12-11, v1.10.0), remove duplicatas de arquivos de contexto e extensões pelo caminho real (carga de
  recursos).
  - O Nycode não tem. Efeito: nenhum.
  - Evidência: só afeta a carga duplicada de AGENTS.md e a chave da fila de mutação no Windows.
- `1174d0a046`, `699e93dfef` (12-04, 12-09, v1.9.0), impõe `supportsTemperature` e depois reverte (ai/catalog).
  - Não se aplica. Efeito: nenhum.
  - Evidência: a reversão cancela a mudança. As regras da família Anthropic ("Claude Opus 4.7+" recebe false) também
    foram revertidas.
- `7c02f8a91f`, `7df308e0b2`, `ef2c4592f0`, `f083a529f3`, `c789be9530`, `2fffbca540` (12-04 a 12-13, tags mistas),
  descarte do runtime OAuth, cabeçalho de uso na exportação, prompt de ssh, delta de atualização de pacote, aviso de
  atalhos (partida, TUI, exportação).
  - Não se aplica. Efeito: nenhum.
  - Evidência: nenhum roda em `-p` com chave de API.

Pulados, sem caminho Anthropic nem do TB: `d4464a67e6` (Bedrock fetch), `e456b5e5da` (Google AI Ultra), `1685f685f9`
(Qwen), `03808d77c7` (GPT-6.3), `6e65e748cd` e `266d816b65` (llama.cpp), `93b64ba7fd` e `1de78bdf0c` (rank e rótulo de
modelo), `a777bd5ff2` (login/Radius), `12efcedeb1` e `72e6db45af` (Radius), `cc2a1db91a`, `cd900da2b6` e `574ed1e87e`
(intro), `8577533cf1`, `119d5c9e15`, `a8dce15a0d`, `cd45ff1aa1` e `06e5d1f818` (TUI), `152dcc78f7` (shebang do Bun),
`b010ca7f05` (catálogo llama) e os commits de mcp stdio `06034b1552`, `11fa0516c3` e `99b4e678ea`.

Contagens do pesquisador:

- Examinados: 115 commits únicos (os 33 dos caminhos centrais, os de outros `packages/{agent,coding-agent,ai,mcp,
  codemode,schema,telemetry}/src|catalog`, os 12 de `modes` e 73 acertos de busca por mensagem, sem duplicatas).
- No escopo, com hunks abertos: 29 commits, os da lista acima.
- Pulados: cerca de 86.
  - Fora dos pacotes do Nycode (p4, p2, p3-windows, p4-mac, chord, durable, env, evals): 55.
  - Commits de release e de changelog `[Unreleased]`: 6.
  - Provedores não Anthropic ou catálogo: 9.
  - Só TUI, intro ou login: cerca de 10.
  - mcp stdio, Windows, ssh, launcher do Bun e afins, sem caminho do TB: cerca de 6.

## Conclusões para as hipóteses

Nenhum commit do upstream depois de U é alavanca de acerto, tokens, custo ou parede em execuções curtas de terminal.
Nenhum muda o prompt de sistema da Anthropic, o comportamento de bash/edit/write, retentativas, cache, esforço, motivos
de parada, recusas, compactação ou truncamento de saída de ferramenta. Os cinco principais candidatos do pesquisador,
nenhum deles alavanca:

1. `9a71cb5697` (seção do modelo no prompt): acrescentaria cerca de 30 tokens a um prefixo que já é cerca de 1.250
   tokens maior que o do Pi 1.8.0. O único benefício declarado é para o Qwen4, então no Sonnet só poderia subir a
   entrada.
2. `7d0211f53a` (`@` deixa de ser tirado): o Pi 1.8.0 tira o `@`, e a forense de custo e de perdas não mostra caminho
   com `@` numa execução que falhou. Portar faria um `@` perdido virar uma retentativa por ENOENT, uma resposta a mais.
3. Série de busca de caminho (`74be1a0143` e quatro outros): mira nomes de captura de tela do macOS e espaços Unicode.
   A forense das 20 tarefas não mostra falha por grafia de caminho, então não move acerto nem parede.
4. `4377bdf8cc` (manter nomes de ferramenta sob OAuth): só muda a requisição quando `isOAuthToken` é verdadeiro, e o
   p4 foi a motivação. Só importaria se o braço do TB usasse token de assinatura; ver a nota do orquestrador acima, que
   conclui que o padrão do commit não muda nada para os braços.
5. `d71e7d693e` (rótulo de cache-miss): não muda tokens nem custo, pois só corrige um rótulo de diagnóstico do
   github-copilot.

Decisão: nenhuma hipótese nova.

## Consultas

Todas somente leitura, a partir de `/home/marcio/source/nycode`:

- `git fetch upstream --tags --prune`; `git rev-parse refs/remotes/upstream/main`; U tirado do registro mais novo de
  `docs/fork/syncs/`.
- `git log --format … U..upstream/main -- packages/agent/src packages/coding-agent/src/core
  packages/ai/src/providers packages/ai/src/api`: 33 commits.
- A mesma faixa para `packages/coding-agent/src/modes`, `packages/ai/src`, `packages/ai/catalog`, `packages/agent`,
  `packages/coding-agent/src`, `packages/coding-agent/resources`, `packages/mcp`, `packages/codemode`,
  `packages/schema`, `packages/telemetry` e `packages/coding-agent/src/{extensions,cli,utils}`, menos os 33.
- `git log -i -E --grep 'system prompt|bash|read|edit|write|grep|find|ls tool|retry|retries|prompt cach|cache|thinking|
  effort|stop reason|stopReason|refus|compact|truncat' U..upstream/main`: 73 acertos.
- `--grep 'anthropic|claude|sonnet|opus'`.
- `--grep 'print mode|json mode|headless|--print|mode json|non-interactive|rpc mode|timeout|sigterm|exit'`.
- `--grep 'terminal-bench|terminal bench|tbench'` em `upstream/main`: nenhum acerto.
- `git show` de cada commit aberto, `git tag --contains` para as primeiras tags e `git branch -r --list 'upstream/*'`.
- No `origin/main`, `git grep` por `powered by the model|<model>`, `normalizeUnicodeSpaces|stripAtPrefix|
  resolveReadPath`, `claudeCodeToolNames|toClaudeCodeName`, `responseModel` em `cache-stats.ts`,
  `POWERSHELL_TELEMETRY`, `cacheShellConfig` e as configurações e padrões do `codemode`.
- Arquivo lido: `/home/marcio/.local/state/bench/goal11-tools/forensics-r3-pre-losses.md`. Não se rodou `gh issue
  view`: os corpos dos commits e dos PRs já traziam a evidência. O diretório da rodada cega não foi aberto.

## Lacunas

- Ramos antigos do upstream, todos sem merge e fora de U..main, que casam com os termos da busca só pelo nome; os
  diffs não foram abertos:
  - `feat/cache-friendly-compaction`: último commit em 2026-10-02.
  - `tail-compaction`: 2026-10-06.
  - `fix/edit-refuse-non-utf8`: 2026-11-06.
  - `fix/handle-empty-usage-anthropic-message-delta`: 2026-07-13.
  - `fix/issue-6647-retry-summary-requests`: 2026-07-20.
  - `async-file-tools`: 2026-05-22.
- Os commits de p4, chord e durable que a busca por mensagem pegou não foram lidos por inteiro; foram pulados pelo
  caminho (pacotes ausentes do Nycode).
- "O TB 2.1 não tem MCP" é suposição, não verificada.
- Não se verificou se o harness do TB liga o codemode.
- Qual credencial as execuções do TB usam ficou sem verificar pelo pesquisador; a nota do orquestrador trata disso.
- "Não achei" significa que estas buscas não acharam nada, não que o upstream não tenha a mudança.
