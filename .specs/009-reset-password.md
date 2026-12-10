# Redefinir senha (reset-password)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Pronta          |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-09      |
| Módulos       | auth (API); APP |

## Contexto

Depois de pedir a redefinição (`008-forgot-password`), a pessoa recebe o link `APP_URL/auth/reset-password?token=<token>`. Na página, ela informa a nova senha e a confirmação. Com o token válido e as senhas iguais, a senha é trocada, a sessão ativa é revogada, a pessoa recebe um e-mail avisando da troca e volta para o sign-in.

## Objetivo

A pessoa redefine a senha pelo link e entra de novo com a senha nova. Saberemos que funcionou quando:

- `users.password_hash` muda para o hash da nova senha e o token é marcado como usado.
- A sessão aberta da conta é revogada.
- O e-mail `password-changed` é enviado e o APP vai para `/auth/sign-in` com a mensagem de sucesso.

## Escopo

### Dentro

- Caso de uso `ResetPassword` e endpoint `POST /api/v1/auth/reset-password` (`@Public()`).
- E-mail `password-changed`.
- Página `/auth/reset-password` com nova senha e confirmação.
- Mensagem de sucesso em `/auth/sign-in` depois da redefinição.

### Fora

- Pedir o link: coberto por `008-forgot-password`.
- Alterar a senha estando autenticada: fora desta leva.
- Impedir o reuso de senhas anteriores: fora desta leva.
- Entrar automaticamente depois de redefinir: fora (o pedido manda ir para o sign-in).

## Atores e permissões

| Ator                 | Pode                                          | Não pode                                   |
| -------------------- | --------------------------------------------- | ------------------------------------------ |
| Visitante com o link | Definir nova senha para a conta dona do token | Redefinir outra conta ou reutilizar o link |

## Fluxos

### Fluxo principal

1. A pessoa clica no link do e-mail e abre `/auth/reset-password?token=<token>`.
2. Preenche New password e Confirm new password e envia.
3. O APP valida a política de senha e a igualdade dos campos, e chama `POST /api/v1/auth/reset-password` com `{ token, password, passwordConfirmation }`.
4. A API valida o body, calcula o SHA-256 do token e encontra o registro de `user_tokens` com `purpose = password_reset`, `used_at` nulo e `expires_at` no futuro.
5. Na mesma transação, a API grava o novo hash bcrypt, preenche `used_at` do token, preenche `email_confirmed_at` se estiver nulo e revoga a sessão aberta da conta.
6. A API responde 200 e envia o e-mail `password-changed`.
7. O APP remove `sessionToken` do localStorage, limpa o cache do TanStack Query e navega para `/auth/sign-in`, substituindo a entrada do histórico, com a mensagem "Your password has been reset. Sign in with your new password."

### Fluxos alternativos

- FA01: URL sem `token` → o APP mostra o estado de link inválido, sem formulário.
- FA02: Token desconhecido, usado, expirado ou de outra finalidade → a API responde 400 "Invalid or expired link"; o APP mostra o estado de link inválido.
- FA03: Senhas diferentes ou fora da política → erro no campo sem chamar a API; se a API receber, responde 400 no formato de `004-sign-up`, RN10.
- FA04: Conta não confirmada → a redefinição também confirma a conta (passo 5).
- FA05: Falha no envio do e-mail → a senha continua trocada e a resposta continua 200 (`003-email-service`, RN03).
- FA06: Falha de rede ou 5xx → "Something went wrong. Please try again.", mantendo os campos.
- FA07: Pessoa com sessão válida abre o link → a página funciona normalmente (não redireciona para `/app`); ao concluir, segue o passo 7.

## Regras de negócio

- RN01: New password segue a política de senha de `004-sign-up` (RN04).
- RN02: Confirm new password deve ser igual a New password, caractere por caractere. A API também valida a igualdade.
- RN03: O token só vale com `purpose = password_reset`, `used_at` nulo e `expires_at` maior que o instante atual. Todo token inválido responde `400 { "statusCode": 400, "message": "Invalid or expired link" }`, sem indicar o motivo.
- RN04: Trocar a senha, consumir o token, confirmar a conta (quando não confirmada) e revogar a sessão aberta acontecem na mesma transação; um token nunca é usado duas vezes.
- RN05: A nova senha é guardada só como hash bcrypt com custo 12.
- RN06: Depois da redefinição, toda sessão da conta fica revogada; a pessoa precisa entrar de novo em `/auth/sign-in`.
- RN07: Cada redefinição bem-sucedida envia o e-mail `password-changed`.
- RN08: A redefinição não cria sessão.

## Dados

Usa `users`, `sessions` (`002-auth-base`) e `user_tokens` (`004-sign-up`). Nenhuma tabela nova.

Request:

| Campo                  | Tipo   | Obrigatório | Regras                        |
| ---------------------- | ------ | ----------- | ----------------------------- |
| `token`                | string | Sim         | Não vazio; até 128 caracteres |
| `password`             | string | Sim         | RN01                          |
| `passwordConfirmation` | string | Sim         | Igual a `password` (RN02)     |

Response 200: `{ "message": "Your password has been reset." }`.

E-mail (en-US, layout base de `003-email-service`):

| Template           | Assunto                                     | Conteúdo                                                                                                                                                                                                                   |
| ------------------ | ------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `password-changed` | "Your Agents Personas password was changed" | Saudação com o first name; data e hora da troca em UTC; aviso de que todas as sessões foram encerradas; "If you didn't make this change, reset your password again from the sign-in page right away." Sem links com token. |

## Casos de borda e erros

| Situação                                     | Comportamento esperado                                                                         | Mensagem ao usuário                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| New password vazio                           | Erro no campo                                                                                  | "Password is required."                             |
| New password fora da política                | Erro no campo                                                                                  | Mensagens de `004-sign-up` para senha               |
| Confirm new password vazio                   | Erro no campo                                                                                  | "Confirm your new password."                        |
| Senhas diferentes                            | Erro no campo de confirmação                                                                   | "Passwords don't match."                            |
| URL sem `token`                              | FA01                                                                                           | "This link is invalid or has expired."              |
| Token usado, expirado ou desconhecido        | FA02, 400                                                                                      | "This link is invalid or has expired."              |
| Dois envios simultâneos com o mesmo token    | Só um troca a senha; o outro recebe 400 (RN04)                                                 | O segundo vê "This link is invalid or has expired." |
| Conta com sessão aberta em outro dispositivo | A sessão é revogada (RN06); o outro dispositivo vai para `/auth/sign-in` na próxima requisição | Não se aplica                                       |
| Falha do provedor de e-mail                  | FA05, 200                                                                                      | Mensagem de sucesso no sign-in                      |
| Rede ou 5xx                                  | FA06                                                                                           | "Something went wrong. Please try again."           |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`, dentro do layout público de `/auth/*` (`004-sign-up`).

- **`/auth/reset-password`:**
  - Título (`h1`): "Reset your password". Título do documento: "Reset password · Agents Personas".
  - Campos com `<label>` visível: "New password" (`type="password"`, `autocomplete="new-password"`, texto de ajuda da política) e "Confirm new password" (`type="password"`, `autocomplete="new-password"`).
  - Botão "Reset password".
- **Estados:**
  - Carregando: botão desabilitado com "Resetting…" e `aria-busy`.
  - Erro de campo e erro geral: iguais a `004-sign-up`.
  - Link inválido (FA01, FA02): `h1` "This link is invalid or has expired." e o link "Request a new link" para `/auth/forgot-password`, sem formulário.
  - Sucesso: navegação para `/auth/sign-in`.
  - Vazio: não se aplica.
- **`/auth/sign-in` depois da redefinição:** alerta de sucesso (`role="status"`) acima do formulário com "Your password has been reset. Sign in with your new password."; o alerta não aparece ao abrir `/auth/sign-in` diretamente.
- **Acessibilidade:** foco no primeiro campo inválido ou no `h1` do estado de link inválido; navegação por teclado; foco visível; contraste WCAG AA.
- **Responsividade:** sem rolagem horizontal em 360 px, 768 px e 1280 px.

## API e integrações

| Método | Rota                          | Descrição                              | Respostas                                                                                                                                 |
| ------ | ----------------------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| POST   | `/api/v1/auth/reset-password` | Troca a senha pelo token (`@Public()`) | 200 `{ "message": "Your password has been reset." }`; 400 `{ "statusCode": 400, "message": "Invalid or expired link" }`; 400 de validação |

Integração: `EmailService` de `003-email-service` (template `password-changed`).

## Requisitos não funcionais

- Performance: o endpoint responde em até 1 s localmente, incluindo o bcrypt, sem contar a latência do provedor de e-mail.
- Segurança: RN03 a RN06. Senha e tokens nunca aparecem em logs. O APP remove o token de redefinição do histórico ao sair da página (passo 7).
- Observabilidade:
  - Log `info` `auth.password_reset` com `userId`, `confirmedEmail` (booleano) e `revokedSessions` (número).
  - Log `warn` `auth.password_reset_rejected` com `reason` interno (`unknown`, `used`, `expired`), sem o token.
  - Métrica contador `auth_password_reset_total` com o atributo `outcome` (`reset`, `rejected`).
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [ ] CA01: Dado uma conta confirmada com token `password_reset` válido, quando faço `POST /api/v1/auth/reset-password` com senhas válidas e iguais, então recebo 200, o sign-in funciona com a nova senha e falha com a antiga, o token tem `used_at` e o `EmailService` falso recebeu `password-changed` (Vitest + Supertest + PGlite).
- [ ] CA02: Dado a conta com uma sessão aberta, quando redefino a senha, então o token dessa sessão recebe 401 em `GET /api/v1/auth/me` e nenhuma sessão nova é criada (Vitest + Supertest + PGlite).
- [ ] CA03: Dado uma conta não confirmada com token válido, quando redefino a senha, então `email_confirmed_at` é preenchido e o sign-in com a nova senha responde 200 (Vitest + Supertest + PGlite).
- [ ] CA04: Dado um token usado, um expirado, um desconhecido e um de `email_confirmation`, quando chamo o endpoint com cada um, então recebo 400 "Invalid or expired link" e a senha não muda (Vitest + Supertest + PGlite).
- [ ] CA05: Dado senhas diferentes ou fora da política, quando chamo o endpoint, então recebo 400 no formato de validação e o token continua sem `used_at` (Vitest + Supertest + PGlite).
- [ ] CA06: Dado a página com `?token=abc` e a API simulada respondendo 200, quando envio senhas válidas e iguais, então `sessionToken` sai do localStorage, vou para `/auth/sign-in` e vejo "Your password has been reset. Sign in with your new password." (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA07: Dado senhas diferentes, quando envio, então vejo "Passwords don't match." e nenhuma requisição é feita; e dado a URL sem `token` ou a API simulada respondendo 400 "Invalid or expired link", vejo "This link is invalid or has expired." com o link "Request a new link" (Vitest + Testing Library e Playwright com `page.route`).
- [ ] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/auth/reset-password?token=abc`, então não há rolagem horizontal e o formulário é operável só pelo teclado; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/002-auth-base.md`: `sessions`, regras de segurança.
- `.specs/003-email-service.md`: `EmailService`.
- `.specs/004-sign-up.md`: política de senha, `user_tokens`, layout público e erro de validação.
- `.specs/006-sign-in.md`: página de sign-in.
- `.specs/008-forgot-password.md`: emissão do token e link de redefinição.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
