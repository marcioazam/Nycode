# 40 — `@amaster.ai/pi-image-gen` (`40-amaster.ai-pi-image-gen`)

## 1. Identificação, Métricas e Prova de Leitura

- **Pacote npm**: `@amaster.ai/pi-image-gen@0.1.44` (`TGYD-helige/pi`, commit `30e9965d11`)
- **SHA-256 (tarball)**: `535430d262be0a659b14ddd0b7ed6734c7b03be1a5a3d106c6005f5ea022c363`
- **Score de ranking**: `50.73`
- **Inventário reconciliado** (`2026-11-30-inventario-50.json`): `70` arquivos totais (`16` arquivos JS compilados somando `2.600` LOC, `2` docs `README.md`/`package/skills/image-gen/SKILL.md`, `52` arquivos `.d.ts`/`.map`/assets).
- **Superfície Pi declarada**: `1` ferramenta de modelo (`image_generate`; o inventário conta `2` chamadas `registerTool` devido ao wrapper auxiliar), `1` comando (`/image-gen`), `1` hook (`session_start`) e `1` habilidade (`package/skills/image-gen/SKILL.md`).
- **Dependências runtime**: `@amaster.ai/pi-shared@0.1.44` (pacote externo não empacotado no tarball).
- **Prova de leitura**: leitura integral de todos os `16` arquivos JS em `package/dist/` (`index.js`, `generate.js`, `config.js`, `image-input.js`, `url.js`, `tool-output.js`, `capabilities.js`, `errors.js`, `models.js`, `providers/{index,openai,gemini,dashscope,openrouter,ark}.js`), `package/package.json`, `package/LICENSE` (`1-201`) e `package/skills/image-gen/SKILL.md` (`1-99`).

## 2. Função, Arquitetura e Superfície Pi

Wrapper multi-provedor de geração e edição de imagens raster via APIs externas pagas (OpenAI GPT Image, Google Gemini Nano Banana, Alibaba DashScope Qwen-Image, OpenRouter e Volcengine Ark Seedream), mais suporte a `customProviders`:

1. **Schema dinâmico dirigido por capacidades** (`package/dist/capabilities.js:39-101`, `package/dist/models.js:61-385`, `package/dist/index.js`): adapta parâmetros expostos (`size` vs `aspectRatio`/`imageSize`, `n`, `quality`) ao modelo ativo definido em `settings.json`, tratando limites numéricos como orientação no schema em vez de validação rígida.
2. **Adaptadores HTTP para 5 SaaS externos** (`package/dist/providers/{openai,gemini,dashscope,openrouter,ark}.js`): envia prompts e imagens de referência para endpoints proprietários (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `DASHSCOPE_API_KEY`, `OPENROUTER_API_KEY`, `ARK_API_KEY`).
3. **Hardening de I/O, SSRF e erros** (`package/dist/generate.js:138-179`, `package/dist/image-input.js:97-204`, `package/dist/errors.js:12-250`): grava arquivos de saída com `O_EXCL` (`wx`) sem sobrescrever existentes, impõe contenção estrita ao `cwd` + `O_NOFOLLOW` + checagem `lstat`/`realpath` (`dev`/`ino`) para imagens de referência locais, detecta MIME por magic bytes (incluindo HEIC/HEIF), usa `safeFetch` de `@amaster.ai/pi-shared` e remove corpos HTTP/URLs assinadas de todos os erros expostos ao modelo ou stderr.

## 3. Trechos Técnicos Relevantes

**1) Fronteira de confiança e redação de erros sem corpo HTTP** (`package/dist/errors.js:12-102,179-222`):

```js
// package/dist/errors.js:46-54, 82-102
// redactUrl() reduz URLs para scheme://host/path descartando query (?token=,
// ?X-Amz-Signature=), fragmento e userinfo; classifyHttpError() classifica
// falhas apenas por status + categoria sem jamais interpolar o corpo bruto.
```

**2) Contenção de `cwd`, `O_NOFOLLOW`, verificação `dev`/`ino` e magic bytes** (`package/dist/image-input.js:97-204`) e gravação não destrutiva `O_EXCL` (`package/dist/generate.js:138-179`): implementação defensiva de alto nível para ingestão e saída de mídia.

**3) Catálogo volátil hardcoded de 20+ modelos externos** (`package/dist/models.js:61-385`): fixa IDs com datas de desligamento (`gemini-2.5-flash-image` em `2027-03-15`, múltiplos `doubao-seedream-*` datados) e restrições específicas de cada provedor.

## 4. Vetting de Segurança

- **Resultado `grego.py`**: `0` High, `2` Medium (`pi-extension-code`, `pi-package-manifest`), `0` Low.
- **Avaliação de segurança**: um dos pacotes mais bem endurecidos do lote — sem `postinstall`, sem `child_process`, sem `eval`, proteção real contra vazamento de credenciais/URLs assinadas em logs (`ImageGenError`), contenção de path com `O_NOFOLLOW` + checagem `dev`/`ino`, `O_EXCL` na saída e `safeFetch` contra SSRF.
- **Ressalva de cadeia de suprimentos**: a lógica efetiva de `safeFetch` e `readResponseBytes` vive na dependência externa `@amaster.ai/pi-shared@0.1.44`, fora do tarball auditado.

## 5. Custo de Tokens (o200k_base), Latência e Manutenção

- **Tokens (`o200k_base`)**: `1.966` tokens estimados no inventário (schema detalhado da ferramenta `image_generate` + `package/skills/image-gen/SKILL.md` com `99` linhas de diretrizes de prompting visual), pagos em tarefas de programação onde geração de bitmaps raramente é usada.
- **Latência**: chamadas de rede de vários segundos a APIs externas de geração de imagem + download de assets.
- **Manutenção**: catálogo hardcoded de 5 provedores de imagem (`package/dist/models.js:61-385`) com alta rotatividade de IDs, cotas e parâmetros, além da dependência externa `@amaster.ai/pi-shared`.

## 6. Licença e Viabilidade Jurídica

- **Licença**: Apache-2.0 (`package/LICENSE:1-201`). Permissiva, sem bloqueio jurídico.

## 7. Comparação Direta vs Nycode (main + PR #464)

- **Escopo de produto (`docs/PRD.md:17-44`)**: o Nycode é um agente de código no terminal focado em custo x benefício em engenharia de software (benchmarks de 42 tarefas, 12 difíceis e Terminal-Bench 2.0), definindo explicitamente **"Peças de gosto pessoal ou de serviço específico dentro do produto"** como **fora de escopo**.
- **Leitura e inspeção de imagens (o que É núcleo para agentes de código) — já coberto em `origin/main`**:
  - `packages/coding-agent/src/core/tools/read.ts:68-73` + `packages/coding-agent/src/utils/mime.ts:1-116` (detecção de MIME por magic bytes), `packages/coding-agent/src/utils/image-process.ts:1-119`, `packages/coding-agent/src/utils/image-resize.ts:1-124` e `packages/coding-agent/src/utils/clipboard-image.ts:1-240`.
- **Geração de bitmaps via SaaS externos**: envolve 5 provedores pagos separados (`OPENAI_API_KEY`, `GEMINI_API_KEY`, `DASHSCOPE_API_KEY`, `OPENROUTER_API_KEY`, `ARK_API_KEY`), custa `1.966` tokens de superfície e zero ganho nos benchmarks de código. Usuários que precisem gerar imagens podem acoplar um servidor MCP ou extensão pessoal em `~/.nycode/agent` sem inflar o binário nem o contexto padrão do Nycode.

## 8. Veredito, Ação e Classe

- **Veredito**: **REJEITAR** — apesar da engenharia de segurança exemplar no wrapper, trata-se de um integrador de 5 SaaS pagos de geração de imagens raster fora do escopo do Nycode (`docs/PRD.md:39-44`), com custo de `1.966` tokens, catálogo volátil de modelos e dependência externa `@amaster.ai/pi-shared`; a leitura/processamento de imagens já é nativa em `read.ts` + `utils/image-*.ts`.
- **Ação**: `REJEITAR`
- **Classe**: `Classe C`
