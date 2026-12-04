---
description: "Propõe e aplica (com aprovação) o que esta sessão ensinou ao AGENTS.md/CLAUDE.md do projeto"
disable-model-invocation: true
argument-hint: "[foco opcional]"
---

<!-- Porte para o Nycode (2026-11-11) do `revise-claude-md` do plugin claude-md-management (plugin desligado no Claude). Mudanças: o Nycode
lê AGENTS.md e CLAUDE.md (e o CLAUDE.local.md pessoal), então os dois entram; a aprovação usa a ferramenta `question`;
o original procurava `.claude.local.md`, nome que o Claude Code não lê (o certo é `CLAUDE.local.md`, conferido em
code.claude.com/docs/en/memory); no Nycode, CLAUDE.local.md e .claude/CLAUDE.md só carregam em projeto aprovado
(extensão context-imports), e o Nycode roda com --no-approve. Instruções
globais do harness (instruções e regras embutidas) ficam de fora: são mantidas por outro fluxo. -->

Foco pedido: `$ARGUMENTS`

Revise esta sessão atrás do que ajudaria uma sessão futura a trabalhar melhor neste repositório e proponha
acréscimos aos arquivos de instrução do projeto.

## 1. Reflita

Que contexto faltou? Comandos de build, teste ou lint usados ou descobertos; padrões de código seguidos; abordagens
de teste que funcionaram; peculiaridades de ambiente ou configuração; armadilhas encontradas. Só o que vale para
sessões futuras, com evidência nesta conversa. Ignore fatos óbvios de manifestos/configs (`package.json`, linters, `--help`).
Ao ler o arquivo-alvo, identifique também linhas obsoletas, contraditas pelo código atual ou duplicadas de outros docs ("sedimento") para propor remoção ou substituição.

## 2. Ache os arquivos

`find . \( -name AGENTS.md -o -name CLAUDE.md -o -name CLAUDE.local.md \) -not -path '*/node_modules/*' -not -path './.git/*' 2>/dev/null | head -20`

Onde vai cada acréscimo:
- `AGENTS.md` / `CLAUDE.md`: compartilhado (versionado). Se os dois existem, o que já for o principal do repositório;
  não duplique a mesma linha nos dois.
- `CLAUDE.local.md`: pessoal (confira que está no `.gitignore` antes de sugerir). Avise que o Nycode só o carrega em
  projeto aprovado (o Nycode roda com `--no-approve`), igual a `./.claude/CLAUDE.md`, e que no Claude Code um
  `CLAUDE.local.md` faz o `AGENTS.md` deixar de ser lido; o que o Nycode precisa ver vai em `AGENTS.md`/`CLAUDE.md`.
- O do subdiretório quando a regra só vale ali.

## 3. Rascunhe

Curto: uma linha por conceito, no formato `<comando ou padrão>` - `<descrição breve>`. Esses arquivos entram no
prompt, então cada linha custa. Evite explicação longa, o óbvio, correção pontual que não vai se repetir, e o que o
arquivo já diz (leia-o antes). Quando documentação detalhada já existir no disco, prefira um ponteiro de uma linha indicando o gatilho para lê-la em vez de duplicar o conteúdo.

## 4. Mostre

Para cada mudança (acréscimo, substituição ou remoção de sedimento):

    ### Update: ./AGENTS.md
    **Por quê:** <uma linha>
    ```diff
    - <linha obsoleta ou duplicada, quando aplicável>
    + <o acréscimo>
    ```

## 5. Aplique com aprovação

Pergunte com `question` (multiSelect, um item por acréscimo, mais "nenhum") quais aplicar. Edite com `edit` só os
aprovados e mostre o `git diff` dos arquivos alterados. Não faça commit.
