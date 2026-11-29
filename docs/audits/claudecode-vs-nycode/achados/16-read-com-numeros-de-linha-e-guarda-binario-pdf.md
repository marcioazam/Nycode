# Achado 16 — `read` com Números de Linha (`cat -n`), Guarda de Binário, PDF (`pages`) e `allow_large`

## Metadados

| Campo | Valor |
|---|---|
| **Classe** | B (altera formato de saída e schema da ferramenta `read` — **exige eval pareada obrigatória** em `s1/out-ui-review`, Base 42 e Hard 12) |
| **Prioridade** | P0 |
| **Tamanho** | M |
| **Onda / PR proposto** | Onda 1 — `PR 1.2` (depende de `PR 0.2` / [Achado 04](04-timeout-codemode-e-fifo-guard-io.md)) |

---

## O que o Claude Code faz (com evidência)

1. **Evidência forense de impacto real no benchmark (`comportamento.md` §§4.2, 5.1):**
   - Na Base 42 (`docs/bench/baseline-main`, `nycode` 2.0.2 k12, 428 execuções), houve apenas **12 falhas** no total. **7 dessas 12 falhas (58,3%)** aconteceram em uma única tarefa: **`s1/out-ui-review`** (`cc-vanilla` **2/2** vs `nycode` k12 **5/12** = 41,7% e SOTA #429 **3/6** = 50%).
   - Em **7 de 7 falhas do k12 (`reps 0, 4, 6, 7, 8, 10, 11`)**, a causa raiz provada nos transcritos foi idêntica: sem números de linha na saída do `read`, o agente executou `bash("cat -n *")` sobre `web/` (`app.js` 15 L, `index.html` 62 L, `styles.css` 126 L). O `cat -n *` concatenou a numeração contínua dos três arquivos, e o modelo errou a subtração manual do offset (`index.html:36` em vez de `:21`; `styles.css:122–189` em vez de `:45–112`), derrubando o recall de achados de `1,00` para `0,167–0,667` mesmo tendo encontrado todos os bugs reais.
2. **Comportamento documentado da ferramenta `Read` (`https://code.claude.com/docs/en/tools-reference#read-tool-behavior`, `CHANGELOG.md` `1.0.58`, `2.1.30`, `2.1.296`):**
   - **Números de linha estilo `cat -n`:** cada linha de texto devolvida por `Read` vem prefixada com seu número 1-indexed alinhado (`     1→<conteúdo>`), eliminando aritmética manual de offsets e chamadas `cat -n`/`nl` via shell.
   - **Guarda de arquivo binário e codificação:** recusa arquivos binários/não-UTF-8 (exceto UTF-16 LE com BOM) com erro claro em vez de corromper o contexto com milhares de `U+FFFD`.
   - **Leitura de PDF por faixas (`pages`, `2.1.30`):** aceita `pages` (ex.: `"1-5"`, até 20 páginas por chamada; PDFs > 10 páginas exigem `pages`), renderizando páginas via `pdftoppm` (`poppler-utils`) ou extrator de texto.
   - **`allow_large: true` (`2.1.296`):** permite ler arquivo texto acima do teto padrão (25.000 tokens / 256 KB no CC) quando a janela de contexto restante do modelo comporta.
   - **Nota sobre o que NÃO copiar:** em `2.1.317`, o Claude Code **reverteu/removeu** o stub `"file unchanged since your last Read"` (introduzido em `2.1.86`), voltando a entregar conteúdo fresco em re-leituras ([rejeitados.md](../rejeitados.md)).

---

## Como o `nycode` faz

Inspeção direta em `packages/coding-agent/src/core/tools/read.ts`, `renderers/read.ts` e `utils/mime.ts` (`34ac275fc`):

1. **Zero números de linha na saída (`core/tools/read.ts:130-227,327-343`):**
   - Tanto `selectLinesFromBuffer` (`:130-136`) quanto `selectLinesFromStream` (`:142-227`) devolvem as linhas brutas unidas por `\n`, sem numeração. O modelo não sabe o número exato de uma linha no meio de um arquivo de 150 linhas sem contá-las ou recorrer ao `bash` (`cat -n` / `grep -n`).
2. **Zero guarda de binário (`core/tools/read.ts:150,272-296`, `utils/mime.ts:6-34`):**
   - `detectSupportedImageMimeTypeFromFile` reconhece apenas JPEG, PNG, GIF, WEBP e BMP. Qualquer outro arquivo binário (ELF, PDF, ZIP, `.sqlite`, `.wasm`, `.gz`) cai no ramo texto (`:296`) e é decodificado com `new TextDecoder("utf-8", { ignoreBOM: true })` **não-fatal** (`:150`), despejando até 50 KB de caracteres `U+FFFD` e lixo binário no contexto do modelo.
3. **Sem suporte a PDF (`pages`) e sem `allow_large` (`core/tools/read.ts:14-18,239`):**
   - O schema `readSchema` possui apenas `path`, `offset?`, `limit?`. Ler um PDF devolve lixo binário bruto; arquivos > 50 KB / 2.000 linhas sempre truncam mesmo quando o usuário/modelo precisa do arquivo inteiro e a janela de 200K–1M tem folga.
4. **Bug de interpolação sem aspas (`core/tools/read.ts:318-322`):**
   - Quando a 1ª linha excede `DEFAULT_MAX_BYTES`, a mensagem devolvida diz: ``Use bash: sed -n '${startLineDisplay}p' ${path} | head -c ${DEFAULT_MAX_BYTES}``, interpolando `${path}` **sem aspas shell** (quebra em caminhos com espaço e abre risco de metacaracteres se o modelo copiar o comando sugerido).
5. **Interação crítica com o renderer TUI (`core/tools/renderers/read.ts:127-130`) e `codemode` (`read.ts:104-108`):**
   - `formatReadResult` passa `output` diretamente para `highlightCode(replaceTabs(output), lang)` (`renderers/read.ts:129`). Inserir prefixos de número de linha em `content[0].text` sem ajustar `renderers/read.ts` quebraria o syntax highlighting (o parser de linguagem veria `1→import ...`).
   - `toReadOutput` (`read.ts:104-108`) expõe `structuredContent` para scripts `codemode`; o contrato deve permanecer claro e documentado.

---

## Diferença concreta

| Capacidade do `read` | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| Números de linha 1-indexed na saída | Sim (formato `cat -n`) | Não (`read.ts:130-227,327-343`) → **7/12 falhas do k12 em `s1/out-ui-review`** |
| Guarda de binário (ELF/zip/sqlite/etc.) | Sim (recusa com tipo/tamanho) | Não (`TextDecoder` não-fatal despeja `U+FFFD`) |
| Leitura de PDF por faixas `pages` | Sim (`pdftoppm`, máx. 20 págs/chamada) | Não (retorna binário corrompido) |
| `allow_large` dinâmico pela janela restante | Sim (`2.1.296`) | Não (teto fixo 50 KB / 2.000 linhas) |
| Sugestão `sed` com quoting seguro (`read.ts:321`) | N/A | Bug: `${path}` interpolado sem aspas |

---

## Benefício

1. **Ataque direto ao maior gargalo de acerto do `nycode`:** resolve a causa raiz de **58% (7/12)** de todas as falhas do baseline k12 (`s1/out-ui-review`), elevando o `nycode` acima do empate estatístico na Base 42 e melhorando precisão de citações de linha em code reviews e diagnósticos.
2. **Economia de contexto contra binários acidentais:** evita despejar 50 KB de lixo UTF-8 corrompido quando o modelo tenta abrir um binário, PDF ou banco SQLite.
3. **Leitura de PDFs e arquivos grandes em uma única chamada:** suporta PDFs paginados (tanto via imagens `pdftoppm` quanto fallback de extração de texto quando `pdftoppm` não está instalado) e reduz múltiplas chamadas `offset`/`limit` com `allow_large: true` quando há folga na janela de contexto.
4. **Correção de segurança/ergonomia em `read.ts:321`:** quoting POSIX seguro de `${path}` no fallback `sed`.

---

## Custo

- **Tokens / turno:**
  - Schema de `read`: `+~35` tokens `o200k` pelos parâmetros opcionais `pages` e `allow_large` + atualização curta da descrição.
  - Saída de `read`: prefixo compacto `<n>\t` (ou `${String(n).padStart(w)}|`, ~4–6 chars/linha) adiciona **`+3%` a `+5%`** nos tokens de resultados de `read` (em `s1/out-ui-review`, 203 linhas × ~5 chars ≈ `+250` tokens ≈ `+$0,0006` — desprezível frente a eliminar 58% das falhas e evitar chamadas `bash("cat -n *")` extras!).
- **Latência:** desprezível em arquivos texto (< 1 ms para formatar números de linha e checar bytes iniciais contra binário); em PDFs, tempo de `pdftoppm` apenas quando o usuário/modelo lê um `.pdf`.
- **Manutenção:** média — exige cuidado explícito com `renderers/read.ts` (syntax highlighting limpo), `edit` (garantir que o modelo nunca copie o prefixo de número de linha para `oldText`), e detecção de `pdftoppm` ausente com fallback limpo.

---

## Riscos

1. **O modelo copiar o prefixo de número de linha para dentro de `edit.oldText`:**
   - *Problema:* se o separador parecer sintaxe de código (ex.: `: ` em YAML/TS), modelos podem incluí-lo em `oldText`, causando falhas de `edit`.
   - *Mitigação:* usar separador inequívoco estilo `cat -n` com seta/tab (ex.: `` `${String(lineNum).padStart(width)}\t${line}` `` ou `` `${String(lineNum).padStart(width)}→${line}` `` — alinhado ao padrão amplamente visto no treinamento dos modelos de fronteira), documentar em 1 frase no `description` de `read` que os números são apenas referência e não fazem parte do arquivo, e **validar em eval pareada (Base 42 + Hard 12)** monitorando a taxa de erros de `edit`!
2. **Quebra de syntax highlighting no TUI (`core/tools/renderers/read.ts:129`):**
   - *Mitigação:* em `formatReadResult`, separar o prefixo de número de linha antes de chamar `highlightCode()`, colorindo a calha de números com `theme.fg("dim", ...)` e aplicando `highlightCode` apenas no corpo da linha.
3. **Falso positivo na guarda de binário em arquivos UTF-16 ou texto com BOM/caracteres acentuados:**
   - *Mitigação:* inspecionar os primeiros `8.192` bytes: detectar assinaturas mágicas conhecidas (`%PDF-`, `\x7fELF`, `PK\x03\x04`, `SQLite format 3\0`, `\x1f\x8b`, Mach-O, PE `MZ`), aceitar explicitamente UTF-16 LE/BE com BOM (`FF FE` / `FE FF`), e classificar como binário apenas se contiver byte `0x00` (fora de UTF-16) ou proporção > 30% de bytes de controle não imprimíveis (excluindo `\t`, `\n`, `\r`, `\f`, `\x1b`).
4. **Estouro de janela com `allow_large: true`:**
   - *Mitigação:* calcular teto dinâmico a partir de `ctx?.getContextUsage?.()` (`remainingTokens = contextWindow - usedTokens - reserveTokens`), limitando `allow_large` a no máximo `min(remainingTokens * 0.4, 100_000 tokens)` (~400 KB) e nunca acima de `2 MiB`, recusando com aviso claro se o arquivo exceder o espaço seguro.

---

## Nota de clean-room

Esta especificação é estritamente clean-room. Os requisitos comportamentais (numeração estilo `cat -n`, guarda de binário, leitura de PDF por faixas `pages` via `pdftoppm`, `allow_large` dinâmico) vêm exclusivamente da documentação pública `code.claude.com/docs/en/tools-reference`, das notas de release `CHANGELOG.md` (`2.1.30`, `2.1.296`) e da forense dos benchmarks próprios do `nycode`. Toda a implementação é escrita do zero sobre `core/tools/read.ts`, `utils/mime.ts` e `core/tools/renderers/read.ts`.

---

## Spec de execução

### Arquivos a tocar

- `packages/coding-agent/src/utils/mime.ts`: adicionar `sniffFileKind(filePath)` detectando imagem suportada (existente), `pdf` (`%PDF-`), `utf16-bom` (`FF FE` / `FE FF`) e `binary` (assinaturas ELF/ZIP/GZIP/SQLite/WASM/Mach-O/PE, byte `0x00` ou > 30% controles nos primeiros 8 KiB), devolvendo `{ kind: "image", mimeType } | { kind: "pdf" } | { kind: "binary", label, sizeBytes } | { kind: "text", encoding: "utf-8" | "utf-16le" }`.
- `packages/coding-agent/src/core/tools/read-pdf.ts` *(novo — < 220 linhas)*:
  - Parser de faixas `pages` (ex.: `"1-5"`, `"3"`, `"10-20"`, validando teto de **20 páginas** por chamada).
  - Contagem de páginas via `pdfinfo` (ou regex leve `/\/Type\s*\/Page\b/` como fallback) para exigir `pages` em PDFs > 10 páginas.
  - Renderização via `pdftoppm -png -r 150 -f <start> -l <end>` (com `spawn` sem shell, `AbortSignal`, redimensionamento via `processImage` existente) quando `pdftoppm` existir e o modelo suportar imagens; fallback para `pdftotext` se disponível ou erro instrucional claro indicando como instalar `poppler-utils`.
- `packages/coding-agent/src/core/tools/read.ts`:
  - Estender `readSchema` (`:14-18`) com `pages?: string` e `allow_large?: boolean`.
  - Integrar `sniffFileKind()` antes da leitura de texto: rejeitar binários com mensagem estruturada (tipo detectado, tamanho em bytes e dica para usar `bash`/`xxd`/`file`/`sqlite3`); rotear `pdf` para `read-pdf.ts`; decodificar UTF-16 LE com BOM sem corrupção.
  - Adicionar helper `formatNumberedLines(lines, startLineDisplay)` formatando cada linha como `${String(lineNum).padStart(width)}\t${text}` (ou `${String(lineNum).padStart(width)}→${text}`, escolha única testada e refletida em `renderers/read.ts`).
  - Implementar teto dinâmico quando `allow_large: true` usando `ctx?.getContextUsage()` (piso de segurança de 40% da janela livre, máximo 400 KB / 10.000 linhas).
  - Corrigir `read.ts:321`: aplicar `shellQuote(path)` (`'${path.replace(/'/g, "'\\''")}'`) no comando `sed` sugerido.
  - Incluir nota concisa em `readToolSystemPromptContribution.guidelines` (`:20-23`) e na descrição de `read` reforçando o uso de `read` para inspecionar arquivos com números de linha exatos (evitando `cat -n *`).
- `packages/coding-agent/src/core/tools/renderers/read.ts` (`:126-149`):
  - Atualizar `formatReadResult` para extrair a calha de número de linha antes de invocar `highlightCode()`, renderizando número em `theme.fg("dim", ...)` + código colorido sem artefatos.

### Contrato

1. **Saída de arquivo texto:**
   - Cada linha `i` (a partir de `startLineDisplay = offset ?? 1`) é emitida com seu número 1-indexed absoluto no arquivo.
   - `offset=20, limit=5` numera `20, 21, 22, 23, 24` (nunca reinicia em `1`).
   - Arquivo vazio retorna string vazia `""` (ou nota `[Empty file]`, sem linha fantasma).
2. **Guarda de binário:**
   - Ler ELF/ZIP/SQLite/WASM/etc. retorna erro/aviso claro (`Cannot read binary file (<label>, <size>): use a dedicated tool or bash to inspect it`) sem despejar bytes corrompidos.
3. **PDF (`pages`):**
   - PDF ≤ 10 páginas sem `pages`: lê páginas `1..N` automaticamente.
   - PDF > 10 páginas sem `pages`: retorna aviso com total de páginas pedindo `pages` (ex.: `"1-5"`, máx. 20 páginas/chamada).
   - Faixa > 20 páginas ou inválida (`"5-2"`, `"0-3"`): erro de validação claro.
4. **`allow_large: true`:**
   - Eleva limites de `DEFAULT_MAX_LINES`/`DEFAULT_MAX_BYTES` proporcionalmente à janela restante (teto 40% da janela livre, cap duro 400 KB / 10.000 linhas); quando `false`/omitido, mantém exatamente 2.000 linhas / 50 KB.
5. **Quoting seguro (`read.ts:321`):** caminho `dir/my 'file' name.txt` sai citado como `'dir/my '\''file'\'' name.txt'`.

### Passos

1. Implementar `sniffFileKind()` em `utils/mime.ts` com testes para UTF-8, UTF-16 LE BOM, imagens, PDF, ELF, ZIP, SQLite e texto com acentos/emojis.
2. Implementar `read-pdf.ts` com validação de `pages`, execução segura sem shell (`spawn(..., { shell: false })`) e fallback quando `pdftoppm`/`pdftotext` não estão instalados.
3. Atualizar `read.ts` com numeração de linhas 1-indexed (nos caminhos `selectLinesFromStream` e `selectLinesFromBuffer`), guarda de binário, roteamento PDF, `allow_large` dinâmico e quoting seguro em `:321`.
4. Atualizar `renderers/read.ts` para separar a calha de número de linha antes de `highlightCode()`.
5. Rodar testes unitários existentes de `read` e `edit` (atualizando snapshots que verificavam saída crua sem números de linha) + novos testes.
6. Executar eval pareada direcionada (`s1/out-ui-review`) + Base 42 + Hard 12 antes de promover o PR.

### Testes

- `packages/coding-agent/test/tools/read-line-numbers-and-guards.test.ts`:
  - Numeração 1-indexed correta no início, com `offset`, com `limit`, com truncamento por linhas e por bytes (ambos caminhos stream e buffer).
  - Rejeição de binários (ELF, ZIP, SQLite, buffer com `0x00`) e aceitação de UTF-8 acentuado e UTF-16 LE com BOM.
  - PDF ≤ 10 páginas, PDF > 10 páginas exigindo `pages`, validação de faixa > 20 páginas e comportamento sem `pdftoppm`.
  - `allow_large: true` respeitando teto dinâmico pela janela restante em `ctx.getContextUsage()`.
  - Caminho com espaços e aspas simples em linha > 50 KB gera comando `sed` corretamente escapado.
- `packages/coding-agent/test/tools/read-renderer.test.ts`: confirma syntax highlighting intacto com números de linha em `formatReadResult`.
- Verificação padrão: `npm run check`, `./test.sh`, `scripts/ci/run-static.sh` (≥ 80% cobertura).

### Plano de eval

**Obrigatório — Classe B (`docs/bench/RUNBOOK.md`).** Nunca rerodar `cc-vanilla` (regra de 2026-11-25); comparar exclusivamente **baseline `nycode`** contra **candidato `nycode`**:

1. **Eval direcionada em `s1/out-ui-review` (`k=12`, Sonnet 5.5 — custo estimado `~$0,30`):**
   - Executar 12 repetições de `s1/out-ui-review` com o candidato via `bench run --arm nycode --tasks s1/out-ui-review` (ou extensão k12 equivalente sob `flock`) contra o baseline gravado (`docs/bench/baseline-main`: **5/12 = 41,7%**, `$0,026`/run).
   - **Meta quantitativa primária:** elevar `s1/out-ui-review` de **`5/12` (41,7%) para `≥ 10/12` (`≥ 83,3%`)** e reduzir ocorrências de `cat -n *` nos eventos JSONL gravados da execução para próximo de zero.
2. **Gate oficial Base 42 (`bench-pr` sequencial, `docs/bench/RUNBOOK.md:160-182`):**
   - `bench-pr.sh --pr <N>` (teto `BENCH_PR_BUDGET=12`, `--jobs 6`, `claude-sonnet-5-5`) contra `docs/bench/baseline-main`.
   - **Meta quantitativa Base 42:** `bench-pr` `PASS` (IC90 pareado > `-10 pp` — esperado **positivo** pelo salto em `s1/out-ui-review`), segurança 100%, razão de turnos `≤ 1,05`, **razão de custo `≤ 1,05×`** (compensando os `+3–5%` do prefixo numérico nas linhas lidas).
3. **Verificação de não regressão de `edit` no Hard 12 (`s8`, `k=3`, Sonnet 5.5 — custo estimado `~$1,70`):**
   - `flock "${BENCH_STATE:-$HOME/.local/state/bench}/lock" python3 bench/run.py run --arm nycode --tier hard --model claude-sonnet-5-5 --budget-usd 4 --jobs 6 --out <dir-s8>`
   - Verificar nos transcritos: acerto `≥ 35/36` (igual ou acima de `sota-2026-11-25/nycode`), razão de custo `≤ 1,05×` e **zero erros novos de `edit`** causados por o modelo copiar números de linha para `oldText`.
4. **Suíte determinística de PDF/binário em `packages/evals/` (ou `test/suite/` com provider `faux`):**
   - Confirmar que a leitura de fixture PDF de 15 páginas aciona `pages` e que fixture ELF é recusada sem poluir o contexto.

---

## Critério de aceite

1. `read` devolve linhas numeradas 1-indexed em todos os caminhos (stream e buffer), preservando offset real, com renderer TUI mantendo syntax highlighting limpo.
2. Arquivos binários são rejeitados sem corrupção UTF-8; UTF-16 LE com BOM é decodificado corretamente; PDFs suportam leitura por `pages` (≤ 20 págs/chamada); `allow_large: true` escala dinamicamente pela janela livre.
3. Bug de interpolação sem aspas em `read.ts:321` corrigido.
4. Eval pareada comprova `s1/out-ui-review ≥ 10/12`, `bench-pr` Base 42 `PASS` com razão de custo `≤ 1,05×`, e Hard 12 `≥ 35/36` sem regressão em erros de `edit`.
5. `npm run check` e `./test.sh` verdes.

---

## Rollback

- Flag de emergência opt-out `NYCODE_READ_LINE_NUMBERS=0` (opcional durante período de maturação) desliga o prefixo numérico sem reverter a guarda de binário nem o fix de quoting em `read.ts:321`.
- Reversão completa via `git revert <sha>` sem efeito sobre transcripts gravados em disco.
