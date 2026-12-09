# Design

## Princípios

- Interface **clean, minimalista e elegante**.
- Cores em **tons pastel**, usando a paleta abaixo.
- **Somente tema claro (light theme).** Não implemente dark mode nem variantes `dark:`.
- **Acessível e responsiva** (desktop, tablet e mobile), conforme [DEVELOPMENT.md](./DEVELOPMENT.md).

## Paleta de cores

```css
--powder-petal: #eddcd2;
--linen: #fff1e6;
--soft-blush: #fde2e4;
--petal-frost: #fad2e1;
--light-cyan: #c5dedd;
--mint-cream: #dbe7e4;
--parchment: #f0efeb;
--alice-blue: #d6e2e9;
--pale-sky: #bcd4e6;
--powder-blue: #99c1de;
```

## Tipografia

- Fonte padrão: **Geist** (variável), auto-hospedada pelo pacote `@fontsource-variable/geist` em `@repo/ui`. Sem fontes por CDN.
- Exposta pelo token `--font-sans` do Tailwind; use as classes `font-sans`, nunca `font-family` direto nos componentes.

## Regras de uso

- Defina as cores como variáveis CSS e use-as pelos tokens do Tailwind e do shadcn/ui. Não escreva valores hexadecimais diretamente nos componentes.
- As cores pastel servem para fundos, superfícies, bordas e destaques. Texto sobre elas deve ser escuro e atingir contraste mínimo WCAG AA (4.5:1 para texto normal).
