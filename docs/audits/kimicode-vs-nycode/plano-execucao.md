# Plano de execução

Como transformar o [backlog](backlog.md) em PRs. Esta auditoria não implementa nada; cada PR abaixo é trabalho futuro que
precisa de autorização própria do dono. Regras do repositório valem em todos: `npm run check` e `./test.sh` antes do commit,
cobertura de 80% no diff (`scripts/ci/run-static.sh`), TDD para correções, commits `fix|feat(escopo): ...`, sem `git add -A`.

## Ondas

| Onda | PRs | Classe | Depende de | Por quê nesta ordem |
|---|---|---|---|---|
| 1 | PR-1 achado 01; PR-2 achado 10 (item 1); PR-3 achado 13 | A | nada | corrigem perda de dados e quedas; pequenos e independentes |
| 2 | PR-4 achado 03; PR-5 achado 12 | A | nada | maior ganho de uso (menos perguntas, troca de modelo barata) |
| 3 | PR-6 achado 07 (itens 1 e 2); PR-7 achado 11; PR-8 achado 02; PR-9 achado 08 | A | PR-6 antes do achado 18 | base de classificação de erro e de medição para as ondas B |
| 4 | PR-10 achado 04; PR-11 achado 05; PR-12 achado 06; PR-13 achado 16 (item 1) | A | PR-12 exige medição em sessão real Kimi | isolamento de subagente e ajustes de provedor |
| 5 | PR-14 achado 09; PR-15 achado 14; PR-16 achado 15; PR-17 achado 07 (item 3, SOCKS) | A | revisão de dependência no PR-17 | testes e ergonomia; SOCKS separado pela dependência nova |
| 6 | eval B-1: achados 25 e 17 | B | onda 3 (medição) | maior economia esperada; eval antes de ligar por padrão |
| 7 | eval B-2: achados 18, 23, 20 | B | PR-6 para o 18 | mudam contexto e textos curtos |
| 8 | eval B-3: achados 22, 19, 16 (itens 2 e 3) | B | parser AST do codex 11/zcode 12 para o 22 | dependem de trabalho de outras auditorias |
| 9 | eval B-4: achados 21, 24, 26, 27 | B | nada | menor benefício por custo |

## Grafo de dependências

- Achado 18 (mídia em 413) depende do item 1 do achado 07 (413 por bytes).
- Achado 22 (bash só leitura) depende do parser AST (codex achado 11 ou zcode achado 12).
- Achado 20, item de `cd` completo, depende do mesmo parser; a parte de `AGENTS.md` aninhado em tools de arquivo não depende.
- Achado 06 depende de medição em sessão real `kimi-coding` (custo de assinatura, não de API paga).
- Os demais são independentes; PRs da mesma onda podem ir em paralelo, um por PR, arquivos disjuntos.

## Gates

| Tipo | Gate |
|---|---|
| A | `npm run check`; `./test.sh`; testes novos do achado; cobertura do diff ≥ 80%; `doces-ou-travessuras` quando o diff toca testes |
| B | os gates de A, mais eval baseline (`origin/main`) × candidato com os mesmos modelos e sementes em `packages/evals` (ou `bench/` com `--budget-usd`, nunca re-rodando braços de referência já guardados); adoção só com acerto igual ou maior e custo dentro do limite do achado; ligar atrás de flag e só virar padrão depois do eval |
| Mudança de dependência (achado 07, SOCKS) | revisão de licença e versão exata; `npm install --ignore-scripts`; lockfile com `NYCODE_ALLOW_LOCKFILE_CHANGE=1` no commit |
| Porte de código MIT do Kimi (achados 04, 10, 22, 27) | cabeçalho no padrão do repositório (`Adapted from MoonshotAI/kimi-code 2.8.1 <caminho>.` e `Copyright (c) 2026 Moonshot AI. Licensed under MIT; see THIRD_PARTY_NOTICES/.`, como em `packages/mcp/src/oauth/types.ts:2-3`) e a licença copiada para `THIRD_PARTY_NOTICES/` do pacote |

## Riscos do plano

- O achado 10 troca um comportamento intencional herdado do upstream (falhar alto); manter o modo estrito em testes.
- O achado 03 mexe em permissões (alto risco): revisão de segurança dedicada e testes de precedência antes do merge.
- Achados B podem não passar no eval; nesse caso movem para [rejeitados.md](rejeitados.md) com o resultado.

## Rollback

Cada PR é revertível isoladamente; os achados B entram atrás de flag e são desligados sem reverter.
