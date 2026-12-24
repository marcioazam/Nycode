# Ciclo 20 (2026-12-21): o upstream depois do último sync, exploratório, sem hipótese

Scripts e saídas: `docs/bench/goal-2026-12-18/analise/ciclo-20/` (cada script, saída e texto com `.txt` no fim do nome; `.json`, `.jsonl`, `.csv` e `.diff` ficam como são).

Leitura só do git e das trajetórias guardadas; nenhuma execução, nenhum gasto. Lane só leitura `bg-9476afcf`
(upstream-scout, brief `lanes/brief-upstream-c20.md` `42f4cd2c84eeb782`) e duas contagens minhas nas trajetórias do
braço `nycode` da rodada (i) do TB (`g18-round-i-tb21-7423f7fe2fa2/arms/nycode/harbor/*/agent/trajectory.json`, 324):
`analise/ciclo-20/tool-names.sh` (`d671c1926198136e`), saída `tool-names.out` (`524a70770be1d198`).

## Pergunta

O upstream lançou v1.9.0, v1.9.1 e v1.10.0 depois do último sync do Nycode (`e4fb954553cc`, 2026-12-03): 112 commits
em `packages/agent`, `packages/coding-agent` e `packages/ai`. Algum muda o que uma execução headless faz no TB (texto
do sistema, ferramentas, laço, novas tentativas, compactação, pedido à Anthropic) e falta no Nycode? Previsão escrita
antes (status 19:08): 0 a 2 mudanças com efeito possível, nenhuma grande, porque o Pi 1.8.0, anterior a elas, fica
6,8 pp abaixo do Nycode no TB.

## O que os dados mostram

- O changelog do `coding-agent` de 1.9.0 a 1.10.0 e a triagem dos 112 commits não trazem mudança de prazo do bash,
  processo em segundo plano, corte de saída, novas tentativas, condição de parada, compactação nem campo do pedido à
  Anthropic. Cerca de 90 commits são catálogo de modelos e login, TUI, testes, release e pacote.
- Com efeito possível segundo a lane, e o que as trajetórias dizem:
  - Erro de chamada direta a ferramenta só do codemode (`c97567e53d`) e a descrição mais curta do codemode
    (`41579bb079` e seguintes): nas 324 trajetórias o Nycode chama só `bash` (2.200), `read` (235), `write` (14) e
    `edit` (3); nenhuma chamada a ferramenta do codemode e nenhum erro de ferramenta não encontrada. Sem efeito no TB.
  - `@` no começo do caminho deixa de ser tirado (`7d0211f53a`): nenhum caminho começando com `@` nos argumentos de
    `read`/`write`/`edit` das 324 trajetórias.
- Efeito baixo: seção `<model>` no prompt de sistema (`9a71cb5697`; a evidência do upstream é de um modelo local
  pequeno que pulava o raciocínio, nada sobre Claude); caminhos com espaço Unicode; nome do arquivo na nota de imagem.

## Decisão: sem hipótese

Nada do upstream recente explica ou fecha a lacuna do TB contra o CC. A previsão se confirma no limite de baixo (0
mudanças com efeito no TB headless). Pela regra do repositório (`.nycode/skills/upstream-sync.md`), essas mudanças
entram no próximo sync completo; nenhum porte isolado foi pedido.
