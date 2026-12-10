# Confirmar conta (confirm-account)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Pronta          |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-09      |
| Módulos       | auth (API); APP |

## Contexto

Depois do sign-up (`004-sign-up`), a pessoa recebe o e-mail `account-confirmation` com o link `APP_URL/auth/confirm-account?token=<token>`. Ao clicar, a conta deve ser confirmada, uma sessão deve ser criada e a pessoa deve chegar à Home já autenticada, sem digitar a senha.

## Objetivo

Abrir o link de confirmação confirma a conta e leva a pessoa a `/app` com sessão. Saberemos que funcionou quando:

- `users.email_confirmed_at` é preenchido e o token é marcado como usado.
- A API devolve um token de sessão criado por `CreateSession` (`002-auth-base`).
- O APP guarda o token em `sessionToken` e navega para `/app`.

## Escopo

### Dentro

- Caso de uso `ConfirmAccount` e endpoint `POST /api/v1/auth/confirm-account` (`@Public()`).
- Página `/auth/confirm-account`, que lê o `token` da URL e confirma automaticamente ao abrir.
- Gravação do token de sessão no localStorage e navegação para `/app`.

### Fora

- E-mail de nova sessão: só no sign-in, coberto por `006-sign-in`.
- Pedir um novo link de confirmação: coberto por `010-resend-confirmation`, que acrescenta o link "Request a new link" ao estado de erro desta página.
- Proteção de `/app/*`: coberta por `006-sign-in`.

## Atores e permissões

| Ator                 | Pode                                             | Não pode                                   |
| -------------------- | ------------------------------------------------ | ------------------------------------------ |
| Visitante com o link | Confirmar a conta dona do token e receber sessão | Confirmar outra conta ou reutilizar o link |

## Fluxos

### Fluxo principal

1. A pessoa clica no link do e-mail e abre `/auth/confirm-account?token=<token>`.
2. O APP mostra "Confirming your account…" e chama `POST /api/v1/auth/confirm-account` com `{ token }` uma única vez.
3. A API calcula o SHA-256 do token e encontra o registro de `user_tokens` com `purpose = email_confirmation`, `used_at` nulo e `expires_at` no futuro.
4. Na mesma transação, a API preenche `used_at` do token e `email_confirmed_at` da conta.
5. A API chama `CreateSession` e responde 200 com o token de sessão e os dados da conta.
6. O APP grava `sessionToken` no localStorage, atualiza o cache de `useCurrentUser` e navega para `/app` substituindo a entrada do histórico (o link com token não fica no "voltar").

### Fluxos alternativos

- FA01: URL sem `token` → o APP não chama a API e mostra o estado de link inválido.
- FA02: Token desconhecido, já usado ou expirado → a API responde 400 com a mensagem genérica (RN03); o APP mostra o estado de link inválido.
- FA03: A conta já estava confirmada (token ainda válido de antes, cenário de corrida) → o token é marcado como usado, `email_confirmed_at` não muda e o fluxo segue do passo 5.
- FA04: Falha de rede ou 5xx → o APP mostra o erro geral com o botão "Try again", que repete a chamada.

## Regras de negócio

- RN01: O token só confirma se tem `purpose = email_confirmation`, `used_at` nulo e `expires_at` maior que o instante atual.
- RN02: Consumir o token e confirmar a conta acontecem na mesma transação; um token nunca confirma duas vezes, mesmo com requisições simultâneas.
- RN03: Todo token inválido (desconhecido, usado, expirado ou de outra finalidade) responde 400 com `{ "statusCode": 400, "message": "Invalid or expired link" }`, sem indicar o motivo.
- RN04: A confirmação cria a sessão por `CreateSession`, que revoga qualquer sessão anterior da conta (`002-auth-base`, RN06).
- RN05: A confirmação não envia e-mail de nova sessão.
- RN06: O APP chama o endpoint uma única vez por carregamento da página, inclusive com o `StrictMode` do React.
- RN07: Body inválido (sem `token` ou `token` vazio) responde 400 no formato de `004-sign-up`, RN10.
- RN08: A página `/auth/confirm-account` funciona com ou sem sessão válida no navegador: não redireciona para `/app` antes de confirmar. Se a confirmação der certo, o novo token substitui o anterior no localStorage.

## Dados

Usa `users` e `sessions` (`002-auth-base`) e `user_tokens` (`004-sign-up`). Nenhuma tabela nova.

Request:

| Campo   | Tipo   | Obrigatório | Regras                        |
| ------- | ------ | ----------- | ----------------------------- |
| `token` | string | Sim         | Não vazio; até 128 caracteres |

Response 200:

| Campo          | Tipo   | Regras                                          |
| -------------- | ------ | ----------------------------------------------- |
| `sessionToken` | string | Token de sessão em texto puro, entregue uma vez |
| `user`         | object | `{ id, firstName, lastName, email }`            |

## Casos de borda e erros

| Situação                                  | Comportamento esperado                              | Mensagem ao usuário                                           |
| ----------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------- |
| URL sem `token`                           | FA01, sem chamada à API                             | "This link is invalid or has expired."                        |
| Token desconhecido, usado ou expirado     | FA02, 400                                           | "This link is invalid or has expired."                        |
| Token de `password_reset` usado aqui      | 400 (RN03)                                          | "This link is invalid or has expired."                        |
| Duas abas abrem o mesmo link              | Só uma confirma e recebe sessão; a outra recebe 400 | A segunda aba vê "This link is invalid or has expired."       |
| Pessoa já tem sessão em outro dispositivo | A sessão anterior é revogada (RN04)                 | Não se aplica                                                 |
| Rede ou 5xx                               | FA04                                                | "Something went wrong. Please try again." e botão "Try again" |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, dentro do layout público de `/auth/*` (`004-sign-up`).

- **`/auth/confirm-account`** — título do documento "Confirm your account · Agents Personas".
- **Estados:**
  - Carregando: `h1` "Confirming your account…" e um indicador de progresso com `role="status"`.
  - Sucesso: navegação imediata para `/app`, sem tela intermediária.
  - Link inválido (FA01, FA02): `h1` "This link is invalid or has expired." e o link "Create an account" para `/auth/sign-up`.
  - Erro geral (FA04): `h1` "Something went wrong." , texto "Please try again." e o botão "Try again".
  - Vazio: não se aplica.
- **Acessibilidade:** mudança de estado anunciada por região `aria-live="polite"`; foco no `h1` ao trocar de estado; foco visível nos links e botões.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método | Rota                           | Descrição                                      | Respostas                                                                                                                                                                                                                     |
| ------ | ------------------------------ | ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/v1/auth/confirm-account` | Confirma a conta e cria a sessão (`@Public()`) | 200 `{ "sessionToken": "...", "user": { "id": "uuid", "firstName": "Ada", "lastName": "Lovelace", "email": "ada@example.com" } }`; 400 `{ "statusCode": 400, "message": "Invalid or expired link" }`; 400 de validação (RN07) |

## Requisitos não funcionais

- Performance: o endpoint responde em até 300 ms localmente.
- Segurança: RN01 a RN04. O token de confirmação e o de sessão nunca aparecem em logs. O APP remove o token da URL do histórico (passo 6).
- Observabilidade:
  - Log `info` `auth.account_confirmed` com `userId`.
  - Log `warn` `auth.confirmation_rejected` sem o token nem o motivo detalhado para o cliente; o log interno traz `reason` (`unknown`, `used`, `expired`).
  - Métrica contador `auth_account_confirmation_total` com o atributo `outcome` (`confirmed`, `rejected`).
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado uma conta não confirmada com token válido, quando faço `POST /api/v1/auth/confirm-account` com o token, então recebo 200 com `sessionToken` e `user`, `email_confirmed_at` foi preenchido, o token tem `used_at` e o `sessionToken` autentica em `GET /api/v1/auth/me` (Vitest + Supertest + PGlite).
- [ ] CA02: Dado o mesmo token já usado, quando repito a chamada, então recebo 400 com "Invalid or expired link" (Vitest + Supertest + PGlite).
- [ ] CA03: Dado um token com `expires_at` no passado, um token desconhecido e um token de `password_reset`, quando chamo o endpoint com cada um, então recebo 400 com "Invalid or expired link" e a conta continua não confirmada (Vitest + Supertest + PGlite).
- [ ] CA04: Dado a conta com uma sessão aberta, quando confirmo, então a sessão anterior recebe 401 e só a nova autentica (Vitest + Supertest + PGlite).
- [ ] CA05: Dado a confirmação bem-sucedida, quando inspeciono o `EmailService` falso, então nenhum e-mail foi enviado (Vitest).
- [ ] CA06: Dado a API simulada respondendo 200, quando abro `/auth/confirm-account?token=abc`, então uma única chamada é feita, `sessionToken` fica no localStorage e a URL vira `/app` sem o link de confirmação no histórico (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA07: Dado a API simulada respondendo 400, ou a URL sem `token`, quando abro a página, então vejo "This link is invalid or has expired." e o link "Create an account"; e com a API respondendo 500, vejo "Try again", que repete a chamada (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro a página em cada estado, então não há rolagem horizontal; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/002-auth-base.md`: `CreateSession`, `sessions`, cliente HTTP e `useCurrentUser`.
- `.specs/004-sign-up.md`: `user_tokens`, link de confirmação, layout público e formato de erro de validação.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
- Specs que dependem desta: `006-sign-in`, `010-resend-confirmation`.
