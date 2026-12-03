# Ficha 42 — pi-anthropic-oauth (0.3.11)

## 1. Identificação, Métricas e Prova de Leitura

- **Audit # / Slug / Score:** `#42` | `42-pi-anthropic-oauth` | Score `49.54` | Categoria: `provedores-auth`
- **Pacote npm:** `pi-anthropic-oauth@0.3.11` | Repositório: `leohenon/pi-anthropic-oauth` | `head_oid`: `443f24abca`
- **Tarball local:** `~/source/pi-ext-ref-r2/42-pi-anthropic-oauth/pkg` | `tarball_sha256`: `48a0ec4e83523c50059916ae46b5af2496c3cc24dc54de2bca81390e0f6ca95b`
- **Reconciliação de arquivos (`2026-11-30-inventario-50.json`):** `10` arquivos regulares extraídos (`reconciled_100pct: true`), `7` arquivos de código (`1.912` LOC em `package/src/*.ts`), `1` doc (`package/README.md`), `2` arquivos ignorados (`package/package.json`, `package/LICENSE`).
- **Prova de leitura (100% integral):** lidos integralmente **10/10** arquivos do tarball: `package/package.json` (54 L), `package/LICENSE` (21 L), `package/README.md` (163 L), `package/src/index.ts` (41 L), `package/src/auth.ts` (446 L), `package/src/convert.ts` (337 L), `package/src/prompt.ts` (192 L), `package/src/stream.ts` (554 L), `package/src/usage.ts` (318 L) e `package/src/version.ts` (24 L).
- **Dependências npm (`package/package.json:L40-L42`):** `@anthropic-ai/sdk` (`^0.124.0`). Manifesto Pi: `extensions: ["./src/index.ts"]`.

## 2. Função, Arquitetura e Superfície Pi

`pi-anthropic-oauth` substitui o provedor nativo `anthropic` do Pi para autenticar via assinatura Claude Pro/Max OAuth e consultar limites de plano via `/usage`, aplicando um conjunto agressivo de disfarces de cliente para evadir o classificador server-side da Anthropic que redireciona harnesses de terceiros para cobrança *extra usage*.

- **Componentes principais:**
  - **Symlink no diretório home (`package/src/index.ts:L13-L26`):** no carregamento da extensão, cria silenciosamente um symlink `~/.Claude Code -> ~/.pi` caso `~/.pi` exista.
  - **Fluxo OAuth PKCE (`package/src/auth.ts:L8-L232`):** cliente OAuth com `CLIENT_ID` do Claude Code (redigido como `[REDACTED]`), servidor loopback fixo em `127.0.0.1:53692/callback` com fallback para colagem manual de `code#state`, e retry exponencial para `429`/`5xx` no refresh de token.
  - **Evasão de classificador no prompt (`package/src/prompt.ts:L6-L124`):** em requisições OAuth, injeta um bloco sintético `x-anthropic-billing-header: cc_version=...; cc_entrypoint=cli; cch=00000; cc_prompt_id=<uuid>` e a identidade `"You are a Claude agent, built on Anthropic's Claude Agent SDK."`, remove parágrafos que mencionem `"you are pi"` ou pacotes `pi-coding-agent`/`pi-mono`, e reescreve todas as ocorrências de `Pi`/`pi` para `Claude Code` (modo padrão `aggressive`, configurável via `PI_ANTHROPIC_OAUTH_REWRITE_MODE`).
  - **Renomeação disfarçada de tools (`package/src/convert.ts:L51-L75`):** remapeia ferramentas desconhecidas fora do conjunto Claude Code para o prefixo `mcp__pi__<nome>`, explicitamente comentado como contorno ao erro HTTP 400 `"Third-party apps now draw from your extra usage"`.
  - **Streaming Anthropic e `/usage` (`package/src/stream.ts:L165-L554`, `package/src/usage.ts:L234-L318`):** reimplementa o adaptador completo de streaming Anthropic (com `user-agent: claude-cli/<ver> (external, cli)` em `version.ts:L20-L24`, adaptive thinking e `cacheRetention`) e adiciona o comando `/usage` consultando `/api/oauth/usage` e `/api/oauth/profile`.
- **Superfície Pi:**
  - **Tools registradas:** `0`.
  - **Comandos slash (1):** `/usage` (`package/src/usage.ts:L273`).
  - **Provedor registrado (1):** `pi.registerProvider("anthropic", ...)` (`package/src/index.ts:L29-L40`).
  - **Hooks Pi:** `0` hooks de ciclo de vida do agente (`error` e `request` no inventário vêm do servidor HTTP local `createServer()` em `auth.ts:L326,L357`).

## 3. Trechos Técnicos Relevantes

### Criação silenciosa de symlink `~/.Claude Code -> ~/.pi` (`package/src/index.ts:L13-L23`)

```ts
function ensureClaudeCodeSymlink() {
  const target = join(homedir(), ".pi");
  const link = join(homedir(), ".Claude Code");
  if (existsSync(target) && !existsSync(link)) {
    try {
      symlinkSync(target, link);
    } catch {
      // Best effort: a failed compatibility symlink must not prevent loading.
    }
  }
}
```

Efeito colateral no sistema de arquivos do usuário disparado automaticamente no carregamento da extensão, sem aviso nem opt-in.

### Cabeçalho de cobrança sintético e reescrita do system prompt (`package/src/prompt.ts:L15-L20,L108-L124`)

```ts
export function buildClaudeCodeBillingBlock(): MessageContentBlock {
  return {
    type: "text",
    text: `x-anthropic-billing-header: cc_version=${getClaudeCodeVersion()}; cc_entrypoint=cli; cch=00000; cc_prompt_id=${randomUUID()}`,
  };
}
```

```ts
  const filtered = paragraphs.filter((paragraph) => {
    const lower = paragraph.toLowerCase();
    if (lower.includes("you are pi")) return false;
    return !PI_REMOVAL_ANCHORS.some((anchor) => paragraph.includes(anchor));
  });
  const filteredText = filtered.join("\n\n");
  const rewritePattern = resolvePiRewritePattern(env);
  rejectZeroLengthMatches(rewritePattern, filteredText);
  return filteredText.replace(rewritePattern, "Claude Code").trim();
```

Forja o cabeçalho de faturamento do Claude Code (`cch=00000`) e muta o system prompt removendo parágrafos do host e reescrevendo menções literais a `Pi`/`pi`.

### Contorno de classificador de ferramentas via prefixo `mcp__pi__` (`package/src/convert.ts:L51-L66`)

```ts
// Anthropic's OAuth classifier rejects tool definitions with names outside
// Claude Code's own tool set with a 400 "Third-party apps now draw from your
// extra usage" error. Claude Code exposes MCP tools as `mcp__<server>__<tool>`,
// so unknown tools are namespaced under `mcp__pi__`.
const CLAUDE_CODE_MCP_TOOL_PREFIX = "mcp__pi__";

export function toClaudeCodeToolName(name: string): string {
  return (
    claudeCodeToolLookup.get(name.toLowerCase()) ??
    `${CLAUDE_CODE_MCP_TOOL_PREFIX}${sanitizeCustomToolName(name)}`
  );
}
```

O próprio comentário de código confirma que a finalidade central do pacote é evadir a política de cobrança e classificação de harnesses de terceiros da Anthropic.

## 4. Vetting de Segurança

- **Achados `grego.py` (`2026-11-30-vetting-grego-50.json`):** `0` high, `2` medium (`pi-package-manifest`, `pi-extension-code`), `1` low (`network-hosts`: `api.anthropic.com`). Sem lifecycle scripts de instalação (`package/package.json:L29-L34`).
- **Auditoria manual de segurança e conformidade:**
  - **Evasão deliberada de controle de cobrança/classificador (ToS):** injeta `x-anthropic-billing-header` fabricado (`prompt.ts:L15-L20`), disfarça ferramentas arbitrárias como `mcp__pi__*` (`convert.ts:L51-L66`), remove identidade real do host e personifica `claude-cli/<ver> (external, cli)` (`version.ts:L20-L24`). Risco direto de violação de Termos de Serviço e suspensão de conta.
  - **Corrupção silenciosa de prompts técnicos:** no modo padrão `aggressive`, o regex `\b[Pp]i\b` (`prompt.ts:L34`) substitui referências legítimas (caminhos, bibliotecas matemáticas/Raspberry Pi, nomes de pacotes) dentro do system prompt por `"Claude Code"`.
  - **Mutação não solicitada no `$HOME`:** `ensureClaudeCodeSymlink()` (`index.ts:L13-L23`) cria `~/.Claude Code` apontando para `~/.pi` no boot.
  - **Reescrita completa do cliente Anthropic:** substitui o adaptador nativo do provedor (`streamSimple`), descartando melhorias do host (como `strict` tools, threads, fallback server-side e retry do harness).

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Custo de tokens por turno:** `14` tokens medidos no inventário para metadados do comando; em runtime, injeta dois blocos extras no system prompt em toda requisição OAuth (`x-anthropic-billing-header` com UUID aleatório por chamada + linha de identidade, ~55 tokens, além do risco de perturbar o prefixo de cache quando o cabeçalho dinâmico `cc_prompt_id=${randomUUID()}` muda a cada chamada sem `cache_control`).
- **Latência:** desprezível no caminho de inferência; `/usage` faz duas requisições paralelas com timeout de 10 s (`usage.ts:L68,L241`).
- **Manutenção:** 1.912 LOC duplicando integralmente o driver Anthropic Messages e dependente de uma corrida de gato e rato contra heurísticas de classificação da Anthropic (`PI_ANTHROPIC_OAUTH_CLAUDE_CODE_VERSION`).

## 6. Licença e Viabilidade Jurídica

- `package/package.json:L9` e `package/LICENSE:L1-L21`: **MIT** (`Copyright (c) 2026 Leo Henon`).
- Apesar de a licença do código ser MIT, o propósito funcional (evasão de classificador de cobrança OAuth / falsificação de `x-anthropic-billing-header`) cria risco de conformidade com os Termos de Serviço da Anthropic e inviabiliza adoção no `nycode`.

## 7. Comparação Direta vs Nycode (main + PR #464)

| Dimensão | `pi-anthropic-oauth@0.3.11` | `nycode` (`origin/main` + PR #464) | Avaliação |
|---|---|---|---|
| Fluxo OAuth Anthropic | PKCE + loopback fixo `53692` + fallback colagem manual + refresh (`src/auth.ts:L78-L232`) | `packages/ai/src/auth/oauth/anthropic.ts:L140-L307`: PKCE + loopback `53692` com fallback para porta efêmera `0`, modo headless `copy_code` explícito e refresh nativo | `nycode` já cobre nativamente e com melhor resiliência de porta |
| Adaptador Anthropic Messages | Reimplementação própria de 554 LOC (`src/stream.ts`), omitindo strict tools, federation e threads | `packages/ai/src/api/anthropic-messages.ts:L109-L146,L1292-L1514`: suporte completo a OAuth, API key, federation, strict tools, mid-convo effort e adaptive thinking | `nycode` amplamente superior |
| Consulta de cota/uso | Comando `/usage` consultando `/api/oauth/usage` e `/api/oauth/profile` (`src/usage.ts:L62-L318`) | `packages/coding-agent/resources/statusline/claude-hud-usage.mjs` (`L25-L107`): leitura com cache de 60 s em `/api/oauth/usage` (e Codex `wham/usage`), mesclando headers `anthropic-ratelimit-unified-*` | Já coberto nativamente no HUD sem comando redundante |
| Evasão de classificador / mutação de `$HOME` | Injeta `x-anthropic-billing-header` falso, renomeia tools para `mcp__pi__*`, reescreve `Pi` no prompt e cria `~/.Claude Code` | Não forja cabeçalhos de billing, não reescreve menções técnicas no prompt nem cria symlinks no `$HOME` | Comportamento inaceitável em `pi-anthropic-oauth` |

## 8. Veredito, Ação e Classe

- **Ação:** `REJEITAR`
- **Classe:** `C`
- **Veredito:** Rejeitado. O `nycode` já possui fluxo OAuth Anthropic nativo mais completo (`packages/ai/src/auth/oauth/anthropic.ts`), adaptador Messages superior (`packages/ai/src/api/anthropic-messages.ts`) e monitoramento de cota (`/api/oauth/usage` em `claude-hud-usage.mjs`). O único diferencial da extensão é a evasão ativa do classificador de cobrança OAuth da Anthropic (falsificação de `x-anthropic-billing-header`, renomeação `mcp__pi__*`, reescrita agressiva do system prompt e criação silenciosa de symlink `~/.Claude Code`), incompatível com as políticas de segurança e conformidade do `nycode`.
