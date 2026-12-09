---
name: refine-spec
description: Refina uma spec existente em ./.specs: compara com o contexto do projeto, encontra lacunas, ambiguidades e contradições, esclarece com o usuário e edita o próprio arquivo da spec, sem criar outro documento, até ela ficar completa e pronta para a implement-me. Não planeja nem implementa. Use quando o usuário pedir para refinar, revisar, melhorar ou completar uma spec pelo nome (ex.: "refine-spec create-expert").
---

# Refine Spec

Recebe o **nome de uma spec** e devolve a mesma spec refinada: clara, completa, coerente com o projeto e pronta para ser executada pela skill `implement-me`.

Entrada: `<nome-da-spec>`. A spec fica em `./.specs/<nome-da-spec>.md`.

Esta skill **só altera o arquivo da spec que recebeu, no próprio lugar**:

- Nunca cria outro documento: nada de cópia, versão nova (`-v2`, `-refined`), rascunho paralelo ou arquivo de notas.
- Nunca renomeia nem move a spec.
- Não cria plano, não escreve código.

O histórico da versão anterior fica no git.

## 1. Localizar a spec

- Abra `./.specs/<nome-da-spec>.md`.
- Se não existir, procure nome parecido em `./.specs/`. Se houver candidatos, pergunte qual usar; se não houver, pare e avise o usuário. Não crie a spec: criar é papel da skill `create-spec`.

## 2. Adquirir contexto

1. Leia `AGENTS.md` (raiz) e `.docs/AGENTS.md`.
2. Leia `BUSINESS.md`, `ARCHITECTURE.md` e `DEVELOPMENT.md` de `.docs/`. Se a spec envolver UI, leia também `DESIGN.md` e `DESIGN_SYSTEM.md`.
3. Leia as ADRs de `./.adrs/` e as outras specs de `./.specs/` que tratem do mesmo domínio.
4. Explore o código que a spec afeta.

## 3. Diagnosticar

Compare a spec com `./.specs/_template.md` e com o contexto. Liste, para você mesmo, cada problema encontrado:

- **Lacuna:** seção ausente ou vazia (ex.: sem critérios de aceite, sem casos de erro).
- **Ambiguidade:** termo vago ("rápido", "fácil", "etc.", "quando necessário"), regra sem números ou condições.
- **Contradição:** conflito com outra parte da spec, com `.docs/`, com uma ADR ou com o código existente.
- **Critério não verificável:** aceite que não pode ser comprovado por um teste.
- **Escopo indefinido:** não está claro o que fica fora.
- **Termo fora do glossário:** nome que não segue o vocabulário de `BUSINESS.md` (expert, conector, pedido).

O que puder ser resolvido com evidência do repositório, resolva e anote a fonte. O restante vira pergunta.

## 4. Esclarecer com o usuário

Use a skill `feature-concept`, mas **restrita aos problemas do diagnóstico**: não refaça a entrevista inteira. Uma pergunta por vez, sempre com uma recomendação e o motivo. Comece pelas decisões de que as outras dependem.

Se o usuário não souber responder algo agora, registre em **Questões em aberto** em vez de inventar.

## 5. Refinar o documento

Edite o próprio arquivo `./.specs/<nome-da-spec>.md`, trecho a trecho, até ele seguir o formato de `./.specs/_template.md`, que é a fonte única do formato da spec. Siga as regras de escrita que estão no topo do template.

- Altere apenas o que o diagnóstico e as respostas do usuário justificam. O conteúdo que já está correto permanece como está.
- Preserve as decisões e a intenção originais. Não acrescente funcionalidades que o usuário não pediu.
- Mantenha todas as seções do template. Se uma não se aplica, escreva "Não se aplica" e o motivo.
- Atualize o cabeçalho: **Atualizada em** com a data de hoje e **Status** como `Pronta` se **Questões em aberto** estiver vazia, ou `Em refinamento` se não.

## 6. Entregar

1. Mostre ao usuário um resumo do que mudou: lacunas preenchidas, ambiguidades resolvidas, contradições corrigidas e decisões tomadas (com a fonte ou a resposta do usuário).
2. Grave as alterações no mesmo arquivo só depois da confirmação do usuário.
3. Diga se a spec está **pronta para a `implement-me`** (seção **Questões em aberto** vazia) ou o que ainda falta.
