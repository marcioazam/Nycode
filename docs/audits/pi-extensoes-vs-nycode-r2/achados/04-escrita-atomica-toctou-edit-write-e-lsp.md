# Achado 04 (`Classe A`): Escrita Atômica Cross-Processo, Anti-TOCTOU `FileIdentity` (`edit`/`write`) e Transacionalidade no `lsp/actions.ts`

## 1. Origem e Motivação

- **Pacotes de origem (consolidados):**
  - `#39 pi-hashline-edit-pro@7.2.1` ([ficha 39](../fichas/39-pi-hashline-edit-pro.md)), licença `MIT`.
  - `#30 @mrclrchtr/supi-code-intelligence@16.0.0` ([ficha 30](../fichas/30-mrclrchtr-supi-code-intelligence.md)), licença `MIT`.
- **Ação:** `ADOTAR ideia (clean-room)`.
- **Classe:** `Classe A` (`0` tokens/turno, fora de prompt/schema/loop, `0` dependências npm novas).
- **Por que os pacotes em si foram descartados:** `pi-hashline-edit-pro` impõe `3.259` tokens/turno + `18 MB` de JSON/WASM para o paradigma hashline (que piora custo sem benefício comprovado); `supi-code-intelligence` empacota `477.988` LOC, `1.351` arquivos, `6.413` tokens e `3,1 MiB` de JARs Gradle. Porém, ambos revelaram lacunas reais de integridade de escrita no `nycode`.

## 2. Benefício e Problema Concreto

1. **Escrita não-atômica e perda silenciosa entre processos em `edit.ts` / `write.ts`:**
   - Tanto em `origin/main` (`packages/coding-agent/src/core/tools/edit.ts:87-91,180-202`, `packages/coding-agent/src/core/tools/write.ts:33-36,80-82`) quanto no PR #464 (`PR #464 (packages/coding-agent/src/core/tools/edit.ts:137-151,184-188)`), a fila `withFileMutationQueue` serializa apenas chamadas **no mesmo processo Node** e persiste via `fsWriteFile` in-place.
   - Em múltiplas sessões concorrentes do `nycode` (cenário normal neste repositório) ou crash durante escrita, ocorre truncamento parcial ou sobrescrita silenciosa de alterações externas gravadas entre `readFile` e `writeFile`.
2. **Falta de validação estrita e rollback em `applyWorkspaceEdit` (LSP, PR #464):**
   - Em `PR #464 (packages/coding-agent/src/extensions/lsp/actions.ts:145-231)`: `positionToOffset` faz clamp silencioso de linha/coluna fora de faixa sem rejeitar `end < start`; `applyTextEditsToContent` não rejeita `TextEdit`s sobrepostos; `validateWorkspaceBoundary` executa antes de `withOrderedFileMutationQueues` (janela TOCTOU); e a gravação multi-arquivo usa `writeFile` direto sem staging nem rollback se o arquivo `k` falhar após gravar `0..k-1`.

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno:** `0` (`o200k_base`).
- **Latência:** `+0,2..0,5 ms` por gravação (`stat` + `open(tmp, "wx")` + `rename` no mesmo filesystem).
- **Manutenção:** `~120` LOC em novo helper puro `packages/coding-agent/src/core/tools/atomic-write.ts` + `~70` LOC em `extensions/lsp/actions.ts`; `0` dependências novas.

## 4. Riscos e Mitigações

- **Risco:** `rename` sobre arquivo com múltiplos hardlinks (`nlink > 1`) quebraria o hardlink; em Windows, `rename` pode retornar `EPERM` sobre alvo aberto.
- **Mitigação:** inspecionar `lstat`/`stat` antes da escrita — quando `nlink > 1`, preservar o inode via escrita in-place com `O_NOFOLLOW` (sem substituir por `rename`); no caso padrão (`nlink === 1`), gravar arquivo temporário irmão com `flag: "wx"`, modo `0o600`, ajustar `chmod` para preservar o modo original, e fazer `rename` atômico com fallback controlado para `EPERM` em `win32`. Limitar resolução de symlinks para impedir loops.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `packages/coding-agent/src/core/tools/atomic-write.ts` (novo):
  - `snapshotFileIdentity(path)` -> `{ dev, ino, mtimeMs, size, mode, nlink }`.
  - `atomicWriteFile(path, content, options)`: suporta verificação opcional `expectedIdentity` (rejeita se `dev`/`ino`/`mtimeMs`/`size` divergir antes do commit), `open(tmp, "wx", 0o600)`, preservação de modo, preservação de hardlink (`nlink > 1` com `O_NOFOLLOW`), limpeza do `.tmp` em erro.
- `packages/coding-agent/src/core/tools/edit.ts` e `packages/coding-agent/src/core/tools/write.ts`:
  - Usar `atomicWriteFile` em `defaultEditOperations.writeFile` e `defaultWriteOperations.writeFile`, passando `expectedIdentity` capturado na leitura de `edit.ts` para falhar de forma explícita em corrida cross-processo.
- `PR #464 (packages/coding-agent/src/extensions/lsp/actions.ts:145-231)`:
  - Validar estritamente ranges (`start <= end`, linha/coluna dentro dos limites do documento) e rejeitar `TextEdit`s sobrepostos.
  - Revalidar `validateWorkspaceBoundary` **dentro** de `withOrderedFileMutationQueues`.
  - Fazer staging em temporários irmãos (`flag: "wx"`), commit por `rename` e rollback em ordem reversa restaurando backups em memória caso qualquer arquivo falhe.

## 6. Plano de Testes e Eval

- **Classe A — sem eval pago obrigatório:** testes unitários determinísticos (`vitest`):
  - Escrita atômica preservando permissões (`0o755`), sem deixar `.tmp` em falha simulada.
  - Preservação de hardlink (`nlink === 2`: segundo link observa novo conteúdo).
  - Detecção de corrida cross-processo (`FileIdentity` alterado entre leitura e gravação em `edit.ts` retorna erro claro sem sobrescrever).
  - `lsp/actions.ts`: rejeição de `end < start`, rejeição de `TextEdit` sobreposto, e rollback integral quando o 2º arquivo de um `WorkspaceEdit` multi-arquivo falha ao gravar.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** todos os testes unitários e `./test.sh` verdes, `npm run check` limpo, `0` tokens adicionados.
- **Rollback:** `git revert` atômico (sem alteração de schema/API pública de tools).
- **Prioridade:** `P1` (integridade de dados em sessões concorrentes e refatoração LSP).
- **Tamanho:** `M` (`~190` LOC + testes).
