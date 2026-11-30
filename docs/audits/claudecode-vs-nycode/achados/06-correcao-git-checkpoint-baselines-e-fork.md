# Achado 06 — Correção de `git-checkpoint` em Baselines Vazios, `/fork`, `fileCheckpointingEnabled` e RPC `rewind_files`

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras; corrige bug de integridade de `/rewind` e `/fork` e completa controle programático) |
| **Prioridade** | P1 |
| **Tamanho** | P |
| **Status** | Proposto (Onda 0 — PR 0.3) |

---

## 1. O que o Claude Code faz

Verificado na documentação oficial (`https://code.claude.com/docs/en/checkpointing`, coletada em `2026-11-29`, `v2.1.332`), em `settings-schema.json:3916` e no Python Agent SDK (`claude-agent-sdk-py-ref/src/claude_agent_sdk/client.py:364-393`, `_internal/query.py:869-882`):

1. **Restauração fiel para checkpoints anteriores à primeira edição:** ao executar `/rewind` (ou `rewind_files`) voltando para o primeiro prompt da sessão — antes de qualquer arquivo ter sido editado — todos os arquivos que existiam no disco naquele ponto e foram editados em turnos posteriores são restaurados ao seu conteúdo pré-edição original (baseline).
2. **Controle declarativo via settings JSON (`fileCheckpointingEnabled`):** `settings-schema.json:3916` define a propriedade booleana `fileCheckpointingEnabled` (padrão `true`), permitindo habilitar/desabilitar checkpointing via `settings.json` ou `managed-settings.json`, além da variável de ambiente.
3. **Rewind programático sobre protocolo de controle (`rewind_files`):** `client.py:364-393` (`client.rewind_files(user_message_id)`) e `_internal/query.py:869-882` enviam `{"subtype": "rewind_files", "user_message_id": uuid}` para reverter o estado dos arquivos editados até antes daquela mensagem do usuário sem depender de TUI interativa.

---

## 2. Como o `nycode` faz

Verificado diretamente em `origin/main` (`34ac275fc`):

1. **Bug de corrupção/omissão em checkpoints vazios pré-edição (`extensions/git-checkpoint/index.ts:380-396`):**
   - No primeiro prompt da sessão (antes de qualquer `edit`/`write`), `touched` está vazio, então `snapshot()` (`:325-344`) cria um commit vazio (`--allow-empty`, `:340`).
   - Quando turnos posteriores editam arquivos existentes (`foo.ts`), `captureBaseline` (`:258-270`) grava commits com mensagem `"baseline"` (`BASELINE_MESSAGE`) contendo o conteúdo pré-edição de `foo.ts`.
   - Ao dar `/rewind` para aquele primeiro checkpoint (cujo tree está vazio), `restoreCode()` (`:380-396`) faz:

     ```ts
     if (await snapshotIsEmpty(checkpoint.ref)) {
        ctx.ui.notify("Este ponto não tem arquivos · o código não foi alterado", "warning");
        return true;
     }
     const result = await gitShadow(["checkout", "-f", checkpoint.ref, "--", "."]);
     ...
     await restoreLaterBaselines(checkpoint.ref);
     ```

   - O retorno antecipado em `:385-388` **pula `restoreLaterBaselines(checkpoint.ref)`** (`:394`)! Assim, todos os arquivos pré-existentes editados em turnos posteriores permanecem sujos no working tree mesmo após o usuário escolher `"Código e conversa"` ou `"Só o código"`.
2. **Bug idêntico no `/fork` (`extensions/git-checkpoint/index.ts:589-610`):**
   - Em `session_before_fork` (`:597-609`), o handler duplica manualmente o `gitShadow(["checkout", "-f", checkpoint.ref, "--", "."])` em vez de chamar `restoreCode(ctx, checkpoint)`. Consequentemente:
     - também retorna cedo sem restaurar baselines quando `snapshotIsEmpty(checkpoint.ref)` é verdadeiro (`:598-601`);
     - **nunca chama `restoreLaterBaselines(checkpoint.ref)`**, mesmo quando o checkpoint não é vazio (`:602-608`), deixando sujos todos os arquivos tocados pela primeira vez após o ponto bifurcado.
3. **Ausência de `fileCheckpointingEnabled` em settings JSON:**
   - `extensions/git-checkpoint/index.ts:496` verifica apenas `process.env.CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING === "1"`, ignorando a chave `fileCheckpointingEnabled` em `settings.json` / `managed-settings.json`.
4. **Ausência de `rewind_files` no modo RPC:**
   - `packages/coding-agent/src/modes/rpc/rpc-types.ts`, `rpc-mode.ts` e `rpc-client.ts` não expõem nenhum comando para restaurar arquivos para um checkpoint por `entryId` / `userMessageId`, obrigando automações e frontends RPC a ficarem sem rewind de código.

---

## 3. Diferença concreta

| Cenário | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| `/rewind` para turno 1 (pré-edição, commit `--allow-empty`) | Restaura arquivos editados nos turnos 2+ para seus baselines | `git-checkpoint/index.ts:385-388` retorna cedo sem chamar `restoreLaterBaselines()`, deixando arquivos sujos |
| `/fork` restaurando código | Restaura estado do ponto escolhido | `git-checkpoint/index.ts:598-609` nunca chama `restoreLaterBaselines()` (em checkpoint vazio ou populado) |
| Desligar checkpointing via `settings.json` / `managed-settings.json` | `fileCheckpointingEnabled: false` | Ignorado; só existe env `CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING=1` (`:496`) |
| Rewind de código via RPC | `control_request` `rewind_files` | Ausente em `modes/rpc/*` |

---

## 4. Benefício

1. **Restaura a garantia central de `/rewind` e `/fork`:** voltar ao início da sessão ou bifurcar antes de uma edição deixa o working tree exatamente no estado pré-edição para todos os arquivos pré-existentes modificados depois daquele ponto.
2. **Elimina duplicação de lógica entre `/rewind`, `/tree` e `/fork`:** todos os 3 fluxos passam pela mesma função `restoreCode`, garantindo comportamento consistente (incluindo as proteções contra symlinks/hard links do Achado 04).
3. **Paridade de configuração e automação:** suporta `fileCheckpointingEnabled` na cadeia de settings (com precedência `managed > flag > local > project > user`) e habilita clientes RPC/frontends a disparar `rewind_files` programaticamente.

---

## 5. Custo

- **Tokens por turno:** `0` (mecanismo inteiramente local no shadow git repo e protocolo RPC).
- **Latência:** `< 5 ms` apenas durante uma operação explícita de `/rewind`, `/fork` ou `rewind_files` (1 `git log --diff-filter=A` no shadow repo); `0 ms` nos turnos normais.
- **Manutenção:** reduz complexidade ao eliminar o código duplicado em `session_before_fork`.

---

## 6. Riscos

- **Notificação enganosa quando um checkpoint vazio não tem nenhum baseline posterior:** se o usuário der `/rewind` para um ponto vazio e nenhum arquivo foi editado depois dele, `restoreLaterBaselines` retorna `0` arquivos restaurados; nesse caso (e somente nesse caso), manter a notificação informativa `"Este ponto não tem arquivos · o código não foi alterado"`. Se `restoreLaterBaselines` restaurou `>= 1` arquivo, retornar sucesso sem esse aviso enganoso.
- **Falha parcial em `restoreLaterBaselines`:** hoje `restoreLaterBaselines` (`:365-378`) retorna `Promise<void>` e ignora `code !== 0` de `gitShadow(["checkout", ...])`. Deve retornar `{ restored: number; error?: string }` para que `restoreCode` e o comando RPC `rewind_files` relatem falhas reais em vez de falso sucesso.
- **Acoplamento entre `modes/rpc` (core) e `extensions/git-checkpoint` (extensão):** como `git-checkpoint` é uma extensão embutida, a ponte para `rewind_files` em `rpc-mode.ts` deve usar um seam explícito (por exemplo, um handler registrado em slot/service ou canal tipado em `extensions/_shared/seams/` ou `ExtensionRunner`), retornando erro claro em RPC caso a extensão esteja desabilitada (`--no-extensions`) ou checkpointing esteja desligado.

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). O Python Agent SDK é MIT, mas nenhuma linha de código é copiada; apenas o nome observável do comando `rewind_files` e da propriedade `fileCheckpointingEnabled` do JSON Schema público são referenciados para interoperabilidade clean-room.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/extensions/git-checkpoint/index.ts` (corrigir `restoreLaterBaselines`, `restoreCode`, `session_before_fork`, leitura de `fileCheckpointingEnabled` e registro do seam RPC).
2. `packages/coding-agent/src/extensions/git-checkpoint/checkpoints.ts` (adicionar `isFileCheckpointingEnabled(cwd, home, trusted)`).
3. `packages/coding-agent/src/extensions/_shared/seams/rewind-files.ts` (novo seam pequeno ≤ 40 linhas para expor `rewindFilesToEntry(entryId)` da extensão ao modo RPC, ou método em `core/extensions/runner.ts`).
4. `packages/coding-agent/src/modes/rpc/rpc-types.ts`, `rpc-mode.ts`, `rpc-client.ts` (adicionar comando `rewind_files`).
5. `packages/coding-agent/src/core/settings-nycode-schema.ts` (adicionar `fileCheckpointingEnabled?: boolean`).
6. Testes em `packages/coding-agent/test/extensions/git-checkpoint.test.ts` e `packages/coding-agent/test/rpc-mode.test.ts`.

### Contrato técnico

1. **Correção de `restoreLaterBaselines` e `restoreCode` (`extensions/git-checkpoint/index.ts:365-396`):**
   - Alterar `restoreLaterBaselines(ref: string)` para retornar `Promise<{ restored: number; error?: string }>`:
     - Conta cada arquivo restaurado por `gitShadow(["checkout", "-f", sha, "--", ...files])`; se algum checkout retornar `code !== 0`, retorna `{ restored, error: result.stderr.trim() }`.
   - Em `restoreCode(ctx, checkpoint)`:

     ```ts
     if (!checkpoint.ref) {
        ctx.ui.notify("Este ponto não tem snapshot de código · o código não foi alterado", "warning");
        return true;
     }
     const empty = await snapshotIsEmpty(checkpoint.ref);
     if (!empty) {
        const result = await gitShadow(["checkout", "-f", checkpoint.ref, "--", "."]);
        if (result.code !== 0) {
           ctx.ui.notify(`Não foi possível restaurar o código: ${result.stderr.trim()}`, "warning");
           return false;
        }
     }
     const later = await restoreLaterBaselines(checkpoint.ref);
     if (later.error) {
        ctx.ui.notify(`Não foi possível restaurar o código: ${later.error}`, "warning");
        return false;
     }
     if (empty && later.restored === 0) {
        ctx.ui.notify("Este ponto não tem arquivos · o código não foi alterado", "warning");
     }
     return true;
     ```

2. **Unificação em `session_before_fork` (`extensions/git-checkpoint/index.ts:589-610`):**
   - Substituir o bloco `:598-608` por:

     ```ts
     if (choice === YES_RESTORE_CODE) {
        if (await restoreCode(ctx, checkpoint)) {
           ctx.ui.notify("Código restaurado para este ponto", "info");
        }
     }
     ```

3. **`fileCheckpointingEnabled` em settings JSON:**
   - Precedência:
     1. `process.env.CLAUDE_CODE_DISABLE_FILE_CHECKPOINTING === "1"` -> `false`;
     2. `readManagedSettings().fileCheckpointingEnabled` (se booleano, vence tudo exceto o env explícito? Se `managed` for `false`, sempre `false`; se `managed` for `true`, permite salvo env local de disable);
     3. Cadeia de settings (`claudeSettingsChain(cwd, home, trusted)` + `settings.json` do usuário), último booleano vence;
     4. Padrão: `true`.
   - Avaliar no `session_start` e antes de `snapshot()` / `captureBaseline()` (`git-checkpoint/index.ts:496,508`).
4. **Comando RPC `rewind_files`:**
   - Em `rpc-types.ts`:
     - Request: `{ id?: string; type: "rewind_files"; entryId: string }` (aceitar alias `userMessageId?: string` como fallback de `entryId` se conveniente, mantendo `entryId` canônico do `SessionManager`).
     - Response: `{ id?: string; type: "response"; command: "rewind_files"; success: true; data: { restored: boolean; restoredFiles: number } }` ou `success: false; error: string`.
   - Em `rpc-mode.ts`: invoca o handler registrado pelo seam de `git-checkpoint`; se não houver checkpoint para `entryId` ou checkpointing estiver desabilitado, retorna `success: false` com erro descritivo.
   - Em `rpc-client.ts`: adicionar método `rewindFiles(entryId: string)`.

### Passos ordenados

1. Refatorar `restoreLaterBaselines` e `restoreCode` em `extensions/git-checkpoint/index.ts`; redirecionar `session_before_fork` para `restoreCode`.
2. Adicionar `isFileCheckpointingEnabled` em `extensions/git-checkpoint/checkpoints.ts`, declarar `fileCheckpointingEnabled` em `core/settings-nycode-schema.ts` e aplicar em `git-checkpoint/index.ts`.
3. Criar o seam de `rewind_files` e conectar em `modes/rpc/{rpc-types,rpc-mode,rpc-client}.ts`.
4. Adicionar testes de regressão cobrindo checkpoint vazio, `/fork`, `fileCheckpointingEnabled` e RPC `rewind_files`.
5. Rodar `npm run check` e Vitest.

### Testes unitários e de integração

1. **Regressão checkpoint vazio pré-edição:** turno 1 só lê arquivo (checkpoint `--allow-empty`); turno 2 edita `a.txt` de `"v1"` para `"v2"`; `/rewind` para turno 1 (`code` ou `code-and-conversation`). Asserção: `a.txt` volta para `"v1"`.
2. **Regressão `/fork` com baseline posterior:** turno 1 edita `a.txt` (`v1 -> v2`); turno 2 edita `b.txt` (`orig -> changed`); `/fork` no turno 1 escolhendo restaurar código. Asserção: tanto `a.txt` (`v1`) quanto `b.txt` (`orig`) são restaurados; repetir cenário com turno 1 vazio (`--allow-empty`).
3. **`fileCheckpointingEnabled`:** testar `false` em `~/.nycode/agent/settings.json` (nenhum shadow repo criado), `false` em `managed-settings.json` sobrepondo `true` de usuário, e `true` como padrão.
4. **RPC `rewind_files`:** sessão via `RpcClient` cria checkpoint, edita arquivo e envia `rewindFiles(entryId)`; verificar restauração em disco e resposta `{ success: true }`, além de `{ success: false }` para `entryId` inexistente.

### Plano de eval

**N/A — Achado Classe A.** Nenhuma alteração em prompts, tool schemas, outputs de tools ou loop agêntico (`0` tokens/turno). Verificação determinística via Vitest com repositórios temporários reais e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- `/rewind` para um checkpoint `--allow-empty` restaura todos os arquivos pré-existentes editados em turnos posteriores.
- `/fork` com restauração de código reutiliza `restoreCode()` e restaura tanto arquivos no snapshot quanto baselines posteriores.
- `fileCheckpointingEnabled: false` em settings JSON ou `managed-settings.json` desativa efetivamente o checkpointing.
- Comando RPC `rewind_files` funciona de ponta a ponta em `rpc-mode.ts` e `rpc-client.ts`.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reversão limpa via `git revert <commit>` no PR 0.3. Os repositórios shadow em `<agentDir>/checkpoints/` permanecem 100% compatíveis com o formato anterior.
