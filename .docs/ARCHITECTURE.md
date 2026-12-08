# Arquitetura

## Monorepo

Monorepo com **Turborepo** e **npm workspaces** (Node `>=24`, npm `11`).

| Pasta | Conteúdo |
| --- | --- |
| `apps/web` | Aplicação web (Next.js) |
| `apps/docs` | Aplicação Next.js de documentação |
| `packages/ui` | Componentes compartilhados (`@repo/ui`) |
| `packages/eslint-config` | Configuração compartilhada do ESLint |
| `packages/typescript-config` | Configuração compartilhada do TypeScript |

Antes de alterar `turbo.json` ou comandos do Turborepo, leia a documentação da versão instalada em `node_modules/turbo/docs/`.

## Ferramentas de qualidade de código

- **TypeScript 7**: tipagem em todo o monorepo.
- **ESLint**: lint do código.
- **Prettier**: formatação do código.
- **Lefthook**: executa scripts nos hooks do git.
- **lint-staged**: formata e verifica os arquivos adicionados com `git add`.

## Front-end

- **Next.js 16 + React 19**: criação de UIs.
- **TypeScript**: tipagem.
- **Tailwind CSS**: estilização.
- **shadcn/ui**: base do design system (ver [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)).
- **date-fns**: manipulação de datas.
- **TanStack Query**: queries e mutations (estado de servidor).
- **TanStack Table**: tabelas.
- **TanStack Charts**: gráficos.
- **Vitest**: testes unitários e de integração.
- **Playwright**: testes end-to-end.

## Back-end

- **NestJS**: criação da API (aplicação separada do front-end).
- **TypeScript**: tipagem.
- **Drizzle**: ORM e migrations.
- **bcrypt**: hash de senha.
- **Supabase**: autenticação, banco de dados e storage.
- **Vitest**: testes unitários e de integração.
- **Supertest**: testes das rotas HTTP da API.

## Infra

- **Vercel**: hospedagem do front-end e da API.
- **Supabase Postgres**: banco de dados.
- **Supabase Auth**: autenticação.
- **Supabase Storage**: arquivos.
- **Grafana (stack LGTM)**: observabilidade: logs, métricas e traces (ver [DEVELOPMENT.md](./DEVELOPMENT.md)).

## Banco de dados

- **PostgreSQL** (gerenciado pelo Supabase), acessado pelo back-end via Drizzle.
