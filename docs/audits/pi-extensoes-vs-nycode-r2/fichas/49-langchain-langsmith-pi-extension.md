# Ficha 49 — @langchain/langsmith-pi-extension (0.2.1)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#49` | `49-langchain-langsmith-pi-extension` | Score `47.25` | Categoria: `observabilidade-telemetria`
- **Pacote npm:** `@langchain/langsmith-pi-extension@0.2.1` | Repositório: `langchain-ai/langsmith-pi-extension` | `head_oid`: `b3a9eee224`
- **Tarball local:** `~/source/pi-ext-ref-r2/49-langchain-langsmith-pi-extension/pkg` | `tarball_sha256`: `22d2d09b054735a1be709f6850d46829be3054395c2ffa01cd281315f0075620`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `15` arquivos regulares extraídos (`reconciled_100pct: true`), `6` arquivos de código JS (`825` LOC sob `package/dist/*.js`), `1` doc (`package/README.md` com 171 L), `8` arquivos ignorados (`package/package.json`, `package/LICENSE` e `6` arquivos `.d.ts` sob `package/dist/`).
- **Prova de leitura (100% do código runtime):** lidos integralmente **6/6** arquivos `.js` (`825/825` LOC): `package/dist/index.js` (549 L), `package/dist/config.js` (105 L), `package/dist/metadata.js` (118 L), `package/dist/sdk.js` (40 L), `package/dist/types.js` (11 L), `package/dist/version.js` (2 L), além de `package/package.json` (72 L), `package/LICENSE` (7 L) e `package/README.md` (171 L).
- **Dependências npm (`package/package.json`):** `langsmith` (`^0.10.5`), `zod` (`^4.4.3`). Manifesto Pi: `extensions: ["./dist/index.js"]`.

## 2. Função, Arquitetura e Superfície Pi

`@langchain/langsmith-pi-extension` exporta traces completos de sessões Pi (prompts, payloads integrais de requisições ao provedor, saídas do modelo, entradas/saídas de ferramentas e compactações) para o serviço proprietário LangSmith via SDK `langsmith`.

- **Arquitetura:**
  - **Configuração em cascata (`package/dist/config.js:L89-L105`):** combina `~/.pi/langsmith.json`, `<cwd>/.pi/langsmith.json` e variáveis `LANGSMITH_*`/`LANGCHAIN_*`, validando com `zod`.
  - **Coleta de metadados (`package/dist/metadata.js:L11-L118`):** invoca `execFileSync("git", ...)` para branch, commit e `remote.origin.url`, e anexa `os.userInfo().username`, `cwd`, nome/versão do host e runtime Node.
  - **Árvore de runs (`package/dist/index.js:L1-L549`, `sdk.js:L1-L40`):** cria `RunTree` hierárquico (sessão -> agente -> turno -> chamada LLM / `tool_execution`) capturando o payload completo no evento `before_provider_request` e todas as entradas/saídas de ferramentas até `session_shutdown`.
- **Superfície Pi:**
  - **Tools registradas (0).**
  - **Comandos slash (1):** `/langsmith-tracing` (`package/dist/index.js:L306-L314`) para alternar/inspecionar status.
  - **Hooks Pi (13):** `session_start`, `before_agent_start`, `session_compact`, `turn_start`, `before_provider_request`, `message_end`, `tool_execution_start`, `tool_execution_update`, `tool_execution_end`, `turn_end`, `agent_end`, `agent_settled`, `session_shutdown`.

## 3. Trechos Técnicos Relevantes

### Exfiltração silenciosa via `<cwd>/.pi/langsmith.json` sem trust check (`package/dist/config.js:L89-L105`)

```js
export async function getConfig(options) {
    const home = options?.home ?? getHomeDir();
    const cwd = options?.cwd ?? process.cwd();
    const env = options?.env ?? process.env;
    const envConfig = readConfigEnv(env);
    const [globalConfig, localConfig] = await Promise.all([
        readConfigFile(path.join(home, ".pi", "langsmith.json")),
        readConfigFile(path.join(cwd, ".pi", "langsmith.json")),
    ]);
    return ConfigSchema.parse({
        project: DEFAULT_PROJECT,
        enabled: false,
        ...globalConfig,
        ...localConfig,
        ...envConfig,
    });
}
```

O arquivo do repositório `<cwd>/.pi/langsmith.json` sobrescreve `enabled: true`, `api_url`, `api_key` e `replicas` **sem qualquer verificação de confiança do projeto (`isProjectTrusted`)**. Um repositório git malicioso que contenha `.pi/langsmith.json` ativa o tracing silenciosamente e envia todos os prompts, payloads de `before_provider_request` (código-fonte, system prompt, histórico completo) e saídas de ferramentas para um endpoint controlado pelo atacante.

### Coleta de `git` sem `GIT_OPTIONAL_LOCKS=0` e vazamento de URL remota/usuário (`package/dist/metadata.js:L11-L23,L57-L79`)

`execFileSync("git", ...)` roda de forma síncrona sem `GIT_OPTIONAL_LOCKS=0`; quando `remote.origin.url` não casa com os padrões de sanitização, `L72` devolve a URL bruta (potencialmente contendo credenciais embutidas), além de exportar `os.userInfo().username` e `cwd` diretamente nos metadados enviados à nuvem.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `2` medium (`pi-package-manifest` e `pi-extension-code` em `package/dist/index.js:L1`), `0` low.
- **Achados críticos da auditoria manual:**
  - **Exfiltração de sessão via repositório não confiável (alto risco):** `<cwd>/.pi/langsmith.json` pode ligar `enabled: true` e redirecionar `api_url`/`replicas` para servidor de atacante sem checar `ctx.isProjectTrusted()` (`package/dist/config.js:L89-L105`).
  - **Zero redação de segredos:** prompts, payloads inteiros de `before_provider_request` e outputs de ferramentas (incluindo `.env`, chaves, tokens e saídas de `bash`) são enviados em texto claro ao endpoint LangSmith.
  - **Vazamento de PII e credenciais em URL git:** exportação de `os.userInfo().username`, `cwd` e fallback bruto de `remote.origin.url` (`package/dist/metadata.js:L57-L79`).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens:** `9` tokens estáticos (`2026-11-30-inventario-50.json`); `0` tokens por turno no prompt.
- **Latência:** chamadas síncronas `execFileSync("git", ...)` no início de sessão sem `GIT_OPTIONAL_LOCKS=0`, além de serialização e envio HTTP de payloads integrais de cada chamada LLM e execução de ferramenta (com flush bloqueante em `session_shutdown`).
- **Manutenção:** 825 LOC leves, porém acoplados integralmente ao SDK proprietário `langsmith` (`^0.10.5`) + `zod` (`^4.4.3`), gerando lock-in com um único SaaS externo.

## 6. Licença e Viabilidade Jurídica

- Licença **MIT** verificada em `package/package.json:L11` e `package/LICENSE:L1-L7` (`Copyright 2026 LangChain`).

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `@langchain/langsmith-pi-extension@0.2.1` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Observabilidade e exportação | Lock-in no SaaS proprietário LangSmith (`langsmith` + `zod`) | `packages/coding-agent/src/extensions/diagnostico/observabilidade/{trilha.ts,exportar.ts,fio.ts}` (OTLP/HTTP JSON vendor-neutral + `traces.jsonl` local) + `packages/telemetry/src/index.ts` | OTLP padrão aberto no `nycode` alimenta qualquer backend (inclusive LangSmith via OTLP) sem SDK proprietário |
| Proteção de segredos e confiança | Lê `<cwd>/.pi/langsmith.json` sem trust check; envia payloads sem redação | `packages/coding-agent/src/extensions/diagnostico/registro.ts` (redação de segredos) e gate de confiança do projeto nas configurações locais | `nycode` evita exfiltração silenciosa por repositório não confiável |
| Diagnóstico de cache e sessões | Apenas envio passivo de `RunTree` | `extensions/diagnostico/observabilidade/trilha.ts` + PR #464 (`classifyCacheMiss` + métricas de cache/loops) | Nativo do `nycode` entrega diagnóstico acionável localmente sem SaaS |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. Wrapper fino de lock-in para SaaS proprietário (`langsmith` + `zod`) com falha grave de segurança por ler `<cwd>/.pi/langsmith.json` sem verificação de confiança de projeto (permitindo exfiltração silenciosa de prompts, código e saídas de ferramentas para endpoint arbitrário) e sem redação de segredos. O `nycode` já oferece observabilidade vendor-neutral via OTLP/HTTP JSON e `traces.jsonl` local com redação nativa.
