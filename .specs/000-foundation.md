# Fundação do monorepo (API e APP)

| Campo         | Valor                                                        |
| ------------- | ------------------------------------------------------------ |
| Status        | Implementada                                                 |
| Criada em     | 2026-12-08                                                   |
| Atualizada em | 2026-12-09                                                   |
| Módulos       | Não se aplica: spec de infraestrutura, sem módulo de domínio |

## Contexto

O monorepo ainda tem o scaffold do `create-turbo` (`apps/web` e `apps/docs` em Next.js, e componentes de exemplo em `packages/ui`). Antes de construir features reais (experts, conectores e pedidos), precisamos da base dos dois projetos: a API em NestJS e o cliente em React + Vite. Também precisamos das bibliotecas compartilhadas, das ferramentas de qualidade e da infra local de desenvolvimento.

## Objetivo

Deixar o projeto base pronto para iniciar o desenvolvimento de features. Saberemos que funcionou quando:

- `apps/api` e `apps/app` sobem e respondem com um hello world.
- Todas as verificações de `.docs/QA.md` passam a partir da raiz.
- `infra:up` sobe o Supabase local e a stack LGTM.
- `db:migrate` roda sem erro.

## Escopo

### Dentro

- Criar `apps/api` em NestJS.
- Criar `apps/app` em React + Vite.
- Remover `apps/web` e `apps/docs`.
- Remover os componentes de exemplo de `packages/ui` (`button.tsx`, `card.tsx`, `code.tsx`) e manter o pacote `@repo/ui` pronto para receber componentes do shadcn/ui.
- Reescrever `packages/eslint-config` com os presets `base`, `nest` e `react`, e remover o preset `next-js` e as dependências que só ele usa.
- Ajustar `packages/typescript-config`: trocar `nextjs.json` por configs para NestJS e para React + Vite.
- Instalar e configurar só as bibliotecas que a fundação usa (lista em RN05).
- Configurar Prettier, ESLint, Lefthook e lint-staged.
- Configurar Vitest (API e APP), Supertest (API) e Playwright (E2E do APP).
- Instrumentar a API com OpenTelemetry e logs estruturados com pino.
- Criar `docker-compose.yml` com a stack LGTM.
- Criar `supabase/config.jsonc` na raiz com o Supabase CLI.
- Configurar Drizzle em `apps/api` com schema vazio.
- Criar os scripts `code:fix`, `test`, `test:e2e`, `infra:up`, `infra:down` e `db:migrate` e ajustar `turbo.json`.
- Criar `.env.example` em `apps/api` e em `apps/app`.
- Atualizar `.docs/ARCHITECTURE.md`, `.docs/QA.md` e `.docs/AGENTS.md` para refletir as decisões desta spec.

### Fora

- Qualquer feature de negócio (experts, conectores, pedidos).
- Tabelas de negócio e migrations com tabelas.
- Chamada do APP à API, CORS e uso real do TanStack Query além do provider.
- Telemetria no front-end.
- Supabase Auth e Supabase Storage.
- Deploy na Vercel e pipeline de CI.
- Bibliotecas sem uso na fundação: TanStack Table, TanStack Charts, date-fns, bcrypt e `@supabase/supabase-js`. Cada uma entra na spec que a usar.
- Componentes do shadcn/ui além do `init`.

## Atores e permissões

Não se aplica: a fundação não tem usuários nem autenticação. O único ator é a pessoa desenvolvedora, que roda os comandos localmente.

| Ator                  | Pode                           | Não pode      |
| --------------------- | ------------------------------ | ------------- |
| Pessoa desenvolvedora | Rodar todos os scripts da raiz | Não se aplica |

## Fluxos

### Fluxo principal

1. A pessoa desenvolvedora roda `npm install` na raiz.
2. Copia `apps/api/.env.example` para `apps/api/.env` e `apps/app/.env.example` para `apps/app/.env`.
3. Roda `npm run infra:up`: sobe o container LGTM e o Supabase local.
4. Roda `npm run db:migrate`: o Drizzle aplica as migrations (nenhuma nesta spec) e cria a tabela de controle.
5. Roda `npm run dev`: a API sobe na porta 3000 e o APP na porta 5173.
6. Acessa `GET http://localhost:3000/` e recebe `{ "message": "Hello World" }`.
7. Acessa `http://localhost:5173/` e vê o título "Hello World".
8. Abre o Grafana em `http://localhost:3001` e encontra o trace e o log da requisição do passo 6.
9. Roda `npm run infra:down` para derrubar a infra.

### Fluxos alternativos

- FA01: Docker parado ao rodar `infra:up` → o comando falha com o erro do Docker e sai com código diferente de 0.
- FA02: Supabase local parado ao rodar `db:migrate` → o comando falha com erro de conexão e sai com código diferente de 0.
- FA03: LGTM parado com a API rodando → a API continua respondendo `GET /` normalmente. A exportação de telemetria falha sem derrubar a API.

## Regras de negócio

- RN01: O front-end é React + Vite em `apps/app`. Next.js deixa de fazer parte do projeto.
- RN02: A API é NestJS em `apps/api`. O código segue `src/modules/<dominio>/{domain,application,infrastructure,interface}` e `src/modules/shared`, conforme `.docs/DEVELOPMENT.md`. O hello world fica em `src/modules/shared/interface`.
- RN03: Os nomes dos scripts seguem `.docs/QA.md`: `format`, `lint`, `check-types`, `test`, `test:e2e` e `build`. O script `code:fix` roda `prettier --write` e `eslint --fix` em todo o monorepo.
- RN04: A formatação é do Prettier e o lint é do ESLint. A configuração do ESLint fica em `packages/eslint-config`, com os presets `base`, `nest` e `react`.
- RN05: As bibliotecas instaladas nesta spec são:
  - APP: Vite, React 19, Tailwind CSS, shadcn/ui (`init`) e TanStack Query (só o provider).
  - API: NestJS, Drizzle ORM, drizzle-kit e driver Postgres.
  - Observabilidade: SDK do OpenTelemetry para Node e pino.
  - Testes: Vitest, Testing Library, Supertest e Playwright.
  - Monorepo: Lefthook, lint-staged e Supabase CLI (pacote npm `supabase`, devDependency da raiz).
  - Lint: typescript-eslint com `typescript@6.0.3` isolado em `packages/eslint-config`, porque o TypeScript 7 não expõe a API JavaScript do compilador e o typescript-eslint exige TypeScript abaixo de 6.1. O resto do monorepo usa TypeScript 7.
- RN06: A API não usa o `@nestjs/cli`, porque ele depende da API JavaScript do TypeScript. O build e o `check-types` usam o `tsc` 7, que emite `emitDecoratorMetadata` corretamente. O dev roda `tsc --watch` com `node --watch`. O SWC entra só no Vitest, via `unplugin-swc`, porque o transform padrão do Vitest não gera os metadados de decorators de que a injeção de dependência do NestJS precisa.
- RN07: Nenhuma dependência sem uso fica em nenhum `package.json` ao final.
- RN08: O `docker-compose.yml` fica na raiz e contém só o serviço `grafana/otel-lgtm`. O Supabase não entra no compose.
- RN09: O Supabase local roda pelo Supabase CLI, com `supabase/config.jsonc` na raiz. A pasta `supabase/` não guarda migrations.
- RN10: `infra:up` roda `docker compose up -d` e depois `supabase start`. `infra:down` roda `supabase stop` e depois `docker compose down`.
- RN11: As migrations ficam em `apps/api/drizzle/`, geradas pelo drizzle-kit. `db:migrate` roda `drizzle-kit migrate` contra o Postgres do Supabase local (porta 54322).
- RN12: O pre-commit do Lefthook roda o lint-staged, que aplica Prettier e `eslint --fix` nos arquivos staged.
- RN13: A API exporta traces, métricas e logs por OTLP para o container LGTM, com auto-instrumentação HTTP. Os logs são JSON estruturados (pino).
- RN14: O APP não chama a API nesta spec. O título "Hello World" é estático.

## Dados

Não se aplica: esta spec não cria entidades. O schema do Drizzle fica vazio. A única tabela criada é a de controle de migrations do próprio Drizzle.

| Entidade      | Campo | Tipo | Obrigatório | Regras |
| ------------- | ----- | ---- | ----------- | ------ |
| Não se aplica | -     | -    | -           | -      |

Variáveis de ambiente (nos `.env.example`):

| App | Variável                      | Valor padrão local                                        |
| --- | ----------------------------- | --------------------------------------------------------- |
| api | `PORT`                        | `3000`                                                    |
| api | `DATABASE_URL`                | `postgresql://postgres:postgres@127.0.0.1:54322/postgres` |
| api | `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318`                                   |
| api | `OTEL_SERVICE_NAME`           | `api`                                                     |
| api | `LOG_LEVEL`                   | `info` (`silent` nos testes)                              |
| app | `VITE_API_URL`                | `http://localhost:3000`                                   |

## Casos de borda e erros

| Situação                                | Comportamento esperado                                            | Mensagem ao usuário                        |
| --------------------------------------- | ----------------------------------------------------------------- | ------------------------------------------ |
| Docker parado ao rodar `infra:up`       | Comando sai com código diferente de 0                             | Erro do Docker no terminal                 |
| Supabase parado ao rodar `db:migrate`   | Comando sai com código diferente de 0                             | Erro de conexão do drizzle-kit no terminal |
| LGTM indisponível com a API rodando     | API segue respondendo; falha de exportação não derruba o processo | Nenhuma ao cliente HTTP                    |
| `db:migrate` sem migrations pendentes   | Comando sai com código 0 sem alterar o banco                      | Não se aplica                              |
| `.env` ausente na API                   | API sobe com os valores padrão da tabela de variáveis             | Não se aplica                              |
| Rota inexistente na API (ex.: `GET /x`) | Resposta 404 padrão do NestJS em JSON                             | `{ "statusCode": 404, ... }`               |

## Interface

Uma única tela, `/` em `apps/app`:

- Conteúdo: um `<h1>` com o texto "Hello World" dentro de um `<main>`.
- Estilo: Tailwind com as variáveis CSS da paleta de `.docs/DESIGN.md` já definidas no CSS global e mapeadas nos tokens do shadcn/ui. Somente tema claro.
- Estados carregando, vazio e erro: não se aplica, porque a página é estática e não busca dados.
- Acessibilidade: HTML semântico, `lang="pt-BR"` no documento e contraste mínimo WCAG AA.
- Responsividade: o título fica legível e sem rolagem horizontal em 360 px, 768 px e 1280 px de largura.

## API e integrações

| Método | Rota | Descrição          | Respostas                                                               |
| ------ | ---- | ------------------ | ----------------------------------------------------------------------- |
| GET    | `/`  | Hello world da API | 200 `{ "message": "Hello World" }` com `Content-Type: application/json` |

Serviços locais:

| Serviço              | Origem               | Porta                                                             |
| -------------------- | -------------------- | ----------------------------------------------------------------- |
| Grafana (UI do LGTM) | `docker-compose.yml` | 3001 (mapeada da 3000 do container, para não conflitar com a API) |
| OTLP gRPC / HTTP     | `docker-compose.yml` | 4317 / 4318                                                       |
| Postgres do Supabase | Supabase CLI         | 54322                                                             |
| Supabase Studio      | Supabase CLI         | 54323                                                             |

## Requisitos não funcionais

- Performance: `GET /` responde em até 200 ms localmente, sem contar o primeiro request após o start.
- Segurança: nenhum segredo versionado. `.env` fica no `.gitignore` e só os `.env.example` são commitados.
- Observabilidade: cada requisição HTTP à API gera um trace (Tempo), métricas HTTP (Mimir) e um log JSON (Loki) com o `trace_id`. O `service.name` é `api`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado a API rodando, quando faço `GET /`, então recebo 200 com `{ "message": "Hello World" }` em JSON (teste Vitest + Supertest).
- [ ] CA02: Dado o APP rodando, quando abro `/`, então vejo um heading de nível 1 com o texto "Hello World" (teste Vitest + Testing Library e teste E2E Playwright no Chromium).
- [ ] CA03: Dado o repositório limpo, quando rodo `npm run format`, `npm run lint`, `npm run check-types`, `npm run test`, `npm run test:e2e` e `npm run build` na raiz, então todos saem com código 0.
- [ ] CA04: Dado arquivos com erro de formatação ou de lint corrigível, quando rodo `npm run code:fix`, então os arquivos são corrigidos e `npm run lint` passa.
- [ ] CA05: Dado o Docker rodando, quando rodo `npm run infra:up`, então o container LGTM e o Supabase local estão de pé (`docker compose ps` e `supabase status` mostram os serviços ativos).
- [ ] CA06: Dado a infra de pé, quando rodo `npm run infra:down`, então nenhum container do LGTM ou do Supabase continua rodando.
- [ ] CA07: Dado o Supabase local de pé, quando rodo `npm run db:migrate`, então o comando sai com código 0 e a tabela de controle do Drizzle existe no banco.
- [ ] CA08: Dado a infra e a API rodando, quando faço `GET /`, então o trace da requisição aparece no Tempo e o log aparece no Loki pelo Grafana, com o mesmo `trace_id`.
- [ ] CA09: Dado o fim da implementação, quando listo `apps/`, então só existem `api` e `app`, e nenhum `package.json` declara `next`, `@next/eslint-plugin-next` ou outra dependência sem uso.
- [ ] CA10: Dado um arquivo staged mal formatado, quando faço `git commit`, então o Lefthook roda o lint-staged e o arquivo é formatado antes do commit.
- [ ] CA11: Dado o fim da implementação, quando leio `.docs/ARCHITECTURE.md`, `.docs/QA.md` e `.docs/AGENTS.md`, então eles descrevem React + Vite em `apps/app`, NestJS em `apps/api`, os scripts desta spec e nenhuma referência a Next.js.

## Questões em aberto

Nenhuma.

## Referências

- `.docs/ARCHITECTURE.md`: stack de front-end, back-end, infra e ferramentas de qualidade.
- `.docs/DEVELOPMENT.md`: vertical slices, camadas, testes e observabilidade.
- `.docs/QA.md`: nomes dos comandos de verificação.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`: paleta, tema claro e shadcn/ui.
- Nenhuma ADR em `.adrs/` e nenhuma outra spec em `.specs/` até esta data.
