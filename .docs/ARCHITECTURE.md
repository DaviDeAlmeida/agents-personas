# Arquitetura

## Monorepo

Monorepo com **Turborepo** e **npm workspaces** (Node `>=24`, npm `11`).

| Pasta                        | Conteúdo                                                       |
| ---------------------------- | -------------------------------------------------------------- |
| `apps/api`                   | API (NestJS)                                                   |
| `apps/app`                   | Aplicação web (React + Vite)                                   |
| `packages/ui`                | Componentes compartilhados e tema do shadcn/ui (`@repo/ui`)    |
| `packages/eslint-config`     | Configuração compartilhada do ESLint (`base`, `nest`, `react`) |
| `packages/typescript-config` | Configuração compartilhada do TypeScript                       |
| `supabase/`                  | Configuração do Supabase local (`config.jsonc`)                |
| `docker-compose.yml`         | Infra local de observabilidade (stack LGTM)                    |

Antes de alterar `turbo.json` ou comandos do Turborepo, leia a documentação da versão instalada em `node_modules/turbo/docs/`.

## Ferramentas de qualidade de código

- **TypeScript 7**: tipagem e build em todo o monorepo.
- **ESLint + typescript-eslint**: lint do código, com regras que usam informação de tipos.
- **Prettier**: formatação do código.
- **Lefthook**: executa scripts nos hooks do git (`pre-commit` roda o lint-staged e `commit-msg` roda o commitlint).
- **lint-staged**: formata e verifica os arquivos adicionados com `git add`.
- **commitlint**: valida a mensagem de commit no padrão Conventional Commits (`@commitlint/config-conventional`, configurado em `.commitlintrc.json`).

O TypeScript 7 não expõe a API JavaScript do compilador. Por isso:

- O typescript-eslint usa o **TypeScript 6** instalado só em `packages/eslint-config`. O `overrides` do `package.json` da raiz mantém o `ts-api-utils` nesse mesmo TypeScript 6.
- A API não usa o `@nestjs/cli`: o build é feito com o `tsc` 7, que emite os metadados de decorators de que o NestJS precisa.

## Front-end (`apps/app`)

- **React 19 + Vite**: criação de UIs (SPA, porta 5173).
- **TypeScript**: tipagem.
- **Tailwind CSS 4**: estilização, via `@tailwindcss/vite`.
- **shadcn/ui**: base do design system (ver [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)). Tema e utilitários ficam em `@repo/ui` (`@repo/ui/globals.css`, `@repo/ui/lib/utils`).
- **date-fns**: manipulação de datas.
- **TanStack Router**: roteamento com rotas por arquivo em `apps/app/src/routes/`. O plugin do Vite (`@tanstack/router-plugin`) gera `src/routeTree.gen.ts`, que é versionado e fica fora do ESLint e do Prettier. Páginas públicas ficam em `/auth/*` e privadas em `/app/*`; `/` redireciona para `/app`.
- **TanStack Query**: queries e mutations (estado de servidor).
- **React Hook Form + Zod** (`@hookform/resolvers`): formulários e validação no cliente (ver [DEVELOPMENT.md](./DEVELOPMENT.md#formulários-e-validação)).
- **TanStack Table**: tabelas.
- **TanStack Charts**: gráficos.
- **Vitest + Testing Library**: testes unitários e de integração.
- **Playwright**: testes end-to-end (Chromium).

Bibliotecas de feature (date-fns, TanStack Table e TanStack Charts) são instaladas pela primeira spec que as usar.

## Back-end (`apps/api`)

- **NestJS**: criação da API (aplicação separada do front-end, ESM, porta 3000). Todos os endpoints ficam sob o prefixo `/api/v1` (ver [DEVELOPMENT.md](./DEVELOPMENT.md#versionamento-da-api)). O prefixo e o CORS são configurados em `configureApp` (`src/modules/shared/interface/http/configure-app.ts`), usado pelo `main.ts` e pelos testes. O CORS aceita só a origem de `APP_URL` (padrão `http://localhost:5173`).
- **TypeScript**: tipagem e build (`tsc`).
- **Drizzle**: ORM e migrations (`apps/api/drizzle/`, aplicadas com `npm run db:migrate`).
- **bcrypt**: hash de senha, custo 12 (`BcryptPasswordHasher` no módulo `auth`).
- **Zod**: validação do body das requisições com o `ZodValidationPipe`, que responde 400 no formato padrão (ver [DEVELOPMENT.md](./DEVELOPMENT.md#formulários-e-validação)).
- **Supabase**: banco de dados e storage.
- **Autenticação própria**: contas e sessões ficam na própria API (módulo `auth`, Drizzle e bcrypt), com token de sessão Bearer. Decisão e regras de segurança em [ADR 0001](../.adrs/0001-own-authentication.md).
- **Vitest**: testes unitários e de integração. Usa o SWC (`unplugin-swc`) para gerar os metadados de decorators nos testes.
- **Supertest**: testes das rotas HTTP da API.
- **OpenTelemetry + pino**: traces, métricas e logs estruturados enviados por OTLP (ver [DEVELOPMENT.md](./DEVELOPMENT.md)).
- **E-mail transacional**: contrato `EmailService` (`src/modules/shared/domain/email-service.ts`), exportado pelo `EmailModule` (ver [E-mail](#e-mail)).

## E-mail

Os módulos enviam e-mail só pelo contrato `EmailService`; o provedor ativo é um detalhe da infraestrutura (`src/modules/shared/infrastructure/email/`).

| Ambiente                                    | Provedor                     | SDK        | Destino                                                  |
| ------------------------------------------- | ---------------------------- | ---------- | -------------------------------------------------------- |
| `NODE_ENV=production`                       | **Resend**                   | `resend`   | Destinatário real                                        |
| Qualquer outro valor (dev, test, sem valor) | **Mailtrap** em modo sandbox | `mailtrap` | Sandbox do Mailtrap; nenhum e-mail chega a pessoas reais |

A API valida as variáveis do provedor ativo ao iniciar e não sobe se faltar alguma; o erro cita o nome da variável.

| Variável              | Obrigatória quando        | Conteúdo                                                         |
| --------------------- | ------------------------- | ---------------------------------------------------------------- |
| `EMAIL_FROM`          | Sempre                    | Remetente, ex.: `Agents Personas <no-reply@agents-personas.dev>` |
| `MAILTRAP_API_TOKEN`  | `NODE_ENV` ≠ `production` | Token da API do Mailtrap (não versionado)                        |
| `MAILTRAP_SANDBOX_ID` | `NODE_ENV` ≠ `production` | Id numérico do sandbox do Mailtrap                               |
| `RESEND_API_KEY`      | `NODE_ENV` = `production` | Chave do Resend (não versionada)                                 |

Os testes automatizados não usam credenciais: o `vitest.config.ts` da API define valores fictícios e os testes que enviam e-mail usam o `InMemoryEmailService` (ver [DEVELOPMENT.md](./DEVELOPMENT.md#e-mail)). A configuração de domínio no Resend é tarefa de infra.

## Infra

- **Vercel**: hospedagem do front-end e da API.
- **Supabase Postgres**: banco de dados.
- **Supabase Storage**: arquivos.
- **Grafana (stack LGTM)**: observabilidade: logs (Loki), métricas (Mimir), traces (Tempo) (ver [DEVELOPMENT.md](./DEVELOPMENT.md)).

### Infra local

| Serviço              | Origem                                     | Endereço                                                  |
| -------------------- | ------------------------------------------ | --------------------------------------------------------- |
| Grafana (LGTM)       | `docker-compose.yml` (`grafana/otel-lgtm`) | http://localhost:3001                                     |
| OTLP (gRPC / HTTP)   | `docker-compose.yml`                       | `localhost:4317` / `localhost:4318`                       |
| Postgres do Supabase | Supabase CLI (devDependency `supabase`)    | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| Supabase Studio      | Supabase CLI                               | http://localhost:54323                                    |

- `npm run infra:up`: `docker compose up -d` e depois `supabase start`.
- `npm run infra:down`: `supabase stop` e depois `docker compose down`.

## Banco de dados

- **PostgreSQL** (gerenciado pelo Supabase), acessado pelo back-end via Drizzle.
- O schema do Drizzle fica em `apps/api/src/modules/shared/infrastructure/database/schema.ts`. Gere uma migration com `npm run db:generate -w api` e aplique com `npm run db:migrate`.

## Estratégia de testes

- **API, com banco: PGlite.** Os testes de integração da API (Vitest + Supertest) rodam sobre o **PGlite** (`@electric-sql/pglite`, Postgres em WASM, em memória), com todas as migrations de `apps/api/drizzle/` aplicadas pelo migrator do Drizzle. O `DatabaseModule` (`shared/infrastructure/database`) fornece a instância do Drizzle pelo token `DATABASE`, e os testes trocam esse provider pelo PGlite. Assim nenhum teste depende do Postgres do Supabase nem do Docker.
- **APP, E2E: API simulada com `page.route`.** Os testes do Playwright não sobem a API: cada teste intercepta as chamadas a `VITE_API_URL` com `page.route` e responde com o contrato da API. O `test:e2e` sobe só o APP.
