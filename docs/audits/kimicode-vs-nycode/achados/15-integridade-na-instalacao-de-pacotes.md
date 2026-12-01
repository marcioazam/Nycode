# 15. Integridade na instalação de pacotes

- Classe: **A** · Prioridade: P3 · Tamanho: M · Candidatos: KC23
- Área: [20. Hooks, plugins e features](../comparacoes/20-hooks-e-extensoes.md)

## O que o Kimi Code faz

Plugins instalados com staging e rollback, cache de ZIP verificado por SHA-256, bloqueio de path traversal na extração e
remoção de cabeçalhos sensíveis em redirecionamento entre origens (`packages/agent-core-v2/src/app/plugin/manager.ts:842`,
`packages/agent-core-v2/src/app/plugin/packageCache.ts:18`, `packages/agent-core-v2/src/app/plugin/archive.ts:34`). O
cliente envia versão e SHA-256 exibidos; o servidor confere antes e depois de baixar.

## Como o nycode faz

`DefaultPackageManager` (`packages/coding-agent/src/core/package-manager.ts`) delega a npm/git; o codex achado 25 endureceu
os subprocessos git e o self-update, mas a instalação de pacote não confere hash do artefato nem tem rollback se a carga
falhar.

## Benefício

Pacote trocado no caminho ou atualização quebrada não deixam o harness sem extensões.

## Custo e riscos

Médio. Em pacotes npm, usar a integridade do `package-lock`/`npm pack --json`; em git, o SHA do commit fixado.

## Spec de execução

1. Instalar em diretório de staging; validar integridade (npm `integrity` ou commit git fixado); carregar a extensão em modo
   de teste; só então trocar o diretório ativo (rename atômico) e manter o anterior até a próxima partida bem-sucedida.
2. Falha em qualquer etapa restaura o anterior.
3. Testes: pacote com integridade divergente é recusado; extensão que lança na carga não substitui a versão em uso.

## Aceite

Testes; instalação existente sem mudança visível para o usuário quando tudo dá certo.

## Rollback

Reverter.
