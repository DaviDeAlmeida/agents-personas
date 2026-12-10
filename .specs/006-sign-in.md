# Entrar (sign-in)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Implementada    |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-10      |
| Módulos       | auth (API); APP |

## Contexto

Pessoas com conta confirmada (`005-confirm-account`) precisam voltar à plataforma com e-mail e senha. Cada pessoa tem uma única sessão válida: entrar num dispositivo invalida a sessão anterior. A cada sessão criada pelo sign-in, a pessoa recebe um e-mail de nova sessão. Esta spec também protege as páginas privadas de `/app/*`, que até aqui estavam abertas.

## Objetivo

A pessoa entra em `/auth/sign-in` e chega a `/app` autenticada; quem não tem sessão válida não acessa `/app/*`. Saberemos que funcionou quando:

- Credenciais válidas de conta confirmada geram uma sessão nova, revogam a anterior e enviam o e-mail `new-session`.
- Abrir `/app/*` sem sessão válida leva a `/auth/sign-in`.
- Abrir `/auth/sign-in` ou `/auth/sign-up` com sessão válida leva a `/app`.

## Escopo

### Dentro

- Caso de uso `SignIn` e endpoint `POST /api/v1/auth/sign-in` (`@Public()`).
- E-mail `new-session`.
- Página `/auth/sign-in`.
- Proteção de `/app/*` no APP.
- Redirecionamento de `/auth/sign-in` e `/auth/sign-up` para `/app` quando há sessão válida.
- Links entre as páginas: "Don't have an account? Create one" em `/auth/sign-in` e "Already have an account? Sign in" em `/auth/sign-up`.

### Fora

- Encerrar a sessão (botão de sair): coberto por `007-sign-out`.
- Link "Forgot password?" na página de sign-in: coberto por `008-forgot-password`.
- Link "Resend confirmation email" no aviso de conta não confirmada: coberto por `010-resend-confirmation`.
- Voltar para a página privada que a pessoa tentou abrir antes do sign-in: fora desta leva. Depois do sign-in, o destino é sempre `/app`.
- "Remember me", bloqueio por tentativas e rate limit: fora desta leva (rate limit é dívida na `.adrs/0001-own-authentication.md`).

## Atores e permissões

| Ator                     | Pode                      | Não pode                                                           |
| ------------------------ | ------------------------- | ------------------------------------------------------------------ |
| Visitante (sem sessão)   | Entrar em `/auth/sign-in` | Abrir `/app/*`; descobrir se um e-mail tem conta sem saber a senha |
| Pessoa com sessão válida | Abrir `/app/*`            | Ver `/auth/sign-in` e `/auth/sign-up` (é levada a `/app`)          |

## Fluxos

### Fluxo principal

1. A pessoa abre `/auth/sign-in`.
2. Preenche Email e Password e envia.
3. O APP valida os campos e chama `POST /api/v1/auth/sign-in`.
4. A API normaliza o e-mail, encontra a conta e compara a senha com o hash bcrypt.
5. A conta está confirmada: a API chama `CreateSession`, que revoga a sessão anterior e cria a nova.
6. A API envia o e-mail `new-session` e responde 200 com o token de sessão e os dados da conta.
7. O APP grava `sessionToken`, atualiza o cache de `useCurrentUser` e navega para `/app`.

### Fluxos alternativos

- FA01: E-mail sem conta ou senha incorreta → 401 com "Invalid email or password" (RN03); o APP mostra o erro geral e mantém o e-mail digitado, limpando a senha.
- FA02: Senha correta, conta não confirmada → 403 com "Email not confirmed"; nenhuma sessão é criada e nenhum e-mail é enviado; o APP mostra "Confirm your email before signing in. Check your inbox for the confirmation link."
- FA03: Falha no envio do e-mail `new-session` → a sessão continua criada e a resposta continua 200 (`003-email-service`, RN03).
- FA04: A pessoa abre `/app/*` sem `sessionToken` → o APP leva a `/auth/sign-in` sem chamar a API.
- FA05: A pessoa abre `/app/*` com `sessionToken` e `GET /api/v1/auth/me` responde 401 (sessão revogada por outro dispositivo, expirada ou desconhecida) → o cliente HTTP remove o token (`002-auth-base`) e o APP leva a `/auth/sign-in`.
- FA06: Uma requisição privada recebe 401 com a pessoa já dentro de `/app/*` → o APP leva a `/auth/sign-in`.
- FA07: A pessoa abre `/auth/sign-in` ou `/auth/sign-up` com sessão válida → o APP leva a `/app`.
- FA08: Campo inválido → erro no campo sem chamar a API; body inválido na API → 400 no formato de `004-sign-up`, RN10.
- FA09: Falha de rede ou 5xx → "Something went wrong. Please try again.", mantendo o e-mail.

## Regras de negócio

- RN01: Email é obrigatório, normalizado como em `004-sign-up` (RN02). Password é obrigatória; no sign-in não se aplica a política de força, só a presença e o limite de 72 bytes.
- RN02: Só conta com `email_confirmed_at` preenchido recebe sessão.
- RN03: E-mail sem conta e senha incorreta têm a mesma resposta, `401 { "statusCode": 401, "message": "Invalid email or password" }`. Quando o e-mail não existe, a API compara a senha com um hash bcrypt fixo de custo 12, para o tempo de resposta não revelar contas.
- RN04: Conta não confirmada com senha correta responde `403 { "statusCode": 403, "message": "Email not confirmed" }`. Esse aviso só aparece para quem acertou a senha.
- RN05: Cada sign-in bem-sucedido cria uma sessão por `CreateSession` e a sessão anterior da conta deixa de valer (`002-auth-base`, RN06). A última sessão criada é a única válida.
- RN06: Cada sign-in bem-sucedido envia o e-mail `new-session` para a conta. A confirmação de conta (`005-confirm-account`) não envia esse e-mail.
- RN07: Toda rota `/app/*` exige sessão válida, verificada por `GET /api/v1/auth/me` antes de renderizar. Sem sessão válida, o destino é `/auth/sign-in`, substituindo a entrada do histórico.
- RN08: `/auth/sign-in` e `/auth/sign-up` levam a `/app` quando há sessão válida. As demais páginas de `/auth/*` declaram o próprio comportamento na spec que as cria.
- RN09: Depois do sign-in, o destino é sempre `/app`.

## Dados

Usa `users` e `sessions` (`002-auth-base`). Nenhuma tabela nova.

Request:

| Campo      | Tipo   | Obrigatório | Regras                         |
| ---------- | ------ | ----------- | ------------------------------ |
| `email`    | string | Sim         | Formato de e-mail; normalizado |
| `password` | string | Sim         | Não vazia; até 72 bytes        |

Response 200: `{ "sessionToken": "...", "user": { "id", "firstName", "lastName", "email" } }`, igual a `005-confirm-account`.

E-mail (en-US, layout base de `003-email-service`):

| Template      | Assunto                                       | Conteúdo                                                                                                                                                                                                                                                                                                 |
| ------------- | --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `new-session` | "New sign-in to your Agents Personas account" | Saudação com o first name; data e hora do sign-in em UTC (ex.: "December 9, 2026 at 14:32 UTC"); navegador e sistema derivados do `User-Agent`, ou "Unknown device"; aviso de que outras sessões foram encerradas; "If this wasn't you, reset your password from the sign-in page." Sem links com token. |

## Casos de borda e erros

| Situação                                 | Comportamento esperado                                                     | Mensagem ao usuário                                                                 |
| ---------------------------------------- | -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| E-mail vazio ou inválido                 | Erro no campo                                                              | "Email is required." / "Enter a valid email address."                               |
| Senha vazia                              | Erro no campo                                                              | "Password is required."                                                             |
| E-mail sem conta                         | 401 (RN03)                                                                 | "Invalid email or password."                                                        |
| Senha incorreta                          | 401 (RN03)                                                                 | "Invalid email or password."                                                        |
| Conta não confirmada, senha correta      | 403 (RN04)                                                                 | "Confirm your email before signing in. Check your inbox for the confirmation link." |
| `Ada@Example.com ` informado             | Encontra a conta `ada@example.com`                                         | Não se aplica                                                                       |
| Sign-in no dispositivo B com sessão no A | A sessão de A recebe 401 na próxima requisição; A vai para `/auth/sign-in` | Não se aplica                                                                       |
| Dois sign-ins simultâneos da mesma conta | Só uma sessão fica aberta (`002-auth-base`, RN06)                          | Não se aplica                                                                       |
| Falha no envio de `new-session`          | FA03, 200                                                                  | Não se aplica                                                                       |
| `sessionToken` expirado ao abrir `/app`  | FA05                                                                       | Não se aplica                                                                       |
| Rede ou 5xx                              | FA09                                                                       | "Something went wrong. Please try again."                                           |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, dentro do layout público de `/auth/*` (`004-sign-up`).

- **`/auth/sign-in`:**
  - Título (`h1`): "Sign in". Título do documento: "Sign in · Agents Personas".
  - Campos com `<label>` visível: "Email" (`type="email"`, `autocomplete="email"`) e "Password" (`type="password"`, `autocomplete="current-password"`).
  - Botão "Sign in".
  - Abaixo do botão: "Don't have an account?" com o link "Create one" para `/auth/sign-up`.
- **`/auth/sign-up`:** acrescenta "Already have an account?" com o link "Sign in" para `/auth/sign-in`.
- **Estados de `/auth/sign-in`:**
  - Carregando: botão desabilitado com "Signing in…" e `aria-busy`.
  - Erro de campo: igual a `004-sign-up`.
  - Erro de credenciais, conta não confirmada ou erro geral: alerta (`role="alert"`) acima do botão.
  - Sucesso: navegação para `/app`.
  - Vazio: não se aplica.
- **Verificação de sessão em `/app/*`:** enquanto `GET /api/v1/auth/me` não responde, o layout de `/app` mostra um indicador com `role="status"` e o texto acessível "Loading…", sem renderizar o conteúdo privado.
- **Acessibilidade:** foco no primeiro campo inválido ou no alerta; navegação por teclado; foco visível; contraste WCAG AA.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método | Rota                   | Descrição                                                       | Respostas                                                                                                                                                                                            |
| ------ | ---------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/v1/auth/sign-in` | Valida credenciais e cria a sessão (`@Public()`)                | 200 `{ "sessionToken": "...", "user": {...} }`; 401 `{ "statusCode": 401, "message": "Invalid email or password" }`; 403 `{ "statusCode": 403, "message": "Email not confirmed" }`; 400 de validação |
| GET    | `/api/v1/auth/me`      | Já existente (`002-auth-base`); usado pela proteção de `/app/*` | 200 ou 401                                                                                                                                                                                           |

Integração: `EmailService` de `003-email-service` (template `new-session`).

## Requisitos não funcionais

- Performance: `POST /api/v1/auth/sign-in` responde em até 1 s localmente, incluindo o bcrypt, sem contar a latência do provedor de e-mail.
- Segurança: RN02 a RN05. Senha e tokens nunca aparecem em logs. O `User-Agent` vai só no e-mail, não em logs.
- Observabilidade:
  - Log `info` `auth.sign_in` com `outcome` (`success`, `invalid_credentials`, `unconfirmed`) e `userId` quando houver, sem o e-mail.
  - Log `info` `session.created` (já existente) e `session.revoked` com o `sessionId` anterior quando uma sessão é substituída.
  - Métrica contador `auth_sign_in_total` com o atributo `outcome`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [x] CA01: Dado uma conta confirmada, quando faço `POST /api/v1/auth/sign-in` com credenciais válidas (e-mail com maiúsculas e espaços), então recebo 200 com `sessionToken` e `user`, o token autentica em `/api/v1/auth/me` e o `EmailService` falso recebeu `new-session` com data UTC e dispositivo (Vitest + Supertest + PGlite).
- [x] CA02: Dado uma sessão aberta da conta, quando faço sign-in de novo, então o token anterior recebe 401 e só o novo autentica (Vitest + Supertest + PGlite).
- [x] CA03: Dado um e-mail sem conta e, separadamente, uma senha incorreta, quando faço sign-in, então recebo em ambos 401 com "Invalid email or password", nenhuma sessão é criada e nenhum e-mail é enviado (Vitest + Supertest + PGlite).
- [x] CA04: Dado uma conta não confirmada, quando faço sign-in com a senha correta, então recebo 403 com "Email not confirmed", nenhuma sessão é criada e nenhum e-mail é enviado (Vitest + Supertest + PGlite).
- [x] CA05: Dado o `EmailService` falhando, quando faço sign-in válido, então recebo 200 e a sessão existe (Vitest + Supertest + PGlite).
- [x] CA06: Dado a API simulada, quando envio credenciais em `/auth/sign-in` e ela responde 200, então `sessionToken` fica no localStorage e vou para `/app`; quando responde 401, vejo "Invalid email or password." com a senha limpa; quando responde 403, vejo o aviso de confirmação (Vitest + Testing Library e Playwright com `page.route`).
- [x] CA07: Dado nenhum `sessionToken`, ou um token para o qual a API simulada responde 401 em `/auth/me`, quando abro `/app`, então vou para `/auth/sign-in` sem ver o conteúdo privado e o token é removido; e com sessão válida, quando abro `/auth/sign-in` ou `/auth/sign-up`, vou para `/app` (Vitest + Testing Library e Playwright com `page.route`).
- [x] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/auth/sign-in`, então não há rolagem horizontal, os links entre sign-in e sign-up funcionam e o formulário é operável só pelo teclado; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/002-auth-base.md`: `CreateSession`, guard, `/api/v1/auth/me`, cliente HTTP e `useCurrentUser`.
- `.specs/003-email-service.md`: `EmailService` e comportamento em falha.
- `.specs/004-sign-up.md`: layout público, normalização de e-mail e formato de erro de validação.
- `.specs/005-confirm-account.md`: formato da resposta com `sessionToken`.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
- Specs que dependem desta: `007-sign-out`, `008-forgot-password`, `010-resend-confirmation`.
