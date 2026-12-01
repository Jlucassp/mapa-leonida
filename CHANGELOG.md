# Changelog

Todas as mudanças relevantes deste projeto. Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado
- Marcar como coletado (US-10): a caixa "Já peguei" no detalhe salva na hora, sem botão; o pino esmaece já. Sem internet, volta como estava e o detalhe avisa (#17).
- Testes TC-04 e E2E-10 (#17).
- Local sem posição (US-08): "Cadastrar sem posição" na faixa do "+ Novo local" abre o formulário sem tocar no mapa (também é o jeito de cadastrar só pelo teclado). Esses locais aparecem em "Sem posição no mapa (N)" no painel; no detalhe, "Posicionar no mapa" leva ao modo de tocar no mapa e o local vira pino (#16).
- Testes TC-10 e E2E-09 (#16).
- Excluir um local (US-07): "Excluir" no detalhe abre a confirmação com o nome do local (o foco começa em "Manter"). Confirmado, os arquivos dos prints saem do Storage, depois o local; o pino some, o painel avisa e o foco vai para o mapa. Sem internet, a janela avisa e deixa tentar de novo (#15).
- Testes TC-05, TU-10 e a exclusão no E2E-04 (#15).
- Editar um local (US-06): "Editar" no detalhe abre o formulário "Editar local" preenchido; ao salvar, o detalhe e o pino mudam e o foco volta para "Editar" (#14).
- Mudar a posição (US-06): "Mudar posição" liga o modo de tocar no mapa, com o nome do local na faixa; o toque move o pino na hora e salva. Se o banco recusar, o pino volta e o detalhe avisa (#14).
- Testes TC-09 e E2E-04 (editar e mudar posição) e a ida e volta do formulário no TU-06 (#14).
- Ver um local (US-05): tocar num pino abre o detalhe no painel; pelo teclado, Tab chega nos pinos e Enter ou Espaço abre. O pino aberto ganha um anel coral e fica por cima dos outros; os coletados ficam esmaecidos (#13).
- Ao abrir o detalhe, o foco vai para ele; "← Voltar" devolve o foco ao pino (#13).
- Testes TC-03, TC-08 e E2E-08 (#13).
- Cadastrar um local (US-04): "+ Novo local" (ou a tecla N) liga o modo de tocar no mapa, com aviso e "Cancelar" (Esc também cancela); o toque abre o formulário com a posição marcada. Nome obrigatório, tipo, região com sugestão das já usadas, itens um por linha, como chegar, pauta, situação e "Já peguei". Ao salvar, o pino aparece na hora e o detalhe abre (#12).
- Pinos na cor e com o ícone do tipo, tamanho constante em qualquer zoom (#12).
- Painel dos locais: à direita no computador, embaixo do mapa no celular. Mostra quantos locais há, o detalhe do local salvo e os avisos de carregando, erro e "Nenhum local ainda" (#12).
- Validação do local com `zod/mini`, a mesma regra no formulário e nos testes (TU-06), e testes TC-01, TC-02 e E2E-02 (#12).
- Dependências `@tanstack/react-query`, `react-hook-form`, `zod` e `@hookform/resolvers` (#12).

### Alterado
- O pino aberto e coletado continua esmaecido; o anel coral do selecionado foi para a área de toque, em volta do círculo. No detalhe, a etiqueta "Já peguei" deu lugar à caixa (#17).
- A contagem do painel ("N locais no mapa.") conta só os locais com posição; a faixa do modo de tocar no mapa vem antes do mapa na ordem do Tab (#16).
- Ao ligar o modo de tocar no mapa, a página rola até o mapa (no celular, os botões ficam embaixo dele) (#14).
- Pinos com área de toque de 44 px (o círculo continua com 34 px) e o nome do local (e "já peguei") para leitores de tela (#13).
- Escolhendo o ponto do "+ Novo local", tocar em cima de um pino marca o local novo ali (#13).
- Estilos das janelas e formulários num arquivo só (`src/styles/janela.module.css`), usado pela janela "Entrar" e pelo "Novo local" (#12).
- No celular, título, "+ Novo local" e "Sair" cabem numa linha (de 360 px para cima) (#12).

## [0.2.0] - 2026-12-01

Conta e banco (marco M2): entrar com GitHub ou link mágico, sessão mantida, e o banco com as regras de acesso e o lugar dos prints prontos para os locais (M3).

### Adicionado
- Login (US-02): "Entrar" na barra superior abre a janela com "Entrar com GitHub" e o link de acesso por e-mail; logado, a barra mostra o e-mail e "Sair". Fluxo PKCE; sem as chaves do Supabase o app roda sem login (#10).
- Sessão mantida (US-03): fechar e reabrir o navegador continua logado; a sessão se renova sozinha, com o app aberto ou ao reabrir (#11).
- Mensagens de login em português, inclusive para link expirado ou aberto em outro navegador (#10).
- Banco: tabelas `categorias`, `locais` e `prints`, as 8 categorias padrão, gatilhos (`atualizado_em`, limite de 10 prints por local) e políticas de acesso (RLS) por dono; anônimo sem acesso e sem `TRUNCATE` para ninguém de fora (#7).
- Bucket privado `prints` (5 MB, JPG/PNG/WebP): cada usuário vê e apaga só a própria pasta e envia só para os próprios locais (#8).
- Testes das regras do banco com pgTAP (TB-01 a TB-06 e as restrições da migração) e workflow de CI `Banco` (#7, #8, #9).
- Testes do login: de componente (TC-07) e ponta a ponta (E2E-06, E2E-07) com um Supabase falso (#10, #11).
- Tipos TypeScript gerados do banco em `src/types/database.ts`; CLI do Supabase como dependência de desenvolvimento e comandos `db:start`, `db:stop`, `db:reset`, `test:db` e `db:types` (#7).

### Alterado
- Texto sobre o coral passa a ser escuro, para atingir o contraste AA (#10).
- Testes ponta a ponta usam a porta 5180 e não o `npm run dev` de quem está programando (#10).

## [0.1.0] - 2026-12-01

Primeira versão: o mapa base (marco M1), no ar em https://mapa-leonida-vi.vercel.app.

### Adicionado
- Mapa de Leonida navegável (US-01): abre com a ilha inteira, zoom pela roda, pinça, teclado e botões, arraste limitado ao mundo, botão "ver a ilha inteira" e créditos CC BY sempre visíveis (#5).
- Nível 6 dos blocos (0,5 m por pixel, o máximo do gtadb.org) e zoom até +3: o dobro de detalhe nas ruas; `gerar_blocos.py` ganhou `--niveis` (#32).
- Camada de blocos própria: blocos da borda no tamanho certo e nível seguinte em telas de alta densidade (ADR-0006) (#5).
- Utilitário de coordenadas normalizadas `src/lib/coordenadas.ts` (`paraLeaflet`, `deLeaflet`), com os testes TU-01 e TU-02 (#4).
- Publicação na Vercel: produção em https://mapa-leonida-vi.vercel.app e preview a cada PR (#22).
- App Vite + React 19 + TypeScript estrito (`strict`, `noUncheckedIndexedAccess`), com a estrutura de pastas da arquitetura e a barra superior "Mapa de Leonida" (#1).
- Fontes Rubik e Inter servidas pelo próprio site e cores do tema, com tema escuro automático (#1).
- Scripts `dev`, `build`, `lint`, `typecheck`, `test` e `test:e2e`; ESLint base, Vitest e Playwright com um teste de fumaça (#1).
- ESLint com regras de React, hooks e acessibilidade (`jsx-a11y`), e proibição de `any`, `console.log` e `dangerouslySetInnerHTML` (#2).
- Prettier: `npm run lint` confere a formatação e `npm run format` corrige (#2).
- Vitest com jsdom, Testing Library e `jest-dom`; primeiro teste de componente; cobertura mínima de 70 % em `src/lib` (#2).
- Blocos do mapa de Leonida (gtadb.org, CC BY 4.0) em `public/tiles/` e script de geração em `tools/tiles/`.
- Documentação de engenharia: visão, requisitos, histórias, arquitetura, modelo de dados, UX, testes, processo, roadmap, riscos e setup; ADRs 0001 a 0005.
- Protótipo original em `prototype/`.
- Templates de issue e PR, workflow de CI.

[Não lançado]: https://github.com/Jlucassp/mapa-leonida/compare/v0.2.0...HEAD
[0.2.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.2.0
[0.1.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.1.0
