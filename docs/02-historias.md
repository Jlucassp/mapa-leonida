# 02 · Histórias de usuário

Formato: **Como** [quem], **quero** [o quê], **para** [por quê]. Critérios de aceite em formato Dado / Quando / Então.
Estimativas em pontos (1, 2, 3, 5, 8). Cada história vira uma issue no GitHub com o mesmo ID.

## Épicos

| Épico | Descrição | Histórias |
|---|---|---|
| E1 · Mapa | Ver e navegar pelo mapa de Leonida | US-01, US-16 |
| E2 · Conta | Entrar, papéis (admin e usuário padrão) e sugestões | US-02, US-03, US-22 |
| E3 · Locais | Cadastrar e manter locais | US-04 a US-08, US-10, US-18 a US-21, US-25 a US-28 |
| E4 · Prints | Anexar e ver imagens | US-09 |
| E5 · Consulta | Buscar, filtrar e acompanhar progresso | US-11 a US-14 |
| E6 · Dados | Exportar, importar e migrar | US-15 |
| E7 · Live | Usar o mapa ao vivo na Twitch | US-17 |

---

### US-01 · Ver e navegar pelo mapa · 5 pts · M1
**Como** jogador, **quero** ver o mapa inteiro de Leonida e aproximar até as ruas, **para** localizar qualquer lugar.

- Dado que abri o app, então vejo a ilha inteira enquadrada e os créditos do mapa.
- Quando uso roda do mouse, pinça ou os botões + e −, então o zoom muda centrado no ponteiro (ou no centro, pelos botões).
- Quando arrasto, então o mapa acompanha sem travar.
- Quando aproximo, então os blocos mais detalhados carregam só para a área visível.
- Quando clico em "ver tudo", então volta ao enquadramento inicial.

### US-02 · Entrar na minha conta · 3 pts · M2
**Como** dono, **quero** entrar com meu e-mail ou GitHub, **para** que meus locais fiquem salvos e só eu os veja.

- Dado que não entrei, então vejo o mapa e um botão "Entrar", sem locais.
- Quando entro por link mágico ou GitHub, então vejo meus locais.
- Dado outro usuário logado, então ele não vê nem altera meus locais (garantido no banco).
- Quando clico em "Sair", então os locais somem da tela.
- Dado que entrei, então meu e-mail não aparece na tela (ela vai para a live): a barra mostra só "Sair".

### US-03 · Manter a sessão · 1 pt · M2
**Como** dono, **quero** continuar logado ao reabrir o app, **para** não entrar toda vez.

- Dado que entrei, quando fecho e reabro o navegador, então continuo logado.

### US-04 · Cadastrar um local · 5 pts · M3
**Como** jogador, **quero** clicar num ponto do mapa e preencher o que tem ali, **para** registrar uma descoberta.

- Quando clico em "+ Novo local", então o cursor muda e aparece a dica "toque no mapa"; Esc cancela.
- Quando toco no mapa, então abre o formulário com a posição já definida.
- Dado nome vazio, então não salva e mostra o erro no campo.
- Quando digito a região, então aparecem sugestões das regiões já usadas.
- Quando salvo, então o pino aparece na hora e o detalhe abre.

### US-05 · Ver um local · 2 pts · M3
**Como** jogador, **quero** clicar num pino e ver tudo sobre o local, **para** lembrar o que tem lá e como chegar.

- Pinos têm o ícone do tipo (no círculo da cor dele ou, nos tipos com ícone do jogo, o próprio desenho); coletados ficam esmaecidos.
- Ao clicar, o detalhe mostra nome, tipo, região, situação, itens, como chegar (desde a #93, a descrição), pauta e prints.
- O pino aberto fica por cima dos outros, sem mudar o desenho (sem anel de destaque desde o #74).

### US-06 · Editar e reposicionar · 3 pts · M3
**Como** jogador, **quero** corrigir informações e mover o pino, **para** manter o mapa certo.

- Quando clico em "Editar", então o formulário abre preenchido.
- Quando clico em "Mudar posição" e toco no mapa, então o pino vai para o novo lugar.

### US-07 · Excluir um local · 1 pt · M3
**Como** jogador, **quero** excluir um local errado, **para** não poluir o mapa.

- Quando clico em "Excluir", então aparece uma confirmação com o nome do local.
- Quando confirmo, então o local e seus prints são apagados.

### US-08 · Local sem posição · 2 pts · M3
**Como** jogador, **quero** cadastrar um local sem saber o ponto exato, **para** posicioná-lo depois.

- Locais sem posição aparecem numa seção própria da lista.
- No detalhe, o botão "Posicionar no mapa" leva ao modo de escolha de ponto.

### US-09 · Prints do local · 5 pts · M4
**Como** jogador, **quero** anexar prints do PS5 a um local, **para** lembrar visualmente como é o lugar.

- Posso escolher vários arquivos de uma vez no cadastro ou na edição.
- Imagens grandes são reduzidas no navegador antes do envio (lado maior até 1920 px).
- O detalhe mostra miniaturas; ao clicar, abre em tela cheia com anterior/próximo e Esc fecha.
- Posso remover um print.
- Acima de 10 prints ou de 5 MB, aparece uma mensagem clara.
- Desde a #93, também dá para colar uma imagem copiada (Ctrl+V) no formulário, e a capa do cartão mostra o print inteiro, sem cortar ([US-26](#us-26--pessoal-itens-em-etiquetas-print-na-live-e-ctrlv--5-pts--depois-da-v10)).
- Desde a #95, a capa do cartão passa os prints com ‹ e › (e deslizando, no celular), sem abrir a tela cheia ([US-27](#us-27--prints-na-capa-e-etapas-entre-locais--5-pts--depois-da-v10)).

### US-10 · Marcar como coletado · 1 pt · M3
**Como** jogador, **quero** marcar o que já peguei, **para** saber o que falta.

- Uma caixa "Já peguei" no detalhe salva na hora; o pino esmaece.

### US-11 · Buscar · 3 pts · M5
**Como** jogador, **quero** buscar por nome, item ou região, **para** achar algo em segundos.

- A busca ignora acentos e maiúsculas ("pistola" acha "Pistola"; "vice" acha "Vice City").
- Lista e mapa mostram só os resultados.
- Ao clicar num resultado, o mapa centraliza e aproxima nele.

### US-12 · Filtrar · 2 pts · M5
**Como** jogador, **quero** ligar e desligar tipos e ver só o que não peguei, **para** focar no que interessa.

- Cada tipo é um botão liga/desliga com o pino do tipo em miniatura (até a #75, a bolinha da cor).
- "Só o que ainda não peguei" esconde os coletados.
- Filtros e busca se combinam.

### US-13 · Acompanhar progresso · 1 pt · M5
**Como** jogador, **quero** ver quantos locais tenho e quantos já peguei, **para** acompanhar meu progresso.

### US-14 · Lista de pautas · 2 pts · Futuro
**Como** produtor do canal, **quero** ver todos os locais que têm ideia de vídeo, **para** planejar os próximos vídeos.

### US-15 · Exportar e importar · 3 pts · M7
**Como** dono, **quero** baixar meus dados em JSON e importar de volta, **para** ter backup e trazer os dados do protótipo.

- "Exportar" baixa um `.json` com todos os locais (sem os arquivos dos prints, só os caminhos).
- "Importar" aceita o JSON do app e o formato do protótipo ("Copiar dados"), mostra quantos serão criados e pede confirmação.

### US-16 · Link para um ponto · 2 pts · Futuro
**Como** jogador, **quero** copiar um link que abre o mapa num local, **para** mandar para um amigo ou usar na descrição de um vídeo.

### US-17 · Mostrar um local na live · 5 pts · Depois da v1.0
**Como** streamer, **quero** mostrar no OBS o local de que estou falando, **para** quem assiste a live saber onde fica e o que tem lá.

- Dado que estou logado, quando toco em "Criar link para o OBS" (em "Na live (OBS)", no painel), então aparece o link para colar numa fonte de navegador do OBS, com "Copiar link".
- Dado que tenho o link, quando abro um local e toco em "Mostrar na live", então o botão fica pressionado, a seção diz "Na live agora: <nome>" e, em até 5 s, o OBS mostra o nome, o tipo, a região, até 5 itens ("e mais N") e um mapinha com o pino, com os créditos do mapa; desde a #93, os itens em etiquetas e, se o local tiver, o primeiro print à direita, inteiro (com ele, até 3 etiquetas).
- Quando toco de novo no botão, ou em "Tirar da live", então a sobreposição some (fica transparente).
- A sobreposição nunca mostra a pauta nem o "como chegar" (desde a #93, a descrição); dos prints, só o primeiro (#93).
- Dado que o link vazou, quando toco em "Trocar link", então o antigo passa a mostrar "Este link não vale mais" e o novo precisa ser colado no OBS.
- Sem chave no link, a página diz de onde copiar o link certo.

### US-18 · Classes de veículos · 3 pts · Depois da v1.0
**Como** jogador, **quero** dizer de que classe é um veículo (Coupés, Caminhões, Retrôs…), **para** achar mais rápido o que procuro e separar melhor o que mostro no canal.

- Dado que escolho o tipo Veículos no formulário, então aparece o campo "Classe", com "Sem classe" e as classes do jogo agrupadas em Carros, Serviço e Distintos (Motos e outros, Veículos aquáticos e Aeronaves ficam soltas).
- Outro tipo sem classes não mostra o campo; trocar o tipo tira a classe escolhida.
- A classe aparece no detalhe ("Carros › Coupés") e na lista, ao lado da região.
- Buscar "coupe" acha os Coupés; buscar "distintos" acha todos os Distintos. Os filtros continuam só por tipo.
- Exportar leva a classe; importar mantém a classe só se ela for do tipo do local.
- Nem todo veículo vira local: os que aparecem por acaso nas ruas mudam com a hora e o jogador. Por isso não há contagem por classe.

### US-19 · Classes de armas, animais, coleções e atividades · 5 pts · Depois da v1.0
**Como** jogador, **quero** as classes do jogo também para armas, animais, coleções e atividades, e os tipos com os nomes de lá, **para** separar o mapa como o próprio jogo separa.

- Os tipos são Armas, Veículos, Animais, Coleções, Atividades, Missões, Dinheiro, Lojas e serviços, Segredos e Outros (a US-20 renomeou e juntou outros). Animais tem pino com pata; Missões, com alvo.
- Os locais que estavam em "Missões e atividades" aparecem em Atividades, com a mesma cor e o mesmo ícone; os de missão eu passo para Missões no "Editar".
- Com Armas, Animais, Coleções ou Atividades, o campo "Classe" traz as classes do jogo, agrupadas como lá (Tesouros do Kenton, Cartas Colecionáveis, Esportes, Jogos…). Missões, Dinheiro, Lojas e serviços, Segredos e Outros não têm classe.
- O que acontece dentro do mesmo lugar (os estandes de um rancho, as conquistas de um fliperama) vai em "O que tem aqui" (desde a #93, "Itens"), não na classe.
- Um backup antigo, ou o texto do protótipo, que traz "Missões e atividades" importa como Atividades.
- Um local das Cartas Colecionáveis tem pino próprio: o desenho das duas cartas amarelas com contorno preto, sem o círculo, no mapa e no mapinha da live; as outras classes usam o ícone do tipo (#72).

### US-20 · Ícones e tipos do jogo · 3 pts · Depois da v1.0
**Como** jogador, **quero** os pinos com os ícones do jogo e os tipos como o mapa do jogo mostra, **para** reconhecer cada coisa de relance, no mapa e na lista.

- Armas tem o pino da pistola amarela; Veículos de destaque, o do carro amarelo; Cofres, o do cofre branco; Eventos aleatórios, a exclamação rosa num estouro. São o próprio desenho, com o contorno preto, sem o círculo. Os outros tipos continuam no círculo da cor deles, até ganharem desenho.
- "Veículos" passa a se chamar "Veículos de destaque", com as mesmas classes; "Dinheiro" passa a se chamar "Cofres", com os mesmos locais.
- "Ache carros para o Wyman" é um tipo novo, com o carro lilás no pino e os 5 carros como classes: Transgressor (1967), Riata (1970), Mamba GT (1964), Reynolds Kit Car e Deviant (1972). Os locais que estavam na classe "Carros do Wyman" (Coleções › Exploração) aparecem no tipo novo, com o carro do nome como classe; um backup de antes importa do mesmo jeito.
- "Eventos aleatórios" é um tipo novo, sem classes, logo depois de Missões.
- Meditações continua em Coleções › Exploração, como no registro do jogo, com pino próprio: a pessoa meditando num quadrado lilás de cantos arredondados.
- O filtro, a lista, o detalhe e o cartão da live mostram o pino do local em miniatura no lugar da bolinha de cor: o da classe, se ela tiver ícone; senão, o do tipo. O tipo desligado no filtro fica riscado, com o ícone apagado.
- Mais classes com o desenho do jogo (#77): Revistas, livros e gibis (o livro aberto lilás), as 4 da Arte de Rua do Ahol (o olho com dentes), Playlists notáveis (a nota musical), os Estilos de revista do Jason e da Lucia e as Tatuagens de revista (o cabide) e Saltos Acrobáticos (a rampa). As outras classes de Acrobacias continuam com o ícone de Atividades.
- Coleções › Exploração ganha três classes no fim, cada uma com o seu desenho: Laboratórios de bala-gato (o frasco num quadrado lilás), Caixas de saque amarelas (a caixa amarela; o saque muda a cada vez) e Contêineres da Scoop (o contêiner amarelo).

### US-21 · Categorias em 3 níveis · 5 pts · Depois da v1.0
**Como** jogador, **quero** separar os locais como o mapa do jogo, em Categoria › Classe › Subclasse, **para** filtrar por uma categoria inteira (Missões) ou só por uma parte dela (Eventos aleatórios).

- As categorias são as do jogo, nesta ordem: Missões, Roubos, Atividades, Exploração, Coleções, Armas, Veículos de destaque, Lojas, Comida e Outros. Roubos, Exploração e Comida são novas; "Lojas e serviços" passa a se chamar "Lojas".
- Missões tem Eventos aleatórios e Easter Eggs. Roubos tem Cofres, Laboratórios de bala-gato, Receptadores, Operações ilegais, Assaltos a banco, Assaltos a bancos grandes, Agências de empréstimo, Roubos rápidos, Caixas eletrônicos rebocáveis e Assaltos.
- Atividades tem Locais de Pesca, Locais de Caça, Animais notáveis, Animais raros, o Receptador da caça, Campos de Golfe, Academias, Corridas de drone, Boates, Estandes de Tiro e Corridas. Exploração tem Locais de meditação, Saltos acrobáticos, Ponte aérea, Voos de faca, Base jumps, Cestas de basquete, Mesas de sinuca, Máquinas de fliperama, Locais de WAiNK, Ahol Sniffs Glue, Descobertas subaquáticas, Ache carros para o Wyman, Encontre os murais do 1010 e Ache Outdoors do Peewees.
- Uma classe pode ter subclasses, um nível só: Carros › Coupés, Cartas Colecionáveis › Vice City Narcos, Ache carros para o Wyman › Riata (1970), Revistas de estilo › Jason, Lucia e Tatuagens. Os grupos de antes viram classes.
- No formulário, "Categoria"; depois "Classe", com as classes de cima; se a escolhida tem subclasses, aparece "Subclasse". Sem subclasse, o local fica na classe.
- Os locais que eu já tinha vão para o lugar novo, sem mudar a data de alteração: os eventos para Missões › Eventos aleatórios, os segredos para Missões › Easter Eggs, os cofres para Roubos › Cofres, os carros do Wyman para Exploração › Ache carros para o Wyman (com o carro), os de caça e pesca para Atividades e os outros animais para Outros. Um backup de antes importa do mesmo jeito.
- Uma subclasse sem ícone usa o da mãe (as cartas, o carro lilás); sem nenhum, o da categoria.
- O filtro por classe e por subclasse vem com a barra lateral (US-23, feito na #81); as áreas de pesca, caça e animais, com a US-25.

### US-22 · Admin e usuário padrão: mapa aberto e sugestões com aprovação · 8 pts · Depois da v1.0
**Como** dono do mapa (admin), **quero** que outras pessoas vejam o mapa e mandem sugestões, mas que só eu mude os locais, **para** o mapa crescer com ajuda sem perder o controle do que entra. Decisão em [ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md).

- **Sem login:** vejo o mapa com os locais, as classes, os prints e o detalhe de cada local (sem a pauta). Não há "Já peguei" nem ações; um convite diz para entrar.
- **Admin:** crio, edito e excluo locais; uso a live, o Exportar e o Importar; a pauta é só minha. Sou marcado no banco pelo SQL Editor ([10-setup.md](10-setup.md)); o e-mail não vai para o código.
- **Usuário padrão (logado):** não vejo Editar nem Excluir; no alto, "Sugerir local novo" (no lugar de "+ Novo local"); no detalhe (desde a #82, no cartão do local), "Sugerir mudança" e "Relatar problema".
- **Sugestão de local novo:** o mesmo formulário (nome, categoria, classe, ponto, itens, como chegar (desde a #93, a descrição), prints), sem pauta e sem "Já peguei". Ao aprovar, o local é criado como veio; com "Ajustar e aprovar", o admin muda o que quiser antes.
- **Sugestão de mudança:** o formulário do local preenchido. O admin vê o antes e o depois de cada campo; ao aprovar, a mudança é aplicada (a posição não muda; prints novos entram depois dos que o local tem).
- **Problema:** um texto curto (até 500 caracteres); o admin marca como resolvido.
- **Nada da sugestão aparece no mapa antes de aprovar**, nem os prints (ficam num bucket privado). Recusar apaga a sugestão e os prints dela.
- **"Sugestões" (admin):** as que aguardam, para aprovar, ajustar ou recusar, e as já decididas. **"Suas sugestões" (usuário):** as que mandei e a situação de cada uma (aguardando, aprovada, resolvido).
- **"Já peguei" é de cada conta,** salvo na conta; o progresso e o filtro "Só o que ainda não peguei" (desde a #81, "Só o que ainda não encontrei") são de quem entrou.
- O "como chegar" (desde a #93, a descrição) fica público.

### US-23 · Barra lateral no estilo do mapa do jogo, com filtro por classe · 5 pts · Depois da v1.0
**Como** jogador, **quero** uma barra lateral como a do mapa do GTA VI, com os ícones das categorias e as classes dentro, **para** achar e filtrar os locais do mesmo jeito que no jogo, com o mapa ocupando a tela.

- O cabeçalho de antes sai. O mapa ocupa a tela, e a barra lateral, à esquerda, abre e esconde.
- No alto da barra, o título "Mapa de Leonida" e a busca; depois, o progresso ("Encontrei X de Y").
- À esquerda, a coluna com os ícones das categorias, com os desenhos do João passados para SVG sem mudanças: o mapa (Missões), o saco de dinheiro (Roubos), o haltere (Atividades), a lupa (Exploração), o carro (Veículos de destaque), a pistola (Armas), a camisa (Lojas: roupas, tatuagem, eletrônicos, cabelo e estética) e os talheres (Comida). Coleções (estrela) e Outros (três pontinhos) ganham glifos simples no mesmo estilo. A seta fica desenhada, guardada para depois.
- Tocar num ícone mostra as classes da categoria em linhas, cada uma com o ícone, e com os títulos de seção quando houver (Roubos › "Alvos", "Locais de entrega"; Receptadores fica em "Locais de entrega", com Randy, Moses e Pay 'n' Sprays como subclasses).
- Tocar na linha mostra ou esconde a classe no mapa. O "›" abre as subclasses, ou a lista dos locais quando não há subclasses.
- Uma barrinha colorida na coluna marca as categorias com algo à mostra.
- Visual escuro. Os títulos das seções em maiúsculas, numa fonte condensada livre servida pelo próprio site (CSP).
- "+ Novo local" vira um botão flutuante no mapa. "Sair", "Na live (OBS)" e Exportar/Importar vão para um menu no rodapé da barra.
- Acessível: rótulos nos ícones, foco visível, alvos de 44 px. No celular, a barra vira gaveta.

### US-24 · Cartão do local sobre o pino · 5 pts · Depois da v1.0
**Como** quem usa o mapa, **quero** ver o local num cartão em cima do pino, como no jogo, **para** ler tudo sem sair do mapa.

- Tocar no pino abre o cartão em cima dele: o primeiro print no alto, o nome, a classe com o ícone, o texto (o que tem aqui, como chegar; desde a #93, os itens em etiquetas e a descrição) e a caixa "Encontrado" (o "Já peguei" do formulário e da lista).
- As ações viram botões pequenos, só com o ícone, com o nome no rótulo: do admin, Editar, Mudar posição, Mostrar na live e Excluir (e, desde a US-25, "Desenhar a área", depois de Mudar posição); do usuário padrão, Sugerir mudança e Relatar problema.
- Os prints continuam abrindo em tela cheia, a partir do primeiro.
- O cartão fecha no X, no Esc e num toque fora dele, no mapa (arrastar não fecha); o foco volta para o pino, ou para o item da lista, se veio de lá.
- No celular, o cartão cabe na tela, acima do botão flutuante, e o pino não abre a gaveta; escolher na lista fecha a gaveta e abre o cartão.
- A barra lateral fica só com a lista. Escolher na lista voa até o local, com o pino e o cartão à vista (RF-34).
- Um local sem posição abre o cartão no canto do mapa.
- "Mudar posição" tira o cartão da frente enquanto se escolhe o ponto; depois, ele volta em cima do pino, na posição nova.
- O mapa anda só o bastante para o cartão caber, sem ficar embaixo dos créditos (sempre à vista), dos controles e do botão flutuante.
- O aviso de uma ação que fecha o cartão ("foi excluído", "Sugestão enviada") aparece numa faixa no alto do mapa, com "Fechar o aviso".

### US-25 · Áreas no mapa: círculo e região desenhada · 5 pts · Depois da v1.0
**Como** admin, **quero** marcar em volta do pino a área onde procurar, **para** mostrar o que não tem um ponto fixo (os peixes, os animais de caça).

- Um local com posição pode ter uma área (opcional), em volta do pino, translúcida, com a borda tracejada, na cor da categoria.
- **Círculo** (Locais de Pesca): o centro é o pino (anda com ele em "Mudar posição") e o raio vai de 10 m a 2 km.
- **Região** (Locais de Caça, Animais notáveis e raros): desenhada tocando os cantos no mapa (de 3 a 100), com "Desfazer ponto" e "Apagar". Fica onde foi desenhada.
- Desenha-se no mapa, pelo cartão do local ("Desenhar a área", ou "Mudar a área" quando já tem): uma faixa no alto do mapa com a forma, o raio numa barra deslizante (o círculo muda na hora) ou os pontos, e "Salvar área", "Tirar a área" e "Cancelar". Salva na hora, como "Mudar posição". (A issue falava em ajustar o raio no formulário; o João preferiu fazer tudo no mapa, vendo o círculo.)
- Pelo teclado: a barra do raio anda com as setas, e "Marcar o centro" marca um ponto no meio do mapa (onde fica a mira). Esc cancela.
- A área aparece quando o local aparece (busca e filtros) e some com ele; fica embaixo dos pinos, e o pino continua tocável por cima dela.
- Os pontos e o raio ficam normalizados (0 a 1, ADR-0004): o raio é uma fração da largura do mundo.
- Só o admin desenha; as sugestões não levam a área (por enquanto). A área vai no Exportar e volta no Importar.

### US-26 · Pessoal, itens em etiquetas, print na live e Ctrl+V · 5 pts · Depois da v1.0
**Como** admin e streamer, **quero** guardar os meus lugares (refúgios e garagens), ver os itens como no mapa do jogo e mostrar o print do local na live, **para** usar o mapa no dia a dia e nos vídeos.

- A categoria **Pessoal** é a primeira da coluna, com a seta, e a que abre primeiro. Tem duas classes: **Refúgios** (os lugares em que o Jason e a Lucia ficam; o capítulo vai na descrição) e **Garagens**, cada uma com o seu ícone (a casa e a garagem, no quadrado verde).
- Locais de WAiNK tem a subclasse **Marcas Sem Descarga**, com a flor do WAiNK. A carta "Direitasa" passa a se chamar **DireitAsa: Herói Americano**.
- No cartão do local, os itens viram **etiquetas**, como no jogo ("Cofre ×2": um item repetido vira uma etiqueta só, com a quantidade), e a descrição vem logo abaixo, sem títulos ("O que tem aqui" e "Como chegar / como pegar" saem). No formulário, os campos se chamam "Itens (um por linha)" e "Descrição".
- A **capa** do cartão mostra o primeiro print inteiro, sem cortar: a capa de um livro fica em pé, com o fundo escuro dos lados, até uma altura máxima.
- **Ctrl+V** no formulário (novo, editar ou sugestão) com uma imagem copiada vira print novo, com as mesmas regras de escolher um arquivo; texto colado num campo continua indo para o campo.
- **Na live**, o primeiro print aparece à direita do texto, inteiro (no máximo 180 × 164 px). A fonte do OBS continua 640 × 240 e o cartão cabe nela: com print, o nome fica em até duas linhas e cabem 3 etiquetas ("e mais N"). Sem print, o cartão fica como antes. Os itens também aparecem em etiquetas.

### US-27 · Prints na capa e etapas entre locais · 5 pts · Depois da v1.0
**Como** admin, **quero** passar os prints de um local no próprio cartão e ligar locais numa ordem (os lugares de um livro, as partes de uma missão), **para** seguir de um lugar para o próximo sem procurar no mapa.

- **A capa passa os prints**: "‹" e "›" nos lados (apagados nas pontas), deslizar para o lado no celular e "1 de 2" no canto. A largura do cartão fica em 320 px; a altura acompanha cada imagem. Tocar abre a tela cheia no print que está à vista.
- **Sequências de etapas**: uma sequência tem um nome ("Letal por Natureza") e uma ordem de locais; cada local é uma etapa. Um local pode estar em várias (até 10): o livro que aparece em vários lugares, a missão que só segue depois da etapa anterior.
- No cartão, uma faixa por sequência: "‹ Letal por Natureza · 1 de 3 ›". "›" abre o cartão da etapa seguinte e o mapa voa até ela (RF-34); o foco fica no "›", para seguir com Enter. Nas pontas, o botão fica apagado.
- No formulário (só do admin), o campo **"Etapas"**: "+ Pôr numa sequência", o nome (escolher uma que existe ou digitar uma nova, criada ao salvar) e a posição (por padrão, no fim; "Etapa 2, antes de “Biblioteca”"). "Tirar" tira desta sequência. Local novo também entra.
- Todos veem as etapas (o mapa é aberto, ADR-0009); só o admin grava. Excluir um local tira ele da sequência; a sequência vazia some.
- Vão no Exportar e voltam no Importar (versão 3 do formato).
- Fora desta história (o João decidiu): a linha tracejada entre as etapas no mapa, um campo de capítulo (o capítulo fica na descrição), as etapas na live e nas sugestões.

### US-28 · Características dos locais e novas classes · 5 pts · Depois da v1.0
**Como** admin, **quero** anotar no local o que o cartão do jogo mostra ("Estilo: Lembrancinhas", "Isca: …", os "Destaques" de uma loja) e separar as lojas como no jogo, **para** achar e comparar os lugares sem abrir os prints.

- **Características**: linhas com um título livre e um valor. No cartão, "ESTILO" à esquerda e "Lembrancinhas" à direita, na mesma linha (sem seta nem pontos), depois dos itens e da descrição e antes das etapas.
- O valor é um **texto** ou **etiquetas** (como as dos itens), cada etiqueta com o nome e, se quiser, um ícone que o app já tem (das categorias e das classes). Um catálogo próprio de ícones para as etiquetas fica para depois.
- No formulário (só do admin), o campo **"Características"**: "+ Adicionar característica", o título (os já usados aparecem enquanto digita), o tipo e o valor; "Tirar" tira a linha. Até 10 linhas por local, título até 40 caracteres, texto até 120, de 1 a 10 etiquetas de até 40.
- A busca acha pelo título e pelo valor. Vão no Exportar e no Importar e nas sugestões; não vão para a live.
- A categoria **Lojas** vira **Estilo** (o ícone da camisa continua na coluna; o pino de uma loja sem classe continua com a sacola), com as classes Casual e urbano, Lembrancinhas e moda praia, Brechós, Calçados, Cabelo e estética e Tatuagens.
- **Comida** vira **Comidas e Bebidas**, com Lojas de conveniência, Fast-food, Cafés e comida para viagem, Lojas de bebidas, Bares e Comida de rua.
- Em **Armas**, a classe **Lojas de armas**, com as subclasses **Regular** e **Premium**: o ícone ganha um "R" ou um "P" no canto de cima, à direita. A loja de tipo ainda desconhecido fica na mãe, sem letra.
- Ícones novos em Atividades: o peixe (Esporte: pesca), o golfe (Campos de golfe; as subclasses herdam) e o halter (Academia).
