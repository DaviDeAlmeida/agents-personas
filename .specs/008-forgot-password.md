# Esqueci a senha (forgot-password)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Pronta          |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-09      |
| Módulos       | auth (API); APP |

## Contexto

Quem esquece a senha precisa de um jeito seguro de voltar à conta. A pessoa informa o e-mail e, se existir uma conta com ele, recebe um link para a página de redefinição, tratada por `009-reset-password`. A resposta não pode revelar se o e-mail tem conta.

## Objetivo

A pessoa informa o e-mail em `/auth/forgot-password` e, se a conta existe, recebe o link `APP_URL/auth/reset-password?token=<token>`, válido por 1 h. Saberemos que funcionou quando:

- Para um e-mail com conta, um token `password_reset` é gravado (só o hash) e o e-mail `password-reset` é enviado.
- Para um e-mail sem conta, nada é gravado nem enviado.
- A resposta da API é a mesma nos dois casos, inclusive no tempo de resposta.

## Escopo

### Dentro

- Caso de uso `RequestPasswordReset` e endpoint `POST /api/v1/auth/forgot-password` (`@Public()`).
- E-mail `password-reset`.
- Página `/auth/forgot-password`.
- Link "Forgot password?" em `/auth/sign-in`.

### Fora

- Página de redefinição, troca da senha, revogação da sessão e e-mail de senha redefinida: cobertos por `009-reset-password`.
- Alterar a senha estando autenticada (página de perfil): fora desta leva.
- Rate limit: fora desta leva (dívida na `.adrs/0001-own-authentication.md`).

## Atores e permissões

| Ator                     | Pode                                                 | Não pode                        |
| ------------------------ | ---------------------------------------------------- | ------------------------------- |
| Visitante (sem sessão)   | Pedir o link de redefinição para um e-mail           | Descobrir se o e-mail tem conta |
| Pessoa com sessão válida | Não se aplica: `/auth/forgot-password` leva a `/app` | Não se aplica                   |

## Fluxos

### Fluxo principal

1. A pessoa, em `/auth/sign-in`, ativa "Forgot password?" e abre `/auth/forgot-password`.
2. Preenche Email e envia.
3. O APP valida o campo e chama `POST /api/v1/auth/forgot-password`.
4. A API normaliza o e-mail e encontra a conta (confirmada ou não).
5. A API gera o token `password_reset`, apaga os tokens `password_reset` não usados da conta e grava o hash com validade de 1 h.
6. A API responde 202 com a mensagem neutra e, depois de responder, envia o e-mail `password-reset`.
7. O APP troca o formulário pela confirmação "Check your email".

### Fluxos alternativos

- FA01: E-mail sem conta → nada é gravado nem enviado; a API responde 202 igual ao fluxo principal.
- FA02: Conta não confirmada → segue o fluxo principal; a redefinição em `009-reset-password` também confirma a conta.
- FA03: Falha no envio do e-mail → log de erro (`003-email-service`); a resposta já foi 202.
- FA04: Campo inválido → erro no campo sem chamar a API; body inválido na API → 400 no formato de `004-sign-up`, RN10.
- FA05: Falha de rede ou 5xx → "Something went wrong. Please try again.", mantendo o e-mail.
- FA06: A pessoa abre `/auth/forgot-password` com sessão válida → o APP leva a `/app`.

## Regras de negócio

- RN01: Email é obrigatório e normalizado como em `004-sign-up` (RN02).
- RN02: A resposta é sempre `202 { "message": "If an account exists for this email, we sent a password reset link." }` quando o body é válido, exista ou não a conta.
- RN03: A API responde antes de enviar o e-mail; o envio acontece depois da resposta, para o tempo de resposta não revelar contas.
- RN04: O token tem 32 bytes de `crypto.randomBytes` em base64url; `user_tokens` guarda só o SHA-256 dele, com `purpose = password_reset` e `expires_at` = criação + 1 h.
- RN05: Emitir um token apaga os tokens `password_reset` não usados da mesma conta (`004-sign-up`, RN08). Só o link mais recente funciona.
- RN06: O link é `APP_URL/auth/reset-password?token=<token>`.
- RN07: Contas confirmadas e não confirmadas recebem o link.
- RN08: Pedir o link não altera a senha nem a sessão atual da conta.

## Dados

Usa `users` (`002-auth-base`) e `user_tokens` (`004-sign-up`, `purpose = password_reset`). Nenhuma tabela nova.

Request:

| Campo   | Tipo   | Obrigatório | Regras                         |
| ------- | ------ | ----------- | ------------------------------ |
| `email` | string | Sim         | Formato de e-mail; normalizado |

E-mail (en-US, layout base de `003-email-service`):

| Template         | Assunto                               | Conteúdo                                                                                                                                                                             |
| ---------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `password-reset` | "Reset your Agents Personas password" | Saudação com o first name; botão "Reset password" com o link de RN06; aviso de validade de 1 h; "If you didn't request this, you can ignore this email. Your password won't change." |

## Casos de borda e erros

| Situação                                 | Comportamento esperado                      | Mensagem ao usuário                        |
| ---------------------------------------- | ------------------------------------------- | ------------------------------------------ |
| E-mail vazio                             | Erro no campo                               | "Email is required."                       |
| E-mail com formato inválido              | Erro no campo                               | "Enter a valid email address."             |
| E-mail sem conta                         | FA01, 202                                   | "Check your email" (mesma tela do sucesso) |
| Dois pedidos seguidos para a mesma conta | Só o link do segundo pedido funciona (RN05) | "Check your email"                         |
| Falha do provedor de e-mail              | FA03, 202                                   | "Check your email"                         |
| Rede ou 5xx                              | FA05                                        | "Something went wrong. Please try again."  |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, dentro do layout público de `/auth/*` (`004-sign-up`).

- **`/auth/sign-in`:** acrescenta o link "Forgot password?" logo abaixo do campo Password.
- **`/auth/forgot-password`:**
  - Título (`h1`): "Forgot your password?". Título do documento: "Forgot password · Agents Personas".
  - Texto: "Enter your email and we'll send you a link to reset your password."
  - Campo "Email" (`type="email"`, `autocomplete="email"`), com `<label>` visível.
  - Botão "Send reset link".
  - Link "Back to sign in" para `/auth/sign-in`.
- **Estados:**
  - Carregando: botão desabilitado com "Sending…" e `aria-busy`.
  - Erro de campo e erro geral: iguais a `004-sign-up`.
  - Sucesso: o card troca o formulário por `h1` "Check your email" e o texto "If an account exists for <email>, you'll receive a password reset link. The link expires in 1 hour.", com o link "Back to sign in".
  - Vazio: não se aplica.
- **Acessibilidade:** foco no `h1` ao mostrar o sucesso; navegação por teclado; foco visível; contraste WCAG AA.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método | Rota                           | Descrição                                | Respostas                                                                                                    |
| ------ | ------------------------------ | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| POST   | `/api/v1/auth/forgot-password` | Pede o link de redefinição (`@Public()`) | 202 `{ "message": "If an account exists for this email, we sent a password reset link." }`; 400 de validação |

Integração: `EmailService` de `003-email-service` (template `password-reset`).

## Requisitos não funcionais

- Performance: o endpoint responde em até 300 ms localmente, com ou sem conta (RN03).
- Segurança: RN02 a RN05. Token nunca aparece em logs.
- Observabilidade:
  - Log `info` `auth.password_reset_requested` com `outcome` (`issued`, `no_account`) e `userId` quando houver, sem o e-mail.
  - Métrica contador `auth_password_reset_request_total` com o atributo `outcome`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado uma conta confirmada, quando faço `POST /api/v1/auth/forgot-password` com o e-mail (com maiúsculas e espaços), então recebo 202 com a mensagem neutra, `user_tokens` tem um token `password_reset` só com o hash e `expires_at` = criação + 1 h, e o `EmailService` falso recebeu `password-reset` com o link `APP_URL/auth/reset-password?token=<token>` (Vitest + Supertest + PGlite).
- [ ] CA02: Dado um e-mail sem conta, quando faço o pedido, então recebo a mesma resposta 202, nenhum token é gravado e nenhum e-mail é enviado (Vitest + Supertest + PGlite).
- [ ] CA03: Dado uma conta não confirmada, quando faço o pedido, então o token é gravado e o e-mail é enviado como no CA01 (Vitest + Supertest + PGlite).
- [ ] CA04: Dado dois pedidos seguidos para a mesma conta, quando inspeciono `user_tokens`, então só existe o token `password_reset` do segundo pedido (Vitest + PGlite).
- [ ] CA05: Dado o `EmailService` lento ou falhando, quando faço o pedido, então a resposta 202 chega sem esperar o envio, e a senha e a sessão atual da conta não mudam (Vitest + Supertest + PGlite).
- [ ] CA06: Dado a página `/auth/sign-in`, quando ativo "Forgot password?", então vou para `/auth/forgot-password`; e quando envio um e-mail com a API simulada respondendo 202, vejo "Check your email" com o e-mail informado (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA07: Dado e-mail vazio ou inválido, quando envio o formulário, então vejo o erro no campo e nenhuma requisição é feita; e com sessão válida, quando abro `/auth/forgot-password`, vou para `/app` (Vitest + Testing Library).
- [ ] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/auth/forgot-password`, então não há rolagem horizontal e o formulário é operável só pelo teclado; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/002-auth-base.md`: regras de segurança e `users`.
- `.specs/003-email-service.md`: `EmailService`.
- `.specs/004-sign-up.md`: `user_tokens`, normalização de e-mail, layout público e erro de validação.
- `.specs/006-sign-in.md`: página de sign-in e redirecionamento de quem tem sessão.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
- Spec que depende desta: `009-reset-password`.
