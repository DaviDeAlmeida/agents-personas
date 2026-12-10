# Plano: 001-platform-conventions

Spec: ./.specs/001-platform-conventions.md

## Resumo do conceito

A API passa a responder sob `/api/v1` (hello world em `GET /api/v1`; `GET /` vira 404) e aceita CORS somente da origem `APP_URL` (padrão `http://localhost:5173`). O APP ganha o TanStack Router com rotas por arquivo: `/` redireciona para `/app`; `/app` tem layout com header "Agents Personas" e `<main>`, e a Home mostra o `h1` "Home"; rotas inexistentes mostram "Page not found" com o link "Go to home". O documento passa a `lang="en"`. `.docs/DEVELOPMENT.md` documenta a convenção de idioma (produto em en-US, documentação em pt-BR) e o versionamento da API; `.docs/ARCHITECTURE.md` documenta o router e troca o Supabase Auth pela autenticação própria (ADR 0001). Sem autenticação nesta spec.

## Decisões arquiteturais

| Decisão                                                                                                                                                     | Motivo                                                                                                                                                                                                                          | Alternativas descartadas                                                     |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `configureApp(app)` em `apps/api/src/modules/shared/interface/http/configure-app.ts`, usado pelo `main.ts` e pelos testes                                   | Os testes Supertest validam a mesma configuração (prefixo e CORS) que roda em produção                                                                                                                                          | Repetir a configuração nos testes (testaria uma cópia, não o código real)    |
| 404 em JSON só sob `/api/v1`; fora do prefixo fica o 404 padrão do Express (HTML)                                                                           | O NestJS registra o handler de rota inexistente só dentro do prefixo global; o contrato da API é `/api/v1` (decidido com a pessoa usuária durante a implementação; spec ajustada em FA02, casos de borda, tabela de API e CA01) | Middleware de 404 JSON para caminhos fora do prefixo                         |
| CORS com `origin: [APP_URL]`                                                                                                                                | Com origem em string, o pacote `cors` responde o mesmo `Access-Control-Allow-Origin` para qualquer origem; com lista, só responde quando a origem bate                                                                          | `origin: APP_URL` (string)                                                   |
| Componentes das rotas em `src/components/` (`app-layout`, `home-page`, `not-found-page`); arquivos de `src/routes/` só definem a rota                       | A regra `react-refresh/only-export-components` acusa arquivo que exporta `Route` e declara componente local; separar respeita a regra sem desativá-la                                                                           | Desativar a regra em `src/routes`; exportar os componentes junto com `Route` |
| `@typescript-eslint/only-throw-error` permite o tipo `Redirect` de `@tanstack/router-core` só em `src/routes/**`                                            | `throw redirect(...)` é o padrão documentado do router no `beforeLoad`; a regra continua valendo para qualquer outro valor lançado                                                                                              | Desativar a regra                                                            |
| Skip link "Skip to content" no layout de `/app` e `translate="no"` no nome do produto                                                                       | Revisão com `web-design-guidelines` (o header vai ganhar o botão "Sign out" em `007-sign-out`)                                                                                                                                  | Nenhuma                                                                      |
| Foco visível do link "Go to home" com contorno na cor do texto (`foreground`)                                                                               | O `ring` (`powder-blue`) tinha contraste de cerca de 1,6:1 com o fundo `linen`, abaixo dos 3:1 da WCAG para indicadores de foco                                                                                                 | Usar `ring`                                                                  |
| `fireEvent` da Testing Library no teste do link, sem instalar `@testing-library/user-event`                                                                 | O plano não previa nova biblioteca e um clique simples basta                                                                                                                                                                    | Instalar `user-event`                                                        |
| `APP_URL` lida com padrão `http://localhost:5173`                                                                                                           | RN05 da spec                                                                                                                                                                                                                    | Falhar sem a variável                                                        |
| TanStack Router com rotas por arquivo e `autoCodeSplitting`; plugin antes do `react()` no Vite                                                              | Decisão transversal da quebra; a documentação exige essa ordem                                                                                                                                                                  | Rotas por código                                                             |
| `routeTree.gen.ts` versionado e ignorado pelo ESLint e Prettier                                                                                             | RN06; o arquivo é gerado e o `check-types` precisa dele sem rodar o Vite antes                                                                                                                                                  | Gerar no build e não versionar                                               |
| Redirecionamento de `/` no `beforeLoad` da rota `index.tsx` com `redirect({ to: "/app", replace: true })`                                                   | Acontece antes de renderizar (RN08)                                                                                                                                                                                             | Componente `<Navigate>`                                                      |
| Título do documento fixo "Agents Personas" no `index.html`                                                                                                  | A spec só exige "Agents Personas"; títulos por página entram com as páginas de auth                                                                                                                                             | Gerenciar `<title>` por rota agora                                           |
| `App` passa a ser o `RouterProvider` com o router da aplicação; `createAppRouter({ history })` em `src/router.ts` permite injetar memory history nos testes | Testes exercitam a route tree real                                                                                                                                                                                              | Router de teste montado à mão                                                |

## Módulos e camadas afetados

- `apps/api/src/main.ts`
- `apps/api/src/modules/shared/interface/http/configure-app.ts` (novo)
- `apps/api/src/modules/shared/interface/hello.controller.ts` (sem mudança de código; rota vira `/api/v1` pelo prefixo)
- `apps/api/test/hello.test.ts` → `apps/api/test/api-v1.test.ts`
- `apps/api/.env.example`, `turbo.json`
- `apps/app/vite.config.ts`, `apps/app/index.html`, `apps/app/src/main.tsx`, `apps/app/src/app.tsx`
- `apps/app/src/router.ts` (novo), `apps/app/src/routes/{__root.tsx,index.tsx,app/route.tsx,app/index.tsx}` (novos), `apps/app/src/routeTree.gen.ts` (gerado)
- `apps/app/src/app.test.tsx` (reescrito), `apps/app/e2e/home.spec.ts` → `apps/app/e2e/routing.spec.ts`
- `packages/eslint-config/base.js` (ignorar `**/routeTree.gen.ts`), `.prettierignore`
- `.docs/DEVELOPMENT.md`, `.docs/ARCHITECTURE.md`

## Bibliotecas a instalar

| Pacote                    | Versão  | Onde                       | Motivo                                         |
| ------------------------- | ------- | -------------------------- | ---------------------------------------------- |
| `@tanstack/react-router`  | 1.171.0 | `apps/app` (dependência)   | Router                                         |
| `@tanstack/router-plugin` | 1.170.1 | `apps/app` (devDependency) | Geração da route tree e code splitting no Vite |

Versões exatas, como no resto do monorepo.

## Tarefas

- [x] 1. API versionada: teste Supertest falhando para `GET /api/v1` (200 + JSON) e `GET /` (404); criar `configureApp` com `setGlobalPrefix("api/v1")` e usar no `main.ts`.
- [x] 2. CORS: teste Supertest falhando para preflight de `APP_URL` (204, `Access-Control-Allow-Origin`, `Authorization` permitido) e de `http://evil.test` (sem `Access-Control-Allow-Origin`); adicionar `enableCors` em `configureApp`; `APP_URL` no `.env.example` e no `turbo.json`.
- [x] 3. Router no APP: instalar pacotes, plugin no Vite, `.prettierignore` e ESLint ignorando a route tree; teste Testing Library falhando para "abrir `/` leva a `/app` com header 'Agents Personas' e `h1` 'Home' dentro de `<main>`"; criar `router.ts`, rotas `__root`, `index`, `app/route`, `app/index` e o `App` com `RouterProvider`.
- [x] 4. Não encontrado: teste falhando para "abrir `/foo` mostra 'Page not found' e o link 'Go to home' leva a `/app`"; adicionar `notFoundComponent` no root.
- [x] 5. Idioma do documento: `lang="en"` no `index.html` e mensagem de erro do `main.tsx` em en-US.
- [x] 6. E2E: substituir `home.spec.ts` por `routing.spec.ts` com redirect, Home, 404 + link, `lang="en"`, título e rolagem horizontal em 360/768/1280 px.
- [x] 7. Documentação: `.docs/DEVELOPMENT.md` (idioma RN01/RN02 e versionamento RN03) e `.docs/ARCHITECTURE.md` (TanStack Router, autenticação própria com link para a ADR 0001, sem Supabase Auth; `APP_URL`).
- [x] 8. Revisão de UI com `web-design-guidelines` e QA completo de `.docs/QA.md`.

## Critérios de aceite

- [x] CA01: `GET /api/v1` → 200 `{ "message": "Hello World" }` em JSON; `GET /` → 404; `GET /api/v1/x` → 404 em JSON.
- [x] CA02: preflight de `APP_URL` recebe `Access-Control-Allow-Origin` e permite `Authorization`; de `http://evil.test` não recebe.
- [x] CA03: `/` vira `/app` com `h1` "Home" em `<main>` abaixo de `<header>` com "Agents Personas".
- [x] CA04: `/foo` mostra "Page not found"; "Go to home" leva a `/app`.
- [x] CA05: `<html lang="en">` e título "Agents Personas".
- [x] CA06: sem rolagem horizontal em 360, 768 e 1280 px.
- [x] CA07: `DEVELOPMENT.md` e `ARCHITECTURE.md` atualizados conforme a spec.
- [x] CA08: todos os comandos de `.docs/QA.md` passam.

## Estratégia de testes

- **Integração da API (Vitest + Supertest):** `AppModule` + `configureApp`, cobrindo CA01 e CA02.
- **APP (Vitest + Testing Library):** route tree real com `createMemoryHistory`, cobrindo CA03 e CA04.
- **E2E (Playwright, Chromium):** CA03 a CA06 no navegador real.
- CA07 por leitura; CA08 pelo QA.

## Riscos

- O plugin do router roda também no Vitest (o `vite.config.ts` é compartilhado); se o code splitting atrapalhar os testes, desligar `autoCodeSplitting` só no modo de teste.
- TypeScript 7 e a tipagem gerada da route tree: validar no `check-types` logo na tarefa 3.
- `routeTree.gen.ts` pode sair desatualizado se alguém criar rota sem rodar o Vite; mitigação: o `dev` e o `build` regeneram e o arquivo é versionado.
