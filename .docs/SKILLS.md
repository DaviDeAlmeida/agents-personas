# Skills

Skills são instruções reutilizáveis que os agentes de código carregam para executar um tipo de tarefa. Ficam em `.agents/skills/<nome>/SKILL.md`.

Existem dois tipos no projeto:

- **Externas:** instaladas com a CLI [`skills`](https://github.com/vercel-labs/skills) e registradas em `skills-lock.json` (fonte e commit fixados).
- **Do projeto:** escritas para este repositório e versionadas diretamente em `.agents/skills/`. Não aparecem no `skills-lock.json`.

Para saber qual skill usar em cada contexto, veja a tabela de [AGENTS.md](./AGENTS.md).

## Skills do projeto

| Skill             | Para que serve                                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `feature-concept` | Entrevista profunda, uma pergunta por vez, até eliminar a ambiguidade de uma feature ou spec. Termina com um resumo do conceito confirmado pelo usuário.                                                                             |
| `create-spec`     | Cria uma spec nova em `./.specs/<nome>.md` a partir de um prompt, usando o template `./.specs/_template.md` e a entrevista da `feature-concept`. Não planeja nem implementa.                                                         |
| `breakdown-specs` | Quebra um prompt grande em várias specs pequenas e ordenadas por dependência, uma feature por spec (fatias verticais), valida a quebra com o usuário e cria cada spec com a `create-spec`. Não planeja nem implementa.               |
| `refine-spec`     | Refina uma spec de `./.specs/<nome>.md`: encontra lacunas, ambiguidades e contradições, esclarece com o usuário e reescreve a spec no formato padrão, pronta para a `implement-me`. Não planeja nem implementa.                      |
| `implement-me`    | Executa uma spec de `./.specs/<nome>.md` de ponta a ponta: lê o contexto, usa a `feature-concept`, salva o plano em `./.plans/`, implementa com TDD, roda o QA e entrega o relatório final.                                          |
| `orchestrate-me`  | Implementa um intervalo de specs (ex.: `001-010`): ordena por dependência em ondas, refina todas com o usuário de uma vez e sobe um subagente em background, numa worktree própria, para cada spec. Integra os branches e roda o QA. |
| `commit-and-push` | Analisa as mudanças pendentes, gera a mensagem em Conventional Commits com o Claude como co-autor, faz `git add`, commit e push. Roda ao final de cada spec executada pela `implement-me`.                                           |

Para alterar uma delas, edite o `SKILL.md` correspondente.

## Skills externas

| Skill                              | Para que serve                                           | Fonte                      |
| ---------------------------------- | -------------------------------------------------------- | -------------------------- |
| `find-skills`                      | Descobrir e instalar novas skills                        | `vercel-labs/skills`       |
| `frontend-design`                  | Direção visual e design de interfaces                    | `anthropics/skills`        |
| `skill-creator`                    | Criar, editar e avaliar skills                           | `anthropics/skills`        |
| `next-best-practices`              | Boas práticas de Next.js (convenções, RSC, dados, rotas) | `vercel-labs/openreview`   |
| `vercel-react-best-practices`      | Performance e padrões de React e Next.js                 | `vercel-labs/agent-skills` |
| `web-design-guidelines`            | Revisão de UI: acessibilidade, UX e boas práticas        | `vercel-labs/agent-skills` |
| `playwright`                       | Automação de navegador e testes E2E com Playwright       | `openai/skills`            |
| `shadcn`                           | Componentes e projetos shadcn/ui                         | `shadcn-ui/ui`             |
| `supabase-postgres-best-practices` | Boas práticas de Postgres: schema, índices, queries, RLS | `supabase/agent-skills`    |
| `tdd`                              | Desenvolvimento orientado a testes                       | `mattpocock/skills`        |

## Instalação

### Restaurar todas as skills externas

Num clone novo, as skills já vêm versionadas em `.agents/skills/`. Para reinstalá-las a partir do `skills-lock.json` e criar os links nos diretórios de cada agente:

```bash
npx skills experimental_install
```

Use `--force` para reinstalar tudo e `--dry-run` para apenas visualizar.

### Ligar as skills ao Claude Code

O Claude Code procura skills de projeto em `.claude/skills/`, não em `.agents/skills/`. Para que elas apareçam como comando (ex.: `/refine-spec 000-foundation`), crie em `.claude/skills/` um link para cada skill. A pasta `.claude/skills/` está no `.gitignore`: os links são locais e cada pessoa os cria no próprio clone.

No Windows (PowerShell, na raiz do repositório; junctions não exigem permissão de administrador):

```powershell
New-Item -ItemType Directory -Force .claude\skills | Out-Null
Get-ChildItem .agents\skills -Directory | ForEach-Object {
  $link = ".claude\skills\$($_.Name)"
  if (-not (Test-Path $link)) { New-Item -ItemType Junction -Path $link -Target $_.FullName | Out-Null }
}
```

No macOS ou Linux (na raiz do repositório):

```bash
mkdir -p .claude/skills
for d in .agents/skills/*/; do
  n=$(basename "$d")
  [ -e ".claude/skills/$n" ] || ln -s "../../.agents/skills/$n" ".claude/skills/$n"
done
```

Rode de novo sempre que uma skill for adicionada a `.agents/skills/` e reinicie a sessão do Claude Code para ela ser carregada.

### Instalar cada skill individualmente

```bash
npx skills add vercel-labs/skills --skill find-skills
npx skills add anthropics/skills --skill frontend-design
npx skills add anthropics/skills --skill skill-creator
npx skills add vercel-labs/openreview --skill next-best-practices
npx skills add vercel-labs/agent-skills --skill vercel-react-best-practices
npx skills add vercel-labs/agent-skills --skill web-design-guidelines
npx skills add openai/skills --skill playwright
npx skills add shadcn-ui/ui --skill shadcn
npx skills add supabase/agent-skills --skill supabase-postgres-best-practices
npx skills add mattpocock/skills --skill tdd
```

### Adicionar uma nova skill

1. Instale com `npx skills add <owner>/<repo> --skill <nome>`.
2. Confirme que ela apareceu em `.agents/skills/` e no `skills-lock.json`.
3. Adicione uma linha na tabela **Skills externas** deste arquivo.
4. Se ela atende a um contexto de tarefa, adicione-a na tabela de skills de [AGENTS.md](./AGENTS.md).
5. Faça commit de `.agents/skills/<nome>/` e do `skills-lock.json`.
6. Recrie os links do Claude Code (veja **Ligar as skills ao Claude Code**).

Para remover: `npx skills remove <nome>`, e retire a skill das tabelas.
