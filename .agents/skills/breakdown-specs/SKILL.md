---
name: breakdown-specs
description: Quebra um prompt grande (um módulo ou um conjunto de features, ex.: autenticação, produtos, usuários) em várias specs pequenas e ordenadas em ./.specs, uma feature por spec, criando cada uma com a skill create-spec. Não planeja nem implementa. Use quando o pedido do usuário cobrir mais de uma feature ou fluxo, ou quando ele pedir para quebrar, dividir ou fatiar um prompt em specs (ex.: "breakdown-specs autenticação com sign in, sign up, confirmar conta e esqueci a senha").
---

# Breakdown Specs

Transforma um **prompt grande** numa sequência de specs pequenas em `./.specs/[number]-<nome-da-spec>.md`. Cada spec entrega **uma feature por vez**, pode ser executada sozinha pela `implement-me` e termina num commit próprio.

Esta skill **só quebra e cria specs**. Não cria plano, não escreve código. A escrita de cada spec é feita pela skill `create-spec`.

## 1. Entender o pedido

- Leia o prompt e identifique o domínio, os módulos e **todas** as features citadas ou implícitas (ex.: "autenticação" implica sair da conta, mesmo que o usuário não cite).
- Features implícitas entram na proposta como **sugestão**, marcadas assim, nunca como decisão. O usuário confirma ou descarta.
- Se o prompt descrever uma única feature pequena, não quebre: avise e use a `create-spec` direto.

## 2. Adquirir contexto

1. Leia `AGENTS.md` (raiz) e `.docs/AGENTS.md`.
2. Leia `BUSINESS.md`, `ARCHITECTURE.md` e `DEVELOPMENT.md` de `.docs/`.
3. Leia as ADRs de `./.adrs/` e **todas** as specs de `./.specs/`: o que já existe não vira spec nova, e o que está em andamento vira dependência.
4. Explore o código dos módulos envolvidos.
5. Identifique o próximo número livre em `./.specs/` (três dígitos, ex.: `001`).

## 3. Quebrar em steps

Divida o prompt em steps seguindo estas regras:

- **Uma feature por step.** Um step é um caso de uso que o usuário consegue executar e verificar (ex.: "criar conta", "confirmar conta"), não uma camada técnica.
- **Fatias verticais.** Cada step entrega tudo de que a feature precisa: dados, regra de negócio, API, UI e testes. Não crie steps do tipo "todas as tabelas", "todos os endpoints" ou "todas as telas".
- **Base compartilhada só quando necessária.** Se várias features dependem da mesma entidade ou infraestrutura (ex.: tabela de usuários, envio de e-mail, sessão), crie um step de base **antes** delas, com o mínimo que elas precisam e algo verificável por teste.
- **Tamanho.** Um step tem um fluxo principal, até cerca de 8 critérios de aceite e cabe num único commit revisável. Se passar disso, quebre de novo.
- **Independência.** Ao terminar um step, o sistema funciona e o QA de `.docs/QA.md` passa. Nenhum step deixa algo quebrado à espera do próximo.
- **Ordem por dependência.** Um step só depende de steps anteriores. Em empate, venha primeiro o que destrava mais steps ou entrega mais valor.
- **Sem sobreposição e sem lacuna.** Cada comportamento do prompt pertence a exatamente um step. Tudo o que fica de fora de um step aparece no **Dentro** de outro ou é declarado fora do prompt inteiro.

### Exemplos

Autenticação ("sign in, sign up, confirmar conta, esqueci a senha"):

| #   | Step                 | Depende de |
| --- | -------------------- | ---------- |
| 001 | `auth-base`          | -          |
| 002 | `sign-up`            | 001        |
| 003 | `confirm-account`    | 002        |
| 004 | `sign-in`            | 003        |
| 005 | `sign-out`           | 004        |
| 006 | `forgot-password`    | 001        |
| 007 | `reset-password`     | 006        |

Produtos (CRUD):

| #   | Step              | Depende de |
| --- | ----------------- | ---------- |
| 001 | `create-product`  | -          |
| 002 | `list-products`   | 001        |
| 003 | `product-details` | 002        |
| 004 | `update-product`  | 003        |
| 005 | `delete-product`  | 002        |

Os números são ilustrativos: use sempre o próximo número livre de `./.specs/`. Em CRUDs simples a entidade nasce no primeiro step que a usa (`create-product`), sem step de base separado.

## 4. Validar a quebra com o usuário

1. Apresente a proposta numa tabela: número, nome em kebab-case, objetivo em uma frase, o que fica **Dentro** e **Fora**, dependências e se é sugestão.
2. Use a skill `feature-concept` **só para as decisões da quebra**: granularidade, o que entra nesta leva, features sugeridas, ordem e decisões transversais que afetam vários steps (ex.: provedor de autenticação, envio de e-mail). Uma pergunta por vez, com recomendação e motivo.
3. Detalhes de uma feature só (campos, mensagens, telas) **não** são perguntados aqui: ficam para a `create-spec` daquele step.
4. Ajuste a tabela até o usuário confirmar. Só então siga para o passo 5.

Registre as decisões transversais confirmadas: elas valem para todos os steps e não devem ser perguntadas de novo.

## 5. Criar as specs

Para cada step, **na ordem**, execute a skill `create-spec` passando como prompt:

- O objetivo do step e o que fica **Dentro** e **Fora**, citando o step que cobre cada item de fora (ex.: "recuperação de senha: fora, coberta por `006-forgot-password`").
- As dependências, que vão para **Referências** da spec.
- As decisões transversais já confirmadas, como fatos, para a entrevista não repetir a pergunta.

Regras durante a criação:

- Use o número definido na quebra para o arquivo (`./.specs/[number]-<nome>.md`).
- Termine uma spec (salva) antes de começar a próxima.
- Se a entrevista de um step mudar uma decisão transversal ou a fronteira entre steps, pare, mostre o impacto nos demais steps e atualize a quebra com o usuário antes de continuar.
- Se o usuário quiser parar no meio, entregue o que foi criado e liste os steps que faltam.

## 6. Revisar o conjunto

Antes de entregar, confira todas as specs criadas juntas:

- Nenhum comportamento aparece em duas specs, e nenhum comportamento do prompt ficou sem spec.
- As dependências apontam só para specs anteriores e estão em **Referências**.
- Termos, nomes de entidades e campos são os mesmos em todas as specs e seguem o glossário de `.docs/BUSINESS.md`.
- Cada spec cumpre a lista de diagnóstico da skill `refine-spec`.

Corrija o que encontrar.

## 7. Entregar

1. Mostre a tabela final: número, caminho do arquivo, objetivo, dependências e status (`Pronta` ou `Em refinamento`).
2. Para specs `Em refinamento`, diga o que falta e indique a `refine-spec`.
3. Indique a próxima ação: `implement-me` na primeira spec `Pronta` da ordem, uma spec por vez.
