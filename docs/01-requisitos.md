# 01 · Requisitos

Prioridade pelo método **MoSCoW**: **M** = obrigatório na v1.0 · **S** = deveria ter · **C** = poderia ter · **W** = não agora.
Cada requisito aponta para as histórias em [02-historias.md](02-historias.md).

## Requisitos funcionais

### Mapa

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-01 | Exibir o mapa inteiro de Leonida ao abrir, enquadrando a ilha. | M | US-01 |
| RF-02 | Permitir aproximar e afastar (roda do mouse, pinça, botões) e arrastar o mapa. | M | US-01 |
| RF-03 | Carregar o mapa em blocos por nível de zoom, só os visíveis. | M | US-01 |
| RF-04 | Exibir os créditos dos blocos do mapa permanentemente. | M | US-01 |
| RF-05 | Botão para voltar à visão da ilha inteira. | S | US-01 |
| RF-06 | Guardar a posição e o zoom na URL, para abrir direto num ponto. | C | US-16 |

### Locais

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-10 | Cadastrar local clicando num ponto do mapa. | M | US-04 |
| RF-11 | Campos do local: nome (obrigatório), categoria, região, itens (lista), descrição (o "como chegar" até a #93), pauta (só do admin), situação (confirmado / a confirmar), coletado (de cada conta). | M | US-04, US-22, US-26 |
| RF-12 | Exibir pinos com o ícone da categoria (ou da classe, RF-62): no círculo da cor da categoria ou, nos que têm ícone do jogo, o próprio desenho (#75); pinos de coletados ficam esmaecidos. | M | US-05 |
| RF-13 | Abrir o local ao clicar no pino ou na lista: desde a #82, num cartão em cima do pino (RF-68). | M | US-05, US-24 |
| RF-14 | Editar todos os campos de um local. | M | US-06 |
| RF-15 | Mudar a posição de um local no mapa. | M | US-06 |
| RF-16 | Excluir local com confirmação. | M | US-07 |
| RF-17 | Marcar e desmarcar "já peguei" direto no cartão do local (a caixa "Encontrado"). | M | US-10, US-24 |
| RF-18 | Permitir local sem posição (cadastrado pelo chat ou importado) e posicioná-lo depois. | S | US-08 |
| RF-19 | Sugerir regiões já usadas ao digitar a região. | S | US-04 |

### Prints

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-20 | Anexar um ou mais prints a um local (no cadastro e na edição), escolhendo os arquivos ou colando uma imagem copiada (Ctrl+V, #93). | M | US-09, US-26 |
| RF-21 | Mostrar o primeiro print no alto do cartão do local, inteiro, sem cortar, e todos em tela cheia, com anterior/próximo. Desde a #95, a capa passa os prints (RF-79). | M | US-09, US-24, US-26, US-27 |
| RF-22 | Remover um print de um local. | S | US-09 |
| RF-23 | Reduzir o tamanho do print no navegador antes de enviar. | S | US-09 |

### Consulta

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-30 | Listar os locais visíveis, em ordem alfabética, com contagem. | M | US-11 |
| RF-31 | Buscar por nome, região, item, instruções e pauta, sem diferenciar acentos e maiúsculas. | M | US-11 |
| RF-32 | Filtrar por categoria e por classe, como o mapa do jogo: na barra lateral, a coluna de ícones das categorias e, ao lado, as classes da categoria em linhas, cada uma com o pino em miniatura, que mostra ou esconde a classe no mapa (a mãe leva as subclasses); "Esconder todos" e "Mostrar todos" valem para a categoria (#81). | M | US-12, US-23 |
| RF-33 | Filtrar "Só o que ainda não encontrei". | M | US-12 |
| RF-34 | Ao escolher um local na lista, voar e aproximar o mapa até ele, com o pino e o cartão à vista. | M | US-11, US-24 |
| RF-35 | Mostrar totais: locais e coletados. | S | US-13 |
| RF-36 | Listar pautas de vídeo numa visão própria. | C | US-14 |

### Conta e dados

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-40 | Entrar com link mágico por e-mail ou conta GitHub. | M | US-02 |
| RF-41 | ~~Cada usuário vê e altera apenas os próprios locais e prints.~~ Desde a #80: todos veem os locais e os prints; só o admin os altera (RF-70 a RF-76). | M | US-02, US-22 |
| RF-42 | Sair da conta. | M | US-02 |
| RF-43 | Exportar todos os locais em JSON. | S | US-15 |
| RF-44 | Importar locais de um JSON (inclusive do protótipo). | S | US-15 |

### Live

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-50 | Gerar um link secreto para uma fonte de navegador do OBS, copiar e trocar (o antigo para de funcionar na hora). | C | US-17 |
| RF-51 | Escolher no app o local que a sobreposição mostra (nome, categoria, região, itens em etiquetas, mapinha, com os créditos do mapa, e o primeiro print, inteiro, à direita, #93), que troca sozinha em até 5 s, cabendo em 640 × 240; nenhum outro dado do local sai do banco. | C | US-17, US-26 |

### Mapa aberto e sugestões

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-70 | Sem login, ver o mapa com os locais, as categorias, as classes, os prints e o cartão de cada local (com a descrição, sem a pauta). | S | US-22 |
| RF-71 | Admin (marcado no banco): cria, edita e exclui locais e prints; usa a live, o Exportar e o Importar; vê e grava a pauta. | S | US-22 |
| RF-72 | Usuário padrão (logado): não vê Editar nem Excluir; vê "Sugerir local novo", "Sugerir mudança" e "Relatar problema". | S | US-22 |
| RF-73 | Sugestão de local novo e de mudança com o mesmo formulário do local (sem pauta nem "já peguei"), com prints; nada dela aparece no mapa antes de aprovar. | S | US-22 |
| RF-74 | "Sugestões" do admin: as que aguardam, com o que veio (local novo), o antes e o depois de cada campo (mudança) ou o relato (problema); Aprovar, Ajustar e aprovar, Recusar (apaga a sugestão e os prints) e Marcar como resolvido. | S | US-22 |
| RF-75 | "Suas sugestões": o usuário vê as que mandou e a situação de cada uma. | S | US-22 |
| RF-76 | O "já peguei" é de cada conta. | S | US-22 |

### Classes

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-60 | Escolher, de forma opcional, uma classe dentro da categoria do local, com as classes do jogo na ordem de lá (176: 58 de cima e 118 subclasses), em Pessoal (Refúgios e Garagens, #93), Missões, Roubos, Atividades, Exploração, Coleções, Armas e Veículos de destaque. | C | US-18, US-19, US-20, US-21, US-26 |
| RF-61 | Mostrar a classe no cartão do local ("Carros › Coupés") e na lista, e achar o local buscando pelo nome da classe ou da classe-mãe. | C | US-18, US-19, US-21 |
| RF-62 | O pino usa o ícone da classe; sem ele, o da classe-mãe; sem nenhum, o da categoria. Os desenhos do jogo são o próprio pino, sem o círculo: as Cartas Colecionáveis (e as 16 subclasses), os Locais de meditação, os carros do Wyman, Ahol Sniffs Glue, Revistas de estilo, Revistas, livros e gibis, Playlists notáveis, Laboratórios de bala-gato, Caixas de saque amarelas, Contêineres da Scoop, Saltos acrobáticos, Eventos aleatórios e Cofres. Também no mapinha da live. | C | US-19, US-20, US-21 |
| RF-63 | As linhas das classes, a lista, o cartão do local e o cartão da live mostram o pino do local em miniatura (o da classe, o da mãe ou o da categoria) no lugar da bolinha de cor. | C | US-20, US-21 |
| RF-64 | Categoria › Classe › Subclasse, como o mapa do jogo: no formulário, "Subclasse" aparece quando a classe escolhida tem subclasses, e o local fica na subclasse ou na classe. Só dois níveis de classe, e a subclasse é da categoria da mãe. | C | US-21 |
| RF-65 | Barra lateral no estilo do mapa do jogo, à esquerda, que esconde e volta; no celular, vira gaveta por cima do mapa. No alto, o título e a busca; depois o progresso; no rodapé, a conta e o "Menu" ("Sair", "Na live (OBS)", "Exportar e importar"). Sem o cabeçalho de antes: o mapa ocupa a tela. | C | US-23 |
| RF-66 | Na barra, as classes de uma categoria em seções, quando a classe tem `grupo` (Roubos: "Alvos" e "Locais de entrega"), com os títulos em maiúsculas numa fonte condensada servida pelo próprio site; o "›" de cada linha abre as subclasses ou a lista dos locais; uma barrinha colorida na coluna marca as categorias com algo à mostra. | C | US-23 |
| RF-67 | "+ Novo local" (ou "Sugerir local novo") é um botão flutuante no mapa. | C | US-23 |

Desde a #79, o que o app chamava de "tipo" se chama "categoria", como no jogo.

### Cartão do local

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-68 | O local abre num cartão em cima do pino, no mapa, como no jogo: o primeiro print no alto, o nome, a classe com o ícone, os itens em etiquetas ("Cofre ×2") e a descrição logo abaixo, sem títulos (#93), e a caixa "Encontrado"; as ações em botões pequenos de ícone, com rótulo (admin: Editar, Mudar posição, Desenhar a área, Mostrar na live, Excluir; usuário padrão: Sugerir mudança, Relatar problema). Sem posição, o cartão fica no canto do mapa. | C | US-24, US-25 |
| RF-69 | O cartão fecha no X, no Esc e num toque fora dele, no mapa, e o foco volta ao pino (ou ao item da lista, se veio de lá); cabe na tela do celular e não fica embaixo dos créditos, dos controles e do botão flutuante. | C | US-24 |

### Áreas no mapa

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-77 | Um local com posição pode ter uma área: um círculo em volta do pino (com o raio, de 10 m a 2 km) ou uma região desenhada ponto a ponto (de 3 a 100 pontos). No mapa, ela fica embaixo dos pinos, translúcida, com a borda tracejada, na cor da categoria; vai e volta com o pino na busca e nos filtros, fica apagada nos já encontrados e não tira o toque do pino. O cartão descreve a área ("Área: círculo de 250 m em volta do pino."). | C | US-25 |
| RF-78 | Só o admin desenha a área, pelo cartão ("Desenhar a área" ou "Mudar a área"): uma faixa no alto do mapa com a forma (Círculo ou Região), o raio numa barra que mostra o círculo na hora ou os pontos tocados no mapa (com "Desfazer ponto", "Apagar" e "Marcar o centro", para quem usa o teclado), e "Salvar área", "Tirar a área" e "Cancelar" (ou Esc). Salva na hora, como a posição. A área vai junto no Exportar e no Importar; as sugestões não a levam. | C | US-25 |

### Prints na capa e etapas

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-79 | A capa do cartão passa os prints do local sem abrir a tela cheia: "‹" e "›" (botões de 44 px, apagados nas pontas, também pelo teclado), deslizar para o lado no celular e "1 de N" no canto. O cartão fica com a mesma largura e a altura acompanha cada imagem. Tocar abre a tela cheia no print à vista; ao fechar, a capa fica no último visto. | C | US-27 |
| RF-80 | Etapas: um local pode estar em até 10 sequências com nome (os lugares de um livro, as partes de uma missão), cada uma numa ordem. O cartão mostra uma faixa por sequência ("Letal por Natureza · 2 de 3") com "‹" e "›", que abrem o cartão da etapa de antes ou de depois: o mapa voa até ela e o foco fica no mesmo botão. Deslizar na capa troca o print, nunca a etapa. Todos veem, também sem login. | C | US-27 |
| RF-81 | Só o admin põe e tira das sequências, pelo campo "Etapas" do formulário: escolher uma que existe (sugerida enquanto digita) ou digitar o nome de uma nova (criada ao salvar; o nome não se repete, nem com outra caixa), e a posição ("Etapa 2, antes de “Biblioteca”"; por padrão, no fim). "Tirar" tira desta sequência. Excluir um local tira ele das sequências, e a que fica vazia some. As sequências vão no Exportar e voltam no Importar; as sugestões e a live não as levam. | C | US-27 |

### Características dos locais

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-82 | Características: um local pode ter até 10 linhas "título ….. valor", como no cartão do jogo ("Estilo: Lembrancinhas", "Destaques" com etiquetas). No cartão, depois dos itens e da descrição, o título fica à esquerda, em maiúsculas, e o valor à direita, na mesma linha, sem seta nem pontos. O valor é um **texto** (até 120 caracteres) ou **etiquetas** (de 1 a 10, como as dos itens, cada uma com o nome de até 40 caracteres e, se quiser, um ícone do app). Todos veem, também sem login; a busca acha pelo título e pelo valor. | C | US-28 |
| RF-83 | Só o admin põe as características, pelo campo "Características" do formulário: "+ Adicionar característica", o título (livre, até 40 caracteres, com os já usados sugeridos enquanto digita), o tipo (Texto ou Etiquetas) e o valor; nas etiquetas, "+ Etiqueta" e o ícone (os das categorias e das classes, com a prévia). "Tirar" tira a linha ou a etiqueta. Vão no Exportar e no Importar e nas sugestões (o usuário padrão sugere e o admin vê o que mudou); a live não as mostra. | C | US-28 |

## Requisitos não funcionais

| ID | Categoria | Requisito |
|---|---|---|
| RNF-01 | Desempenho | Mapa visível em menos de 3 s numa conexão 4G; zoom e arraste a 60 fps em PC e celular médio. |
| RNF-02 | Desempenho | Nunca baixar o mapa inteiro de uma vez; no máximo os blocos visíveis mais uma margem. |
| RNF-03 | Compatibilidade | Funcionar nas duas últimas versões de Chrome, Safari (macOS e iOS), Firefox e Edge. |
| RNF-04 | Responsividade | Utilizável de 360 px de largura a monitores 1440p. |
| RNF-05 | Acessibilidade | Navegação por teclado, foco visível, contraste AA, alvos de toque ≥ 44 px, `prefers-reduced-motion` respeitado. |
| RNF-06 | Segurança | Row Level Security em todas as tabelas e no Storage; nenhuma chave secreta no front-end. |
| RNF-07 | Segurança | Conteúdo digitado pelo usuário sempre tratado como texto (sem HTML injetado). |
| RNF-08 | Privacidade | Os locais, os prints e as etapas são públicos (o mapa é aberto, ADR-0009); a pauta, as sugestões, o "já peguei" e a lista de admins nunca saem do banco sem login. |
| RNF-09 | Confiabilidade | Falha de rede não perde o que foi digitado no formulário; mensagem clara e opção de tentar de novo. |
| RNF-10 | Manutenibilidade | TypeScript estrito; lint e testes obrigatórios no CI; cobertura ≥ 70 % na lógica (pasta `src/lib`). |
| RNF-11 | Custo | Caber nos planos gratuitos: até 500 MB de banco e 1 GB de arquivos no Supabase. |
| RNF-12 | Idioma | Interface em português do Brasil. |
| RNF-13 | Licenças | Créditos dos blocos do mapa sempre visíveis (CC BY 4.0). |

## Regras de negócio

| ID | Regra |
|---|---|
| RN-01 | Coordenadas são normalizadas: `x` e `y` entre 0 e 1 sobre o mapa inteiro (ver [ADR-0004](adr/0004-coordenadas-normalizadas.md)). |
| RN-02 | Um local sem `x`/`y` é válido e aparece na seção "sem posição". |
| RN-03 | Nome é obrigatório, até 120 caracteres; itens até 50 por local, cada um até 120 caracteres. |
| RN-04 | Até 10 prints por local, até 5 MB cada depois da compressão; formatos JPG, PNG ou WebP. |
| RN-05 | Excluir um local exclui seus prints do Storage. |
| RN-06 | Categorias padrão: Pessoal (a primeira, desde a #93), Missões, Roubos, Atividades, Exploração, Coleções, Armas, Veículos de destaque, Estilo, Comidas e Bebidas, Outros (até a #97: Lojas e Comida; até o #70: Colecionáveis e "Missões e atividades", sem Animais; até a #75: "Veículos" e "Dinheiro", sem o Wyman e os eventos; até a #79: também Ache carros para o Wyman, Animais, Eventos aleatórios, Cofres e Segredos, que viraram classes ou foram para Outros, e "Lojas e serviços", sem Roubos, Exploração e Comida). |
| RN-07 | "A confirmar" marca informação vinda de terceiros ou não testada pelo dono. |
| RN-08 | Um local tem no máximo uma classe (de cima ou subclasse), e ela é da categoria dele; trocar a categoria tira a classe e a subclasse, e trocar a classe tira a subclasse. Mudar uma classe de categoria leva junto os locais dela. |
| RN-09 | Sugestões: até 20 aguardando por pessoa e até 10 prints por sugestão; local novo leva o ponto, a mudança não mexe na posição, o problema é um texto de até 500 caracteres. Aprovar aplica (o local novo entra como veio, ou como o admin ajustou); recusar apaga a sugestão e os prints dela. |
| RN-10 | A pauta é só do admin: ninguém mais lê nem grava, nem pela API. |
