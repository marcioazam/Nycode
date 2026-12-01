# Achado 19: Contenção de erros de I/O e limite de bytes em spill de stdout

## O que o `dsh` faz

Em `packages/subprocess/subprocess-local/src/output.ts:191-251` (`OutputCollector.spillAll` e `discardSpill`) e `packages/subprocess/subprocess-local/src/index.ts:75-160`, o `dsh` abre arquivos de spill com `openSync(file, 'wx', 0o600)` dentro de diretório privado `0o700`, impõe um limite rígido `spill.maxBytes` (default `64 MiB` em `packages/shell/bash-local/src/index.ts:20-55`) e captura falhas de disco (`ENOENT`, `ENOSPC`, `EMFILE`, `EACCES`) degradando silenciosamente para a cauda em memória sem derrubar o host:

```ts
// packages/subprocess/subprocess-local/src/output.ts:191-195,213-220
private spillAll(spill: SpillOptions, chunk: Buffer): void {
  if (this.total > spill.maxBytes) {
    this.discardSpill()
    return
  }
  try {
    // ... openSync(file, 'wx', 0o600) ...
    writeSync(this.spillFd, chunk)
  } catch (error) {
    this.discardSpill()
```

Quando o limite `spill.maxBytes` é atingido ou ocorre erro de escrita, o descritor é fechado, o arquivo incompleto é removido e `spillDisabled` passa a `true`, mantendo o restante da execução apenas com os chunks em memória.

## Como o `nycode` faz hoje

Em `packages/coding-agent/src/core/bash-executor.ts:63-91,135-148`, `executeBashWithOperations` cria um `WriteStream` via `createOutputFileStream("nycode-bash", ".log")` e grava diretamente `tempFileStream.write(chunk)` (`bash-executor.ts:69,90`) sem registrar listener `'error'` no `WriteStream` durante o streaming e sem impor um teto de bytes para o arquivo de spill em `/tmp`. O mesmo padrão aparece em `packages/coding-agent/src/core/tools/output-accumulator.ts:74`, que escreve em `this.tempFileStream?.write(data)` sem tratamento assíncrono de erro de stream nem limite máximo de arquivo em disco.

## Diferença concreta

1. **Tratamento de erro no `WriteStream`**: no Node.js, um `WriteStream` sem listener `'error'` emite erro não capturado (`Unhandled 'error' event`) em `ENOSPC`/`EACCES`/remoção de `/tmp`, encerrando o processo CLI inteiro; o `dsh` confina a falha e descarta apenas o arquivo de spill.
2. **Limite de disco no spill**: `dsh` limita o spill em disco (`64 MiB`), evitando preenchimento do disco por loops `yes` ou `cat /dev/urandom`; `nycode` escreve continuamente até o fim do comando ou o disco lotar.
3. **Complemento ao achado `05`**: o achado [05](05-limpeza-ttl-arquivos-spill-temp.md) trata do TTL/limpeza e diretório privado pós-sessão; este achado cobre a resiliência em tempo real durante o streaming e o teto de tamanho.

## Classificação

**Classe A** — Prevenção pura de falha não tratada em I/O de disco e preenchimento de `/tmp`; `0` tokens e `0` alteração em fluxo nominal.

## Benefício esperado

- Elimina derrubada do processo principal por erro assíncrono no `WriteStream` em disco cheio ou diretório temporário limpo externamente.
- Limita o uso máximo de `/tmp` por comando `bash` com saída infinita, preservando a cauda recente em memória para o modelo.

## Custo

- **Tokens/turno**: `0`.
- **Latência**: zero adicional no caminho normal (apenas contador `spillBytes` e listener `'error'` no stream já aberto).
- **Manutenção**: baixíssima — alteração confinada a `output-accumulator.ts` e `bash-executor.ts`.

## Riscos e modos de falha

- Desabilitar e remover o spill ao atingir `maxSpillBytes` faz com que `fullOutputPath` fique `undefined` para comandos com saída > `64 MiB`: garantir uma nota clara no resultado truncado informando que o limite máximo de spill (`maxSpillBytes`) foi excedido, em vez de omitir silenciosamente por que o arquivo não foi salvo (ou truncar fechando o stream ao atingir o teto, documentando que contém os primeiros `64 MiB`).

## Licença

Código-fonte de referência do `dsh` sob licença **MIT** (`LICENSE:1-21`). Reescrita idiomática local sobre `WriteStream` / `fs`.

## Proposta para o `nycode`

1. Em `packages/coding-agent/src/core/tools/output-accumulator.ts:72-80` e `packages/coding-agent/src/core/bash-executor.ts:63-91`: envolver `createOutputFileStream(...)` em `try/catch` e anexar `stream.on("error", disableSpill)` imediatamente após a abertura.
2. No handler `disableSpill`: marcar `spillDisabled = true`, limpar `tempFilePath`/`tempFileStream`, tentar fechar/remover o arquivo incompleto de forma segura e nunca propagar rejeição em `flush`/`close`.
3. Definir teto configurável `maxSpillBytes` (padrão `64 * 1024 * 1024`) parando novas escritas ao atingir o limite sem abortar a coleta em memória nem a execução do comando.

## Testes necessários

- Testes Vitest em `packages/coding-agent/test/` simulando evento `'error'` (`ENOSPC`) emitido no `WriteStream` no meio do streaming de `OutputAccumulator` e `executeBashWithOperations`: verificar que o comando conclui com `exitCode` e cauda em memória intacta, `fullOutputPath === undefined` e zero `uncaughtException`.
- Teste de teto `maxSpillBytes` reduzido em teste verificando parada exata de escrita em disco.

## Plano de eval

Sem necessidade de eval em modelo (**Classe A**). Validar com `npm run check` e `./test.sh` em `packages/coding-agent`.

## Critérios de aceite e rollback

- **Aceite**: `npm run check` e suíte `packages/coding-agent` verdes; cobertura >= 80% no diff.
- **Rollback**: reverter `output-accumulator.ts` e `bash-executor.ts`.

## Prioridade

**Alta (Classe A)** — Evita crashes por `Unhandled 'error' event` no runtime Node com esforço mínimo.
