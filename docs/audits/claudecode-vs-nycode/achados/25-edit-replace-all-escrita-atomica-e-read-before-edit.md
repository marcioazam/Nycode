# Achado 25 — `edit` com `replace_all`, Escrita Atômica, Fix Fuzzy e Guarda Encoding / Read-Before-Edit

## 1. Metadados

- **Classe:** B (altera schema da ferramenta `edit`, semântica de matching fuzzy, guarda de encoding e validação de staleness/leitura prévia em `edit`/`write`; exige eval pareada)
- **Prioridade:** P1
- **Tamanho:** P
- **Onda / PR proposto:** Onda 1 — PR 1.4 (em conjunto com [Achado 22](22-higiene-prompt-cache-snapshot-boundary-e-btw.md) e [Achado 23](23-webfetch-modelo-barato-e-websearch-nativo.md)) ([plano-execucao.md](../plano-execucao.md))
- **Dependência:** nenhuma estrita (integrado ao PR 1.4)
- **Base `nycode` verificada:** `origin/main` (`34ac275fc`)
- **Base Claude Code verificada:** `v2.1.332` (`eb8e6d25`), Agent SDK TS `v0.3.332`, docs oficiais (`2026-11-29`)

---

## 2. O que o CC faz (com evidência)

- **`replace_all` no `Edit` (`https://code.claude.com/docs/en/tools-reference#edit-tool-behavior`):**
  - Permite substituir todas as ocorrências de uma string/símbolo num arquivo em uma única chamada (ex.: renomear identificador ou constante repetida), sem obrigar o modelo a emitir N blocos distintos ou recorrer a `sed` via `Bash`.
- **Guarda de codificação não-UTF-8 (`tools-reference.md#edit-tool-behavior`):**
  - Recusa editar arquivos não-UTF-8 (exceto UTF-16 LE com BOM, tratado preservando codificação) para impedir corrupção silenciosa por caracteres de substituição `U+FFFD`.
- **Staleness (mtime) e pré-condição `read-before-edit` (`tools-reference.md`, `CHANGELOG.md` `2.1.144`, `2.1.160`, TS SDK `0.2.83` `seed_read_state`):**
  - Rastreia arquivos lidos e seu `mtime` na sessão para detectar edições sobre estado desatualizado (arquivo modificado externamente desde a última leitura).
  - Aceita como leitura válida tanto a ferramenta `Read` quanto comandos `Bash` de arquivo único (`cat`, `nl`, `bat`, `head`, `tail`, `sed -n`, `grep`, `rg` — `2.1.144` e `2.1.160`).
  - Nota importante de `tools-reference.md`: em modelos mais recentes (pós-Opus 4.6 / Haiku 4.5), o CC permite editar sem `Read` prévio caso o arquivo seja legível sem prompt de permissão, mantendo a proteção de staleness caso o arquivo **tenha** sido lido e mudado depois.

---

## 3. Como o `nycode` faz

A inspeção direta de `packages/coding-agent/src/core/tools/{edit,edit-diff,write}.ts` revelou **6 lacunas/bugs concretos**:

1. **Sem `replace_all` (`packages/coding-agent/src/core/tools/edit.ts:18-38`, `edit-diff.ts:371-374`):**
   - `replaceEditSchema` aceita apenas `{ oldText, newText }` e `applyEditsToNormalizedContent` exige `occurrences === 1` (`:371-374`), rejeitando qualquer substituição global.
2. **Escrita não atômica em `edit.ts` e `write.ts` (`edit.ts:89,201`, `write.ts:34,81`):**
   - Ambos usam `fsWriteFile(path, content, "utf-8")` diretamente sobre o arquivo destino. Um crash, `SIGKILL` ou falta de disco mid-write pode truncar o arquivo do usuário.
   - Paradoxo: `packages/coding-agent/src/extensions/_shared/util/atomic-write.ts:35-47` (`atomicWriteFile`) **já existe no repositório**, resolvendo symlinks (`throughLinks`), preservando bits de permissão (`existingMode` + `chmod`), usando temp file exclusivo (`flag: "wx"`) e `rename` atômico — mas só é usado por settings e memória, não por `edit.ts` e `write.ts`.
3. **Bug de colisão em `countOccurrences` fuzzy (`packages/coding-agent/src/core/tools/edit-diff.ts:290-294,371-374`):**
   - `countOccurrences` **sempre** aplica `normalizeForFuzzyMatch` tanto em `content` quanto em `oldText`, mesmo quando `fuzzyFindText` encontrou um **match exato único** (`usedFuzzyMatch === false`).
   - Se o arquivo contém duas linhas que diferem apenas por espaço à direita ou aspas tipográficas (`'foo'` vs `‘foo’`), o match exato encontra 1 ocorrência válida, mas `countOccurrences` conta `2` e lança falso `getDuplicateError`!
4. **Bug de contaminação fuzzy no lote (`packages/coding-agent/src/core/tools/edit-diff.ts:360-361,396-398`):**
   - `const usedFuzzyMatch = initialMatches.some((match) => match.usedFuzzyMatch);`
   - `const replacementBaseContent = usedFuzzyMatch ? normalizeForFuzzyMatch(normalizedContent) : normalizedContent;`
   - Se **1 de N** edições em `edits[]` precisar de fallback fuzzy, **todas as N** edições são reexecutadas em `replacementBaseContent` normalizado e passam por `widenReplacementsToLines` (`:397`), podendo destruir trailing whitespace ou aspas tipográficas intencionais em linhas tocadas por outras edições exatas do mesmo lote.
5. **Sem guarda de codificação não-UTF-8 (`packages/coding-agent/src/core/tools/edit.ts:181-182`):**
   - `const rawContent = buffer.toString("utf-8")` decodifica silenciosamente bytes inválidos (Latin-1, Windows-1252, UTF-16 sem tratamento, binários) como `U+FFFD` e sobrescreve o arquivo corrompido.
6. **Sem rastreamento de staleness / read-before-edit (`edit.ts`, `write.ts`):**
   - Nenhuma verificação se um arquivo lido anteriormente foi modificado externamente (`mtime`/hash alterado no disco) antes de aplicar `edit` ou sobrescrever via `write`, nem registro de leituras feitas via `read` ou comandos `bash` de arquivo único (`cat`/`head`/`tail`/`grep`/`rg`).

---

## 4. Diferença concreta

- **Problema:** o `edit` multi-bloco do `nycode` tem uma base forte (BOM UTF-8 + preservação de finais de linha mistos + fila por arquivo), mas falha silenciosamente em dois cenários de integridade (escrita não atômica e corrupção de encoding não-UTF-8), tem dois bugs reais de matching fuzzy que causam rejeição ou alteração indevida em lotes, obriga o modelo a recorrer ao `bash` para substituições repetidas por falta de `replace_all`, e não detecta conflito de modificação externa (staleness).
- **Exemplo concreto / traço curto:**
  - *Colisão fuzzy (`edit-diff.ts:290-294`):* arquivo tem linha 10 `const msg = "ok";` e linha 20 `const msg = “ok”;`. O modelo pede `edit` com `oldText: 'const msg = "ok";'` (match exato único na linha 10).
    - Hoje: `fuzzyFindText` acha exatamente a linha 10 (`usedFuzzyMatch: false`), mas `countOccurrences` normaliza ambas as linhas para `const msg = "ok";`, retorna `2` e falha com `Found 2 occurrences`!
    - Após o fix: se o match foi exato, conta ocorrências no espaço exato (`1`) e aplica sem falso erro.
  - *Contaminação de lote (`edit-diff.ts:360-361,396-398`):* lote com `edits[0]` exato na linha 5 e `edits[1]` fuzzy na linha 80.
    - Hoje: `usedFuzzyMatch` vira `true` para o lote inteiro; `edits[0]` perde preservação exata de bytes na linha 5.
    - Após o fix: cada item em `edits[]` resolve em seu próprio espaço (exato quando exato, fuzzy + `widenToLines` apenas para os índices que realmente usaram fuzzy), mapeando todos para intervalos em `normalizedContent` antes da checagem de sobreposição e aplicação reversa.
  - *Encoding não-UTF-8:* arquivo salvo em Windows-1252 com `café` (`0xE9`).
    - Hoje: `buffer.toString("utf-8")` vira `caf\uFFFD` e `edit` grava `U+FFFD` destruindo o byte original.
    - Após o fix: `new TextDecoder("utf-8", { fatal: true }).decode(buffer)` detecta bytes inválidos; se tiver BOM UTF-16 LE (`0xFF 0xFE`), decodifica e regrava em UTF-16 LE preservando BOM; caso contrário, recusa com erro claro antes de tocar no disco.
- **Solução necessária vs complexidade opcional:**
  - **Necessário:** `replaceAll` (aceitando alias `replace_all` em `prepareEditArguments`), escrita atômica assíncrona preservando symlinks e modo de permissão em `edit.ts`/`write.ts`, correção dos 2 bugs fuzzy em `edit-diff.ts`, guarda fatal UTF-8 (+ UTF-16 LE com BOM), e `FileReadState` por sessão validando staleness (`mtime`/`size`) e read-before-edit (aceitando `read` e `bash` de arquivo único `cat`/`nl`/`bat`/`head`/`tail`/`sed -n`/`grep`/`rg`).
  - **Opcional / adiado:** modo Perforce (`CLAUDE_CODE_PERFORCE_MODE`, nicho corporativo específico).

---

## 5. Benefício

- **Integridade de disco:** elimina risco de arquivos truncados em crash/abort e corrupção silenciosa de arquivos Latin-1/Windows-1252/binários.
- **Menos erros de edição e menos gambiarras via `sed`/`python3`:** `replace_all` resolve renomeações em uma única chamada e os 2 fixes de fuzzy eliminam falhas espúrias e alterações indesejadas em lotes.
- **Proteção contra sobrescrita cega:** detecta arquivos modificados externamente (ex.: formatter, `git checkout`, outro terminal ou subagente) entre a leitura e a edição.

---

## 6. Custo (tokens/turno, latência, manutenção)

- **Tokens por turno:** `~+15 tokens` no schema de `edit` (`replaceAll?: boolean` em `replaceEditSchema`, sobre os `238` tokens atuais de `edit.ts:18-38`). Zero tokens adicionais em `write.ts`.
- **Latência:** desprezível (`< 1 ms` para `stat`, `TextDecoder({ fatal: true })` e `tmp` + `rename` no mesmo filesystem).
- **Manutenção:** baixa (`P`). Reaproveita lógica de escrita atômica já validada em `_shared/util/atomic-write.ts`.

---

## 7. Riscos

- **Falsos bloqueios com `read-before-edit` em benchmarks e modelos recentes:** na forense da Base 42 e S8 (`comportamento.md` §4.1), o modelo frequentemente lê arquivos via `bash` composto (ex.: `cat a.py b.py` ou `python3 -c ...`). Se `read-before-edit` bloquear rigidamente qualquer `edit` sem `read` prévio, pode aumentar turnos e falhar tarefas!
  - **Mitigação obrigatória:**
    1. **Staleness (arquivo já lido que mudou no disco):** sempre bloqueia (segurança pura, zero falso positivo em uso normal).
    2. **Read-before-edit (arquivo existente nunca visto na sessão):** registrar leituras vindas de `read`, `write`/`edit` anteriores e `bash` de arquivo único (`cat`, `nl`, `bat`, `head`, `tail`, `sed -n`, `grep`, `rg`); manter modo configurável (`tools.edit.requireReadBeforeEdit: "warn" | "strict" | "off"`, padrão `"strict"` para arquivos ainda não lidos apenas quando validado sem aumento de turnos na eval Base 42/S8 — caso contrário, `"strict"` em modelos legados e `"warn"` + staleness rígido em modelos 5+, alinhado ao próprio CC em `tools-reference.md`!).
- **Filesystem em rede / Windows com `rename`:** `atomicWriteFile` usa `fs.renameSync`; mover para versão assíncrona (`packages/coding-agent/src/utils/atomic-write.ts`) usando `crypto.randomBytes(6)` no nome temporário para evitar colisão entre chamadas paralelas no mesmo processo (note que `_shared/util/atomic-write.ts:37` usa apenas `process.pid`, que colidiria se duas escritas no mesmo diretório ocorressem simultaneamente sem lock por diretório) e tratar fallback `EXDEV`/`EPERM` com segurança.
- **Compatibilidade de `EditOperations` / `WriteOperations` customizadas:** quando `options?.operations` for fornecido (ex.: testes ou SSH), delegar ao `ops.writeFile` injetado; aplicar `atomicWriteFileAsync` no `defaultEditOperations` e `defaultWriteOperations`.

---

## 8. Nota de clean-room

Especificação estritamente clean-room baseada na documentação pública (`tools-reference.md`, `CHANGELOG.md` `2.1.144`/`2.1.160`). Nenhum código do Claude Code é utilizado; os dois bugs fuzzy e a escrita atômica foram diagnosticados diretamente no código-fonte próprio do `nycode`.

---

## 9. Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/utils/atomic-write.ts` (novo, assíncrono, com sufixo `${process.pid}.${randomBytes(6).toString("hex")}.tmp`, `realpath` para preservar symlinks, `stat`+`chmod` preservando modo original, `flag: "wx"`, limpeza do `.tmp` em erro e `rename` atômico); opcionalmente reutilizado por `extensions/_shared/util/atomic-write.ts`.
- `packages/coding-agent/src/core/tools/edit.ts`:
  - adicionar `replaceAll?: boolean` em `replaceEditSchema` (`:18-27`) e aceitar alias `replace_all` em `prepareEditArguments` (`:98-129`);
  - trocar `defaultEditOperations.writeFile` (`:89`) por `atomicWriteFileAsync`;
  - adicionar detecção de encoding em `:181-182` (`UTF-16 LE` com BOM `0xFF 0xFE` decodificado/regravado em `utf16le` preservando BOM; demais validados com `new TextDecoder("utf-8", { fatal: true })`, recusando bytes inválidos);
  - consultar `FileReadState` para staleness (`mtimeMs`/`size`) e read-before-edit antes de gravar, atualizando `FileReadState` após gravação bem-sucedida.
- `packages/coding-agent/src/core/tools/edit-diff.ts`:
  - suportar `replaceAll?: boolean` em `Edit` (encontrando todas as ocorrências não sobrepostas, rejeitando sobreposição com outros itens de `edits[]`);
  - corrigir `countOccurrences` (`:290-294`) para contar no espaço exato quando `matchResult.usedFuzzyMatch === false` e no espaço fuzzy apenas quando `usedFuzzyMatch === true`;
  - eliminar contaminação de lote (`:360-361,396-398`): resolver cada `edits[i]` independentemente (match exato preserva offsets originais exatos; somente os itens com `usedFuzzyMatch === true` convertem seu intervalo de linha via `widenReplacementsToLines`), validando sobreposição de todos os intervalos finais em `normalizedContent`.
- `packages/coding-agent/src/core/tools/write.ts`:
  - trocar `defaultWriteOperations.writeFile` (`:34`) por `atomicWriteFileAsync`;
  - consultar `FileReadState` para staleness quando o arquivo destino já existe e foi lido na sessão, atualizando `FileReadState` após a escrita.
- `packages/coding-agent/src/core/tools/file-read-state.ts` (novo) — registro por sessão `{ path (canonical) -> { mtimeMs, size, readAt } }`, atualizado por `read.ts`, `edit.ts`, `write.ts`, `seedReadState(path, mtimeMs)` e por detector de comandos `bash` de arquivo único (`cat`, `nl`, `bat`, `head`, `tail`, `sed -n`, `grep`, `rg` sem escrita/redirecionamento, resolvendo caminho contra `cwd`).

### Contrato

```ts
export interface Edit {
   oldText: string;
   newText: string;
   replaceAll?: boolean;
}
```

- **Regras de `replaceAll: true`:**
  - Substitui todas as ocorrências não sobrepostas de `oldText` no arquivo original (match exato primeiro; se 0 ocorrências exatas, tenta fuzzy).
  - Erro se `0` ocorrências; erro se qualquer ocorrência colidir com intervalo de outro item em `edits[]`.
- **Guarda de encoding:**
  - BOM `0xFF 0xFE` → lê e grava como `utf16le` com BOM preservado.
  - BOM `0xEF 0xBB 0xBF` ou sem BOM → decodifica com `TextDecoder("utf-8", { fatal: true })`; em `TypeError`, falha antes de gravar com mensagem `"Cannot edit non-UTF-8 file: <path>"`.
- **Staleness e Read-Before-Edit:**
  - Se o arquivo foi registrado em `FileReadState` e `stat.mtimeMs` (ou `stat.size`) mudou no disco desde a última leitura/escrita do agente → recusa com erro orientando reler o arquivo (`"File modified externally since last read: <path>"`).
  - Se o arquivo existe no disco e nunca foi lido na sessão → aplica política `requireReadBeforeEdit` (`"strict"` bloqueia pedindo leitura prévia; `"warn"` anexa aviso; sempre satisfeito por `read` ou `bash` single-file `cat`/`nl`/`bat`/`head`/`tail`/`sed -n`/`grep`/`rg`).

### Passos de implementação

1. Criar `src/utils/atomic-write.ts` com escrita assíncrona segura (symlink-preserving, mode-preserving, `wx`, cleanup de `.tmp` em erro).
2. Corrigir os 2 bugs fuzzy e adicionar `replaceAll` em `src/core/tools/edit-diff.ts`.
3. Atualizar `src/core/tools/edit.ts` (schema `replaceAll` + alias `replace_all`, guarda UTF-8/UTF-16 LE, `atomicWriteFileAsync`) e `src/core/tools/write.ts` (`atomicWriteFileAsync`).
4. Implementar `src/core/tools/file-read-state.ts` e conectá-lo a `read.ts`, `edit.ts`, `write.ts` e ao gancho pós-execução de `bash.ts` (para comandos de leitura de arquivo único).

### Testes

- `packages/coding-agent/test/core/tools/edit-diff-fuzzy.test.ts`:
  - regressão do bug de colisão: linha exata única + linha irmã diferindo por trailing space ou aspas curvas aplica sem erro de duplicidade;
  - regressão do bug de contaminação de lote: 1 edição exata + 1 edição fuzzy no mesmo `edits[]` preserva intactos os bytes/espaços da edição exata;
  - `replaceAll: true` substitui 5 ocorrências em uma chamada, rejeita sobreposição com outro item do lote e aceita alias `replace_all`.
- `packages/coding-agent/test/core/tools/atomic-write-and-encoding.test.ts`:
  - `edit` e `write` preservam symlink (atualizam destino sem substituir link), preservam modo `0o600` e não deixam `.tmp` residual em falha;
  - `edit` recusa buffer Latin-1/Windows-1252 (`0xE9`) sem corromper o arquivo;
  - `edit` lê e preserva arquivo UTF-16 LE com BOM (`0xFF 0xFE`).
- `packages/coding-agent/test/core/tools/read-before-edit.test.ts`:
  - staleness detecta modificação externa entre `read` e `edit`/`write`;
  - `bash` com `cat file.ts`, `head -n 20 file.ts`, `tail -n 10 file.ts`, `grep foo file.ts` satisfaz `FileReadState`;
  - `seedReadState` permite `edit` após compactação/resume.

### Plano de eval (baseline vs candidato)

Conforme `docs/bench/RUNBOOK.md`:

1. **Gate de regressão (`bench/`):** rodar `bench-pr` (`tier pr`, Base 42 tarefas) contra `docs/bench/baseline-main` e ablação A/B no `--tier hard` (S8, `k=3`, `--jobs 6`, sob `flock "${BENCH_STATE:-$HOME/.local/state/bench}/lock"`) testando `requireReadBeforeEdit: "strict"` vs `"warn"`.
   - **Critério:** `IC90 > -10 pp`, razão de custo `≤ 1,05`, razão de turnos `≤ 1,05`, e `0` erros espúrios de `read-before-edit` em tarefas onde o modelo leu via `bash` ou criou o arquivo no turno anterior. Adotar `"strict"` como padrão apenas se não elevar turnos na Base 42 nem no S8; caso contrário, manter staleness `"strict"` e read-before-edit em `"warn"` para modelos 5+.
2. **Eval de refatoração (`packages/evals/`):** adicionar caso em `packages/evals/evals/edit-replace-all.eval.ts` testando renomeação de 15 ocorrências num módulo (comparando baseline sem `replaceAll` vs candidato com `replaceAll`): meta de menor taxa de erro de tool e menos turnos/tokens de saída.

---

## 10. Critério de aceite

1. `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura ≥ 80% no diff) passam sem erros nem avisos.
2. `replaceAll` (e alias `replace_all`), escrita atômica em `edit.ts`/`write.ts`, ambos os fixes fuzzy em `edit-diff.ts`, guarda UTF-8/UTF-16 LE e `FileReadState` (staleness + `read`/`bash` single-file) cobertos por testes unitários verdes.
3. `bench-pr` verde (`success`) na Base 42 e ablação S8 confirmando ausência de aumento de turnos por `read-before-edit`.

---

## 11. Rollback

- **Runtime:** `tools.edit.requireReadBeforeEdit: "off"` desliga o check de leitura prévia sem perder escrita atômica, `replaceAll` ou fixes fuzzy.
- **Código:** reverter commits de `edit.ts`, `edit-diff.ts`, `write.ts` e `file-read-state.ts` no PR 1.4. Sem impacto em sessões persistidas.
