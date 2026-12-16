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
| RF-11 | Campos do local: nome (obrigatório), categoria, região, itens (lista), como chegar, pauta, situação (confirmado / a confirmar), coletado. | M | US-04 |
| RF-12 | Exibir pinos com o ícone da categoria (ou da classe, RF-62): no círculo da cor da categoria ou, nos que têm ícone do jogo, o próprio desenho (#75); pinos de coletados ficam esmaecidos. | M | US-05 |
| RF-13 | Abrir o detalhe do local ao clicar no pino ou na lista. | M | US-05 |
| RF-14 | Editar todos os campos de um local. | M | US-06 |
| RF-15 | Mudar a posição de um local no mapa. | M | US-06 |
| RF-16 | Excluir local com confirmação. | M | US-07 |
| RF-17 | Marcar e desmarcar "já peguei" direto no detalhe. | M | US-10 |
| RF-18 | Permitir local sem posição (cadastrado pelo chat ou importado) e posicioná-lo depois. | S | US-08 |
| RF-19 | Sugerir regiões já usadas ao digitar a região. | S | US-04 |

### Prints

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-20 | Anexar um ou mais prints a um local (no cadastro e na edição). | M | US-09 |
| RF-21 | Mostrar os prints em miniatura no detalhe e em tela cheia, com anterior/próximo. | M | US-09 |
| RF-22 | Remover um print de um local. | S | US-09 |
| RF-23 | Reduzir o tamanho do print no navegador antes de enviar. | S | US-09 |

### Consulta

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-30 | Listar os locais visíveis, em ordem alfabética, com contagem. | M | US-11 |
| RF-31 | Buscar por nome, região, item, instruções e pauta, sem diferenciar acentos e maiúsculas. | M | US-11 |
| RF-32 | Filtrar por categoria (ligar/desligar cada uma); cada botão mostra o pino da categoria em miniatura (#75). O filtro por classe vem com a barra lateral (US-23). | M | US-12 |
| RF-33 | Filtrar "só o que ainda não peguei". | M | US-12 |
| RF-34 | Ao escolher um local na lista, centralizar e aproximar o mapa nele. | M | US-11 |
| RF-35 | Mostrar totais: locais e coletados. | S | US-13 |
| RF-36 | Listar pautas de vídeo numa visão própria. | C | US-14 |

### Conta e dados

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-40 | Entrar com link mágico por e-mail ou conta GitHub. | M | US-02 |
| RF-41 | Cada usuário vê e altera apenas os próprios locais e prints. | M | US-02 |
| RF-42 | Sair da conta. | M | US-02 |
| RF-43 | Exportar todos os locais em JSON. | S | US-15 |
| RF-44 | Importar locais de um JSON (inclusive do protótipo). | S | US-15 |

### Live

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-50 | Gerar um link secreto para uma fonte de navegador do OBS, copiar e trocar (o antigo para de funcionar na hora). | C | US-17 |
| RF-51 | Escolher no app o local que a sobreposição mostra (nome, categoria, região, itens e mapinha, com os créditos do mapa), que troca sozinha em até 5 s; nenhum outro dado do local sai do banco. | C | US-17 |

### Classes

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-60 | Escolher, de forma opcional, uma classe dentro da categoria do local, com as classes do jogo na ordem de lá (161: 56 de cima e 105 subclasses), em Missões, Roubos, Atividades, Exploração, Coleções, Armas e Veículos de destaque. | C | US-18, US-19, US-20, US-21 |
| RF-61 | Mostrar a classe no detalhe ("Carros › Coupés") e na lista, e achar o local buscando pelo nome da classe ou da classe-mãe. | C | US-18, US-19, US-21 |
| RF-62 | O pino usa o ícone da classe; sem ele, o da classe-mãe; sem nenhum, o da categoria. Os desenhos do jogo são o próprio pino, sem o círculo: as Cartas Colecionáveis (e as 16 subclasses), os Locais de meditação, os carros do Wyman, Ahol Sniffs Glue, Revistas de estilo, Revistas, livros e gibis, Playlists notáveis, Laboratórios de bala-gato, Caixas de saque amarelas, Contêineres da Scoop, Saltos acrobáticos, Eventos aleatórios e Cofres. Também no mapinha da live. | C | US-19, US-20, US-21 |
| RF-63 | O filtro, a lista, o detalhe e o cartão da live mostram o pino do local em miniatura (o da classe, o da mãe ou o da categoria) no lugar da bolinha de cor. | C | US-20, US-21 |
| RF-64 | Categoria › Classe › Subclasse, como o mapa do jogo: no formulário, "Subclasse" aparece quando a classe escolhida tem subclasses, e o local fica na subclasse ou na classe. Só dois níveis de classe, e a subclasse é da categoria da mãe. | C | US-21 |

Desde a #79, o que o app chamava de "tipo" se chama "categoria", como no jogo.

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
| RNF-08 | Privacidade | Dados privados por padrão; nada é público sem ação explícita do dono. |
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
| RN-06 | Categorias padrão: Missões, Roubos, Atividades, Exploração, Coleções, Armas, Veículos de destaque, Lojas, Comida, Outros (até o #70: Colecionáveis e "Missões e atividades", sem Animais; até a #75: "Veículos" e "Dinheiro", sem o Wyman e os eventos; até a #79: também Ache carros para o Wyman, Animais, Eventos aleatórios, Cofres e Segredos, que viraram classes ou foram para Outros, e "Lojas e serviços", sem Roubos, Exploração e Comida). |
| RN-07 | "A confirmar" marca informação vinda de terceiros ou não testada pelo dono. |
| RN-08 | Um local tem no máximo uma classe (de cima ou subclasse), e ela é da categoria dele; trocar a categoria tira a classe e a subclasse, e trocar a classe tira a subclasse. Mudar uma classe de categoria leva junto os locais dela. |
