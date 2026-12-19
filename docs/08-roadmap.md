# 08 · Roadmap

Cada marco é um *milestone* no GitHub. A ordem respeita dependências: não dá para salvar locais sem banco, nem prints sem locais.

```mermaid
flowchart LR
  M0[M0 Fundação] --> M1[M1 Mapa base]
  M0 --> M2[M2 Conta e banco]
  M1 --> M3[M3 Locais]
  M2 --> M3
  M3 --> M4[M4 Prints]
  M3 --> M5[M5 Consulta]
  M1 --> M6[M6 Publicação]
  M4 --> M7[M7 Dados e v1.0]
  M5 --> M7
  M6 --> M7
```

## M0 · Fundação
**Objetivo:** projeto rodando localmente e no CI, sem funcionalidade ainda.
- Criar app Vite + React + TypeScript (modo estrito) e estrutura de pastas da arquitetura.
- ESLint, Prettier, Vitest, Testing Library; scripts `lint`, `typecheck`, `test`, `build`.
- Workflow de CI ativo; proteção da `main`.
- `.env.example`, `CHANGELOG.md`.

## M1 · Mapa base → v0.1.0
**Objetivo:** mapa inteiro navegável, idêntico ou melhor que o protótipo.
- Camada de blocos de 2048 px no Leaflet com `CRS.Simple`.
- Enquadramento inicial na ilha, limites do mapa, botão "ver tudo".
- Créditos CC BY sempre visíveis.
- Utilitário de coordenadas com testes (TU-01, TU-02).
- Projeto na Vercel com preview por PR (antecipado do M6 para testar o mapa no celular).
- Nível 6 dos blocos (0,5 m por pixel) e zoom até +3 (antecipado das ideias, #32).

## M2 · Conta e banco → v0.2.0
**Objetivo:** login funcionando e banco seguro.
- Projeto no Supabase; migração com tabelas, gatilhos, seeds e RLS.
- Bucket `prints` com políticas.
- Testes de políticas (TB-01 a TB-06).
- Login por link mágico e GitHub; sessão persistente; sair.
- Tipos TypeScript gerados do banco.
- Variáveis do Supabase cadastradas na Vercel.

## M3 · Locais → v0.3.0
**Objetivo:** ciclo completo de um local.
- Pinos por tipo; detalhe; formulário com validação; criar, editar, reposicionar, excluir.
- Locais sem posição; "Já peguei".

## M4 · Prints → v0.4.0
**Objetivo:** prints anexados e visualizados.
- Upload múltiplo com compressão; limite por local; galeria; tela cheia; remover.

## M5 · Consulta → v0.5.0
**Objetivo:** achar qualquer coisa rápido.
- Lista com contagem; busca sem acento; filtros por tipo e "não peguei"; centralizar no local; totais.

## M6 · Publicação → v0.6.0
**Objetivo:** app seguro e rápido em produção (o app já está no ar desde o M1).
- `vercel.json` com cabeçalhos de segurança e cache longo para `/tiles`.
- Lighthouse dentro das metas.
- Domínio próprio, se o João quiser.

## M7 · Dados e v1.0
**Objetivo:** dados portáveis e versão 1.0.
- Exportar e importar JSON (inclui o formato do protótipo).
- Testes ponta a ponta (E2E-01 a E2E-05).
- Checklist manual completo; release 1.0.0.

## Ideias para depois da v1.0

| Ideia | Valor |
|---|---|
| Camada com os landmarks da comunidade (gtadb.org, CC BY 4.0) | Contexto pronto sem cadastrar nada |
| Lista de pautas (US-14) e exportar pauta para roteiro | Liga o mapa ao canal |
| Link direto para um local (US-16) | Descrição de vídeo, chat da live |
| ~~Sobreposição para o OBS (navegador) mostrando o local atual~~ (feito: US-17, #31) | Usar o mapa ao vivo na Twitch |
| PWA instalável e uso offline do mapa | Abrir como app no celular |
| ~~Classes de veículos~~ (feito: US-18, #68) ~~e de armas, animais, coleções e atividades~~ (feito: US-19, #70) | Achar e separar o que importa |
| ~~Ícones e tipos do jogo~~ (feito: US-20, #75); desenhos do jogo para os outros tipos | Reconhecer cada coisa de relance |
| ~~Categorias em 3 níveis (Categoria › Classe › Subclasse)~~ (feito: US-21, #79) | Separar o mapa como o jogo |
| ~~Admin e usuário padrão: mapa aberto e sugestões com aprovação~~ (feito: US-22, #80) | Amigos e audiência consultam e ajudam |
| ~~Barra lateral no estilo do GTA VI, com os ícones das categorias e o filtro por classe~~ (feito: US-23, #81) | Achar e filtrar como no jogo |
| ~~Cartão do local em cima do pino~~ (feito: US-24, #82) | Ver o local sem sair do mapa |
| ~~Áreas no mapa: raio (pesca) e região (caça, animais)~~ (feito: US-25, #83) | Onde procurar o que não tem ponto fixo |
| ~~Características dos locais ("Estilo", "Destaques") e as classes de Estilo, Comidas e Bebidas e Lojas de armas~~ (feito: US-28, #97); um catálogo de ícones próprio para as etiquetas | Comparar os lugares sem abrir os prints |
| Classe na sobreposição do OBS | Quem assiste sabe que carro é |
