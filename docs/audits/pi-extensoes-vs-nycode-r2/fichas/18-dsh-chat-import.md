# 18 — `dsh-chat-import` (`18-dsh-chat-import`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `dsh-chat-import@0.26.9`
- **Repositório / commit:** `Nwflower/dsh-chat-import@6f552826a1`
- **Categoria / score de triagem:** `sql-dados` (score `57.42`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `118d6f2e2ee8727c6512bb5023f48765ea4d1ee5699af26f013524ebe994a771`
- **Reconciliação de arquivos:** `223/223` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `163` arquivos de código (`41.883` LOC), `15` docs, `45` pulados (SVGs, PNGs, `.d.ts`, configs).
- **Prova de leitura:** Lidos `package/package.json`, `package/README.md`, `package/lib/index.mjs`, `package/bin/dsh-chat-import.mjs`, `package/lib/tools.mjs`, `package/lib/convert/pi.mjs` e `package/lib/session-actions.mjs`, além de varredura completa nos 164 arquivos JS/MJS/TS para `child_process`, rede, `eval`/`vm`, SQLite, deleção de arquivos, credenciais e chamadas de API Pi.

## 2. Função, Arquitetura e Superfície Pi

**Não é uma extensão Pi.** Trata-se de um plugin de migração/importação de histórico de conversas construído para **DeepSeek Harness (`@deepseek-ai/dsh` / `@deepseek-ai/cordis`)**, que apareceu na coleta apenas por listar `"pi-coding-agent"` nas keywords de `package/package.json:76` — pois Pi Coding Agent é um dos 25+ formatos de origem que o plugin importa para dentro do DSH (`package/lib/convert/pi.mjs`).

- **Manifesto `pi`:** ausente (`"pi": {}`); usa bloco `"dsh"` e `peerDependencies` de `@deepseek-ai/cordis`, `@deepseek-ai/dsh`, `@deepseek-ai/dsh-tools`, `@deepseek-ai/schemastery` e `react`.
- **Ferramentas Pi registradas:** `0` (registra ferramentas apenas no `ctx.tools` do DeepSeek Harness).
- **Comandos slash Pi:** `0`.
- **Hooks Pi registrados:** `0`.
- **Dependências runtime npm (1):** `fzstd` (além de `node:sqlite` nativo do Node >= 22.13).

## 3. Trechos Técnicos Relevantes

- **Acoplamento exclusivo ao host DeepSeek Harness (`package/lib/index.mjs:47-113`, `package/lib/tools.mjs:18-38`):** exige serviços Cordis (`sessionPersistence`, `fs`, `tools`, `webServer`) e valida ABI de `@deepseek-ai/dsh-tools`, falhando em qualquer outro host.
- **Conversor de sessões Pi para DSH (`package/lib/convert/pi.mjs:1-53`):** apenas lê arquivos JSONL de `~/.pi/agent/sessions/` e reconstrói mensagens no formato do DeepSeek Harness.
- **Execução de PowerShell para exclusão de arquivos de origem (`package/lib/session-actions.mjs:80-95`):** no Windows, invoca `execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script])` passando caminhos via `DCI_RECYCLE` para mover históricos originais para a Lixeira.
- **Leitura ampla de bancos SQLite/JSONL locais:** varre diretórios de dados de 25+ agentes de código (`~/.claude`, Cursor, Codex, Gemini, Zed, OpenCode, Cline, etc.) com `node:sqlite`.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `1H / 0M / 0L`:
  - `1H npm-lifecycle-script`: `prepack: "npm run build"` em `package/package.json:119` (script de empacotamento, não de instalação).
- **Achados da auditoria manual (fora do alcance do `grego.py` por ausência de manifesto `"pi"`):**
  - **MÉDIO — `child_process` (`powershell.exe -ExecutionPolicy Bypass`):** `package/lib/session-actions.mjs:91` (passa os caminhos via variável de ambiente `DCI_RECYCLE` evitando injeção direta no script, mas ainda executa operação destrutiva em sessões de terceiros).
  - **BAIXO — Rede:** único `fetch()` encontrado (`package/lib/client.js:1648`) comunica-se apenas com rotas locais `/api-import/*` do painel web do DSH; sem exfiltração externa e sem `eval`/`vm`.
- **Classificação de segurança:** `OK COM RESTRIÇÕES` (sem malícia detectada, porém incompatível com Pi/nycode e com superfície de 41,8K LOC fora de escopo).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo estimado de prompt/schemas:** `1.283` tokens (`o200k_base`) de documentação/schemas no ecossistema DSH (`0` aplicáveis ao Pi porque o pacote nem carrega em hosts Pi).
- **Latência:** varredura síncrona de múltiplos bancos SQLite (`node:sqlite` síncrono em `lib/discovery-host.mjs:263`).
- **Manutenção:** massiva (`41.883` LOC mantendo parsers quebradiços de formatos internos de 25+ agentes de terceiros).

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** sem impedimento de licença, mas completamente incompatível arquiteturalmente com o nycode (plugin de outro ecossistema).

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `dsh-chat-import` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Ecossistema alvo | DeepSeek Harness (`@deepseek-ai/dsh` / Cordis) — incompatível com Pi/nycode | Nativo `@nycode/*` |
| Gestão de sessões | Importador cross-agent de 41,8K LOC para DSH | `packages/coding-agent/src/core/session-manager.ts:1-2077` (árvore JSONL versionada, branch/resume/fork) |
| Compatibilidade de ecossistema | Importa transcripts de 25+ agentes externos | Compatibilidade focada e enxuta em `packages/coding-agent/src/extensions/claude-compat/` e `extensions/skills-compat/` |

## 8. Veredito, Ação e Classe

- **Veredito:** `REJEITAR` — não é uma extensão Pi (é um plugin de 41.883 LOC para DeepSeek Harness/Cordis coletado apenas pela keyword `pi-coding-agent`) e manter parsers de bancos internos de 25+ agentes externos é bloat fora do escopo do harness do nycode.
- **Ação:** `REJEITAR`
- **Classe:** `Classe C` (`quem_faz_melhor`: `nycode`)
