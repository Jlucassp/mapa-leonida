# Documentação

Ordem de leitura para quem chega agora (inclusive o Claude numa sessão nova):

1. [Visão](00-visao.md): por que o projeto existe e o que entra na v1.0.
2. [Requisitos](01-requisitos.md): o que o sistema faz (RF), como deve se comportar (RNF) e regras (RN).
3. [Histórias de usuário](02-historias.md): requisitos do ponto de vista de quem usa, com critérios de aceite.
4. [Arquitetura](03-arquitetura.md): como as peças se encaixam.
5. [Modelo de dados](04-modelo-de-dados.md): tabelas, RLS, Storage, formato de exportação.
6. [UX](05-ux.md): telas, estados e padrões.
7. [Testes](06-testes.md): estratégia e casos.
8. [Processo](07-processo.md): Git, commits, PR, definições de pronto, versões.
9. [Roadmap](08-roadmap.md): marcos M0 a M7.
10. [Riscos](09-riscos.md).
11. [Setup](10-setup.md): contas e como rodar.

Decisões de arquitetura (ADRs) ficam em [`adr/`](adr/). Para registrar uma nova, copie [`adr/0000-modelo.md`](adr/0000-modelo.md).

## Rastreabilidade

Requisito (RF/RNF/RN) → História (US) → Issue no GitHub (mesmo ID no título) → PR (`Closes #n`) → Teste (TU/TC/TB/E2E).
