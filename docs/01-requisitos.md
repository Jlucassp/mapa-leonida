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
| RF-11 | Campos do local: nome (obrigatório), tipo, região, itens (lista), como chegar, pauta, situação (confirmado / a confirmar), coletado. | M | US-04 |
| RF-12 | Exibir pinos com o ícone do tipo: no círculo da cor do tipo ou, nos tipos com ícone do jogo, o próprio desenho (#75); pinos de coletados ficam esmaecidos. | M | US-05 |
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
| RF-32 | Filtrar por tipo (ligar/desligar cada um); cada botão mostra o pino do tipo em miniatura (#75). | M | US-12 |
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
| RF-51 | Escolher no app o local que a sobreposição mostra (nome, tipo, região, itens e mapinha, com os créditos do mapa), que troca sozinha em até 5 s; nenhum outro dado do local sai do banco. | C | US-17 |

### Classes

| ID | Requisito | Prior. | Histórias |
|---|---|---|---|
| RF-60 | Escolher, de forma opcional, uma classe dentro do tipo do local, com as classes do jogo agrupadas como lá: Veículos de destaque (43, em Carros, Serviço e Distintos), Ache carros para o Wyman (os 5 carros), Armas, Animais, Coleções e Atividades. | C | US-18, US-19, US-20 |
| RF-61 | Mostrar a classe no detalhe e na lista, e achar o local buscando pelo nome ou pelo grupo da classe. | C | US-18, US-19 |
| RF-62 | O pino usa o ícone da classe, quando ela tem um: nas Cartas Colecionáveis, nas Meditações e nas classes que a #77 ganhou ícone (Revistas, livros e gibis, Arte de Rua do Ahol, Playlists notáveis, Estilos e Tatuagens de revista, Laboratórios de bala-gato, Caixas de saque amarelas, Contêineres da Scoop, Saltos Acrobáticos), o pino é o próprio desenho, sem o círculo do tipo. Sem ícone na classe, o ícone do tipo. Também no mapinha da live. | C | US-19, US-20 |
| RF-63 | O filtro, a lista, o detalhe e o cartão da live mostram o pino do local em miniatura (o da classe, se tiver; senão, o do tipo) no lugar da bolinha de cor. | C | US-20 |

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
| RN-06 | Tipos padrão: Armas, Veículos de destaque, Ache carros para o Wyman, Animais, Coleções, Atividades, Missões, Eventos aleatórios, Cofres, Lojas e serviços, Segredos, Outros (até o #70: Colecionáveis e "Missões e atividades", sem Animais; até a #75: "Veículos" e "Dinheiro", sem o Wyman e os eventos). |
| RN-07 | "A confirmar" marca informação vinda de terceiros ou não testada pelo dono. |
| RN-08 | Um local tem no máximo uma classe, e ela é do tipo dele; trocar o tipo tira a classe. |
