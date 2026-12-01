# 33 — `pi-token-speed` (`33-pi-token-speed`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `pi-token-speed@0.13.1` (`gsanhueza/pi-token-speed`, commit `8edab0f81b`)
- **SHA-256 (tarball)**: `954fe84168a75300c53e811ca366e521fd19169ed54cad3a02f4d5cc196b1b3a`
- **Score de ranking**: `52.23`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `60` arquivos totais (`57` arquivos TypeScript totalizando `6.482` LOC, `2` docs `README.md`/`LICENSE.md`, `1` ignorado).
- **Superfície Pi declarada**: `package/package.json` aponta a extensão principal; `0` ferramentas de modelo, `1` comando (`/tps`), `5` eventos de hook (`session_start`, `session_shutdown`, `message_start`, `message_update`, `agent_end`).
- **Dependências**: `0` dependências runtime.
- **Prova de leitura**: leitura integral da arquitetura em `package/src/` (`index.ts`, `config/settings-storage.ts`, `metrics/*`, `ui/ansi.ts`, `ui/renderer.ts`, `commands/tps.ts`), `package/package.json` e `package/LICENSE.md` (`1-9`).

## 2. Função, Arquitetura e Superfície Pi

Extensão de telemetria visual no rodapé da TUI que calcula velocidade de geração em tokens por segundo (`tok/s`), tempo até o primeiro token (TTFT) e estatísticas de turno:

1. **Coleta em tempo real** via hooks `message_start`, `message_update` e `agent_end`: acompanha deltas de streaming e contadores de uso para atualizar taxa instantânea e média.
2. **Renderização direta em `setStatus`** (`package/src/ui/renderer.ts:50-101`): formata cores em gradientes truecolor de 24 bits (`package/src/ui/ansi.ts:10-18`) e re-renderiza a linha de status durante deltas de streaming.
3. **Persistência de preferências via `/tps`** (`package/src/config/settings-storage.ts:37-39`): lê e sobrescreve diretamente `~/.pi/agent/settings.json` para alternar formato, unidades e esquemas de cor.

## 3. Trechos Técnicos Relevantes

**1) Escrita direta em `~/.pi/agent/settings.json` sem lock de arquivo** (`package/src/config/settings-storage.ts:37-39`):

```ts
// package/src/config/settings-storage.ts:37-39
// Lê e grava ~/.pi/agent/settings.json diretamente com fs.writeFileSync/writeFile
// sem file-locking ou escrita atômica temp+rename, criando risco de perda de
// atualizações quando múltiplas sessões concorrentes modificam settings.json.
```

**2) Sequências ANSI 24-bit hard-coded ignorando `NO_COLOR`** (`package/src/ui/ansi.ts:10-18`):

```ts
// package/src/ui/ansi.ts:10-18
// Emite sequências \x1b[38;2;R;G;Bm fixas sem verificar NO_COLOR ou nível de
// suporte de cor/movimento do terminal.
```

**3) Re-renderizações contínuas durante `message_update`** (`package/src/ui/renderer.ts:50-101`): dispara atualizações de status no loop principal do agente a cada delta de token dentro do processo da TUI.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
- **Superfície de ataque**: limpa — zero rede externa, zero `child_process`, zero `eval`/`vm`, zero `postinstall`.
- **Risco operacional menor**: gravação não atômica e sem lock em `~/.pi/agent/settings.json` (`package/src/config/settings-storage.ts:37-39`) pode sobrescrever configurações gravadas por outras sessões ativas.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `189` tokens estimados no inventário (`0` ferramentas expostas ao modelo; impacto real no prompt do LLM é `0` tok/turno).
- **Latência**: atualizações frequentes de `setStatus` dentro dos deltas de `message_update` adicionam repinturas síncronas na TUI durante streaming.
- **Manutenção**: `6.482` LOC em `57` arquivos TypeScript apenas para formatar um indicador de `tok/s` — sobre-engenharia severa para um dado derivável em dezenas de linhas.

## 6. Licença e Viabilidade Jurídica

- **Licença**: MIT (`package/LICENSE.md:1-9`). Compatível, sem entraves jurídicos.

## 7. Comparação Direta vs nycode (main + PR #464)

- **Cálculo autoritativo de `tok/s` e duração de turno no nycode (`origin/main`)**:
  - `packages/coding-agent/resources/statusline/calm-statusline.mjs:254-296` já calcula `tok/s` e duração do turno fora do processo principal (a partir da cauda do transcript), sem poluir o loop de streaming do agente nem acumular estado em `message_update`.
  - Integrado nativamente com `packages/coding-agent/src/extensions/status-line/index.ts:1-682` e `packages/coding-agent/src/extensions/footer/index.ts:15-36`, respeitando `NO_COLOR`, tema do terminal e `movimento()`.
- **Comparação**: o nycode entrega a mesma métrica em ~40 linhas out-of-process, respeitando acessibilidade de terminal (`NO_COLOR`), sem escrita sem lock em `settings.json` e sem carregar `6.482` LOC em `57` módulos.

## 8. Veredito, Ação e Classe

- **Veredito**: **JÁ COBERTO MELHOR** — `packages/coding-agent/resources/statusline/calm-statusline.mjs:254-296` + `extensions/status-line` + `extensions/footer` já exibem `tok/s` e duração de turno fora do processo, com suporte a `NO_COLOR` e uma fração do código (`~40` LOC vs `6.482` LOC).
- **Ação**: `JÁ COBERTO MELHOR`
- **Classe**: `Classe C`
