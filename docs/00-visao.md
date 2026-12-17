# 00 · Visão do produto

## Problema

GTA VI tem um mapa enorme e cheio de coisas para achar. Durante a jogatina e na produção de vídeos para o canal, as descobertas ficam espalhadas entre prints no PS5, anotações soltas e memória. Ferramentas genéricas (Miro, Notion, planilhas) não ligam a informação ao **lugar** do mapa, e ficam confusas rápido.

## Proposta

Um mapa interativo pessoal de Leonida onde cada descoberta vira um **pino** com tudo o que importa: o que tem ali, como chegar, prints e uma ideia de vídeo. O mapa é a forma de organizar; a busca e os filtros são a forma de consultar.

## Público

| Quem | Necessidade |
|---|---|
| **João (dono)** | Registrar descobertas rápido, durante ou depois de jogar, e achar de novo em segundos. |
| **Produção do canal** | Transformar locais em pautas: "onde achar X", "segredos de Y". |
| **Amigos da live** (futuro) | Consultar o mapa durante as lives na Twitch. |

## Objetivos e como medir

| Objetivo | Indicador | Meta v1.0 |
|---|---|---|
| Cadastrar um local sem atrito | Tempo para cadastrar com 1 print | menos de 60 s |
| Achar uma informação rápido | Tempo da busca ao cartão do local | menos de 5 s |
| Funcionar em qualquer aparelho | Navegadores testados | Chrome, Safari (Mac e iPhone), Firefox |
| Mapa fluido | Tempo até o mapa aparecer (4G) | menos de 3 s |
| Virar pauta | Locais com ideia de vídeo preenchida | acompanhar, sem meta |

## Escopo da v1.0

Dentro:
- Mapa base completo com zoom em níveis.
- Cadastro, edição, reposicionamento e exclusão de locais.
- Prints por local, com visualização em tela cheia.
- Tipos (categorias) com cor e ícone; região livre com sugestões.
- Busca, filtros por tipo, filtro "não peguei", marcação de coletado.
- Login e dados por usuário, na nuvem.
- Exportar e importar os dados em JSON.

Fora (por enquanto):
- Mapa público ou compartilhado com outras pessoas.
- Edição colaborativa em tempo real.
- Rotas entre pontos, medição de distância.
- App nativo (o site responsivo cobre o celular).
- Camada com os landmarks da comunidade (gtadb.org). Fica como ideia futura.

## Restrições

- Uso pessoal e sem fins comerciais diretos; créditos obrigatórios aos blocos do mapa (CC BY 4.0).
- Custo zero na v1.0: planos gratuitos de Supabase e Vercel.
- Desenvolvido por uma pessoa, em paralelo com faculdade, aulas e canal.
- Não usar arte oficial da Rockstar nem conteúdo de sites sem licença.

## Glossário

| Termo | Significado |
|---|---|
| **Local** | Um ponto do mapa com informações (o pino). |
| **Categoria** | O primeiro nível do local, como no mapa do jogo: Missões, Roubos, Atividades, Exploração etc. Até a #79 se chamava "tipo". |
| **Classe** | Divisão opcional dentro da categoria, como as do jogo: "Aeronaves", "Carros", "Cofres". Uma por local, ou nenhuma. |
| **Subclasse** | Divisão de uma classe, um nível só: "Carros › Coupés", "Distintos › Retrôs". O local fica na subclasse ou na classe. |
| **Região** | Área do mapa digitada pelo usuário (ex.: Vice City, Port Gellhorn). |
| **Print** | Imagem anexada a um local. |
| **Pauta** | Ideia de vídeo ligada ao local. |
| **Bloco (tile)** | Pedaço quadrado da imagem do mapa, carregado sob demanda. |
| **Coordenada normalizada** | Posição `x`, `y` entre 0 e 1 sobre o mapa inteiro. |
| **Sobreposição (OBS)** | Página `obs.html` que entra como fonte de navegador no OBS e mostra, na live, o local que o João escolheu no app. Abre com um link secreto (a chave). |
