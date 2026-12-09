# Plano: 000-foundation

Spec: ./.specs/000-foundation.md

## Resumo do conceito

Projeto base pronto para features. A API (`apps/api`, NestJS 12) e o APP (`apps/app`, React 19 + Vite 8) respondem com hello world. As verificações de `.docs/QA.md` passam. `infra:up` e `infra:down` sobem e derrubam o Supabase local (CLI) e a stack LGTM (`grafana/otel-lgtm` no compose). `db:migrate` roda o Drizzle com schema vazio.

- Saem do repositório `apps/web`, `apps/docs`, os componentes de exemplo de `packages/ui` e o preset de Next.js do ESLint.
- A API manda traces, métricas e logs (pino) por OTLP. O front-end fica sem telemetria.
- Ficam fora: features, tabelas, chamada APP→API, CORS, Auth, Storage, deploy, CI e as bibliotecas sem uso (TanStack Table, TanStack Charts, date-fns, bcrypt e supabase-js).
- RN01–RN14 e CA01–CA11 da spec valem como estão, com a RN05 e a RN06 já atualizadas na spec.

## Decisões arquiteturais

| #   | Decisão                                                                                                                                                                                                                                                             | Motivo                                                                                                                                                                                                                            | Alternativas descartadas                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| D1  | Front-end em React + Vite (`apps/app`), Next.js removido                                                                                                                                                                                                            | Decisão do usuário no refine-spec; a API já é separada em NestJS                                                                                                                                                                  | Next.js 16 em `apps/web`                             |
| D2  | Remover `apps/web` e `apps/docs`; manter `packages/ui` sem exemplos                                                                                                                                                                                                 | Scaffold do create-turbo sem uso; `@repo/ui` recebe os componentes do shadcn                                                                                                                                                      | Manter tudo; remover `packages/ui`                   |
| D3  | ESLint + Prettier mantidos; `eslint-config` reescrito com presets `base`, `nest` e `react`                                                                                                                                                                          | `ARCHITECTURE.md` define a ferramenta                                                                                                                                                                                             | Biome, oxlint                                        |
| D4  | Scripts com os nomes do `QA.md`, mais `code:fix`                                                                                                                                                                                                                    | Nomes já usados pelo Turborepo; sem aliases duplicados                                                                                                                                                                            | Renomear para `types:check`                          |
| D5  | typescript-eslint com `typescript@6.0.3` isolado em `packages/eslint-config`                                                                                                                                                                                        | TS 7.0.2 não expõe a API JS (`createProgram` é `undefined`), e o typescript-eslint exige TS abaixo de 6.1. Teste com npm workspaces confirmou que o npm aninha o typescript-eslint e o TS 6 no pacote, e o parser enxerga o 6.0.3 | Parser Babel sem regras de TS; TS 6 no monorepo todo |
| D6  | API sem `@nestjs/cli`: build e `check-types` com `tsc` 7; dev com `tsc --watch` + `node --watch`; SWC (`unplugin-swc`) só no Vitest                                                                                                                                 | O Nest CLI usa a API JS do TS. O `tsc` 7 emite `design:paramtypes` (testado). O transform do Vitest não gera metadados de decorators                                                                                              | SWC no build e no dev                                |
| D7  | Supabase CLI como devDependency `supabase` na raiz                                                                                                                                                                                                                  | O CLI não está instalado na máquina; evita instalação global                                                                                                                                                                      | Instalação global ou Scoop                           |
| D8  | `docker-compose.yml` só com `grafana/otel-lgtm`; Grafana em `3001:3000`; OTLP em 4317/4318                                                                                                                                                                          | Um container cobre Loki, Grafana, Tempo e Mimir mais o coletor; a 3000 é da API                                                                                                                                                   | Serviços LGTM separados                              |
| D9  | Migrations Drizzle em `apps/api/drizzle/`, aplicadas por `drizzle-kit migrate` no Postgres local (54322)                                                                                                                                                            | `ARCHITECTURE.md` define o Drizzle para migrations                                                                                                                                                                                | `supabase/migrations`                                |
| D10 | Variáveis de ambiente lidas com `node --env-file-if-exists=.env` e `process.loadEnvFile` no `drizzle.config.ts`, com os padrões da spec como fallback                                                                                                               | Node 24 já tem isso nativo; nenhuma biblioteca a mais                                                                                                                                                                             | `@nestjs/config`, `dotenv`                           |
| D11 | OTel carregado antes da aplicação, por `--import`/`--require` de `instrumentation` no `node` (conforme o formato de módulo escolhido na tarefa 3). Logs via `nestjs-pino` + `@opentelemetry/instrumentation-pino`, que injeta o `trace_id` e envia ao OTel Logs SDK | Auto-instrumentação HTTP exige carregar antes do `express`                                                                                                                                                                        | Logger do Nest com exporter manual                   |
| D12 | Formato de módulo da API (ESM ou CommonJS) segue a recomendação atual da doc do NestJS 12, consultada na tarefa 3                                                                                                                                                   | Evita escolher contra a doc da versão instalada                                                                                                                                                                                   | Fixar agora sem consultar                            |
| D13 | Playwright só no Chromium, com `webServer` subindo o Vite na porta 5173                                                                                                                                                                                             | CA02 pede um E2E simples; menos tempo e download                                                                                                                                                                                  | Três navegadores                                     |
| D14 | shadcn com o componente compartilhado em `packages/ui` e os tokens da paleta (`DESIGN.md`) no CSS global do APP, tema claro                                                                                                                                         | `DESIGN_SYSTEM.md`: shadcn é a base e `@repo/ui` guarda o que é compartilhado                                                                                                                                                     | Tokens só no APP                                     |

### Decisões tomadas durante a implementação

| #   | Decisão                                                                                                            | Motivo                                                                                                                                                                                               |
| --- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D15 | API em ESM (`"type": "module"`, `module: nodenext`)                                                                | Resolve a D12: é o padrão do NestJS 12 segundo a doc atual                                                                                                                                           |
| D16 | `overrides` na raiz: `ts-api-utils` usa `typescript@6.0.3`                                                         | O `ts-api-utils` aceitava o TS 7 pelo peer (`>=4.8.4`), ficava na raiz e quebrava o typescript-eslint. Sem o override, o lint falha com `Cannot read properties of undefined (reading 'Intrinsic')`  |
| D17 | `eslint-plugin-only-warn` removido                                                                                 | Transformava todo erro em aviso; o `lint` precisa falhar de verdade                                                                                                                                  |
| D18 | Dev da API por `scripts/dev.mjs` (Node puro), sem `concurrently`                                                   | Roda `tsc --watch` e `node --watch` juntos sem biblioteca nova (D6)                                                                                                                                  |
| D19 | Supabase em `supabase/config.jsonc`                                                                                | O Supabase CLI 3.5 gera `config.jsonc`, não `config.toml`. A "stack experimental" que o CLI oferece não foi adotada                                                                                  |
| D20 | `drizzle/meta/_journal.json` vazio gerado por `drizzle-kit generate`                                               | O `drizzle-kit migrate` falha sem o journal. Risco previsto no plano                                                                                                                                 |
| D21 | Variável `LOG_LEVEL` (padrão `info`; `silent` nos testes)                                                          | Os logs por requisição do pino poluíam a saída do Vitest                                                                                                                                             |
| D22 | OTel em ESM com `--experimental-loader=@opentelemetry/instrumentation/hook.mjs --import ./dist/instrumentation.js` | Caminho documentado pelo OpenTelemetry para ESM. O Node avisa que o flag é experimental; a doc indica migrar para `module.register()` quando o OTel recomendar                                       |
| D23 | `<meta name="theme-color">` e `color-scheme: light`                                                                | Achados da revisão `web-design-guidelines`                                                                                                                                                           |
| D24 | Tokens do shadcn em `@repo/ui/globals.css` (estilo `base-nova`), configurados à mão conforme a doc de monorepo     | O `shadcn init` 4.24.1 foi rodado e revertido por decisão do usuário: ele trocou a paleta pastel por tons neutros, criou dark mode, reescreveu os aliases para o APP e instalou dependências sem uso |
| D25 | Fonte Geist (`@fontsource-variable/geist` 5.3.1) em `@repo/ui`, via token `--font-sans`                            | Decisão do usuário após o `init`; auto-hospedada, registrada no DESIGN.md                                                                                                                            |

## Módulos e camadas afetados

- `apps/api` (novo):
  - `src/main.ts`, `src/app.module.ts` e `src/instrumentation.ts`.
  - `src/modules/shared/interface/hello.controller.ts`. O hello world não tem domínio, então as camadas `domain`, `application` e `infrastructure` não são criadas vazias.
  - `drizzle.config.ts`, `drizzle/` e `src/modules/shared/infrastructure/database/schema.ts` (vazio).
- `apps/app` (novo): `index.html`, `src/main.tsx`, `src/app.tsx`, `src/index.css`, `e2e/` e `playwright.config.ts`.
- `apps/web` e `apps/docs`: removidos.
- `packages/ui`: exemplos removidos; recebe a configuração do shadcn (`components.json` e `src/lib/utils.ts`).
- `packages/eslint-config`: presets `base`, `nest` e `react`; sai o `next.js`.
- `packages/typescript-config`: `base.json`, `nest.json`, `vite-react.json` e `react-library.json`; sai o `nextjs.json`.
- Raiz: `package.json` (scripts e devDependencies), `turbo.json`, `.prettierrc.json`, `.prettierignore`, `lefthook.yml`, `.lintstagedrc.json`, `docker-compose.yml`, `supabase/config.jsonc` e `.gitignore`.
- Docs: `.docs/ARCHITECTURE.md`, `.docs/QA.md` e `.docs/AGENTS.md`.

## Bibliotecas a instalar

Versões atuais no npm em 2026-12-09. Fixe a versão exata ao instalar.

| Onde          | Biblioteca                                                                                                          | Versão                                   | Motivo                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------- |
| raiz          | lefthook                                                                                                            | 2.3.2                                    | Hooks de git                             |
| raiz          | lint-staged                                                                                                         | 17.7.0                                   | Lint e formatação nos arquivos staged    |
| raiz          | supabase                                                                                                            | 3.5.0                                    | Supabase CLI local (D7)                  |
| eslint-config | typescript-eslint                                                                                                   | 8.75.0                                   | Parser e regras de TS                    |
| eslint-config | typescript                                                                                                          | 6.0.3                                    | Só para o typescript-eslint (D5)         |
| eslint-config | eslint-plugin-react-refresh                                                                                         | 0.5.8                                    | Regras de HMR do Vite                    |
| eslint-config | eslint, @eslint/js, globals, eslint-config-prettier, eslint-plugin-react-hooks, eslint-plugin-turbo                 | atualizar para a última                  | Já existentes                            |
| api           | @nestjs/core, @nestjs/common, @nestjs/platform-express                                                              | 12.6.3                                   | Framework da API                         |
| api           | reflect-metadata                                                                                                    | 0.2.2                                    | Metadados de decorators                  |
| api           | rxjs                                                                                                                | 7.8.2                                    | Dependência do NestJS                    |
| api           | drizzle-orm                                                                                                         | 0.45.4                                   | ORM                                      |
| api           | drizzle-kit                                                                                                         | 0.31.11                                  | Migrations                               |
| api           | postgres                                                                                                            | 4.3.0                                    | Driver Postgres do Drizzle               |
| api           | @opentelemetry/sdk-node                                                                                             | 0.302.0                                  | SDK OTel                                 |
| api           | @opentelemetry/auto-instrumentations-node                                                                           | 0.84.1                                   | Auto-instrumentação HTTP, Express e pino |
| api           | @opentelemetry/exporter-trace-otlp-http, exporter-metrics-otlp-http, exporter-logs-otlp-http, sdk-logs, sdk-metrics | 0.302.0 (ou a versão casada do sdk-node) | Exportação OTLP                          |
| api           | pino                                                                                                                | 10.4.0                                   | Logs estruturados                        |
| api           | pino-http                                                                                                           | 11.0.0                                   | Log por requisição                       |
| api           | nestjs-pino                                                                                                         | 5.3.2                                    | Integração pino no Nest                  |
| api (dev)     | @nestjs/testing                                                                                                     | 12.6.3                                   | Módulo de teste                          |
| api (dev)     | vitest                                                                                                              | 5.1.2                                    | Testes                                   |
| api (dev)     | unplugin-swc                                                                                                        | 2.0.0                                    | Metadados de decorators no Vitest (D6)   |
| api (dev)     | @swc/core                                                                                                           | 1.16.30                                  | Usado pelo unplugin-swc                  |
| api (dev)     | supertest                                                                                                           | 7.3.2                                    | Testes HTTP                              |
| api (dev)     | @types/supertest                                                                                                    | 7.2.1                                    | Tipos do supertest                       |
| app           | react, react-dom                                                                                                    | 19.3.1                                   | UI                                       |
| app           | @tanstack/react-query                                                                                               | 5.108.7                                  | Provider de estado de servidor           |
| app (dev)     | vite                                                                                                                | 8.4.2                                    | Bundler                                  |
| app (dev)     | @vitejs/plugin-react                                                                                                | 6.3.1                                    | Plugin React                             |
| app (dev)     | tailwindcss, @tailwindcss/vite                                                                                      | 4.3.5                                    | Estilos                                  |
| app (dev)     | vitest                                                                                                              | 5.1.2                                    | Testes                                   |
| app (dev)     | @testing-library/react                                                                                              | 16.3.3                                   | Testes de componente                     |
| app (dev)     | @testing-library/jest-dom                                                                                           | 8.0.0                                    | Matchers de DOM                          |
| app (dev)     | jsdom                                                                                                               | 31.0.1                                   | Ambiente DOM                             |
| app (dev)     | @playwright/test                                                                                                    | 1.65.2                                   | E2E                                      |
| ui            | shadcn (CLI via `npx`), mais o que o `init` adicionar (ex.: clsx, tailwind-merge)                                   | 4.24.1                                   | Base do design system                    |

Saem: `next`, `@next/eslint-plugin-next`, `@babel/core`, `@babel/eslint-parser` e `@babel/preset-typescript`. `eslint-plugin-only-warn` também sai, para que o lint falhe de verdade em erro.

## Tarefas

- [x] 1. **Limpeza do scaffold.**
  - Remover `apps/web`, `apps/docs`, os exemplos de `packages/ui`, o preset `next.js`, o `nextjs.json` e as dependências de Next/Babel.
  - Verificação: `npm install` sem erro e nenhum `next` em `package-lock.json`.
- [x] 2. **Configs compartilhadas.**
  - `typescript-config` com `base`, `nest` e `vite-react`.
  - `eslint-config` com typescript-eslint + TS 6 (presets `base`, `nest` e `react`).
  - `.prettierrc.json` e `.prettierignore` na raiz; scripts `format` e `code:fix`.
  - Verificação: confirmar que o parser resolve o TS 6.0.3 e que `npm run format` roda sem erro.
- [x] 3. **API hello world (TDD).**
  - Consultar a doc do NestJS 12 para o formato de módulo (D12).
  - Escrever primeiro o teste Vitest + Supertest de `GET /` → 200 `{ "message": "Hello World" }`, e vê-lo falhar.
  - Implementar `HelloController` em `modules/shared/interface`, `AppModule` e `main.ts` (`PORT`, padrão 3000).
  - Criar os scripts `build` (`tsc`), `dev` (`tsc --watch` + `node --watch`), `start`, `lint`, `check-types` e `test`, e o `.env.example`.
  - Verificação: CA01; `lint`, `check-types` e `build` da API passam; `GET /x` devolve 404 JSON.
- [x] 4. **APP hello world (TDD).**
  - Escrever primeiro o teste Vitest + Testing Library: `getByRole('heading', { level: 1, name: 'Hello World' })`.
  - Criar o Vite + React com `<main><h1>`, `lang="pt-BR"` e o provider do TanStack Query.
  - Configurar Tailwind v4 com as variáveis da paleta e o `shadcn init` (tokens no CSS, utilitários em `@repo/ui`). Tema claro.
  - Criar os scripts `dev` (5173), `build`, `lint`, `check-types` e `test`, e o `.env.example`.
  - Verificação: teste unitário do CA02 e build do APP.
- [x] 5. **E2E.**
  - Criar o `playwright.config.ts` (Chromium, `webServer` na 5173) e o `e2e/home.spec.ts`, que abre `/` e encontra o h1.
  - Verificar sem rolagem horizontal em 360, 768 e 1280 px.
  - Criar o script `test:e2e` e a task no `turbo.json`.
  - Verificação: CA02 E2E verde.
- [x] 6. **Turborepo e QA da raiz.**
  - Tasks `build` (outputs `dist/**`), `lint`, `check-types`, `test` e `test:e2e` (sem cache), e `dev`.
  - Scripts da raiz.
  - Verificação: CA03 e CA04.
- [x] 7. **Infra local.**
  - Criar o `docker-compose.yml` (otel-lgtm, portas 3001, 4317 e 4318), rodar `supabase init` na raiz e criar os scripts `infra:up` e `infra:down`.
  - Verificação: CA05 e CA06 (`docker compose ps` e `supabase status`), e FA01 com o Docker parado, se viável testar.
- [x] 8. **Banco.**
  - Criar `drizzle.config.ts` (D10), o `schema.ts` vazio e o script `db:migrate` (raiz → api).
  - Verificação: CA07. A tabela `drizzle.__drizzle_migrations` existe, consultada via `psql`/`docker exec`. Rodar de novo sai com 0. FA02 com o Supabase parado.
- [x] 9. **Observabilidade da API.**
  - Criar `instrumentation.ts` (traces, métricas e logs OTLP, `service.name=api`) e `nestjs-pino` com `trace_id`.
  - Verificação: CA08. Após um `GET /`, consultar a API do Grafana (`/api/datasources/proxy` do Tempo e do Loki, ou `/api/ds/query`) e achar o trace e o log com o mesmo `trace_id`. FA03: com o LGTM parado, `GET /` continua 200.
- [x] 10. **Hooks de git.**
  - Criar o `lefthook.yml` (pre-commit → lint-staged), o `.lintstagedrc.json` e o script `prepare` (`lefthook install`).
  - Verificação: CA10, com um commit de teste de um arquivo mal formatado, desfeito em seguida (sem deixar commit no histórico).
- [x] 11. **Documentação.**
  - Atualizar `ARCHITECTURE.md` (Vite, pastas, TS 6 isolado no lint, Supabase CLI, compose), `QA.md` (`code:fix`, sem a nota de scripts faltantes; como subir a infra) e `AGENTS.md` (remover a linha `next-best-practices`).
  - Verificação: CA11 (`grep -ri next .docs` sem referência ao framework).
- [x] 12. **QA final.**
  - Rodar todos os comandos do `QA.md`, conferir CA01–CA11 e CA09 (`apps/` com só `api` e `app`; sem dependência sem uso) e marcar este plano.

## Critérios de aceite

- [x] CA01: `GET /` na API → 200 `{ "message": "Hello World" }` em JSON (Vitest + Supertest).
- [x] CA02: `/` no APP mostra o h1 "Hello World" (Vitest + Testing Library e Playwright no Chromium).
- [x] CA03: `format`, `lint`, `check-types`, `test`, `test:e2e` e `build` saem com código 0 na raiz.
- [x] CA04: `code:fix` corrige formatação e lint corrigível, e depois o `lint` passa.
- [x] CA05: `infra:up` deixa o LGTM e o Supabase ativos.
- [x] CA06: `infra:down` não deixa nenhum container do LGTM ou do Supabase rodando.
- [x] CA07: `db:migrate` sai com 0 e a tabela de controle do Drizzle existe.
- [x] CA08: o trace e o log de um `GET /` aparecem no Tempo e no Loki com o mesmo `trace_id`.
- [x] CA09: `apps/` contém só `api` e `app`; nenhum `next`, `@next/eslint-plugin-next` ou dependência sem uso.
- [x] CA10: commit com arquivo mal formatado → o lint-staged formata antes do commit.
- [x] CA11: `ARCHITECTURE.md`, `QA.md` e `AGENTS.md` descrevem a nova stack, sem Next.js.

## Estratégia de testes

- **Unitário (APP):** Vitest + Testing Library + jsdom, para o h1 da página.
- **Integração HTTP (API):** Vitest + Supertest sobre o `AppModule` real (`Test.createTestingModule`), com SWC para os metadados. Cobre `GET /` (200) e uma rota inexistente (404).
- **E2E:** Playwright no Chromium contra o Vite dev server. Cobre o h1 e a ausência de rolagem horizontal em 360, 768 e 1280 px.
- **Infra, banco e o11y (CA05–CA08, CA10):** verificação por comando, sem teste automatizado. Depende de Docker e de containers, que não cabem no `npm run test`. Os passos ficam no relatório final como QA manual.

## Riscos

| Risco                                                                                                                | Mitigação                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Ferramentas que dependem da API JS do TS (ex.: drizzle-kit ao ler `drizzle.config.ts`, shadcn CLI) falharem com TS 7 | O drizzle-kit usa esbuild e o shadcn usa ts-morph com TS próprio. Se falhar, `drizzle.config` vira `.js`/`.mjs`; registrar a decisão aqui |
| NestJS 12 com mudanças de API em relação ao 11                                                                       | Consultar a doc atual (Context7) antes de cada uso                                                                                        |
| `drizzle-kit migrate` falhar sem nenhuma migration gerada                                                            | Testar com a pasta vazia; se exigir, criar o `_journal.json` vazio via `drizzle-kit generate` sem schema                                  |
| `supabase start` lento (download das imagens na primeira vez) ou conflito de portas                                  | Primeira execução fora do timeout padrão; registrar as portas no relatório                                                                |
| `instrumentation-pino` não enviar logs ao OTel Logs SDK na combinação de versões                                     | Consultar a doc e, se preciso, usar o transport `pino-opentelemetry-transport`; registrar a decisão                                       |
| lint-staged/lefthook no Windows (Git Bash)                                                                           | Testar o hook real no CA10                                                                                                                |
| Typed lint lento ou com falso positivo em configs JS                                                                 | Aplicar `projectService` só aos `.ts`/`.tsx` e desabilitar o type-check em `*.config.js`                                                  |
