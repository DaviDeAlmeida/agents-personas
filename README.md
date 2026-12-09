# agents-personas

Plataforma para criar e gerenciar **experts**: agentes de IA customizados, cada um especialista em uma área ou cargo de uma empresa. Detalhes do produto em [`.docs/BUSINESS.md`](./.docs/BUSINESS.md).

## Estrutura

Monorepo [Turborepo](https://turborepo.com/) com npm workspaces.

| Caminho                      | Conteúdo                                                                     |
| ---------------------------- | ---------------------------------------------------------------------------- |
| `apps/api`                   | API em NestJS (ESM), com Drizzle, pino e OpenTelemetry. Porta 3000.          |
| `apps/app`                   | Front-end em React, Vite, Tailwind e TanStack Query. Porta 5173.             |
| `packages/ui`                | Tokens de design (paleta pastel, fonte Geist), helper `cn` e base do shadcn. |
| `packages/eslint-config`     | Presets de ESLint (base, Nest e React).                                      |
| `packages/typescript-config` | `tsconfig` compartilhados.                                                   |

## Pré-requisitos

- Node 24 ou superior e npm 11.
- Docker, para a infra local (banco e observabilidade).

## Primeiros passos

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/app/.env.example apps/app/.env
npm run infra:up      # Grafana LGTM (Docker) e Supabase local
npm run db:migrate
npm run dev           # API e APP em modo dev
```

| Serviço         | Endereço               |
| --------------- | ---------------------- |
| APP             | http://localhost:5173  |
| API             | http://localhost:3000  |
| Grafana (LGTM)  | http://localhost:3001  |
| Supabase Studio | http://localhost:54323 |

A API funciona sem a infra no ar: os dados de telemetria são descartados. Para derrubar a infra, use `npm run infra:down`.

## Scripts

| Comando               | O que faz                                              |
| --------------------- | ------------------------------------------------------ |
| `npm run dev`         | Sobe API e APP em modo dev.                            |
| `npm run build`       | Gera o build de todos os workspaces.                   |
| `npm run lint`        | Roda o ESLint.                                         |
| `npm run format`      | Formata tudo com Prettier.                             |
| `npm run code:fix`    | Formata e aplica as correções automáticas do ESLint.   |
| `npm run check-types` | Checa a tipagem.                                       |
| `npm run test`        | Testes unitários e de integração (Vitest e Supertest). |
| `npm run test:e2e`    | Testes end-to-end (Playwright).                        |
| `npm run infra:up`    | Sobe o Grafana LGTM e o Supabase local.                |
| `npm run infra:down`  | Derruba a infra local.                                 |
| `npm run db:migrate`  | Aplica as migrations do Drizzle.                       |

Antes do primeiro `test:e2e`, instale o navegador com `npx playwright install chromium`. Os hooks de git (Lefthook) formatam e fazem lint dos arquivos staged no pre-commit e validam a mensagem de commit com o commitlint, no padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/). Veja [Mensagens de commit](./.docs/DEVELOPMENT.md#mensagens-de-commit).

## Documentação

A documentação para pessoas e agentes de código fica em [`.docs/`](./.docs/). Comece por [`.docs/AGENTS.md`](./.docs/AGENTS.md). As specs ficam em [`.specs/`](./.specs/), os planos em [`.plans/`](./.plans/) e as ADRs em [`.adrs/`](./.adrs/).
