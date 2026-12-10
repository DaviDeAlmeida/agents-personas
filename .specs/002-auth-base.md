# Base de autenticação (contas, sessões e Bearer token)

| Campo         | Valor                   |
| ------------- | ----------------------- |
| Status        | Implementada            |
| Criada em     | 2026-12-09              |
| Atualizada em | 2026-12-10              |
| Módulos       | auth, shared (API); APP |

## Contexto

O fluxo de autenticação (specs 004 a 010) precisa de contas, de sessões e de um jeito único de identificar a pessoa autenticada em cada requisição. A decisão, registrada em `.adrs/0001-own-authentication.md`, é ter autenticação própria na API (NestJS + Drizzle), não o Supabase Auth, porque o produto exige uma sessão válida por pessoa, token Bearer guardado no localStorage e e-mails enviados pelo próprio `EmailService`. Esta spec cria essa base e o cliente HTTP do APP, sem nenhuma tela nova.

## Objetivo

Deixar a API capaz de reconhecer a pessoa dona de um token de sessão e o APP capaz de enviar esse token. Saberemos que funcionou quando:

- Com um token válido, `GET /api/v1/auth/me` devolve os dados da conta.
- Criar uma sessão nova invalida a anterior da mesma pessoa.
- O cliente HTTP do APP envia `Authorization: Bearer <token>` e limpa o token ao receber 401.

## Escopo

### Dentro

- Glossário de `.docs/BUSINESS.md`: termos **Conta** e **Sessão**.
- Módulo `auth` na API (`apps/api/src/modules/auth/{domain,application,infrastructure,interface}`).
- `DatabaseModule` em `shared/infrastructure/database` que fornece a instância do Drizzle a partir de `DATABASE_URL`, substituível nos testes por PGlite com as migrations aplicadas.
- Tabelas `users` e `sessions` e a migration correspondente.
- Caso de uso `CreateSession` (usado por `005-confirm-account` e `006-sign-in`).
- Guard Bearer global com o decorator `@Public()` e o decorator `@CurrentUser()`.
- Endpoint `GET /api/v1/auth/me`.
- `GET /api/v1` marcado com `@Public()`.
- No APP: armazenamento do token de sessão, cliente HTTP e hook `useCurrentUser`.
- Instalar o PGlite como dependência de desenvolvimento da API e documentar em `.docs/ARCHITECTURE.md` e `.docs/DEVELOPMENT.md` a estratégia de testes (PGlite na API; API simulada com `page.route` nos E2E).

### Fora

- Criar conta e instalar o bcrypt: cobertos por `004-sign-up`.
- Confirmar conta: coberta por `005-confirm-account`.
- Página de sign-in, e-mail de nova sessão e proteção de `/app/*` no APP: cobertos por `006-sign-in`.
- Encerrar a sessão: coberto por `007-sign-out`.
- Limpeza de sessões expiradas ou revogadas: fora desta leva.
- Rate limit nos endpoints de autenticação: fora desta leva, registrado como dívida na ADR.
- Renovação de sessão: fora desta leva. A sessão não é renovada pelo uso.

## Atores e permissões

| Ator                     | Pode                                                   | Não pode                                     |
| ------------------------ | ------------------------------------------------------ | -------------------------------------------- |
| Visitante (sem sessão)   | Acessar endpoints marcados com `@Public()`             | Acessar qualquer outro endpoint (recebe 401) |
| Pessoa com sessão válida | Acessar endpoints privados, como `GET /api/v1/auth/me` | Ver dados de outra conta                     |

## Fluxos

### Fluxo principal

1. Um caso de uso (nas specs 005 e 006) chama `CreateSession` com o `userId`.
2. `CreateSession` revoga as sessões abertas da pessoa, cria a sessão nova e devolve o token em texto puro.
3. O APP guarda o token no localStorage (chave `sessionToken`).
4. O cliente HTTP do APP chama `GET /api/v1/auth/me` com `Authorization: Bearer <token>`.
5. O guard calcula o hash SHA-256 do token, encontra a sessão válida e anexa a conta à requisição.
6. A API responde 200 com `{ id, firstName, lastName, email }`.

### Fluxos alternativos

- FA01: Requisição sem header `Authorization` para endpoint privado → 401.
- FA02: Header fora do formato `Bearer <token>` → 401.
- FA03: Token sem sessão correspondente → 401.
- FA04: Sessão revogada (por sessão nova, sign-out ou reset de senha) → 401.
- FA05: Sessão expirada (`expires_at` no passado) → 401.
- FA06: O cliente HTTP do APP recebe 401 → remove `sessionToken` do localStorage e repassa o erro a quem chamou.
- FA07: Requisição para endpoint `@Public()` com ou sem token → processada normalmente; um token inválido não causa 401 em endpoint público.

## Regras de negócio

- RN01: O token de sessão tem 32 bytes de `crypto.randomBytes`, codificados em base64url. O banco guarda só o hash SHA-256 (hex) do token.
- RN02: A senha é guardada só como hash bcrypt com custo mínimo 12 (aplicado por `004-sign-up`).
- RN03: Respostas de autenticação não revelam se um e-mail tem conta (aplicado por `004-sign-up`, `006-sign-in`, `008-forgot-password` e `010-resend-confirmation`).
- RN04: Tokens de confirmação de conta valem 24 h e tokens de redefinição de senha valem 1 h. Ambos são de uso único e guardados só como hash (aplicado pelas specs 004, 008 e 010).
- RN05: A sessão vale 7 dias a partir da criação (`expires_at = created_at + 7 dias`) e não é renovada pelo uso.
- RN06: Cada conta tem no máximo uma sessão aberta (`revoked_at` nulo). `CreateSession` revoga as sessões abertas e cria a nova na mesma transação. Um índice único parcial em `sessions(user_id) WHERE revoked_at IS NULL` garante a regra no banco.
- RN07: Uma sessão é válida quando existe, `revoked_at` é nulo e `expires_at` é maior que o instante atual.
- RN08: O guard Bearer é global. Todo endpoint é privado, exceto os marcados com `@Public()`.
- RN09: Todo 401 do guard tem o corpo `{ "statusCode": 401, "message": "Unauthorized" }`, sem indicar o motivo.
- RN10: O e-mail da conta é guardado em minúsculas e sem espaços nas pontas, e é único.
- RN11: `GET /api/v1/auth/me` nunca devolve `password_hash` nem dados de sessão.
- RN12: O APP guarda o token só no localStorage, na chave `sessionToken`. O cliente HTTP usa a base `VITE_API_URL` + `/api/v1`.

## Dados

| Entidade | Campo                | Tipo         | Obrigatório | Regras                                            |
| -------- | -------------------- | ------------ | ----------- | ------------------------------------------------- |
| users    | `id`                 | uuid         | Sim         | Chave primária, gerada pelo banco                 |
| users    | `first_name`         | varchar(100) | Sim         |                                                   |
| users    | `last_name`          | varchar(100) | Sim         |                                                   |
| users    | `email`              | varchar(254) | Sim         | Único; minúsculo e sem espaços nas pontas (RN10)  |
| users    | `password_hash`      | text         | Sim         | Hash bcrypt (RN02)                                |
| users    | `email_confirmed_at` | timestamptz  | Não         | Nulo enquanto a conta não foi confirmada          |
| users    | `created_at`         | timestamptz  | Sim         | Padrão `now()`                                    |
| users    | `updated_at`         | timestamptz  | Sim         | Padrão `now()`; atualizado a cada alteração       |
| sessions | `id`                 | uuid         | Sim         | Chave primária, gerada pelo banco                 |
| sessions | `user_id`            | uuid         | Sim         | FK para `users.id`, `ON DELETE CASCADE`; indexado |
| sessions | `token_hash`         | char(64)     | Sim         | Único; SHA-256 hex do token (RN01)                |
| sessions | `created_at`         | timestamptz  | Sim         | Padrão `now()`                                    |
| sessions | `expires_at`         | timestamptz  | Sim         | `created_at` + 7 dias (RN05)                      |
| sessions | `revoked_at`         | timestamptz  | Não         | Preenchido quando a sessão é revogada             |

Índice único parcial: `sessions(user_id) WHERE revoked_at IS NULL` (RN06).

Variáveis de ambiente: nenhuma nova. O APP usa `VITE_API_URL`, já existente.

## Casos de borda e erros

| Situação                                                         | Comportamento esperado                                                                           | Mensagem ao usuário                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| Endpoint privado sem `Authorization`                             | 401                                                                                              | `{ "statusCode": 401, "message": "Unauthorized" }`    |
| `Authorization: Basic ...` ou `Bearer` vazio                     | 401                                                                                              | Igual acima                                           |
| Token sem sessão                                                 | 401                                                                                              | Igual acima                                           |
| Sessão revogada ou expirada                                      | 401                                                                                              | Igual acima                                           |
| Duas chamadas concorrentes de `CreateSession` para a mesma conta | Só uma sessão fica aberta; a outra chamada falha ou revoga a anterior, nunca duas abertas (RN06) | Não se aplica                                         |
| Endpoint `@Public()` com token inválido                          | Processado normalmente                                                                           | Não se aplica                                         |
| Banco indisponível no guard                                      | 500 padrão do NestJS e log de erro                                                               | `{ "statusCode": 500, ... }`                          |
| APP recebe 401                                                   | Remove `sessionToken` do localStorage                                                            | Não se aplica nesta spec (a tela de sign-in é da 006) |

## Interface

Não se aplica: esta spec não cria nem altera telas. Do lado do APP, entrega só código sem UI:

- `session-token` (em `src/lib`): ler, gravar e remover `sessionToken` do localStorage.
- `api-client` (em `src/lib`): `fetch` com base `VITE_API_URL` + `/api/v1`, JSON por padrão, `Authorization: Bearer <token>` quando há token, remoção do token em 401 e erro tipado com `status` e corpo.
- `useCurrentUser` (em `src/hooks`): query do TanStack Query para `GET /auth/me`, desabilitada quando não há token.

## API e integrações

| Método | Rota              | Descrição                      | Respostas                                                                                                                                              |
| ------ | ----------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| GET    | `/api/v1/auth/me` | Dados da conta da sessão       | 200 `{ "id": "uuid", "firstName": "Ada", "lastName": "Lovelace", "email": "ada@example.com" }`; 401 `{ "statusCode": 401, "message": "Unauthorized" }` |
| GET    | `/api/v1`         | Hello world, agora `@Public()` | 200 `{ "message": "Hello World" }`                                                                                                                     |

## Requisitos não funcionais

- Performance: `GET /api/v1/auth/me` responde em até 200 ms localmente, com uma única consulta que junta sessão e conta.
- Segurança: RN01, RN05 a RN11. Token e senha nunca aparecem em logs, respostas ou erros.
- Observabilidade:
  - Log `info` `session.created` com `userId` e `sessionId`.
  - Log `warn` `auth.unauthorized` com o motivo (`missing_token`, `malformed_header`, `unknown_token`, `revoked`, `expired`) e a rota, sem o token.
  - Traces e métricas HTTP já existentes cobrem `/api/v1/auth/me`.
- Acessibilidade e responsividade: não se aplica, sem UI.

## Critérios de aceite

- [x] CA01: Dado o PGlite com as migrations aplicadas, quando inspeciono o schema, então `users` e `sessions` existem com os campos, o `email` único, a FK com cascade e o índice único parcial de RN06 (Vitest).
- [x] CA02: Dado uma conta, quando chamo `CreateSession` duas vezes, então só existe uma sessão com `revoked_at` nulo, o primeiro token recebe 401 em `/api/v1/auth/me` e o segundo recebe 200 (Vitest + Supertest).
- [x] CA03: Dado uma sessão válida, quando faço `GET /api/v1/auth/me` com o token, então recebo 200 com `id`, `firstName`, `lastName` e `email`, sem `password_hash` nem dados de sessão (Vitest + Supertest).
- [x] CA04: Dado as situações sem header, header `Basic`, token desconhecido, sessão revogada e sessão com `expires_at` no passado, quando faço `GET /api/v1/auth/me`, então recebo 401 com `{ "statusCode": 401, "message": "Unauthorized" }` em todas (Vitest + Supertest).
- [x] CA05: Dado nenhum token, quando faço `GET /api/v1`, então recebo 200; e com um token inválido, também recebo 200 (Vitest + Supertest).
- [x] CA06: Dado uma sessão criada por `CreateSession`, quando leio a tabela `sessions`, então `token_hash` é o SHA-256 do token devolvido, o token em texto puro não está salvo e `expires_at` é `created_at` + 7 dias (Vitest).
- [x] CA07: Dado o cliente HTTP do APP, quando há `sessionToken` no localStorage, então a requisição leva `Authorization: Bearer <token>`; quando não há, não leva o header; e quando a resposta é 401, o `sessionToken` é removido (Vitest).
- [x] CA08: Dado o repositório com as mudanças, quando rodo os comandos de `.docs/QA.md` na raiz, então todos saem com código 0 sem a infra de pé.

## Questões em aberto

Nenhuma.

## Referências

- `.specs/001-platform-conventions.md`: prefixo `/api/v1`, CORS, convenção en-US e router do APP.
- `.docs/DEVELOPMENT.md`: camadas, vertical slices, testes e observabilidade.
- `.docs/ARCHITECTURE.md`: Drizzle, schema em `shared/infrastructure/database/schema.ts` e Supabase Postgres.
- `.docs/BUSINESS.md`: glossário.
- `.adrs/0001-own-authentication.md`: decisão de autenticação própria e regras de segurança que esta spec implementa (RN01 a RN09).
- Specs que dependem desta: `004-sign-up`, `005-confirm-account`, `006-sign-in`, `007-sign-out`, `008-forgot-password`, `009-reset-password`, `010-resend-confirmation`.
