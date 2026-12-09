---
name: commit-and-push
description: Analisa todas as mudanças pendentes do repositório (git status e diff), gera uma mensagem de commit no padrão Conventional Commits com o Claude Code como co-autor, faz git add, commit e push. Use quando o usuário pedir para commitar e enviar as mudanças ("commit-and-push", "commita e faz push", "sobe as mudanças") e ao final da execução de cada spec pela implement-me.
---

# Commit and Push

Transforma as mudanças pendentes do working tree em um commit no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/) e envia o commit para o remoto.

Entrada opcional: uma dica de contexto, como o nome da spec executada (ex.: `000-foundation`). Use-a para escolher o escopo, a descrição e o nome do branch.

## 1. Levantar as mudanças

Rode, na raiz do repositório:

```bash
git status --short --branch
git diff
git diff --staged
```

- Se não houver nenhuma mudança, pare e avise o usuário. Não crie commit vazio.
- Leia o conteúdo dos arquivos novos (não rastreados) que forem relevantes para entender a mudança.

## 2. Barrar o que não deve ir para o repositório

Antes de qualquer `git add`, confira a lista de arquivos. Não commite, e avise o usuário, se encontrar:

- arquivos `.env` reais (só os `.env.example` são versionados), chaves, tokens, certificados ou credenciais, inclusive valores sensíveis dentro de arquivos de código ou config;
- artefatos de build, dependências ou estado local (`dist/`, `node_modules/`, relatórios de teste, dados do Supabase) que escaparam do `.gitignore`;
- arquivos grandes ou binários sem relação com a mudança.

Se algum desses aparecer, pare e pergunte ao usuário como seguir. Se for algo que deveria estar ignorado, proponha a entrada no `.gitignore`.

## 3. Escolher o branch

- Rode `git branch --show-current` e descubra o branch padrão do remoto (`git symbolic-ref refs/remotes/origin/HEAD`, ou `main` se não houver).
- Se estiver no branch padrão, crie um branch antes de commitar: `git switch -c <tipo>/<descricao-curta>`, em kebab-case (ex.: `feat/000-foundation`, `fix/app-header-mobile`). Na execução de uma spec, use o nome da spec como descrição.
- Se já estiver em outro branch, commite nele.

## 4. Gerar a mensagem

Siga a seção **Mensagens de commit** de [`.docs/DEVELOPMENT.md`](../../../.docs/DEVELOPMENT.md). Formato:

```
<tipo>(<escopo opcional>): <descrição>

<corpo opcional>

Co-Authored-By: Claude Code <noreply@anthropic.com>
```

- **Tipo:** o que melhor descreve a mudança como um todo: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` ou `revert`. Uma feature com testes e docs continua sendo `feat`.
- **Escopo:** o app, pacote ou módulo afetado (`api`, `app`, `ui`, `experts`...). Omita quando a mudança atravessa várias partes.
- **Descrição:** em inglês, no imperativo, começando com minúscula e sem ponto final. O cabeçalho inteiro tem no máximo 100 caracteres.
- **Corpo:** explique o quê e por quê quando o cabeçalho não bastar, em linhas de até 100 caracteres. Liste as partes principais se a mudança for grande.
- **Mudança incompatível:** marque com `!` após o tipo ou escopo e descreva no rodapé `BREAKING CHANGE: ...`.
- **Co-autor:** a última linha é sempre `Co-Authored-By: Claude Code <noreply@anthropic.com>`, separada do resto por uma linha em branco.

Se as mudanças forem de assuntos sem relação entre si, pergunte ao usuário se prefere separá-las em mais de um commit antes de seguir.

Valide a mensagem antes de commitar:

```bash
printf '%s\n' "<mensagem completa>" | npx commitlint
```

## 5. Commitar

```bash
git add -A
git commit -F <arquivo-temporario-com-a-mensagem>
```

Use um arquivo temporário (fora do repositório) com `-F` para preservar as quebras de linha da mensagem.

Os hooks do Lefthook rodam no commit: o `pre-commit` formata e faz lint dos arquivos staged, e o `commit-msg` roda o commitlint. Se um hook falhar:

- corrija a causa do problema e rode o commit de novo, como um commit novo;
- nunca use `--no-verify`, nunca desative regras para passar e nunca use `--amend` para reescrever commits já existentes.

Depois do commit, confira com `git status --short` que não sobrou nada pendente.

## 6. Fazer push

- Se o branch ainda não tiver upstream: `git push -u origin <branch>`. Se já tiver: `git push`.
- Se não houver remoto configurado, pare e avise o usuário. Não crie repositório remoto por conta própria.
- Se o push for rejeitado (o remoto tem commits que o local não tem), não use `--force`. Avise o usuário e proponha `git pull --rebase` antes de tentar de novo.
- Nunca faça push direto para o branch padrão.

## 7. Relatar

Informe ao usuário:

- o branch e o hash curto do commit;
- a mensagem de commit usada;
- o resultado dos hooks e do push, com o link para abrir o PR quando o remoto o fornecer.

Não abra PR nem faça merge, a não ser que o usuário peça.
