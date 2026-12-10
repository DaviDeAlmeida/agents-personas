# Sair (sign-out)

| Campo         | Valor           |
| ------------- | --------------- |
| Status        | Implementada    |
| Criada em     | 2026-12-09      |
| Atualizada em | 2026-12-10      |
| Módulos       | auth (API); APP |

## Contexto

Com o sign-in (`006-sign-in`), a pessoa tem uma sessão válida por até 7 dias. Ela precisa poder encerrar essa sessão quando quiser, por exemplo num computador compartilhado. Sair revoga a sessão atual na API e remove o token do navegador.

## Objetivo

A pessoa clica em "Sign out" no header de `/app` e volta para `/auth/sign-in` sem sessão. Saberemos que funcionou quando:

- A sessão atual tem `revoked_at` preenchido e o token recebe 401 em qualquer endpoint privado.
- O `sessionToken` é removido do localStorage e o cache do TanStack Query é limpo.

## Escopo

### Dentro

- Caso de uso `SignOut` e endpoint `POST /api/v1/auth/sign-out` (privado).
- Botão "Sign out" no header do layout de `/app`.
- Limpeza do token e do cache no APP e navegação para `/auth/sign-in`.

### Fora

- Sair de todos os dispositivos: não se aplica, porque só existe uma sessão válida por conta (`002-auth-base`, RN06).
- E-mail de aviso de saída: fora desta leva.
- Saída automática por inatividade: fora desta leva. A sessão expira em 7 dias (`002-auth-base`, RN05).

## Atores e permissões

| Ator                     | Pode                           | Não pode                       |
| ------------------------ | ------------------------------ | ------------------------------ |
| Pessoa com sessão válida | Revogar a própria sessão atual | Revogar sessão de outra conta  |
| Visitante (sem sessão)   | Não se aplica                  | Chamar o endpoint (recebe 401) |

## Fluxos

### Fluxo principal

1. A pessoa, em `/app`, ativa o botão "Sign out" no header.
2. O APP chama `POST /api/v1/auth/sign-out` com o Bearer da sessão.
3. A API preenche `revoked_at` da sessão do token e responde 204.
4. O APP remove `sessionToken` do localStorage, limpa o cache do TanStack Query e navega para `/auth/sign-in`, substituindo a entrada do histórico.

### Fluxos alternativos

- FA01: A API responde 401 (sessão já revogada ou expirada) → o APP segue o passo 4 normalmente.
- FA02: Falha de rede ou 5xx → o APP segue o passo 4 mesmo assim (a saída local sempre acontece); a sessão no servidor continua até expirar ou ser substituída, e o APP registra o erro no console.
- FA03: A pessoa usa "voltar" do navegador depois de sair → a proteção de `/app/*` (`006-sign-in`) leva a `/auth/sign-in`.

## Regras de negócio

- RN01: `POST /api/v1/auth/sign-out` revoga só a sessão do token enviado.
- RN02: O endpoint é privado: sem sessão válida, o guard responde 401 (`002-auth-base`, RN09).
- RN03: A saída no APP sempre remove o token, limpa o cache e leva a `/auth/sign-in`, qualquer que seja a resposta da API.
- RN04: Enquanto a chamada está em andamento, o botão fica desabilitado, para não haver chamadas repetidas.

## Dados

Usa `sessions` (`002-auth-base`): só preenche `revoked_at`. Nenhuma tabela nova. O endpoint não tem body.

## Casos de borda e erros

| Situação                                                         | Comportamento esperado                 | Mensagem ao usuário |
| ---------------------------------------------------------------- | -------------------------------------- | ------------------- |
| Sessão já revogada ou expirada                                   | 401 da API; APP sai normalmente (FA01) | Não se aplica       |
| Rede ou 5xx                                                      | APP sai localmente (FA02)              | Não se aplica       |
| Duplo clique no botão                                            | Uma única chamada (RN04)               | Não se aplica       |
| Sair num dispositivo com sessão já substituída por outro sign-in | 401; APP sai normalmente (FA01)        | Não se aplica       |

## Interface

Seguir `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.

- **Header do layout de `/app`:** botão "Sign out" (componente Button do shadcn/ui, variante secundária) alinhado à direita do nome "Agents Personas".
- **Estados do botão:**
  - Padrão: "Sign out".
  - Carregando: desabilitado, com "Signing out…" e `aria-busy`.
  - Sucesso e erro: navegação para `/auth/sign-in` (RN03); não há mensagem de erro.
- **Acessibilidade:** é um `<button>` real, alcançável por teclado, com foco visível e contraste WCAG AA.
- **Responsividade:** o header não gera rolagem horizontal em 360 px, 768 px e 1280 px; o botão continua visível no mobile.

## API e integrações

| Método | Rota                    | Descrição                       | Respostas                                                             |
| ------ | ----------------------- | ------------------------------- | --------------------------------------------------------------------- |
| POST   | `/api/v1/auth/sign-out` | Revoga a sessão atual (privado) | 204 sem corpo; 401 `{ "statusCode": 401, "message": "Unauthorized" }` |

## Requisitos não funcionais

- Performance: o endpoint responde em até 200 ms localmente.
- Segurança: RN01 a RN03. O token nunca aparece em logs.
- Observabilidade:
  - Log `info` `auth.sign_out` com `userId` e `sessionId`.
  - Métrica contador `auth_sign_out_total`.
- Acessibilidade e responsividade: conforme a seção **Interface**.

## Critérios de aceite

- [x] CA01: Dado uma sessão válida, quando faço `POST /api/v1/auth/sign-out` com o token, então recebo 204, a sessão tem `revoked_at` e o mesmo token recebe 401 em `GET /api/v1/auth/me` (Vitest + Supertest + PGlite).
- [x] CA02: Dado nenhum token, ou um token já revogado, quando faço `POST /api/v1/auth/sign-out`, então recebo 401 (Vitest + Supertest + PGlite).
- [x] CA03: Dado duas contas com sessão, quando uma delas sai, então a sessão da outra continua válida (Vitest + Supertest + PGlite).
- [x] CA04: Dado a pessoa em `/app` com a API simulada respondendo 204, quando ativo "Sign out", então `sessionToken` sai do localStorage, o cache é limpo e vou para `/auth/sign-in` (Vitest + Testing Library e Playwright com `page.route`).
- [x] CA05: Dado a API simulada respondendo 401 ou 500, ou a rede falhando, quando ativo "Sign out", então também saio localmente e vou para `/auth/sign-in` (Vitest + Testing Library).
- [x] CA06: Dado que saí, quando uso "voltar" do navegador para `/app`, então vou para `/auth/sign-in` sem ver o conteúdo privado (Playwright com `page.route`).
- [x] CA07: Dado um duplo clique em "Sign out", quando inspeciono as requisições, então houve uma única chamada ao endpoint (Vitest + Testing Library).
- [x] CA08: Dado larguras de 360 px, 768 px e 1280 px, quando abro `/app`, então o botão "Sign out" está visível, é operável por teclado e não há rolagem horizontal; e os comandos de `.docs/QA.md` passam (Playwright).

## Questões em aberto

Nenhuma.

## Referências

- `.specs/001-platform-conventions.md`: layout e header de `/app`.
- `.specs/002-auth-base.md`: `sessions`, guard e cliente HTTP.
- `.specs/006-sign-in.md`: proteção de `/app/*`.
- `.docs/DESIGN.md` e `.docs/DESIGN_SYSTEM.md`.
