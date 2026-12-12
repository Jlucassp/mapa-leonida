# Mapa de Leonida

Mapa interativo de **GTA VI** para catalogar o que existe em cada lugar de Leonida: armas, veículos, colecionáveis, dinheiro, missões, lojas e segredos, com prints, instruções de como chegar e ideias de vídeo para o canal.

> Projeto pessoal de João Lucas (Jlucassp). Não é afiliado à Rockstar Games nem à Take-Two Interactive.

## Status

✅ **v1.0.0.** No ar em **https://mapa-leonida-vi.vercel.app**: o mapa de Leonida, o login (GitHub ou link por e-mail) e os seus locais no mapa, com prints, busca, filtros por tipo e "só o que não peguei", progresso e backup (exportar e importar em JSON). Testado de ponta a ponta contra o Supabase de verdade a cada PR, com o checklist da versão (teclado, celular, créditos e Lighthouse). Próximos passos: as [ideias para depois da v1.0](docs/08-roadmap.md#ideias-para-depois-da-v10). Histórico em [CHANGELOG.md](CHANGELOG.md). O protótipo funcional que originou o projeto está em [`prototype/`](prototype/).

## O que o app faz

- Mapa inteiro de Leonida com zoom até o nível das ruas, carregado em blocos.
- Clique num ponto do mapa para cadastrar um local, com tipo, região, itens, instruções, pauta de vídeo e prints.
- Clique num pino para ver tudo sobre o local; marque o que já pegou.
- Busca por nome, item ou região; filtro por tipo; "só o que ainda não peguei".
- Login, dados salvos na nuvem, acessível do PC, do Mac e do celular.
- Sobreposição para o OBS: um link para a fonte de navegador mostra na live da Twitch o local que você escolher (nome, itens e um mapinha).

## Stack

| Camada | Tecnologia |
|---|---|
| Interface | React + TypeScript + Vite |
| Mapa | Leaflet (`CRS.Simple`) com blocos WebP próprios |
| Dados, login e arquivos | Supabase (Postgres + Auth + Storage, com RLS) |
| Testes | Vitest + Testing Library · Playwright (ponta a ponta) |
| Qualidade | ESLint + Prettier · GitHub Actions |
| Hospedagem | Vercel |

Os motivos de cada escolha estão nas [decisões de arquitetura](docs/adr/).

## Documentação

Comece por [`docs/README.md`](docs/README.md). Resumo:

| Documento | Conteúdo |
|---|---|
| [Visão](docs/00-visao.md) | Problema, objetivos, público, escopo |
| [Requisitos](docs/01-requisitos.md) | Funcionais, não funcionais e regras de negócio |
| [Histórias de usuário](docs/02-historias.md) | Épicos e histórias com critérios de aceite |
| [Arquitetura](docs/03-arquitetura.md) | Componentes, fluxos e diagramas |
| [Modelo de dados](docs/04-modelo-de-dados.md) | Tabelas, políticas de acesso, armazenamento |
| [UX](docs/05-ux.md) | Telas, fluxos e padrões de interface |
| [Testes](docs/06-testes.md) | Estratégia e casos principais |
| [Processo](docs/07-processo.md) | Git, commits, PRs, definição de pronto |
| [Roadmap](docs/08-roadmap.md) | Marcos M0 a M7 e ideias futuras |
| [Riscos](docs/09-riscos.md) | Riscos e mitigação |
| [Setup](docs/10-setup.md) | Como rodar localmente e configurar contas |

## Rodando localmente

Precisa do Node.js 22 ou mais novo.

```bash
npm ci                       # instala exatamente o que está no package-lock.json
cp .env.example .env.local   # preencha com as chaves do Supabase
npm run dev
```

Detalhes em [docs/10-setup.md](docs/10-setup.md).

## Créditos e licenças

- **Código:** [MIT](LICENSE).
- **Blocos do mapa** (`public/tiles/`): GTA VI Map Tiles, [gtadb.org](https://map.gtadb.org) e colaboradores, licenciados sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Foram recombinados em blocos de 2048 px e convertidos para WebP. Veja [ATTRIBUTION.md](ATTRIBUTION.md).
- Grand Theft Auto, GTA VI e Leonida são marcas da Take-Two Interactive.
