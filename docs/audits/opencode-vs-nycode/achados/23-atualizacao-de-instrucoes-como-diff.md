# 23. Mudança de arquivo de instruções enviada como diff

Classe: **B**. Prioridade: **P3**. Achado da leitura de 2026-11-30 (`leitura.md`, camada 5).

## Estado no main `025eaf3be` (2026-11-30)

**Aberto.**

## O que o OpenCode faz

`packages/core/src/instruction-discovery.ts:138-165` (`renderUpdate`): quando um AGENTS.md/CLAUDE.md muda no meio da
sessão, o modelo recebe, por arquivo, "The instructions from <path> changed. Here's the diff:" com um diff unificado de
3 linhas de contexto, ou o texto novo inteiro quando ele é menor que o diff. Arquivos removidos e novos têm frases
próprias. O framework de fontes de instrução manda só o delta por chave (`packages/core/src/instructions/index.ts:34-203`).

## Como o Nycode faz

`packages/coding-agent/src/core/system-prompt.ts:255-267` (`diffSystemPromptSections`, chamado em
`packages/coding-agent/src/core/agent-session.ts:2093`): compara por seção do prompt de sistema e reenvia a seção
inteira que mudou. Mudar uma linha de um AGENTS.md reenvia a seção de contexto do projeto toda.

## Diferença

Granularidade: o OC manda as linhas mudadas; o Nycode manda a seção inteira.

## Benefício

Menos tokens quando instruções mudam durante a sessão (o usuário editando AGENTS.md, regras ou memória). Num AGENTS.md
de 2-4 mil tokens, uma edição de poucas linhas cai de milhares para dezenas de tokens.

## Custo

Tokens: negativo nos casos de mudança. Manutenção: baixa (gerar o patch; a biblioteca `diff` já é dependência do
Nycode). Risco: o modelo precisa aplicar o diff mentalmente; o OC limita isso escolhendo o menor entre diff e texto.

## Licença

MIT; reimplementação.

## Proposta

Em `diffSystemPromptSections`, para a seção de contexto do projeto, enviar por arquivo o diff unificado quando ele for
menor que o texto novo, com a mesma frase do OC. Atrás de flag `NYCODE_*` desligado até o eval.

## Testes

Unitário: mudança de uma linha gera diff menor que a seção; mudança grande cai no texto inteiro; arquivo removido gera
a frase de remoção.

## Plano de eval

Sessões que editam AGENTS.md no meio: tokens da atualização e aderência às regras novas, com e sem o flag.

## Aceite

Menos tokens nas atualizações sem perda de aderência às instruções.

## Rollback

Desligar o flag.
