## GOAL: implementar a onda 1 do backlog Kimi Code x nycode

A auditoria (Fases 0-4) está concluída na branch `docs/kimicode-vs-nycode-audit` (PR #461, só documentação). Este prompt é
o ponto de partida para a implementação e só vale com autorização explícita do dono para a onda.

Antes de agir, leia em `docs/audits/kimicode-vs-nycode/` os arquivos `STATUS.md`, `backlog.md`, `plano-execucao.md` e os
achados da onda. Onda 1 (classe A, independentes): achado 01 (edit recusa não UTF-8, read decodifica UTF-16), achado 10
item 1 (TUI corta linha larga em vez de cair) e achado 13 (timeout parcial e `EAGAIN` na busca, teto central de resultado,
retry estrutural).

Regras: uma branch e um PR por achado a partir da `origin/main` atual; TDD (teste vermelho antes da correção); `npm run
check` e `./test.sh` antes de cada commit; cobertura do diff ≥ 80%; commits `fix(coding-agent): ...` ou `fix(tui): ...` com
caminhos explícitos, nunca `git add -A`; PR sem merge até o dono pedir. Não altere nada fora dos arquivos que o achado
lista; registre resultado e desvios no `STATUS.md` desta auditoria.
