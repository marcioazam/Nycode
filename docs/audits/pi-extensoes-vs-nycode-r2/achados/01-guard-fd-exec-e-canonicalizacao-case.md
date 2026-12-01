# Achado 01 (`Classe A`): Fechar Bypasses `fd -x/-X` e Canonicalização Case-Insensitive no Guard de Permissões

## 1. Origem e Motivação

- **Pacote de origem:** `#01 @gotgenes/pi-permission-system@46.1.0` ([ficha 01](../fichas/01-gotgenes-pi-permission-system.md)), licença `MIT`.
- **Ação:** `MELHORAR existente` (clean-room sobre `core/permissions/guard/`).
- **Classe:** `Classe A` (`0` tokens/turno, fora de prompt/schema/loop, `0` dependências npm novas).
- **Por que o pacote em si foi descartado:** o pacote completo tem `33.145` LOC e injeta `9.601` tokens de documentação/schemas, duplicando quase tudo o que o `nycode` já possui nativamente em `packages/coding-agent/src/core/permissions/gate.ts:86-123` e no PR #464 (Achado 03). Porém, a leitura direta de `package/src/access-intent/bash/wrapper-analysis.ts:56-69` e `package/src/path/canonicalize-path.ts:15-37` expôs dois bypasses reais ainda abertos em `origin/main` e no PR #464.

## 2. Benefício e Problema Concreto

1. **Indireção via `fd`/`fdfind`:** `checkIndirection` em `packages/coding-agent/src/core/permissions/guard/bash/rules.ts:107-126` desempacota `find -exec` / `-execdir`, `xargs` e `parallel`, mas não reconhece `fd` nem `fdfind` com `-x`/`--exec` ou `-X`/`--exec-batch`. Um comando como `fd -x cat .env` ou `fd -X rm -rf {}` não tem seu subcomando reavaliado pelas regras de segredos e comandos destrutivos.
2. **Case-folding e `realpathSync.native`:** `packages/coding-agent/src/core/permissions/guard/rules/read.ts:19-74` e `packages/coding-agent/src/core/permissions/guard/py-path.ts:152-154` avaliam nomes sensíveis sem canonicalização de caixa (`case-folding`) em sistemas de arquivos case-insensitive (`darwin` APFS / `win32` NTFS) e sem resolver o prefixo ancestral existente via `fs.realpathSync.native` para caminhos ainda inexistentes. Em macOS/Windows, `.ENV` ou `~/.SSH/id_rsa` pode escapar de padrões case-sensitive.

## 3. Custo (Tokens, Latência e Manutenção)

- **Tokens/turno:** `0` (`o200k_base`).
- **Latência:** `< 0,2 ms` por chamada de ferramenta (`realpathSync.native` só no caminho alvo, O(profundidade) no fallback ancestral).
- **Manutenção:** `~45–60` LOC em TypeScript puro, zero novas dependências, totalmente contido em `packages/coding-agent/src/core/permissions/guard/`.

## 4. Riscos e Mitigações

- **Risco:** falso positivo em Linux (case-sensitive) se arquivos de caixa distinta forem tratados como iguais.
- **Mitigação:** restringir o `case-folding` de nomes sensíveis a `process.platform === "darwin" || process.platform === "win32"` (ou flag de plataforma injetável para testes determinísticos em Linux) e manter o matcher de `.env` explicitamente case-insensitive para arquivos de ambiente.
- **Risco:** loop ou erro `ENOENT` em symlink quebrado no fallback ancestral.
- **Mitigação:** subir no máximo até `path.dirname(cur) === cur` (raiz), limitando iterações e caindo de forma fail-closed se o destino não puder ser resolvido com segurança.

## 5. Especificação Técnica (Arquivos e Mudanças)

- `packages/coding-agent/src/core/permissions/guard/bash/rules.ts`:
  - Em `checkIndirection` (`lines 107-126`), reconhecer `fd` e `fdfind` quando portarem `-x`, `--exec`, `-X` ou `--exec-batch`, extraindo o subcomando até `;` ou fim da lista de tokens e reencaminhando para avaliação recursiva do guard.
- `packages/coding-agent/src/core/permissions/guard/rules/read.ts` e `packages/coding-agent/src/core/permissions/guard/py-path.ts`:
  - Introduzir helper pequeno `canonicalizePathForGuard(targetPath, platform)` usando `fs.realpathSync.native` com fallback ancestral (`path.dirname`) e normalização `.toLowerCase()` nos segmentos comparados quando `platform === "darwin" || platform === "win32"`.
- Testes em `packages/coding-agent/test/harness/permissions/guard/`.

## 6. Plano de Testes e Eval

- **Classe A — sem eval pago obrigatório:** validado por testes unitários determinísticos (`vitest`):
  - `fd -x cat .env`, `fd --exec rm -rf {}`, `fdfind -X sh -c ...` bloqueados com o mesmo `ruleId` do subcomando interno.
  - `.ENV`, `.Env.local` e `~/.SSH/id_rsa` bloqueados sob `platform: "darwin"` e `platform: "win32"`, preservando comportamento case-sensitive sob `platform: "linux"` para nomes não-`.env`.
  - Symlink apontando para diretório pai existente + arquivo filho ainda inexistente resolvido corretamente pelo fallback ancestral.

## 7. Critérios de Aceite, Rollback, Prioridade e Tamanho

- **Aceite:** 100% dos novos testes verdes, `npm run check` e `./test.sh` sem regressões, `0` tokens adicionados ao prompt/schema.
- **Rollback:** `git revert` atômico de 1 commit (sem migração de estado nem mudança de formato em disco).
- **Prioridade:** `P1` (segurança de fronteira do guard).
- **Tamanho:** `PP` (`~50` LOC + testes).
