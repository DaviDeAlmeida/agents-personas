# Desenvolvimento

Regras aplicadas sempre que qualquer código for criado, alterado ou corrigido.

## Princípios

- **Clean Code** e **SOLID**.
- **DRY sem abstração prematura (WET):** duplicar uma lógica uma vez é aceitável; na terceira ocorrência, extraia para uma abstração compartilhada.
- **TDD:** escreva o teste antes da implementação.

## Organização: vertical slices

A aplicação é dividida por **domínio**, e cada domínio é um módulo: `experts`, `connectors`, `accounts` etc.

```
src/modules/
  <dominio>/
    domain/
    application/
    infrastructure/
    interface/
  shared/
```

- Código de um domínio fica dentro do seu módulo.
- Arquivos e lógica usados por mais de um módulo ficam em `src/modules/shared`.

## Camadas

| Camada           | Responsabilidade                                                                                                                         |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `domain`         | Entidades, regras de negócio e interfaces (contratos) de repositórios e serviços. Não depende de nenhuma outra camada nem de frameworks. |
| `application`    | Casos de uso que orquestram o domínio.                                                                                                   |
| `infrastructure` | Implementações concretas: repositórios (Drizzle), serviços externos, eventos, mensageria, filas.                                         |
| `interface`      | Entrada e saída HTTP: endpoints, requests, handlers.                                                                                     |

As dependências apontam para dentro: `interface` → `application` → `domain`. `infrastructure` implementa os contratos do `domain`.

## Testes

Toda mudança termina com testes que cobrem os comportamentos alterados:

- **Unitários e de integração:** Vitest. Rotas HTTP da API com Supertest.
- **End-to-end:** Playwright.

## Observabilidade (o11y)

- Usamos **Grafana (stack LGTM)** para logs, métricas e traces.
- Desde o primeiro dia, todo fluxo novo deve ter logs estruturados integrados à observabilidade.

## Acessibilidade (a11y)

- Todos os componentes e telas devem ser acessíveis: HTML semântico, navegação por teclado, foco visível, labels e contraste adequado.

## Responsividade

- Todos os componentes e telas devem funcionar em desktop, tablet e mobile.
