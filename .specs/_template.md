<!--
Template de spec. Copie para ./.specs/<nome-da-spec>.md (kebab-case) e preencha.
Regras de escrita:
- Frases curtas e afirmativas. Uma regra por item.
- Números e condições concretas no lugar de adjetivos ("até 2 s", não "rápido").
- Use o vocabulário de .docs/BUSINESS.md (expert, conector, pedido).
- Seções que não se aplicam: escreva "Não se aplica" e o motivo. Não apague a seção.
- Remova este comentário e os comentários de cada seção ao preencher.
-->

# <Nome da feature>

| Campo         | Valor                                                |
| ------------- | ---------------------------------------------------- |
| Status        | Rascunho \| Em refinamento \| Pronta \| Implementada |
| Criada em     | AAAA-MM-DD                                           |
| Atualizada em | AAAA-MM-DD                                           |
| Módulos       | <ex.: experts, connectors>                           |

## Contexto

<!-- Problema que a feature resolve, para quem e por que agora. -->

## Objetivo

<!-- Resultado esperado e como saberemos que funcionou (métrica ou comportamento observável). -->

## Escopo

### Dentro

-

### Fora

<!-- O que explicitamente não será feito nesta spec. -->

-

## Atores e permissões

| Ator | Pode | Não pode |
| ---- | ---- | -------- |
|      |      |          |

## Fluxos

### Fluxo principal

1.

### Fluxos alternativos

<!-- FA01: <condição> → <o que acontece>. -->

- FA01:

## Regras de negócio

<!-- Numeradas para serem citadas no plano e nos testes. -->

- RN01:

## Dados

<!-- Entidades, campos (tipo, obrigatório, restrições), relacionamentos e origem (ex.: conector). -->

| Entidade | Campo | Tipo | Obrigatório | Regras |
| -------- | ----- | ---- | ----------- | ------ |
|          |       |      |             |        |

## Casos de borda e erros

| Situação | Comportamento esperado | Mensagem ao usuário |
| -------- | ---------------------- | ------------------- |
|          |                        |                     |

## Interface

<!-- Telas e componentes. Para cada tela: estados carregando, vazio, erro e sucesso. Seguir .docs/DESIGN.md. -->

## API e integrações

<!-- Endpoints (método, rota, request, response, erros) e serviços externos. -->

| Método | Rota | Descrição | Respostas |
| ------ | ---- | --------- | --------- |
|        |      |           |           |

## Requisitos não funcionais

- Performance:
- Segurança:
- Observabilidade: <!-- logs, métricas e traces que devem existir -->
- Acessibilidade e responsividade:

## Critérios de aceite

<!-- Dado / Quando / Então. Cada critério deve ser verificável por um teste. -->

- [ ] CA01: Dado <contexto>, quando <ação>, então <resultado>.

## Questões em aberto

<!-- Itens ainda não decididos. A spec só fica "Pronta" quando esta seção estiver vazia. -->

-

## Referências

<!-- Documentos de .docs/, ADRs de .adrs/ e specs relacionadas. -->

-
