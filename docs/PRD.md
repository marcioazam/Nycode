# PRD do Nycode

Documento curto de produto. Detalhes e números ficam nas fontes citadas; aqui ficam o objetivo e os limites que
decidem o que entra.

## Problema

Agentes de código no terminal pagam caro por acerto: o agente de origem sem harness é barato e resolve menos; o Claude
Code resolve mais e custa mais. Harnesses montados fora do agente (wrapper, patches, diretório de configuração separado) quebram a cada
atualização e são difíceis de reproduzir.

## Usuários

- Desenvolvedores que usam um agente de código no terminal, com seus próprios provedores e chaves.
- O mantenedor, que mede o produto em benchmarks e decide por acerto primeiro e custo segundo.

## Objetivo e métricas

Custo próximo do agente de origem sem harness, acerto pelo menos igual ao do Claude Code (`README.md`, "Why Nycode").

| métrica | como medir | fonte |
|:-|:-|:-|
| tarefas resolvidas | suítes de 42 tarefas, 12 difíceis e Terminal-Bench 2.0, mesmo modelo nos braços | `bench/`, `docs/bench/RUNBOOK.md` |
| custo por tarefa resolvida | mesmas rodadas | idem |
| decisão | diferença com intervalo; "à frente" só com probabilidade ≥ 0,80 | `README.md`, "Benchmarks" |

Prioridade do dono (2026-12-21): acerto primeiro, custo segundo (não inferioridade de US$/acerto com margem 1,25);
velocidade vem depois.

## Escopo

- **Núcleo** mínimo e extensível (`CONTRIBUTING.md`, "Philosophy"): o que não precisa estar no núcleo vira extensão.
- **Harness embutido**: extensões `builtin:<nome>` e recursos em `packages/coding-agent/resources`, num binário único
  sem Node.js; o núcleo só muda num ponto de mudança documentado.
- **Pessoal**: a política de cada usuário mora em `~/.nycode/agent`, nunca no produto
  (`harness/decisoes-nucleo-harness-pessoal-2026-11-24.md`, D0).
- **Harness do repositório**: skills, agentes, hooks e rules para desenvolver este repositório; não vai no binário
  (`harness/repo-harness-sota-2026-11-26.md`).

## Fora de escopo

- Publicar no npm (só binários nas GitHub Releases).
- Peças de gosto pessoal ou de serviço específico dentro do produto (`specs/0005-core-scope.md`).
- Compatibilidade retroativa que ninguém pediu (`AGENTS.md`).

## Restrições

- Beta na linha `2.0.x`; o comportamento ainda pode mudar.
- Fork: sincronizações com o upstream seguem `migration/nycode-core/08-sincronizacao-upstream.md`.
- Toda mudança passa pelos gates do repositório (`AGENTS.md`, "Commands"; `ci-local.md`).
