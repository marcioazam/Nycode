# 17 — `pi-advisor-flow` (`17-pi-advisor-flow`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote / versão:** `pi-advisor-flow@0.18.0`
- **Repositório / commit:** `philipbrembeck/pi-advisor@997ea78176`
- **Categoria / score de triagem:** `subagentes-orquestracao` (score `57.78`)
- **Licença declarada:** `MIT` (`package/package.json`)
- **SHA-256 do tarball:** `dae221bbf32e15a4dd62d45650b4df1b00e6ae63d7e629e3b3486ba06d5da0f1`
- **Reconciliação de arquivos:** `154/154` arquivos extraídos (`100%` reconciliado com `dados/2026-11-30-inventario-50.json`); `133` arquivos de código (`24.778` LOC), `9` docs, `12` pulados.
- **Prova de leitura:** Lidos `package/package.json`, `package/README.md`, `package/scripts/check-bun-version.mjs`, `package/extensions/index.ts`, `package/src/git.ts`, `package/src/jev/client.ts`, `package/src/attachments.ts`, `package/src/redaction.ts`, `package/src/session-state.ts`, `package/src/tools/loop-gate.ts`, `package/src/tools/consultation.ts`, `package/src/tools/register-ask-advisor.ts`, `package/src/tools/register-lifecycle.ts`, `package/src/tools/gate-policy.ts` e `package/skills/pi-advisor-flow/SKILL.md`, além de varredura completa de segurança sobre os 133 arquivos.

## 2. Função, Arquitetura e Superfície Pi

Extensão completa de padrão Executor/Advisor (24.778 LOC): permite que o modelo principal consulte um segundo modelo consultor (`ask_advisor`), registre desfechos (`record_advisor_outcome`), altere configurações (`advisor_config`), intercepte loops repetidos de chamadas de ferramenta (`loop-gate.ts`), filtre consultas via classificador externo opcional (`src/jev/client.ts`) e anexe diffs/arquivos redatados do repositório (`src/git.ts`, `src/attachments.ts`, `src/redaction.ts`).

- **Manifesto `pi`:** `{"extensions": ["./dist/index.js"], "skills": ["./skills"]}`.
- **Ferramentas registradas (3):** `ask_advisor`, `record_advisor_outcome`, `advisor_config`.
- **Comandos slash (6):** `/advisor`, `/advisor-manual`, `/advisor-models`, `/advisor-settings`, `/advisor-stats`, `/advisor-off`.
- **Hooks registrados (9):** `session_start`, `session_tree`, `session_shutdown`, `before_agent_start`, `input`, `model_select`, `tool_call`, `tool_result`, `agent_settled`.
- **Dependências runtime npm:** `[]`.

## 3. Trechos Técnicos Relevantes

- **Blindagem de `git diff` contra `diff.external` e `textconv` (`package/src/git.ts:141-147`):** passa sempre `--no-ext-diff` e `--no-textconv` ao invocar `git diff` (além de `shell: false`, timeout compartilhado de 5s e `escapeRepositoryText` para `<>&` em caminhos de arquivo). Em um repositório não confiável, `.git/config` (`diff.external`) ou `.gitattributes` + `diff.<driver>.textconv` podem executar comandos arbitrários durante um `git diff` "somente leitura".
- **Abertura segura de anexos sem seguir symlinks (`package/src/attachments.ts:137-169`):** verifica `lstat`, `realpath` contido na raiz do repo, `O_RDONLY + O_NOFOLLOW` e redação antes do corte por bytes (`redactAndCapText` em `package/src/redaction.ts:98-106`).
- **Loop gate automático (`package/src/tools/loop-gate.ts:186-278`, `package/src/session-state.ts:141-160`):** conta assinaturas normalizadas consecutivas da mesma ferramenta em `tool_call` e aciona o modelo consultor ao atingir o limiar (com custo adicional de LLM e latência síncrona no `tool_call`).
- **Classificador externo opcional Jev (`package/src/jev/client.ts:54-57`):** desligado por padrão; quando habilitado, envia trechos de consulta a `openrouter.ai/api/alpha/decisions`, `api.typesafe.ai/v1/systemone` ou OpenAI.

## 4. Vetting de Segurança

- **Resultado `grego.py`:** `3H / 4M / 0L`:
  - `3H npm-lifecycle-script`: `preinstall` (`node scripts/check-bun-version.mjs` — inspecionado: sai imediatamente com código 0 se `bun.lock` não existir; guarda benigna de dev), `prepare` (`husky`), `prepack` (`bun run build >/dev/null`).
  - `1M spawns-process`: `child_process` em `package/dist/index.js:380` (origens `src/git.ts` e `src/attachments.ts`, ambas com `execFile`/`execFileSync` e `shell: false`).
  - `2M pi-extension-code` + `1M pi-package-manifest`.
- **Auditoria manual:** engenharia defensiva sólida em `git.ts`, `attachments.ts` e `redaction.ts`; porém o pacote completo traz 3 scripts de lifecycle no `package.json`, superfície extensa (24,7K LOC) e integrações opcionais com APIs externas (`jev/client.ts`).
- **Classificação de segurança:** `OK COM RESTRIÇÕES` (não instalar o pacote; replicar apenas o padrão defensivo isolado de `git diff` em clean-room).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo do pacote completo:** `1.919` tokens (`o200k_base`) pelos schemas das 3 ferramentas + habilidade `pi-advisor-flow` + diretrizes injetadas em `before_agent_start`.
- **Custo do conceito selecionado (`--no-ext-diff --no-textconv` + `-c core.fsmonitor=false`):** `0` tokens/turno, `0` latência adicional, `0` dependências novas (~15 LOC em código existente do nycode).
- **Manutenção:** pacote original tem 24.778 LOC (bloat inviável); a blindagem cirúrgica de `git diff` no nycode tem manutenção praticamente nula.

## 6. Licença e Viabilidade Jurídica

- **Licença:** `MIT` (OSI-aprovada).
- **Viabilidade:** replicação clean-room das flags padrão do próprio `git` (`--no-ext-diff`, `--no-textconv`, `-c core.fsmonitor=false`) não acarreta dependência nem vínculo de licença.

## 7. Comparação Direta vs nycode (main + PR #464)

| Dimensão | `pi-advisor-flow` | nycode (`origin/main` + PR #464) |
| --- | --- | --- |
| Ferramenta `/advisor` (segunda opinião) | 24.778 LOC, 3 tools, 6 comandos, 1.919 tok | Já existe enxuta em `packages/coding-agent/src/extensions/claude-compat/commands/agents/advisor.ts:1-170` (`defaultActive: false` = 0 tok quando desligada, `MAX_CHARS=20_000`, `DEADLINE_MS=120_000`, `usage` preservado mesmo em erro) |
| Gate de conclusão e avaliação | Completion review via modelo Advisor | `packages/coding-agent/src/extensions/completion-gate/index.ts:1-171` (determinístico, 0 tok de LLM extra) + `packages/coding-agent/src/extensions/goal/` |
| Blindagem de `git diff` em repos não confiáveis | **`src/git.ts:142-147` passa `--no-ext-diff --no-textconv`** | **LACUNA REAL (main + PR #464):** `packages/coding-agent/resources/statusline/calm-statusline.mjs:86` (roda automaticamente a cada mensagem), `packages/coding-agent/src/extensions/ui/diff.ts:74,92` (`origin/main`) e `PR #464 (packages/coding-agent/src/extensions/ui/diff.ts:76,95)` + `PR #464 (packages/coding-agent/src/extensions/_shared/project/git-read.ts:18-21)` passam `--no-optional-locks`, mas **não** desabilitam `diff.external`, `textconv` nem `core.fsmonitor` |

## 8. Veredito, Ação e Classe

- **Veredito:** `ADOTAR ideia (clean-room)` (cirúrgico, descartando o pacote de 24,7K LOC) — o nycode já cobre `/advisor` de forma muito mais limpa em `claude-compat/commands/agents/advisor.ts`, mas `src/git.ts:142-147` expõe uma lacuna objetiva de segurança tanto em `origin/main` quanto no PR #464: as chamadas automáticas e interativas de `git diff` (`calm-statusline.mjs:86` e `ui/diff.ts:76,95`, centralizadas em `git-read.ts`) ainda permitem execução arbitrária de `diff.external`/`textconv` (e `core.fsmonitor`) em repositórios não confiáveis.
- **Ação:** `ADOTAR ideia (clean-room)`
- **Classe:** `Classe A` (`0` tok/turno, fora de prompt/schema/loop, zero dependências novas; `quem_faz_melhor`: `parcial-ext`)
