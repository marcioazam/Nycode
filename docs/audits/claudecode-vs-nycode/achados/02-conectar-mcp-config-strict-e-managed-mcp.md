# Achado 02 — Conectar `--mcp-config`, `--strict-mcp-config`, `.mcp.json` e `managed-mcp.json`

| Campo | Valor |
|---|---|
| **Classe** | A (`0` tokens extras quando nenhuma flag/política MCP nova está ativa; sem alteração de prompt ou comportamento padrão) |
| **Prioridade** | P0 |
| **Tamanho** | P |
| **Status** | Proposto (Onda 0 — PR 0.2) |

---

## 1. O que o Claude Code faz

Conforme documentação oficial (`https://code.claude.com/docs/en/mcp`, `https://code.claude.com/docs/en/managed-mcp`, `https://code.claude.com/docs/en/cli-reference`, coletados em `2026-11-29`, `v2.1.332`), `cli-help/root.txt:132,231`, `examples/settings/settings-hipaa.json:7`, `examples/settings/managed-mcp-hipaa.json:1-3` e `settings-schema.json:2078-2167,3559`:

1. **Escopos de configuração MCP e flags CLI:**
   - `--mcp-config <configs...>` (`cli-help/root.txt:132`): aceita um ou mais arquivos JSON ou objetos JSON inline contendo `{ "mcpServers": { ... } }`, mesclados em ordem para a sessão atual e propagados a subagentes.
   - `--strict-mcp-config` (`cli-help/root.txt:231`): `"Only use MCP servers from --mcp-config, ignoring all other MCP configurations"` — ignora escopos `user`, `project` e `local`.
   - `.mcp.json` na raiz do projeto: escopo de projeto compartilhado, carregado apenas após aprovação/confiança do workspace (`mcp.md`).
2. **Governança enterprise (`managed-mcp.json` + listas em `managed-settings.json`):**
   - `managed-mcp.json` no diretório gerenciado (`/etc/claude-code/`, `/Library/Application Support/ClaudeCode/`, `C:\Program Files\ClaudeCode\`): define o conjunto corporativo exclusivo de servidores MCP e recusa `--mcp-config` / `--strict-mcp-config` quando presente (`managed-mcp.md`; ex.: `managed-mcp-hipaa.json` com `{"mcpServers": {}}` desabilita todos os MCPs).
   - `allowManagedMcpServersOnly: true` (`settings-schema.json:3559`, `examples/settings/settings-hipaa.json:7`): bloqueia qualquer servidor MCP fora da definição gerenciada (ou de `allowedMcpServers` gerenciado).
   - `allowedMcpServers` (`settings-schema.json:2078-2122`) e `deniedMcpServers` (`:2123-2167`): listas managed-only cujas entradas casam por `{ serverName }`, `{ serverCommand: string[] }` (argv exato) ou `{ serverUrl: string }` (padrão com wildcard `*`), com `deniedMcpServers` sempre prevalecendo sobre `allowedMcpServers`.

---

## 2. Como o `nycode` faz

Verificado em `origin/main` (`34ac275fc`):

1. **Fiação de CLI e validação já existentes, porém desconectadas (código morto funcional):**
   - `packages/coding-agent/src/extensions/settings-flags/index.ts:55-63` registra as flags `--mcp-config` e `--strict-mcp-config`.
   - `packages/coding-agent/src/extensions/_shared/settings/cli-settings.ts:30-35,153-213` faz parsing completo, valida JSON/arquivo, recusa ambas as flags quando `managed-mcp.json` válido está implantado (`managedMcpDeployed`, `:179-201`), grava cópia privada `0600`, expõe o resultado em `cliSettings().mcp` (`{ servers, strict }`) e propaga via `forwardArgs` para subagentes (`extensions/subagent/core/modes.ts:245`, `extensions/subagent/core/run.ts:385`).
   - `packages/coding-agent/src/extensions/_shared/settings/managed-settings.ts` já exporta `managedMcpPath()` e `readManagedSettings()`.
   - `packages/coding-agent/src/core/settings-nycode-schema.ts:139-143` documenta `mcp.configPath` e `NYCODE_MCP_CONFIG`.
2. **Carregador MCP real ignora todas essas fontes:**
   - `packages/coding-agent/src/extensions/mcp/config.ts:145-158` (`loadMcpConfig`) lê **exclusivamente**:
     - `join(options.agentDir, "mcp.json")` (`scope: "global"`, `:147`)
     - `join(options.cwd, CONFIG_DIR_NAME, "mcp.json")` quando `options.projectTrusted === true` (`scope: "project"`, `:148-149`)
   - `packages/coding-agent/src/extensions/mcp/index.ts:1-100` e `config.ts:1-244` **não importam** `cliSettings()`, `managedMcpPath()`, `readManagedSettings()`, nem leem `<cwd>/.mcp.json` ou `NYCODE_MCP_CONFIG`/`mcp.configPath`.
   - Consequência imediata: passar `nycode --mcp-config ./srv.json --strict-mcp-config` valida o arquivo sem erro, mas **carrega os servidores globais do usuário e ignora completamente `./srv.json`**; implantar `/etc/nycode/managed-mcp.json` bloqueia `--mcp-config`, mas **não impede que `mcp.json` do usuário ou do projeto sejam carregados nem carrega os servidores do próprio `managed-mcp.json`**.

---

## 3. Diferença concreta

| Capacidade | Claude Code (`v2.1.332`) | `nycode` (`34ac275fc`) |
|---|---|---|
| `--mcp-config <file\|json>` | Carrega e mescla servidores para a sessão e subagentes | Parseado e validado em `cli-settings.ts:189-213`, **nunca lido** por `extensions/mcp/config.ts:145-158` |
| `--strict-mcp-config` | Descarta todas as outras fontes MCP | Flag aceita sem efeito real (`global` e `project` continuam carregando) |
| `managed-mcp.json` | Define conjunto exclusivo gerenciado de servidores MCP | Só usado para recusar `--mcp-config` em `cli-settings.ts:179-186`; servidores não são carregados e fontes locais não são bloqueadas |
| `allowManagedMcpServersOnly` / `allowedMcpServers` / `deniedMcpServers` | Aplicados no carregador MCP com precedência `denied > allowed` | Ausentes em `extensions/mcp/config.ts` e `extensions/mcp/index.ts` |
| `.mcp.json` na raiz do projeto (sob trust) | Carregado após aprovação do workspace | Ignorado (só lê `.nycode/mcp.json`) |
| `NYCODE_MCP_CONFIG` / `mcp.configPath` | N/A (específico `nycode`) | Declarado em `settings-nycode-schema.ts:139-143`, ignorado em `config.ts:145-158` |

---

## 4. Benefício

1. **Corrige falha silenciosa de contrato CLI e segurança corporativa:** elimina a falsa sensação de isolamento de `--strict-mcp-config` em CI/automação e faz `managed-mcp.json` realmente governar os servidores MCP ativos (inclusive `{"mcpServers": {}}` bloqueando 100% dos servidores).
2. **Viabiliza governança enterprise de MCP (`allowManagedMcpServersOnly`, `allowedMcpServers`, `deniedMcpServers`):** administradores passam a restringir servidores por nome, comando exato ou padrão de URL, incluindo servidores registrados programaticamente por extensões.
3. **Interoperabilidade imediata com repositórios Claude Code:** projetos confiáveis com `.mcp.json` na raiz passam a funcionar sem duplicar configuração em `.nycode/mcp.json`, respeitando a mesma restrição de segurança (recusa `auth.provider` em arquivos de projeto).

---

## 5. Custo

- **Tokens por turno:** `0` em sessões sem flags/políticas novas (nenhum schema de ferramenta nem prompt padrão muda; servidores novos só entram se configurados explicitamente).
- **Latência:** `< 2 ms` no startup (leitura síncrona de no máximo 2 arquivos JSON adicionais já presentes ou inexistentes no FS local).
- **Manutenção:** baixo — reutiliza `cliSettings()`, `managedMcpPath()` e `readManagedSettings()` que já existem e são testados em `extensions/_shared/settings/`.

---

## 6. Riscos

- **Ordem de inicialização entre `settings-flags` e `mcp`:** `cli-settings.ts` só popula `cliSettings()` quando `settings-flags` roda ou sob demanda via `resolveCliSettings`. É obrigatório garantir que `extensions/mcp/index.ts` leia `cliSettings()` após a resolução das flags (em `session_start` ou após `settings-flags` na ordem de `extensions/index.ts`), e falhe fechado (conjunto vazio) se `cliSettings().errors.length > 0`.
- **Escalação de privilégio via `.mcp.json` de repositório:** um `.mcp.json` em repositório não confiável **jamais** pode ser carregado; mesmo em repositório confiável, deve manter o bloqueio existente de `auth.provider` (`config.ts:133-136`) e respeitar `managed` / `deniedMcpServers` / `--strict-mcp-config`.
- **Conflito de namespace entre `.mcp.json` e `.nycode/mcp.json`:** definir precedência explícita e determinística (`.nycode/mcp.json` prevalece sobre `.mcp.json` para o mesmo nome de servidor, permitindo overrides específicos do `nycode` como `exposure`).
- **Imutabilidade de entradas `managed` e `cli` em `/mcp`:** comandos interativos `/mcp` que gravam em disco (`updateMcpServerConfig`) não devem tentar editar `managed-mcp.json` nem a cópia temporária `0600` de `--mcp-config` (tratar `scope: "managed" | "cli"` como somente-leitura para persistência em disco).

---

## 7. Nota de clean-room

`anthropics/claude-code` é proprietário (`© Anthropic PBC. All rights reserved.`). Nenhum código do Claude Code é portável. Esta especificação é inteiramente clean-room, derivando o contrato observável da documentação pública de `managed-mcp`, `mcp` e `settings-schema.json`, e conectando diretamente os módulos já existentes no `nycode`.

---

## 8. Spec de execução

### Arquivos a tocar

1. `packages/coding-agent/src/extensions/mcp/config.ts` (estender `McpServerEntry.scope`, `loadMcpConfig` e adicionar filtro de política gerenciada).
2. `packages/coding-agent/src/extensions/mcp/policy.ts` (novo módulo puro ≤ 150 linhas para `McpPolicyRule`, matching por `serverName`/`serverCommand`/`serverUrl` e `applyMcpPolicy`).
3. `packages/coding-agent/src/extensions/mcp/index.ts` (passar `cliSettings()`, `managedMcpPath()`, `readManagedSettings()`, `settings.mcp?.configPath` para `loadMcpConfig`; aplicar política também sobre `nycode.registerMcpServer()`; bloquear escrita em `/mcp` para escopos `"managed"` e `"cli"`).
4. `packages/coding-agent/src/extensions/mcp/cli/cli.ts` (refletir escopos `managed` e `.mcp.json` em `nycode mcp list`).
5. `packages/coding-agent/test/extensions/mcp-config.test.ts` (e testes de integração de política MCP).

### Contrato técnico

1. **Escopos e precedência em `loadMcpConfig`:**
   - Estender `McpServerEntry["scope"]` para `"managed" | "cli" | "global" | "project" | "extension"`.
   - Ordem de resolução (falha fechada em caso de erro de validação em `managed-mcp.json` ou `cliSettings().errors`):
     1. **Modo `managed-mcp.json` presente:** lê `managedMcpPath()` (se existir). Se o JSON for malformado, registra erro e **falha fechado** (retorna `servers: []`, ignorando todas as outras fontes). Se válido, carrega **exclusivamente** os servidores de `managed-mcp.json` (`scope: "managed"`), ignorando global, projeto, `.mcp.json`, `--mcp-config` e `registerMcpServer()`.
     2. **Modo `--strict-mcp-config` (`cli?.strict === true`):** ignora global, `.mcp.json`, `.nycode/mcp.json` e `registerMcpServer()`; carrega apenas `cli.servers` (`scope: "cli"`). Se `cliSettings().errors.length > 0`, falha fechado (`servers: []`).
     3. **Modo padrão (sem `managed-mcp.json` e sem `strict`):** carrega na ordem crescente de precedência:
        - Global: `process.env.NYCODE_MCP_CONFIG || options.configPath || join(options.agentDir, "mcp.json")` (`scope: "global"`).
        - Projeto compat (somente se `projectTrusted === true` e não excluído por `--setting-sources`): `join(options.cwd, ".mcp.json")` (`scope: "project"`, com proibição de `auth.provider`).
        - Projeto nativo (somente se `projectTrusted === true`): `join(options.cwd, CONFIG_DIR_NAME, "mcp.json")` (`scope: "project"`, sobrescreve `.mcp.json` ou aplica `OVERRIDE_KEYS` sobre global).
        - CLI `--mcp-config` (`cli?.servers`, `scope: "cli"`): sobrescreve servidores de mesmo nome para a sessão atual.
2. **Política gerenciada em `packages/coding-agent/src/extensions/mcp/policy.ts`:**
   - Tipos aceitos de `managed-settings.json`:

     ```ts
     export type McpServerRule =
        | { serverName: string }
        | { serverCommand: string[] }
        | { serverUrl: string };

     export interface ManagedMcpPolicy {
        allowManagedMcpServersOnly?: boolean;
        allowedMcpServers?: McpServerRule[];
        deniedMcpServers?: McpServerRule[];
     }
     ```

   - Regras de avaliação sobre cada `McpServerEntry` (inclusive servidores `scope: "extension"`):
     - Se `allowManagedMcpServersOnly === true` e `entry.scope !== "managed"`, remover o servidor (mesmo sem `managed-mcp.json`, impede qualquer servidor não gerenciado).
     - Se `deniedMcpServers` contiver regra que case com `entry`, remover o servidor (`denied` sempre vence `allowed`).
     - Se `allowedMcpServers !== undefined` (inclusive `[]`), manter o servidor apenas se alguma regra casar (array vazio bloqueia todos os servidores).
   - Matching:
     - `serverName`: igualdade exata `entry.name === rule.serverName`.
     - `serverCommand`: aplicável a configs `stdio`; igualdade exata do vetor `[config.command, ...(config.args ?? [])]` elemento a elemento.
     - `serverUrl`: aplicável a configs `http`; padrão com wildcard `*` convertido com escape literal (mesmo critério seguro de `httpUrlAllowed` em `extensions/hooks/config.ts:239-246`).
3. **Compatibilidade de formato `.mcp.json`:**
   - Aceitar `type: "stdio" | "http"` e campos padrão de `mcpServers`; se uma entrada usar `type: "sse"`, manter o erro explícito existente em `packages/mcp/src/config.ts:124-126` sem derrubar os demais servidores do arquivo.

### Passos ordenados

1. Criar `packages/coding-agent/src/extensions/mcp/policy.ts` com parsing seguro de `ManagedMcpPolicy` a partir de `readManagedSettings()` e função pura `filterMcpServersByPolicy`.
2. Atualizar `packages/coding-agent/src/extensions/mcp/config.ts` para aceitar `cliMcp`, `managedMcpFile`, `managedPolicy`, `globalConfigPath` e ler `.mcp.json` sob `projectTrusted`, aplicando `filterMcpServersByPolicy`.
3. Atualizar `packages/coding-agent/src/extensions/mcp/index.ts` para conectar `cliSettings()`, `managedMcpPath()`, `readManagedSettings()` e `nycode.getSettings().mcp?.configPath`, aplicar a política também em `registerMcpServer` e impedir edição em disco pelo `/mcp` para escopos `"managed"` e `"cli"`.
4. Verificar ordenação de inicialização em `packages/coding-agent/src/extensions/index.ts` para assegurar que `settings-flags` resolve antes de `mcp` consumir `cliSettings()`.
5. Adicionar testes unitários e de integração cobrindo todas as combinações de escopo, erros fail-closed e políticas gerenciadas.

### Testes unitários e de integração

1. `--mcp-config` com arquivo JSON e com JSON inline carrega os servidores e sobrescreve servidor global de mesmo nome.
2. `--strict-mcp-config` sozinho resulta em `servers: []`; combinado com `--mcp-config` carrega apenas os servidores da flag e descarta global, `.nycode/mcp.json`, `.mcp.json` e `registerMcpServer()`.
3. `managed-mcp.json` com `{"mcpServers": {}}` bloqueia todos os servidores locais/globais/CLI; `managed-mcp.json` válido com 1 servidor carrega exclusivamente esse servidor; `managed-mcp.json` corrompido falha fechado (`servers: []` + erro).
4. `allowManagedMcpServersOnly: true` bloqueia servidores `global`, `project`, `cli` e `extension`.
5. `allowedMcpServers` e `deniedMcpServers` por `serverName`, `serverCommand` (argv exato) e `serverUrl` (wildcard `*`), comprovando que `denied` sobrescreve `allowed` e `allowedMcpServers: []` bloqueia tudo.
6. `.mcp.json` na raiz: ignorado quando `projectTrusted === false`; carregado quando `projectTrusted === true`; recusa `auth.provider`; `.nycode/mcp.json` sobrescreve servidor homônimo de `.mcp.json`.
7. `NYCODE_MCP_CONFIG` sobrescreve caminho padrão de `mcp.json` global (exceto sob `managed-mcp.json` ou `--strict-mcp-config`).

### Plano de eval

**N/A — Achado Classe A.** Sem mudança em prompts, schemas de ferramentas built-in ou comportamento padrão quando nenhuma flag/política MCP está presente (`0` tokens/turno). Verificação determinística via Vitest e gate padrão `bench-pr`.

---

## 9. Critério de aceite

- `nycode --mcp-config <arquivo|json>` conecta os servidores configurados e os repassa a subagentes.
- `nycode --strict-mcp-config` impede efetivamente o carregamento de `mcp.json` global, de projeto e de extensões.
- `managed-mcp.json` e as chaves `allowManagedMcpServersOnly`, `allowedMcpServers` e `deniedMcpServers` de `managed-settings.json` são aplicadas de forma fail-closed.
- `.mcp.json` respeita `projectTrusted` e a proibição de `auth.provider`.
- `npm run check`, `./test.sh` e `scripts/ci/run-static.sh` (cobertura `>= 80%`) verdes.

---

## 10. Rollback

Reverter o commit correspondente no PR 0.2 (`git revert <commit>`). Não altera formatos persistidos em disco nem migrações; configurações `mcp.json` existentes continuam íntegras.
