# Changelog

Todas as mudanças relevantes deste projeto. Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Adicionado
- Documentação de engenharia: visão, requisitos, histórias, arquitetura, modelo de dados, UX, testes, processo, roadmap, riscos e setup.
- ADRs 0001 a 0005.
- Blocos do mapa de Leonida (gtadb.org, CC BY 4.0) em `public/tiles/` e script de geração em `tools/tiles/`.
- Protótipo original em `prototype/`.
- Templates de issue e PR, workflow de CI.
- App Vite + React 19 + TypeScript estrito (`strict`, `noUncheckedIndexedAccess`), com a estrutura de pastas da arquitetura e a barra superior "Mapa de Leonida" (#1).
- Scripts `dev`, `build`, `lint`, `typecheck`, `test` e `test:e2e`; ESLint base, Vitest e Playwright com um teste de fumaça (#1).
- Fontes Rubik e Inter servidas pelo próprio site e cores do tema, com tema escuro automático (#1).
- ESLint com regras de React, hooks e acessibilidade (`jsx-a11y`), e proibição de `any`, `console.log` e `dangerouslySetInnerHTML` (#2).
- Prettier: `npm run lint` confere a formatação e `npm run format` corrige (#2).
- Vitest com jsdom, Testing Library e `jest-dom`; primeiro teste de componente; cobertura mínima de 70 % em `src/lib` (#2).
- Utilitário de coordenadas normalizadas `src/lib/coordenadas.ts` (`paraLeaflet`, `deLeaflet`), com os testes TU-01 e TU-02 (#4).
- Publicação na Vercel: produção em https://mapa-leonida-vi.vercel.app e preview a cada PR (#22).
- Mapa de Leonida navegável (US-01): abre com a ilha inteira, zoom pela roda, pinça, teclado e botões, arraste limitado ao mundo, botão "ver a ilha inteira" e créditos CC BY sempre visíveis (#5).
- Camada de blocos própria: blocos da borda no tamanho certo e nível seguinte em telas de alta densidade (ADR-0006) (#5).
- Nível 6 dos blocos (0,5 m por pixel, o máximo do gtadb.org) e zoom até +3: o dobro de detalhe nas ruas; `gerar_blocos.py` ganhou `--niveis` (#32).
