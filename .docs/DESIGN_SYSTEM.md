# Design System

O design system é construído sobre o **shadcn/ui**, com **Tailwind CSS**, seguindo as diretrizes visuais de [DESIGN.md](./DESIGN.md).

## Regras

- Antes de criar um componente, verifique se ele já existe no shadcn/ui ou em `packages/ui`.
- Componentes reutilizáveis entre aplicações ficam em `packages/ui` (`@repo/ui`).
- Customize os componentes do shadcn/ui pelos tokens de tema (variáveis CSS), não com estilos avulsos em cada uso.
- Todo componente deve ser acessível e responsivo (ver [DEVELOPMENT.md](./DEVELOPMENT.md)).
- Em tarefas de UI, use as skills `frontend-design` e `web-design-guidelines` (ver [AGENTS.md](./AGENTS.md)).
