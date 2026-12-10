# Convenções da plataforma (idioma, versionamento da API e rotas do APP)

| Campo         | Valor                                                   |
| ------------- | ------------------------------------------------------- |
| Status        | Implementada                                            |
| Criada em     | 2026-12-09                                              |
| Atualizada em | 2026-12-10                                              |
| Módulos       | shared (API); roteamento do APP (sem módulo de domínio) |

## Contexto

A fundação (`000-foundation`) entregou a API com `GET /` sem prefixo e o APP com uma página estática, sem router e com `lang="pt-BR"`. O fluxo de autenticação (specs 002 a 010) precisa de endpoints versionados em `/api/v1/*`, de páginas públicas em `/auth/*` e privadas em `/app/*`, e de uma convenção de idioma única para o produto. Esta spec cria essa base sem nenhuma regra de autenticação.

## Objetivo

Deixar API e APP prontos para receber as features de autenticação. Saberemos que funcionou quando:

- Todo endpoint da API responde sob `/api/v1`.
- O APP navega por rotas do TanStack Router: `/` leva a `/app`, que mostra a Home.
- A convenção de idioma (produto em en-US, documentação em pt-BR) e a de versionamento da API estão documentadas em `.docs/`.

## Escopo

### Dentro

- Documentar em `.docs/DEVELOPMENT.md` a convenção de idioma (RN01, RN02) e a de versionamento da API (RN03).
- Prefixo global `/api/v1` na API. O hello world passa de `GET /` para `GET /api/v1`.
- CORS na API liberado só para a origem `APP_URL`.
- Instalar e configurar o TanStack Router no APP, com rotas por arquivo em `apps/app/src/routes/`.
- Rotas do APP: `/` (redireciona), layout de `/app` com a Home e a página de rota inexistente.
- Trocar `lang="pt-BR"` por `lang="en"` no `index.html` e traduzir para en-US a mensagem de erro do `main.tsx`.
- Atualizar os testes existentes (Vitest, Supertest e Playwright) para as novas rotas.
- Atualizar `.docs/ARCHITECTURE.md`: TanStack Router no front-end e troca do Supabase Auth pela autenticação própria da API, citando `.adrs/0001-own-authentication.md`.
- Adicionar `APP_URL` ao `.env.example` da API e ao `globalPassThroughEnv` do `turbo.json`.

### Fora

- Tabelas `users` e `sessions`, token de sessão, guard da API, `GET /api/v1/auth/me` e chamada do APP à API: cobertos por `002-auth-base`.
- Proteção de `/app/*` (redirecionar para `/auth/sign-in` sem sessão): coberta por `006-sign-in`.
- Layout das páginas públicas de `/auth/*`: criado por `004-sign-up`, primeira página pública.
- `EmailService`: coberto por `003-email-service`.
- Tradução de `.docs/`, `.specs/`, `.plans/`, `.adrs/` e skills: continuam em pt-BR.

## Atores e permissões

| Ator                  | Pode                                                     | Não pode      |
| --------------------- | -------------------------------------------------------- | ------------- |
| Visitante             | Acessar todas as rotas do APP desta spec e `GET /api/v1` | Não se aplica |
| Pessoa desenvolvedora | Rodar os scripts da raiz                                 | Não se aplica |

Não há autenticação nesta spec: todas as rotas são abertas.

## Fluxos

### Fluxo principal

1. O visitante abre `http://localhost:5173/`.
2. O APP redireciona para `/app`.
3. O APP mostra o layout de `/app` (header com o nome "Agents Personas") e a Home com o título "Home".
4. Um cliente HTTP faz `GET http://localhost:3000/api/v1` e recebe `{ "message": "Hello World" }`.

### Fluxos alternativos

- FA01: O visitante abre uma rota inexistente do APP (ex.: `/foo`) → o APP mostra "Page not found" com um link "Go to home" para `/app`.
- FA02: Um cliente faz `GET http://localhost:3000/` → a API responde 404. O contrato da API vale só sob `/api/v1`; fora do prefixo, o 404 é o padrão do Express (HTML), sem formato garantido.
- FA03: Um navegador em outra origem (ex.: `http://evil.test`) faz preflight para a API → a resposta não traz `Access-Control-Allow-Origin`.

## Regras de negócio

- RN01: Ficam em en-US: código, identificadores, nomes de arquivos, rotas do APP, endpoints, textos da UI, mensagens de erro da API, e-mails, logs, nomes de testes e mensagens de commit.
- RN02: Ficam em pt-BR: `.docs/`, `.specs/`, `.plans/`, `.adrs/` e as skills.
- RN03: Todo endpoint da API fica sob o prefixo global `/api/v1`. Endpoints de um domínio ficam em `/api/v1/<domain>/*` (ex.: `/api/v1/auth/*`). Uma versão nova (`/api/v2`) só é criada para mudança incompatível de contrato.
- RN04: `GET /api/v1` responde `{ "message": "Hello World" }`. `GET /` deixa de existir.
- RN05: A API aceita CORS somente da origem em `APP_URL`, com os métodos `GET`, `POST`, `PUT`, `PATCH`, `DELETE` e `OPTIONS` e os headers `Content-Type` e `Authorization`. Sem `APP_URL` definida, o valor padrão é `http://localhost:5173`.
- RN06: O APP usa o TanStack Router com rotas por arquivo em `apps/app/src/routes/`, geradas pelo plugin do Vite. O arquivo gerado (`routeTree.gen.ts`) é versionado e fica fora do ESLint e do Prettier.
- RN07: Páginas públicas ficam em `/auth/*` e páginas privadas em `/app/*`. Nesta spec, `/app/*` ainda é aberta.
- RN08: `/` redireciona para `/app` sem renderizar conteúdo próprio.

## Dados

Não se aplica: esta spec não cria entidades nem migrations.

Variáveis de ambiente:

| App | Variável  | Valor padrão local      | Uso                                                                     |
| --- | --------- | ----------------------- | ----------------------------------------------------------------------- |
| api | `APP_URL` | `http://localhost:5173` | Origem liberada no CORS (e base dos links de e-mail nas próximas specs) |

## Casos de borda e erros

| Situação                                          | Comportamento esperado                        | Mensagem ao usuário                  |
| ------------------------------------------------- | --------------------------------------------- | ------------------------------------ |
| Rota inexistente no APP (ex.: `/foo`)             | Página de não encontrado com link para `/app` | "Page not found" e link "Go to home" |
| `GET /` na API                                    | 404 padrão do Express (fora do contrato)      | Não se aplica                        |
| Rota inexistente sob `/api/v1` (ex.: `/api/v1/x`) | 404 padrão do NestJS em JSON                  | `{ "statusCode": 404, ... }`         |
| Preflight de origem diferente de `APP_URL`        | Resposta sem `Access-Control-Allow-Origin`    | Erro de CORS no console do navegador |
| `APP_URL` ausente                                 | CORS usa `http://localhost:5173`              | Não se aplica                        |

## Interface

Telas em `apps/app`, seguindo `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md` (somente tema claro, paleta pastel, fonte Geist):

- **Layout de `/app`:** `<header>` com o nome "Agents Personas" e `<main>` com o conteúdo da rota filha. O header recebe depois o botão de sair (`007-sign-out`).
- **Home (`/app`):** `<h1>` "Home" dentro do `<main>`. Conteúdo provisório até existirem features de experts.
- **Não encontrado (qualquer rota inexistente):** `<h1>` "Page not found" e um link "Go to home" para `/app`.
- **`/`:** só redireciona para `/app`.
- Estados carregando, vazio e erro: não se aplicam, porque nenhuma tela busca dados.
- Título do documento: "Agents Personas".
- Acessibilidade: HTML semântico (`header`, `main`, `h1`), `lang="en"`, link navegável por teclado com foco visível e contraste mínimo WCAG AA.
- Responsividade: sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método  | Rota        | Descrição                     | Respostas                                                                    |
| ------- | ----------- | ----------------------------- | ---------------------------------------------------------------------------- |
| GET     | `/api/v1`   | Hello world da API versionada | 200 `{ "message": "Hello World" }` com `Content-Type: application/json`      |
| OPTIONS | `/api/v1/*` | Preflight de CORS             | 204 com `Access-Control-Allow-Origin: <APP_URL>` quando a origem é `APP_URL` |
| GET     | `/`         | Removida                      | 404, fora do contrato da API                                                 |

## Requisitos não funcionais

- Performance: `GET /api/v1` responde em até 200 ms localmente, sem contar o primeiro request após o start.
- Segurança: CORS restrito à origem `APP_URL`. Nenhum segredo versionado.
- Observabilidade: cada requisição continua gerando trace, métricas HTTP e log JSON com `trace_id`, agora com as rotas sob `/api/v1`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado a API rodando, quando faço `GET /api/v1`, então recebo 200 com `{ "message": "Hello World" }` em JSON; e quando faço `GET /`, recebo 404; e quando faço `GET /api/v1/x`, recebo 404 em JSON (Vitest + Supertest).
- [ ] CA02: Dado a API com `APP_URL=http://localhost:5173`, quando faço `OPTIONS /api/v1` com `Origin: http://localhost:5173` pedindo o header `Authorization`, então a resposta traz `Access-Control-Allow-Origin: http://localhost:5173` e permite `Authorization`; e com `Origin: http://evil.test`, a resposta não traz `Access-Control-Allow-Origin` (Vitest + Supertest).
- [ ] CA03: Dado o APP rodando, quando abro `/`, então a URL vira `/app` e vejo um heading de nível 1 "Home" dentro de um `<main>`, abaixo de um `<header>` com "Agents Personas" (Vitest + Testing Library e Playwright).
- [ ] CA04: Dado o APP rodando, quando abro `/foo`, então vejo o heading "Page not found"; e quando ativo o link "Go to home", vou para `/app` (Vitest + Testing Library e Playwright).
- [ ] CA05: Dado o APP rodando, quando abro `/app`, então o `<html>` tem `lang="en"` e o título do documento é "Agents Personas" (Playwright).
- [ ] CA06: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/app`, então não há rolagem horizontal (Playwright).
- [ ] CA07: Dado o fim da implementação, quando leio `.docs/DEVELOPMENT.md`, então ele descreve RN01, RN02 e RN03; e quando leio `.docs/ARCHITECTURE.md`, então ele cita o TanStack Router no front-end, a autenticação própria da API com link para `.adrs/0001-own-authentication.md` e não cita o Supabase Auth.
- [ ] CA08: Dado o repositório com as mudanças, quando rodo os comandos de `.docs/QA.md` na raiz, então todos saem com código 0.

## Questões em aberto

Nenhuma.

## Referências

- `.specs/000-foundation.md`: estado atual da API, do APP e dos scripts.
- `.docs/DEVELOPMENT.md`: camadas, testes e observabilidade.
- `.docs/ARCHITECTURE.md`: stack do front-end e do back-end.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`: paleta, tema claro e componentes.
- `.docs/QA.md`: verificações obrigatórias.
- `.adrs/0001-own-authentication.md`: autenticação própria da API, que substitui o Supabase Auth.
- Specs seguintes desta leva: `002-auth-base` a `010-resend-confirmation`.
