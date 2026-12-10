# Agentes

Ponto de entrada para agentes de código e pessoas que vão trabalhar no projeto. Leia este arquivo primeiro e depois os documentos indicados para a tarefa.

## Ordem de leitura

1. [BUSINESS.md](./BUSINESS.md): o que é o produto e para quem.
2. [RULES.md](./RULES.md): processo obrigatório antes, durante e depois de cada tarefa.
3. [ARCHITECTURE.md](./ARCHITECTURE.md): stack, estrutura do monorepo e decisões técnicas.
4. [DEVELOPMENT.md](./DEVELOPMENT.md): princípios e padrões de código.
5. [QA.md](./QA.md): comandos de verificação que devem passar antes de concluir.
6. [DESIGN.md](./DESIGN.md) e [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md): obrigatórios em qualquer tarefa de UI.

## Skills

Antes de começar, identifique o contexto da tarefa e carregue as skills correspondentes.

| Contexto da tarefa                                 | Skill                                                      |
| -------------------------------------------------- | ---------------------------------------------------------- |
| Qualquer criação ou mudança de UI                  | `frontend-design` e `web-design-guidelines` (obrigatórias) |
| Criar uma spec a partir de um prompt               | `create-spec`                                              |
| Quebrar um prompt grande em várias specs           | `breakdown-specs`                                          |
| Refinar ou revisar uma spec (`./.specs/<nome>.md`) | `refine-spec`                                              |
| Executar uma spec (`./.specs/<nome>.md`)           | `implement-me`                                             |
| Executar várias specs em paralelo (ex.: `001-010`) | `orchestrate-me`                                           |
| Commitar e enviar as mudanças pendentes            | `commit-and-push`                                          |
| Planejamento ou refinamento de feature             | `feature-concept` (ver [RULES.md](./RULES.md))             |
| Testes e desenvolvimento orientado a testes        | `tdd`                                                      |
| Banco de dados, SQL, migrations, Drizzle           | `supabase-postgres-best-practices`                         |
| Componentes e hooks React                          | `vercel-react-best-practices`                              |
| Componentes shadcn/ui                              | `shadcn`                                                   |
| Testes end-to-end                                  | `playwright`                                               |
| Copywriting (textos de interface e marketing)      | skill de copy                                              |
| Textos públicos indexáveis (páginas, metadados)    | skill de SEO                                               |

Se o contexto não estiver na tabela, procure uma skill que cubra o assunto antes de seguir sem nenhuma.

## Resumo dos documentos

| Arquivo                                | Conteúdo                                                          |
| -------------------------------------- | ----------------------------------------------------------------- |
| [ARCHITECTURE.md](./ARCHITECTURE.md)   | Stack de front-end, back-end, infra, banco de dados e ferramentas |
| [BUSINESS.md](./BUSINESS.md)           | Visão do produto, experts e conectores de dados                   |
| [DESIGN.md](./DESIGN.md)               | Diretrizes visuais, tema e paleta de cores                        |
| [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) | Base de componentes (shadcn/ui) e regras de uso                   |
| [DEVELOPMENT.md](./DEVELOPMENT.md)     | Princípios de código, camadas, módulos, testes, o11y, a11y        |
| [QA.md](./QA.md)                       | Comandos de lint, tipagem, testes e build                         |
| [RULES.md](./RULES.md)                 | Fluxo de trabalho: plano, execução e relatório final              |
| [SKILLS.md](./SKILLS.md)               | Skills instaladas no projeto e comandos de instalação             |
