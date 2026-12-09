---
name: create-spec
description: Cria uma spec nova e refinada em ./.specs a partir de um prompt do usuário, usando o template ./.specs/_template.md e entrevistando o usuário com a feature-concept até não restar ambiguidade. Não planeja nem implementa. Use quando o usuário descrever uma feature e pedir para criar, escrever ou gerar uma spec (ex.: "create-spec cadastro de experts com nome e descrição").
---

# Create Spec

Transforma um **prompt** do usuário numa spec completa em `./.specs/[number]-<nome-da-spec>.md`, no formato de `./.specs/_template.md`, pronta para a skill `implement-me`.

Esta skill **só cria a spec**. Não cria plano, não escreve código.

## 1. Entender o pedido

- Leia o prompt e identifique a feature, o domínio e os módulos envolvidos.
- Proponha um nome em kebab-case, curto e descritivo (ex.: `create-expert`, `notion-connector`).
- Verifique em `./.specs/` se já existe uma spec igual ou parecida. Se existir, pergunte se deve atualizar a existente (use então a skill `refine-spec`) ou criar uma nova.

## 2. Adquirir contexto

1. Leia `AGENTS.md` (raiz) e `.docs/AGENTS.md`.
2. Leia `BUSINESS.md`, `ARCHITECTURE.md` e `DEVELOPMENT.md` de `.docs/`. Se a feature envolver UI, leia também `DESIGN.md` e `DESIGN_SYSTEM.md`.
3. Leia as ADRs de `./.adrs/` e as specs de `./.specs/` do mesmo domínio.
4. Explore o código relacionado.
5. Leia `./.specs/_template.md`: ele é a fonte única do formato da spec.

## 3. Esboçar

Preencha mentalmente o template com o que o prompt e o repositório já respondem. Anote a fonte de cada informação. Tudo o que ficar vazio, vago ou dependente de decisão vira pergunta.

## 4. Entrevistar

Use a skill `feature-concept` focada nas lacunas do esboço: uma pergunta por vez, sempre com recomendação e motivo, começando pelas decisões de que as outras dependem. Não pergunte o que o repositório responde.

Se o usuário não souber responder algo agora, registre em **Questões em aberto** em vez de inventar.

## 5. Escrever a spec

1. Copie `./.specs/_template.md` para `./.specs/[number]-<nome-da-spec>.md`.
2. Preencha todas as seções seguindo as regras de escrita do template. Remova os comentários do template.
3. Preencha o cabeçalho: datas de hoje, módulos e status:
   - `Pronta` se **Questões em aberto** estiver vazia.
   - `Em refinamento` se ainda houver questões.
4. Não acrescente funcionalidades que o usuário não pediu. Sugestões vão como pergunta na entrevista, não direto na spec.

## 6. Revisar antes de entregar

Confira a spec com a mesma lista de diagnóstico da skill `refine-spec`: nenhuma lacuna, ambiguidade, contradição, critério não verificável, escopo indefinido ou termo fora do glossário. Corrija o que encontrar.

## 7. Entregar

1. Mostre ao usuário o resumo da spec: objetivo, escopo, regras de negócio, critérios de aceite e decisões tomadas (com a fonte ou a resposta do usuário).
2. Salve depois da confirmação.
3. Informe o caminho do arquivo e se a spec está **pronta para a `implement-me`** ou o que ainda falta.
