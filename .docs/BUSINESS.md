# Negócio

## Visão

Plataforma para criar e gerenciar **experts**: agentes de IA customizados, cada um especialista em uma área ou cargo de uma empresa. Um expert recebe dados de fontes externas da empresa e, a partir deles, executa trabalhos sob demanda do usuário.

## Experts

Cada expert analisa e trabalha com a perspectiva de um cargo. Exemplos:

| Expert     | Perspectiva                                             |
| ---------- | ------------------------------------------------------- |
| CEO Expert | Negócio: estratégia, resultados, prioridades da empresa |
| CMO Expert | Marketing: marca, aquisição, posicionamento, campanhas  |
| CTO Expert | Tecnologia: arquitetura, engenharia, produto técnico    |

A lista não é fechada: a plataforma deve permitir cadastrar novos experts.

## Conectores de dados

Os experts são alimentados por **conectores**, integrações que importam informações de fontes externas. Conectores previstos:

- Documentos e arquivos: PDF, Markdown, Google Drive, Google Docs, Google Sheets
- Bases de conhecimento: Notion, Confluence
- Gestão de projetos: Jira, Linear, ClickUp

A lista não é fechada: novos conectores devem poder ser adicionados sem alterar os experts existentes.

## Fluxo principal

1. O usuário conecta uma ou mais fontes de dados.
2. O usuário escolhe ou cria um expert.
3. O usuário faz um pedido ao expert.
4. O expert usa os dados dos conectores para executar o trabalho e devolver o resultado.

## Glossário

- **Expert**: agente especialista em um cargo ou área da empresa.
- **Conector**: integração com uma fonte externa de dados.
- **Pedido**: tarefa que o usuário solicita a um expert.
- **Conta**: cadastro de uma pessoa usuária, identificada pelo e-mail (único), com nome, sobrenome e senha. Tabela `users`.
- **Sessão**: acesso aberto de uma conta, representado por um token Bearer guardado no navegador. Vale 7 dias, sem renovação pelo uso, e cada conta tem no máximo uma sessão aberta: abrir uma nova encerra a anterior. Tabela `sessions`.
