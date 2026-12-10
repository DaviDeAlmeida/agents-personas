# Desenvolvimento

Regras aplicadas sempre que qualquer código for criado, alterado ou corrigido.

## Princípios

- **Clean Code** e **SOLID**.
- **DRY sem abstração prematura (WET):** duplicar uma lógica uma vez é aceitável; na terceira ocorrência, extraia para uma abstração compartilhada.
- **TDD:** escreva o teste antes da implementação.

## Idioma

O produto é escrito em **inglês (en-US)**; a documentação do projeto, em **português (pt-BR)**.

| Em en-US                                        | Em pt-BR                   |
| ----------------------------------------------- | -------------------------- |
| Código, identificadores e nomes de arquivos     | `.docs/`                   |
| Rotas do APP (ex.: `/auth/sign-in`) e endpoints | `.specs/` e `.plans/`      |
| Textos da interface e títulos de página         | `.adrs/`                   |
| Mensagens de erro da API                        | Skills (`.agents/skills/`) |
| E-mails enviados às pessoas usuárias            |                            |
| Logs, nomes de testes e mensagens de commit     |                            |

O documento HTML do APP declara `lang="en"`.

## Versionamento da API

- Todo endpoint fica sob o prefixo global `/api/v1`.
- Endpoints de um domínio ficam em `/api/v1/<dominio>/*` (ex.: `/api/v1/auth/sign-in`).
- Uma nova versão (`/api/v2`) só é criada para mudança incompatível de contrato.
- O contrato da API vale só sob o prefixo: rotas inexistentes em `/api/v1/*` respondem 404 em JSON; fora do prefixo não há rotas.

## Organização: vertical slices

A aplicação é dividida por **domínio**, e cada domínio é um módulo: `experts`, `connectors`, `accounts` etc.

```
src/modules/
  <dominio>/
    domain/
    application/
    infrastructure/
    interface/
  shared/
```

- Código de um domínio fica dentro do seu módulo.
- Arquivos e lógica usados por mais de um módulo ficam em `src/modules/shared`.

## Camadas

| Camada           | Responsabilidade                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`         | Entidades, regras de negócio e interfaces (contratos) de repositórios e serviços. Não depende de nenhuma outra camada nem de frameworks. |
| `application`    | Casos de uso que orquestram o domínio.                                                                                                   |
| `infrastructure` | Implementações concretas: repositórios (Drizzle), serviços externos, eventos, mensageria, filas.                                         |
| `interface`      | Entrada e saída HTTP: endpoints, requests, handlers.                                                                                     |

As dependências apontam para dentro: `interface` → `application` → `domain`. `infrastructure` implementa os contratos do `domain`.

## Testes

Toda mudança termina com testes que cobrem os comportamentos alterados:

- **Unitários e de integração:** Vitest. Rotas HTTP da API com Supertest.
- **End-to-end:** Playwright.

## Testes com banco e com a API

Estratégia descrita em [ARCHITECTURE.md](./ARCHITECTURE.md#estratégia-de-testes).

- **Integração da API:** use `createTestApp()` (`apps/api/test/support/test-app.ts`). Ele sobe o `AppModule` real, configurado como no `main.ts`, sobre um PGlite em memória com as migrations aplicadas (`createTestDatabase()` em `test/support/test-database.ts`). Prepare os dados com `testApp.database.db` (Drizzle) e chame os endpoints com Supertest. Para endpoints privados, crie a sessão com o caso de uso `CreateSession` (`testApp.app.get(CreateSession)`) e envie `Authorization: Bearer <token>`.
- **Mudou o schema?** Gere a migration (`npm run db:generate -w api`) antes de rodar os testes: o PGlite aplica só o que está em `apps/api/drizzle/`.
- **E2E do APP:** simule a API com `page.route` no próprio teste, respondendo com o contrato do endpoint (status e corpo). Para uma página privada, grave o token antes de navegar com `page.addInitScript(() => localStorage.setItem("sessionToken", "<token>"))` e simule `GET /api/v1/auth/me`.

## Observabilidade (o11y)

- Usamos **Grafana (stack LGTM)** para logs, métricas e traces.
- Desde o primeiro dia, todo fluxo novo deve ter logs estruturados integrados à observabilidade.

## Acessibilidade (a11y)

- Todos os componentes e telas devem ser acessíveis: HTML semântico, navegação por teclado, foco visível, labels e contraste adequado.

## Responsividade

- Todos os componentes e telas devem funcionar em desktop, tablet e mobile.

## Mensagens de commit

Use o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/): `<tipo>(<escopo opcional>): <descrição>`. O hook `commit-msg` roda o commitlint (`@commitlint/config-conventional`) e recusa o commit se a mensagem não seguir o padrão.

- **Tipos aceitos:** `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore` e `revert`.
- **Escopo:** opcional. Use o app, pacote ou módulo afetado, em minúsculas, como `api`, `app`, `ui` ou `experts`.
- **Descrição:** não pode começar com maiúscula nem terminar com ponto. O cabeçalho inteiro tem no máximo 100 caracteres. Escreva no imperativo.
- **Mudança incompatível:** marque com `!` depois do tipo ou do escopo (`feat(api)!: ...`) ou com um rodapé `BREAKING CHANGE: ...`.

Exemplos: `feat(api): add experts endpoint`, `fix(app): keep header visible on mobile`, `docs: update QA steps`.

Para validar uma mensagem sem commitar, rode `echo "feat: minha mensagem" | npx commitlint`.
