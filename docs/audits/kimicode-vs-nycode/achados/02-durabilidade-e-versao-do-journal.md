# 02. fsync por lote e versão mínima do leitor no arquivo de sessão

- Classe: **A** · Prioridade: P2 · Tamanho: P · Candidatos: KA27, KA28
- Área: [24. Persistência e retomada](../comparacoes/24-retomada-de-sessao.md)

## O que o Kimi Code faz

O log append-only faz fsync por lote, confere o sufixo já gravado antes de continuar e lê tolerando a última linha cortada
(`packages/core/src/store/append-log.ts`). O journal declara versão mínima do leitor (`WIRE_MIN_READER_VERSION = '1.5'`,
`packages/agent-core-v2/src/wire/migration/migration.ts:19-25`): um binário antigo recusa ler um journal mais novo em vez de
interpretá-lo errado.

## Como o Nycode faz

`SessionManager` grava com `appendFileSync` sem fsync (`packages/coding-agent/src/core/session-manager.ts:1200`); a leitura
pula linhas malformadas (`parseSessionEntryLine`, `:622`). O cabeçalho tem `CURRENT_SESSION_VERSION` com migração para
frente, mas não há recusa de versão mais nova.

Exemplo: queda de energia logo após um turno longo pode perder as últimas entradas já mostradas na tela; um Nycode antigo
abrindo uma sessão gravada por uma versão futura com tipo de entrada novo pula a entrada e reescreve a árvore sem ela.

## Benefício

Menos perda em queda do sistema; downgrade seguro.

## Custo e riscos

fsync custa latência por lote (milissegundos em SSD); fazer por lote de entradas de um turno, não por entrada. Zero tokens.

## Spec de execução

1. `session-manager.ts`: abrir o arquivo uma vez por lote, `appendFileSync` + `fsyncSync(fd)`; lote = entradas persistidas
   no mesmo `_persist`.
2. Cabeçalho: campo `minReaderVersion`; ao abrir, se `minReaderVersion > CURRENT_SESSION_VERSION`, erro claro
   ("session written by a newer Nycode; update to open it") sem gravar nada.
3. Testes: escrita gera fsync (spy em `fs.fsyncSync`); sessão com `minReaderVersion` maior recusa e não altera o arquivo.
4. Medir com `hyperfine` a gravação de 1.000 entradas antes e depois e registrar no PR.

## Aceite

- Teste de recusa de versão passa; arquivo intacto após a recusa.
- Latência de gravação de um turno típico sobe menos de 5 ms (medida no PR).

## Rollback

Reverter; o campo novo é ignorado por versões que não o conhecem.
