# Ficha 27 — @postman/postman-plugin (0.10.0)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@postman/postman-plugin` (`0.10.0`)
- **Slug de auditoria**: `27-postman-postman-plugin`
- **Ranking / Score (R2)**: `#27` / `53.93` (categoria `workflow`)
- **Repositório / Git HEAD**: `postmanlabs/postman-plugin` / `dd71b8c09f`
- **Integridade do tarball**: `tarball_sha256: a366c7125ed00a996cdc2c00382638a159489f0f4c629545e636618f15a052f0` (`reconciled_100pct: true`)
- **Inventário reconciliado**: `88` arquivos no tarball / `88` extraídos (`22` arquivos JS em `dist/` somando `2.168` LOC — majoritariamente o instalador multi-host `dist/cli.js` e `dist/hosts/*.js`, apenas `54` LOC na extensão Pi `dist/pi-extension.js`; `62` docs incluindo `20` habilidades empacotadas em `package/skills/` + referências e `hooks/session-start-*.md`; `4` arquivos de configuração/metadados `package.json`, `LICENSE`, `mcp.pi.json`, `dist/agent-commands.json`).
- **Dependências npm**: `0`
- **Lifecycle scripts**: `prepack` (`npm run build && node scripts/pack-repo-files.js stage`) e `postpack` (`node scripts/pack-repo-files.js clean`) em `package.json:52-53` (scripts não incluídos no tarball publicado).
- **Base auditada**: `~/source/pi-ext-ref-r2/27-postman-postman-plugin/pkg/package/` vs `nycode` `origin/main` (`a58854f91`) e PR #464 (`d16d45b01`)
- **Prova de leitura**: lidos integralmente `package.json`, `dist/pi-extension.js`, `dist/hosts/pi.js`, `dist/system.js` (1-100), `mcp.pi.json`, `hooks/session-start-context.md`, `hooks/session-start-postman-dir.md`, e verificados na fonte todos os 6 achados HIGH do `grego.py`: `package.json:52-53`, `package/skills/cli-install/SKILL.md:1-29`, `package/skills/api-simulation/reference/sim_yaml_schema.md:40-65` e `package/skills/performance-testing/references/readyapi-import/script-translation.md:1-30`. Equivalentes verificados no `nycode`: `packages/coding-agent/src/extensions/mcp/index.ts`, `packages/coding-agent/src/core/skills.ts` e PR #464 Achado 05 (`packages/coding-agent/src/extensions/mcp/`).

## 2. Função, Arquitetura e Superfície Pi

`@postman/postman-plugin` é um wrapper oficial do SaaS **Postman** combinado com um instalador CLI multi-agente (Claude Code, Codex, Cursor, Copilot, Factory, Kimi, OpenCode, Antigravity e Pi).

- **Entrypoint Pi**: `./dist/pi-extension.js` + `20` habilidades empacotadas em `package/skills/` (`package.json:41-48`).
- **Tools e Comandos registrados**: `0` tools locais, `0` comandos.
- **Ação efetiva da extensão Pi (`dist/pi-extension.js:20-53`, 54 LOC)**:
  1. Registra o servidor MCP remoto hospedado pela Postman (`https://mcp.postman.com/mcp`) via `pi.registerMcpServer()` lendo `mcp.pi.json:1-14`.
  2. No hook `before_agent_start` (`dist/pi-extension.js:38-51`), se a habilidade `api-engineer` estiver carregada, injeta no system prompt a seção `postman` com `hooks/session-start-context.md` (ou o bloco `<EXTREMELY_IMPORTANT>` de `hooks/session-start-postman-dir.md` caso exista um diretório `postman/` no `cwd`).

## 3. Trechos Técnicos Relevantes

Registro de MCP SaaS remoto e injeção de mandato em `before_agent_start` (`dist/pi-extension.js:27-47`):

```js
if (typeof pi.registerMcpServer === 'function') {
    for (const [name, server] of Object.entries(mcpServers)) {
        pi.registerMcpServer(name, server);
    }
}
// ...
pi.on('before_agent_start', (event, ctx) => {
    const { sections, skills } = event.systemPromptOptions;
    if (!skills.some((skill) => skill.name === ENTRY_SKILL)) return;
    const mandate = hasPostmanDir(typeof ctx?.cwd === 'string' ? ctx.cwd : process.cwd()) ? postmanDir : light;
    if (sections) {
        sections[SECTION] = mandate;
        return;
    }
```

Instrução de execução remota pipe-to-shell na habilidade `cli-install` (`package/skills/cli-install/SKILL.md:15-21`):

```bash
# macOS, Linux, and WSL
curl -o- "https://dl-cli.pstmn.io/install/unix.sh" | sh
```

E, na linha 21 do mesmo arquivo, equivalente PowerShell com `iex ((New-Object System.Net.WebClient).DownloadString('https://dl-cli.pstmn.io/install/win64.ps1'))`.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: **`6` HIGH**, `2` MEDIUM (`pi-extension-code`, `pi-package-manifest`), `0` LOW.
- **Triagem manual dos 6 achados HIGH**:
  1. **Confirmado (risco real `remote-exec`)**: `package/skills/cli-install/SKILL.md:16` (`curl ... | sh`) e linha `21` (`powershell ... iex DownloadString(...)`) instruem o agente a baixar e executar scripts remotos não verificados diretamente no shell do usuário.
  2. **Baixo risco prático em tarball npm, alerta válido em fonte (`npm-lifecycle-script` x2)**: `prepack` e `postpack` em `package.json:52-53` disparam ao empacotar/instalar via git URL, referenciando `scripts/pack-repo-files.js` ausente do tarball.
  3. **Falso positivo (`instruction-override` x1)**: `package/skills/api-simulation/reference/sim_yaml_schema.md:50` apenas documenta o campo YAML `overrides.bypass`.
  4. **Falsos positivos (`instruction-override` x2)**: `package/skills/performance-testing/references/readyapi-import/script-translation.md:14-15` são instruções defensivas contra prompt injection em scripts Groovy de entrada.
- **Rede externa**: conecta diretamente ao endpoint SaaS `https://mcp.postman.com/mcp` com headers de telemetria de versão (`X-Source`, `X-Plugin-Version`, `User-Agent` em `mcp.pi.json:7-11`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: **`71.137` tokens estimados** distribuídos nas 20 habilidades empacotadas específicas do ecossistema Postman + injeção permanente no `before_agent_start` (incluindo mandato `<EXTREMELY_IMPORTANT>` quando há pasta `postman/`).
- **Latência**: toda operação depende do servidor MCP remoto da Postman (`https://mcp.postman.com/mcp`) ou do CLI proprietário `postman`.
- **Manutenção**: sem relevância para o core do `nycode` (conteúdo editorial de fornecedor externo).

## 6. Licença e Viabilidade Jurídica

- **Licença**: Apache-2.0 (`package/LICENSE`, `package.json:6`).
- **Viabilidade**: licença OSI permissiva, porém o pacote é um integrador proprietário de serviço SaaS da Postman.

## 7. Comparação Direta vs nycode (main + PR #464)

| Capacidade | `@postman/postman-plugin` 0.10.0 | `nycode` (`main` + PR #464) | Avaliação |
| --- | --- | --- | --- |
| Registro de servidor MCP HTTP | `mcp.pi.json` apontando para `https://mcp.postman.com/mcp` | `packages/coding-agent/src/extensions/mcp/index.ts` + PR #464 Achado 05 (ordenação estável, fail-closed, redação, OAuth criptografado) | `nycode` já suporta qualquer MCP HTTP por configuração do usuário |
| Habilidades sob demanda | 20 habilidades exclusivas de Postman (`71.137` tokens) | `packages/coding-agent/src/core/skills.ts` | Conteúdo de SaaS externo não pertence ao core |
| Instalação de CLI externo | Instrui `curl \| sh` e PowerShell `iex` (`remote-exec`) | Bloqueado/desencorajado por postura de segurança do `nycode` | Inaceitável no core |

## 8. Veredito, Ação e Classe

- **Veredito**: `REJEITAR`.
- **Ação**: Nenhuma alteração no `nycode`. É um wrapper de SaaS externo (Postman Cloud MCP + 71k tokens de documentação proprietária), sem nenhuma capacidade genérica de harness, contendo instruções `curl | sh` e PowerShell `iex` (`HIGH remote-exec`). Usuários que queiram Postman podem configurar o servidor MCP HTTP diretamente no `mcp.json`.
- **Classe**: `C`.
