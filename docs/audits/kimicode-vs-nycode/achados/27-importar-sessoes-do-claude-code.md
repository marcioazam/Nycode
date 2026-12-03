# 27. Importar sessões do Claude Code

- Classe: **B** · Prioridade: P3 · Tamanho: M-G · Candidatos: KA29
- Área: [24. Persistência e retomada](../comparacoes/24-retomada-de-sessao.md)

## O que o Kimi Code faz

`packages/session-import` (`packages/session-import/src/index.ts:1`, `packages/session-import/src/discover.ts:101`) acha
sessões do Claude Code (`CLAUDE_CONFIG_DIR`, padrão `~/.claude`) e do Codex (`.jsonl`, `.jsonl.zst`, `state*.sqlite`) dos
últimos 15 ou 30 dias, converte com orçamento de tokens abaixo do limiar de compactação do modelo padrão, grava imagens por
SHA-256 e devolve `complete`, `partial` ou `unreliable` com a lista de problemas; `/import-sessions` (CHANGELOG 2.4.0).
Zero dependências externas.

## Como o Nycode faz

Não importa sessões de outros harnesses; exporta JSONL e HTML (`packages/coding-agent/src/core/session-export.ts:32`). Já roda
hooks, skills e comandos no formato do Claude Code (`extensions/claude-compat`).

## Benefício

Quem migra do Claude Code continua uma conversa em andamento no Nycode sem reexplicar o contexto.

## Riscos e tokens

Retomar uma sessão importada envia o histórico convertido (até o orçamento, abaixo do limiar de compactação): é custo de
tokens real a cada importação usada, por isso classe B. Risco de conversão errada de tool calls; o contrato
`unreliable` deve recusar.

## Licença

Kimi Code é MIT; portar o conversor exige atribuição e aviso de copyright nos arquivos portados.

## Spec de execução

1. Extensão nova `session-import` (ou subcomando `nycode import-sessions`), só Claude Code na primeira versão.
2. Conversão de mensagens e tool calls para entradas do `SessionManager`; imagens copiadas por hash; orçamento abaixo do
   limiar de compactação do modelo escolhido.
3. Recusar fontes em uso (arquivo alterado durante a leitura) e conversões `unreliable`.
4. Testes com sessões de fixture do Claude Code (texto, tool calls, imagens, subagentes).

## Aceite

Fixtures convertem com estado `complete`; sessão importada abre e responde no Nycode.

## Rollback

Remover a extensão; sessões importadas continuam como sessões comuns.
