# Docs do Nycode

Ponto de entrada da documentação. Lido sob demanda: o `AGENTS.md` aponta para cá em vez de repetir o mapa, porque
visões gerais do repositório num arquivo de contexto sempre carregado não ajudam o agente e custam tokens em toda
tarefa (Gloaguen et al., arXiv:2602.11988 v3, 2026-09-29).

## Fluxo guiado por docs

1. Antes de mudar comportamento, leia o que governa a área: `PRD.md` (o produto e seus limites), `ADR.md` (decisões
   em vigor) e a spec da área em `specs/`, se houver.
2. Defina o aceite observável antes do código: o que o usuário vê ou o que um comando prova.
3. Mude spec, código, testes e docs na mesma mudança. Uma decisão nova ou revertida vira entrada no `ADR.md`.
4. Um fato não óbvio confirmado no caminho (armadilha, comportamento de ferramenta, causa de falha) vai para
   `MEMORY.md`, com data e evidência.

## Arquivos e pastas

| caminho | o que é |
|:-|:-|
| `PRD.md` | produto: problema, usuários, objetivo, métricas, escopo e o que fica fora |
| `ADR.md` | registro de decisões: índice das decisões em vigor e formato das novas |
| `MEMORY.md` | memória versionada do repositório: fatos verificados que evitam erro repetido |
| `specs/` | specs numeradas de comportamento (`NNNN-tema.md`) |
| `harness/` | decisões e pesquisas do harness (o que vem embutido no binário e o do repositório) |
| `harness/research/` | registros de pesquisa com fontes |
| `migration/nycode-core/` | plano da migração para o núcleo; `11-decisoes-e-pendencias.md` tem as decisões D-01 em diante |
| `bench/` | benchmarks; `RUNBOOK.md` diz como rodar e quais referências já existem |
| `fork/` | relação com o upstream e sincronizações |
| `audits/`, `perf/` | auditorias e medições pontuais |
| `ci-local.md` | verificação local (`verify-all.sh fast\|check\|pr\|full`) e gates quando o CI remoto não roda |
| `claude-code-compat.md` | compatibilidade com o formato do Claude Code |

## Mapa do repositório

Pacotes (`packages/`, workspace npm, `@nycode/*`):

| pacote | papel |
|:-|:-|
| `ai` | API única de LLM, descoberta de modelos, provedores; catálogo em `ai/catalog/` |
| `agent` | agente de uso geral: transporte, estado, anexos |
| `coding-agent` | o CLI `nycode`: ferramentas, sessões, modo interativo, extensões embutidas, `resources/` |
| `tui` | biblioteca de interface de terminal com renderização diferencial |
| `mcp` | cliente Model Context Protocol |
| `codemode` | execução JavaScript em sandbox que só chama ferramentas injetadas |
| `chord` | runtime de objetos entre processos (Chord v2, em fatias: `chord/docs/slices.md`) |
| `durable` | runtime durável de conversas, tarefas e documentos |
| `env` | ambientes remotos de execução do Durable (daemon via SSH) |
| `schema` | validação JSON Schema sem `eval` |
| `telemetry` | contratos de telemetria neutros de fornecedor |
| `evals` | avaliações |

Apps (`apps/`, fora do `npm run check` e do `./test.sh` da raiz): `p2` (protótipo experimental), `p2-mac` (cliente
macOS do p2), `p3` (Nycode Roam: um Nycode por pessoa; comece por `apps/p3/docs/README.md`).

Ferramentas: `scripts/ci/` (gates, `run-static.sh`, lint de estrutura), `scripts/harness/` (gates de UI, utilitários
do harness, `repo/` com os hooks do repositório), `bench/` (suítes de benchmark).

## Harness do repositório

Vale só para quem desenvolve neste checkout; carrega depois que o projeto é marcado como confiável.

| peça | onde |
|:-|:-|
| skills | `.nycode/skills/` |
| agentes | `.nycode/agents/` |
| comandos (prompts) | `.nycode/prompts/` |
| extensões | `.nycode/extensions/` |
| rules | `.nycode/rules/`, lidas só pelo link no `AGENTS.md`; `scripts/harness/repo/test_harness_pointers.py` exige o link (ADR-0043) |
| guarda de git | `scripts/harness/repo/git_guard.py`, rodado como hook PreToolUse pelas settings do usuário (ADR-0021) |
| hooks git | `.husky/pre-commit` e `.husky/pre-push`, que chamam `scripts/harness/repo/verify-all.sh` (ADR-0042) |
| orçamento de instruções | `scripts/ci/instruction_budget.py`: grupos `product` (`packages/coding-agent/resources`) e `repo` (`AGENTS.md` e o catálogo de `.nycode/`), com um teto cada (ADR-0043) |

Desenho e evidência: `harness/repo-harness-sota-2026-11-26.md` e `harness/research/harness-dev-sota-2026-12-10.md`.
