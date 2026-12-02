# Inventário 100%: Kimi Code → Nycode

Fase 1 da auditoria. Cada arquivo rastreado do alvo (`git ls-files` em `~/source/kimi-code-ref`, tag `@moonshot-ai/kimi-code@2.8.1`, SHA `62402f1`) aparece aqui uma vez: os de código numa tabela de grupo em [`inventario/`](inventario/), os demais na tabela de exclusões abaixo, com glob e motivo.

Gerado por regras determinísticas e conferido por script (método e limites em [Método](#método)). Estado em [STATUS.md](STATUS.md).

## Totais

| Item | Arquivos |
|---|---:|
| Rastreados (`git ls-files \| wc -l`) | 6505 |
| Incluídos (código) | 5679 |
| Excluídos (não código ou gerado) | 826 |
| Incluídos + excluídos | 6505 |
| Núcleo do agente | 2839 |
| Superfície de app | 2193 |
| Outros pacotes, scripts e testes | 647 |
| Status `lido` | 2967 |
| Status `parcial` | 519 |
| Status `fora de escopo` | 2193 |
| Com dono no Nycode | 4023 |
| `sem equivalente` | 1656 |

Código = extensões `.ts`, `.tsx`, `.vue`, `.mjs`, `.js`, `.cjs`, `.mts`, `.c`, `.h`, `.mm`, `.swift`, `.sh`, `.nsh`. O censo da Fase 0 contou 5.638 arquivos só com `.ts/.tsx/.vue/.mjs/.js`; a recontagem dá 5.636 (5.092 + 103 + 296 + 141 + 4). As outras extensões de código somam 45 arquivos, e 2 manifestos gerados saem: 5.636 + 45 − 2 = 5.679 incluídos.

## Grupos

Um grupo é a unidade de leitura de uma lane (até ~18 mil linhas). Núcleo: `packages/agent-core-v2`, `packages/core`, `packages/kap-server`, `packages/acp-server`, `apps/kimi-code`, `packages/node-sdk`, `packages/oauth`. Superfície de app: `apps/desktop`, `apps/vis`, `apps/vscode`, `packages/app-*`.

| Grupo | Raiz | Escopo | Arquivos | Linhas | lido | parcial | fora de escopo |
|---|---|---|---:|---:|---:|---:|---:|
| [app-desktop-01](inventario/app-desktop-01.md) | `apps/desktop` | superfície de app | 189 | 30575 | 0 | 0 | 189 |
| [app-desktop-02](inventario/app-desktop-02.md) | `apps/desktop` | superfície de app | 189 | 45618 | 0 | 0 | 189 |
| [app-desktop-03](inventario/app-desktop-03.md) | `apps/desktop` | superfície de app | 189 | 42095 | 0 | 0 | 189 |
| [app-desktop-04](inventario/app-desktop-04.md) | `apps/desktop` | superfície de app | 188 | 39288 | 0 | 0 | 188 |
| [app-kimi-code-01](inventario/app-kimi-code-01.md) | `apps/kimi-code` | núcleo | 122 | 15935 | 122 | 0 | 0 |
| [app-kimi-code-02](inventario/app-kimi-code-02.md) | `apps/kimi-code` | núcleo | 63 | 13546 | 63 | 0 | 0 |
| [app-kimi-code-03](inventario/app-kimi-code-03.md) | `apps/kimi-code` | núcleo | 51 | 12651 | 51 | 0 | 0 |
| [app-kimi-code-04](inventario/app-kimi-code-04.md) | `apps/kimi-code` | núcleo | 49 | 13895 | 49 | 0 | 0 |
| [app-kimi-code-05](inventario/app-kimi-code-05.md) | `apps/kimi-code` | núcleo | 91 | 16111 | 91 | 0 | 0 |
| [app-kimi-code-06](inventario/app-kimi-code-06.md) | `apps/kimi-code` | núcleo | 75 | 17358 | 75 | 0 | 0 |
| [app-kimi-code-07](inventario/app-kimi-code-07.md) | `apps/kimi-code` | núcleo | 29 | 5126 | 29 | 0 | 0 |
| [app-kimi-code-08](inventario/app-kimi-code-08.md) | `apps/kimi-code` | núcleo | 52 | 13827 | 52 | 0 | 0 |
| [app-kimi-code-09](inventario/app-kimi-code-09.md) | `apps/kimi-code` | núcleo | 33 | 10977 | 33 | 0 | 0 |
| [app-kimi-code-10](inventario/app-kimi-code-10.md) | `apps/kimi-code` | núcleo | 27 | 13764 | 27 | 0 | 0 |
| [app-kimi-code-11](inventario/app-kimi-code-11.md) | `apps/kimi-code` | núcleo | 21 | 9839 | 21 | 0 | 0 |
| [app-kimi-code-12](inventario/app-kimi-code-12.md) | `apps/kimi-code` | núcleo | 1 | 16955 | 1 | 0 | 0 |
| [app-kimi-code-13](inventario/app-kimi-code-13.md) | `apps/kimi-code` | núcleo | 68 | 17083 | 68 | 0 | 0 |
| [app-vis](inventario/app-vis.md) | `apps/vis` | superfície de app | 108 | 14961 | 0 | 0 | 108 |
| [app-vscode](inventario/app-vscode.md) | `apps/vscode` | superfície de app | 170 | 29416 | 0 | 0 | 170 |
| [diversos](inventario/diversos.md) | `diversos` | outro | 37 | 8775 | 37 | 0 | 0 |
| [acp-server](inventario/acp-server.md) | `packages/acp-server` | núcleo | 47 | 8679 | 47 | 0 | 0 |
| [agent-core-v2-01](inventario/agent-core-v2-01.md) | `packages/agent-core-v2` | núcleo | 80 | 14696 | 80 | 0 | 0 |
| [agent-core-v2-02](inventario/agent-core-v2-02.md) | `packages/agent-core-v2` | núcleo | 73 | 13917 | 73 | 0 | 0 |
| [agent-core-v2-03](inventario/agent-core-v2-03.md) | `packages/agent-core-v2` | núcleo | 107 | 13699 | 107 | 0 | 0 |
| [agent-core-v2-04](inventario/agent-core-v2-04.md) | `packages/agent-core-v2` | núcleo | 72 | 11189 | 72 | 0 | 0 |
| [agent-core-v2-05](inventario/agent-core-v2-05.md) | `packages/agent-core-v2` | núcleo | 108 | 13912 | 108 | 0 | 0 |
| [agent-core-v2-06](inventario/agent-core-v2-06.md) | `packages/agent-core-v2` | núcleo | 94 | 15855 | 94 | 0 | 0 |
| [agent-core-v2-07](inventario/agent-core-v2-07.md) | `packages/agent-core-v2` | núcleo | 138 | 13810 | 138 | 0 | 0 |
| [agent-core-v2-08](inventario/agent-core-v2-08.md) | `packages/agent-core-v2` | núcleo | 66 | 11549 | 66 | 0 | 0 |
| [agent-core-v2-09](inventario/agent-core-v2-09.md) | `packages/agent-core-v2` | núcleo | 75 | 13310 | 75 | 0 | 0 |
| [agent-core-v2-10](inventario/agent-core-v2-10.md) | `packages/agent-core-v2` | núcleo | 148 | 17391 | 148 | 0 | 0 |
| [agent-core-v2-11](inventario/agent-core-v2-11.md) | `packages/agent-core-v2` | núcleo | 61 | 10340 | 61 | 0 | 0 |
| [agent-core-v2-12](inventario/agent-core-v2-12.md) | `packages/agent-core-v2` | núcleo | 42 | 7812 | 42 | 0 | 0 |
| [agent-core-v2-13](inventario/agent-core-v2-13.md) | `packages/agent-core-v2` | núcleo | 17 | 13208 | 17 | 0 | 0 |
| [agent-core-v2-14](inventario/agent-core-v2-14.md) | `packages/agent-core-v2` | núcleo | 22 | 13804 | 22 | 0 | 0 |
| [agent-core-v2-15](inventario/agent-core-v2-15.md) | `packages/agent-core-v2` | núcleo | 25 | 13649 | 25 | 0 | 0 |
| [agent-core-v2-16](inventario/agent-core-v2-16.md) | `packages/agent-core-v2` | núcleo | 25 | 13975 | 25 | 0 | 0 |
| [agent-core-v2-17](inventario/agent-core-v2-17.md) | `packages/agent-core-v2` | núcleo | 11 | 6562 | 11 | 0 | 0 |
| [agent-core-v2-18](inventario/agent-core-v2-18.md) | `packages/agent-core-v2` | núcleo | 31 | 13702 | 31 | 0 | 0 |
| [agent-core-v2-19](inventario/agent-core-v2-19.md) | `packages/agent-core-v2` | núcleo | 26 | 12210 | 26 | 0 | 0 |
| [agent-core-v2-20](inventario/agent-core-v2-20.md) | `packages/agent-core-v2` | núcleo | 22 | 8847 | 22 | 0 | 0 |
| [agent-core-v2-21](inventario/agent-core-v2-21.md) | `packages/agent-core-v2` | núcleo | 29 | 13691 | 29 | 0 | 0 |
| [agent-core-v2-22](inventario/agent-core-v2-22.md) | `packages/agent-core-v2` | núcleo | 29 | 11973 | 29 | 0 | 0 |
| [agent-core-v2-23](inventario/agent-core-v2-23.md) | `packages/agent-core-v2` | núcleo | 8 | 14134 | 8 | 0 | 0 |
| [agent-core-v2-24](inventario/agent-core-v2-24.md) | `packages/agent-core-v2` | núcleo | 43 | 14364 | 43 | 0 | 0 |
| [agent-core-v2-25](inventario/agent-core-v2-25.md) | `packages/agent-core-v2` | núcleo | 30 | 13587 | 30 | 0 | 0 |
| [agent-core-v2-26](inventario/agent-core-v2-26.md) | `packages/agent-core-v2` | núcleo | 24 | 10766 | 24 | 0 | 0 |
| [agent-core-v2-27](inventario/agent-core-v2-27.md) | `packages/agent-core-v2` | núcleo | 20 | 10403 | 20 | 0 | 0 |
| [agent-core-v2-28](inventario/agent-core-v2-28.md) | `packages/agent-core-v2` | núcleo | 20 | 9822 | 20 | 0 | 0 |
| [app-client-01](inventario/app-client-01.md) | `packages/app-client` | superfície de app | 135 | 28926 | 0 | 0 | 135 |
| [app-client-02](inventario/app-client-02.md) | `packages/app-client` | superfície de app | 135 | 48468 | 0 | 0 | 135 |
| [app-components-01](inventario/app-components-01.md) | `packages/app-components` | superfície de app | 164 | 38071 | 0 | 0 | 164 |
| [app-components-02](inventario/app-components-02.md) | `packages/app-components` | superfície de app | 164 | 36676 | 0 | 0 | 164 |
| [app-composer](inventario/app-composer.md) | `packages/app-composer` | superfície de app | 98 | 14223 | 0 | 0 | 98 |
| [app-core-01](inventario/app-core-01.md) | `packages/app-core` | superfície de app | 127 | 16873 | 0 | 0 | 127 |
| [app-core-02](inventario/app-core-02.md) | `packages/app-core` | superfície de app | 127 | 21346 | 0 | 0 | 127 |
| [app-i18n](inventario/app-i18n.md) | `packages/app-i18n` | superfície de app | 93 | 7109 | 0 | 0 | 93 |
| [app-markdown](inventario/app-markdown.md) | `packages/app-markdown` | superfície de app | 61 | 11565 | 0 | 0 | 61 |
| [app-ui](inventario/app-ui.md) | `packages/app-ui` | superfície de app | 56 | 4982 | 0 | 0 | 56 |
| [core-01](inventario/core-01.md) | `packages/core` | núcleo | 97 | 12533 | 97 | 0 | 0 |
| [core-02](inventario/core-02.md) | `packages/core` | núcleo | 40 | 8252 | 40 | 0 | 0 |
| [core-03](inventario/core-03.md) | `packages/core` | núcleo | 121 | 12445 | 121 | 0 | 0 |
| [kap-server-01](inventario/kap-server-01.md) | `packages/kap-server` | núcleo | 70 | 7328 | 70 | 0 | 0 |
| [kap-server-02](inventario/kap-server-02.md) | `packages/kap-server` | núcleo | 41 | 12795 | 41 | 0 | 0 |
| [kap-server-03](inventario/kap-server-03.md) | `packages/kap-server` | núcleo | 75 | 12994 | 75 | 0 | 0 |
| [kap-server-04](inventario/kap-server-04.md) | `packages/kap-server` | núcleo | 37 | 13313 | 37 | 0 | 0 |
| [kap-server-05](inventario/kap-server-05.md) | `packages/kap-server` | núcleo | 15 | 12087 | 15 | 0 | 0 |
| [kap-server-06](inventario/kap-server-06.md) | `packages/kap-server` | núcleo | 28 | 15170 | 28 | 0 | 0 |
| [klient](inventario/klient.md) | `packages/klient` | outro | 83 | 14170 | 0 | 83 | 0 |
| [migration-legacy](inventario/migration-legacy.md) | `packages/migration-legacy` | outro | 65 | 7865 | 0 | 65 | 0 |
| [minidb-01](inventario/minidb-01.md) | `packages/minidb` | outro | 20 | 4235 | 0 | 20 | 0 |
| [minidb-02](inventario/minidb-02.md) | `packages/minidb` | outro | 44 | 14559 | 0 | 44 | 0 |
| [minidb-03](inventario/minidb-03.md) | `packages/minidb` | outro | 17 | 4419 | 0 | 17 | 0 |
| [minidb-04](inventario/minidb-04.md) | `packages/minidb` | outro | 53 | 15751 | 0 | 53 | 0 |
| [node-sdk-01](inventario/node-sdk-01.md) | `packages/node-sdk` | núcleo | 68 | 13919 | 68 | 0 | 0 |
| [node-sdk-02](inventario/node-sdk-02.md) | `packages/node-sdk` | núcleo | 18 | 8769 | 18 | 0 | 0 |
| [oauth](inventario/oauth.md) | `packages/oauth` | núcleo | 54 | 16369 | 54 | 0 | 0 |
| [pi-tui-01](inventario/pi-tui-01.md) | `packages/pi-tui` | outro | 39 | 15666 | 39 | 0 | 0 |
| [pi-tui-02](inventario/pi-tui-02.md) | `packages/pi-tui` | outro | 18 | 6154 | 18 | 0 | 0 |
| [pi-tui-03](inventario/pi-tui-03.md) | `packages/pi-tui` | outro | 28 | 13993 | 0 | 28 | 0 |
| [pi-tui-04](inventario/pi-tui-04.md) | `packages/pi-tui` | outro | 29 | 8427 | 0 | 29 | 0 |
| [product](inventario/product.md) | `packages/product` | outro | 29 | 6430 | 0 | 29 | 0 |
| [session-import](inventario/session-import.md) | `packages/session-import` | outro | 17 | 4780 | 17 | 0 | 0 |
| [testkit](inventario/testkit.md) | `packages/testkit` | outro | 63 | 9096 | 0 | 63 | 0 |
| [tree-sitter-bash](inventario/tree-sitter-bash.md) | `packages/tree-sitter-bash` | outro | 17 | 6716 | 17 | 0 | 0 |
| [scripts](inventario/scripts.md) | `scripts` | outro | 52 | 7605 | 0 | 52 | 0 |
| [tests](inventario/tests.md) | `tests` | outro | 36 | 4744 | 0 | 36 | 0 |

## Excluídos

| Glob | Arquivos | Motivo |
|---|---:|---|
| `**/*.md` | 305 | documentação (Markdown); lida na Fase 2 quando a área pede |
| `**/*.svg` | 140 | asset gráfico |
| `**/*.json` | 128 | config/manifesto/dados JSON (package.json, tsconfig, i18n, fixtures) |
| `**/*.png` | 51 | asset gráfico |
| `**/*.jsonl` | 36 | fixtures de sessão/wire em JSONL (dados de teste) |
| `**/*.css` | 27 | estilo (superfície de app) |
| `**/*.html` | 26 | página/template estático |
| `**/*.yml` | 24 | config YAML (CI, lint, workspace) |
| `**/*.txt` | 18 | texto/fixture |
| `**/*.ico` | 6 | asset gráfico |
| `**/*.node` | 6 | binário nativo pré-compilado |
| `.gitignore` | 5 | não-código (dotfile, config, binário ou dado) |
| `**/*.jpeg` | 4 | asset gráfico |
| `**/*.yaml` | 4 | config YAML (CI, lint, workspace) |
| `LICENSE` | 3 | não-código (dotfile, config, binário ou dado) |
| `**/*.icns` | 3 | asset gráfico |
| `**/*.jpg` | 3 | asset gráfico |
| `**/pnpm-lock.yaml` | 3 | lockfile |
| `**/*.plist` | 2 | não-código (dotfile, config, binário ou dado) |
| `**/*.toml` | 2 | config TOML |
| `packages/agent-core-v2/docs/*-manifest.d.ts` | 2 | gerado por scripts/gen-*-manifest.mts (cabeçalho 'do not edit by hand') |
| `**/*.py` | 2 | não-código (dotfile, config, binário ou dado) |
| `.commentignore` | 1 | não-código (dotfile, config, binário ou dado) |
| `.editorconfig` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.example` | 1 | não-código (dotfile, config, binário ou dado) |
| `.gitattributes` | 1 | não-código (dotfile, config, binário ou dado) |
| `CODEOWNERS` | 1 | não-código (dotfile, config, binário ou dado) |
| `pre-commit` | 1 | não-código (dotfile, config, binário ou dado) |
| `.npmrc` | 1 | não-código (dotfile, config, binário ou dado) |
| `.nvmrc` | 1 | não-código (dotfile, config, binário ou dado) |
| `Makefile` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.xml` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.strings` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.ps1` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.cpp` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.nsi` | 1 | não-código (dotfile, config, binário ou dado) |
| `.vscodeignore` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.gif` | 1 | asset gráfico |
| `**/*.nix` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.riv` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.woff` | 1 | não-código (dotfile, config, binário ou dado) |
| `Dockerfile` | 1 | não-código (dotfile, config, binário ou dado) |
| `.gitkeep` | 1 | não-código (dotfile, config, binário ou dado) |
| `mangled-store-entry` | 1 | não-código (dotfile, config, binário ou dado) |
| `test` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.snap` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.m` | 1 | não-código (dotfile, config, binário ou dado) |
| `**/*.patch` | 1 | não-código (dotfile, config, binário ou dado) |
| **Total** | **826** | |

## Método

1. Manifesto: `git ls-files` do clone, classificado por extensão; dentro do código só saem os 2 manifestos com cabeçalho `Generated by scripts/gen-*-manifest.mts — do not edit by hand`.
2. Grupos: arquivos de cada raiz em ordem, cortados por diretório de 2 níveis em lotes de ~14 mil linhas (grupos vizinhos pequenos se juntam até 18 mil); raízes minúsculas vão para `diversos`.
3. **Papel**: nos 2.967 arquivos `lido` (100% do núcleo + 5 grupos `outro` selecionados), escrito a partir da leitura integral de cada arquivo. Nos 519 `parcial` e 2.193 `fora de escopo`, derivado mecanicamente dos `export`, dos títulos de `describe`/`it` e dos nomes dos componentes Vue.
4. **Dono no Nycode**: regra por prefixo de diretório (o mais longo vence; teste herda o dono do código que cobre). Cada caminho citado existe na worktree (conferido por script). O dono é o módulo do Nycode com o mesmo papel; um arquivo pode ter equivalência só parcial, e a Fase 2 compara o comportamento.
5. **Status**: `lido` só quando o arquivo foi aberto inteiro (todo o núcleo — 2.839 arquivos — e 128 arquivos de 5 grupos `outro` de alto valor para a Fase 2). `parcial: <motivo>` registra a decisão grupo a grupo para os 12 grupos `outro` remanescentes (519 arquivos). `fora de escopo: superfície de app` segue a decisão 1.
6. Conferência: um script verifica que todo arquivo incluído aparece uma vez, que nenhum campo está vazio, que o status está no vocabulário, que núcleo está `lido`, que app está `fora de escopo` e que todo caminho do Nycode citado existe.
