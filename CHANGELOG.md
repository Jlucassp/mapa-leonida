# Changelog

Todas as mudanças relevantes deste projeto. Formato [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), versões [SemVer](https://semver.org/lang/pt-BR/).

## [Não lançado]

### Alterado
- A categoria "Lojas" agora se chama **Estilo** e "Comida" agora é **Comidas e Bebidas**. O ícone da camisa continua na coluna, e o pino de uma loja sem classe continua com a sacola (#97).
- Pinos novos em Atividades: o peixe nos Locais de Pesca, a bandeira no buraco nos Campos de Golfe (as subclasses herdam) e o halter nas Academias (#97).
- A capa do cartão passa os prints do local sem abrir a tela cheia: "‹" e "›" nos lados (e deslizar para o lado, no celular), com "1 de 2" no canto no lugar do selo "N prints". A largura do cartão fica a mesma, e a altura acompanha cada imagem. Tocar abre a tela cheia no print que está à vista (#95).
- O formato do "Exportar" passou para a versão 3: leva as sequências de etapas. Arquivos das versões 1 e 2 continuam entrando (#95).
- Cartão do local: os itens viraram etiquetas, como no mapa do jogo ("Cofre ×2": um item escrito duas vezes vira uma etiqueta só, com a quantidade), e a descrição vem logo abaixo. Saíram os títulos "O que tem aqui" e "Como chegar / como pegar" e o "Nada anotado ainda." (#93).
- Formulário do local (e da sugestão): os campos agora se chamam "Itens (um por linha)" e "Descrição" (#93).
- A capa do cartão mostra o primeiro print inteiro, sem cortar: a capa de um livro fica em pé, com o fundo escuro dos lados, até 260 px de altura (#93).
- Sobreposição da live (OBS): os itens em etiquetas, como no cartão; a linha "Categoria · Região" fica numa linha só (#93).
- A carta "Direitasa: Herói Americano" agora se chama "DireitAsa: Herói Americano" (#93).
- A exclamação dos Eventos aleatórios ficou com o contorno preto mais fino (#89).
- O local abre num cartão em cima do pino, no mapa, como no jogo (US-24): o primeiro print no alto (com "N prints", quando há mais de um; tocar abre a tela cheia), o nome, a classe com o ícone, "Categoria · Região · Situação", o que tem aqui, como chegar, a pauta (admin) e a caixa "Encontrado". As ações viraram botões pequenos de ícone, com o nome no rótulo e ao passar o mouse: Editar, Mudar posição, Mostrar na live e Excluir (admin); Sugerir mudança e Relatar problema (usuário padrão). A barra lateral fica só com a lista (#82).
- O cartão fecha no X, no Esc e num toque no mapa (arrastar não fecha), e o foco volta ao pino, ou ao item da lista, se veio de lá. O mapa anda só o bastante para o cartão caber, sem ficar embaixo dos créditos, dos controles e do botão flutuante. Escolher na lista voa até o local, com o pino e o cartão à vista. Um local sem posição abre o cartão no canto do mapa (#82).
- No celular, tocar num pino abre o cartão no mapa (não mais a gaveta), e escolher na lista fecha a gaveta; o cartão cabe na tela, acima do botão flutuante (#82).
- "Mudar posição" tira o cartão da frente enquanto se escolhe o ponto; depois, ele volta em cima do pino, com "Posição atualizada." (#82).
- O aviso de uma ação que fecha o cartão ("“Nome” foi excluído.", "Sugestão enviada…") aparece numa faixa no alto do mapa, com o botão "Fechar o aviso" (#82).
- O atalho "/" vai à busca sem fechar o cartão aberto (#82).
- A sobreposição da live (OBS) ficou no estilo novo, como o cartão do local: fundo escuro, nome na fonte condensada e os créditos em cinza-claro (#91).
- Tela nova, no estilo do mapa do jogo (US-23): saiu o cabeçalho, e o mapa ocupa a tela toda. À esquerda, uma barra lateral escura que esconde e volta, com o título "Mapa de Leonida", a busca, o progresso ("Encontrei X de Y locais") e os filtros. No celular, a barra vira gaveta por cima do mapa, fechada ao abrir; o Esc e um toque fora fecham, e tocar num pino abre a gaveta com o detalhe (#81).
- Filtros por classe (US-23): uma coluna de ícones das categorias (os desenhos do João: o mapa de Missões, o saco de dinheiro de Roubos, o haltere de Atividades, a lupa de Exploração, o carro, a pistola, a camisa de Lojas e os talheres de Comida; a estrela de Coleções e os três pontinhos de Outros) e, ao lado, as classes da categoria em linhas, com o ícone e quantos locais. Tocar numa linha mostra ou esconde a classe no mapa (a mãe leva as subclasses); o "›" abre as subclasses ou a lista dos locais; "Esconder todos" e "Mostrar todos" valem para a categoria. Uma barrinha colorida na coluna marca as categorias com algo à mostra. Os filtros por categoria de antes saíram (#81).
- Roubos ganhou seções, como no jogo: "Alvos" (Operações ilegais, Assaltos a banco, Assaltos a bancos grandes, Agências de empréstimo, Roubos rápidos, Caixas eletrônicos rebocáveis e Assaltos) e "Locais de entrega" (Receptadores, agora por último). Cofres e Laboratórios de bala-gato ficam no alto, sem título (#81).
- "+ Novo local" (e "Sugerir local novo") virou um botão flutuante no mapa. "Sair", "Na live (OBS)" e "Exportar e importar" foram para o "Menu", no rodapé da barra; a live e o Exportar/Importar abrem numa janela. "Ver sugestões" fica no rodapé, à vista (#81).
- "Só o que ainda não peguei" agora é "Só o que ainda não encontrei", e o convite sem login, no rodapé da barra, diz "Entre para marcar o que já encontrou e sugerir locais." (#81).
- O mapa é aberto (US-22, [ADR-0009](docs/adr/0009-mapa-aberto-admin-e-sugestoes.md)): sem login, dá para ver o mapa, a lista, os locais, as classes, os prints e o detalhe de cada local, sem a pauta. Entrar serve para marcar o que já pegou e sugerir locais (#80).
- Só o admin cria, edita, muda de posição e exclui locais, e usa a live, o Exportar e o Importar. O admin é marcado no banco pelo João, no SQL Editor (veja `docs/10-setup.md`). Os locais que já estão no banco, de qualquer conta, ficam públicos e passam a ser do admin para editar (#80).
- "Já peguei" agora é de cada conta: cada um marca os seus, e o progresso é de quem entrou. A pauta (ideia de vídeo) continua só do admin; o "como chegar" fica público (#80).
- A janela "Entrar" e a lista sem login dizem "Entre para marcar o que já pegou e sugerir locais." (#80).
- Categorias em 3 níveis, como o mapa do jogo (US-21): Categoria › Classe › Subclasse. O que era "Tipo" agora é "Categoria". São 10, na ordem Missões, Roubos, Atividades, Exploração, Coleções, Armas, Veículos de destaque, Lojas, Comida e Outros; Roubos, Exploração e Comida são novas, e "Lojas e serviços" agora é "Lojas" (#79).
- Saíram 5 categorias, e os locais foram junto, sem mudar a data de alteração: Eventos aleatórios → Missões › Eventos aleatórios; Segredos → Missões › Easter Eggs; Cofres → Roubos › Cofres; Ache carros para o Wyman → Exploração › Ache carros para o Wyman (com o carro como subclasse); Animais → Atividades › Locais de Caça ou Locais de Pesca, e os outros animais para Outros (#79).
- Classes que mudaram de categoria, com os locais: Laboratórios de bala-gato foi para Roubos; Meditação, as Acrobacias, Basquete, Sinuca, os fliperamas, o WAiNK, o Ahol, as Descobertas subaquáticas e os Murais do 1010 foram para Exploração. Os grupos de antes ("Carros", "Cartas Colecionáveis", "Corridas"…) viraram classes com subclasses (#79).
- Formulário: "Categoria", depois "Classe" (só as de cima) e, se a classe tem subclasses, "Subclasse". Sem subclasse, o local fica na classe. Trocar a categoria tira as duas; trocar a classe tira a subclasse (#79).
- Pino: uma subclasse sem ícone usa o da classe-mãe (as cartas em todas as Cartas Colecionáveis, o carro lilás nos carros do Wyman); sem nenhum, o da categoria. Também no mapinha da live (#79).
- Busca: acha pelo nome da classe e pelo da mãe ("distintos" acha todos os Distintos). O filtro continua por categoria; o filtro por classe vem com a barra lateral (US-23) (#79).
- Importar: um backup de antes leva cada local para onde a migração levou os do banco; a classe que existe leva o local para a categoria dela (#79).
- Ícones do jogo nos pinos (US-20): Armas ganha a pistola amarela; Veículos, o carro amarelo; Dinheiro, o cofre branco. São o próprio desenho, com o contorno preto, sem o círculo do tipo. Os outros tipos continuam no círculo até ganharem desenho (#75).
- Tipos com os nomes do mapa do jogo: "Veículos" agora é "Veículos de destaque", com as mesmas classes, e "Dinheiro" agora é "Cofres", com os mesmos locais. São 12 tipos, na ordem Armas, Veículos de destaque, Ache carros para o Wyman, Animais, Coleções, Atividades, Missões, Eventos aleatórios, Cofres, Lojas e serviços, Segredos e Outros (#75).
- Filtro, lista, detalhe e cartão da live: no lugar da bolinha de cor, o pino do local em miniatura (o da classe, se ela tiver ícone; senão, o do tipo). No filtro, o tipo desligado fica riscado, com o ícone apagado (#75).
- Mais classes com o desenho do jogo no pino (e em miniatura no filtro, na lista, no detalhe e na live): Revistas, livros e gibis, o livro aberto lilás; as 4 da Arte de Rua do Ahol, o olho com dentes; Playlists notáveis, a nota musical; os Estilos de revista do Jason e da Lucia e as Tatuagens de revista, o cabide; Saltos Acrobáticos, a rampa. As outras classes de Acrobacias continuam com o ícone de Atividades (#77).
- Meditações (Coleções › Exploração) tem pino próprio: a pessoa meditando num quadrado lilás de cantos arredondados (#75).
- Pinos: abrir um local não põe mais o anel coral em volta do pino; ele só fica por cima dos outros. O contorno de foco do teclado continua (#74).
- Tipos com os nomes do jogo (US-19): agora são 10, na ordem Armas, Veículos, Animais, Coleções, Atividades, Missões, Dinheiro, Lojas e serviços, Segredos e Outros. Animais é novo (pino com pata); "Colecionáveis" virou Coleções; "Missões e atividades" se dividiu em Atividades, que fica com a cor, o ícone e os locais de antes, e Missões, nova (pino com alvo, em azul). Passe os locais de missão para Missões no "Editar" (#70).
- Exportar: o arquivo sai na versão 2 do formato. Importar um arquivo antigo (versão 1 ou o texto do protótipo) põe em Atividades o que estava em "Missões e atividades" (#70).
- Barra superior: logado, mostra só "Sair". O e-mail da conta (ou o usuário do GitHub) não aparece mais ao lado, porque a tela do mapa vai para a live (#67).

### Adicionado
- Características dos locais (US-28): linhas "título ….. valor", como no cartão do jogo ("ESTILO  Lembrancinhas"). No cartão, o título fica à esquerda, em maiúsculas, e o valor à direita, na mesma linha, depois dos itens e da descrição. O valor é um texto ou etiquetas, como as dos itens, cada uma com um ícone do app, se quiser. No formulário, o campo "Características": o título (os já usados aparecem enquanto digita), o tipo (Texto ou Etiquetas) e o valor; até 10 por local. A busca acha pelo título e pelo valor; vão no Exportar, no Importar e nas sugestões (#97).
- Estilo ganhou 6 classes, cada uma com o seu ícone: Casual e urbano, Lembrancinhas e moda praia, Brechós, Calçados, Cabelo e estética e Tatuagens (#97).
- Comidas e Bebidas ganhou 6 classes, cada uma com o seu ícone: Lojas de conveniência, Fast-food, Cafés e comida para viagem, Lojas de bebidas, Bares e Comida de rua (#97).
- Armas ganhou a classe Lojas de armas, com as subclasses Regular e Premium: o mesmo ícone com um "R" ou um "P" no canto de cima, à direita. A loja de tipo ainda desconhecido fica na mãe, sem letra (#97).
- Etapas (US-27): ligar locais numa sequência com nome, em ordem (os lugares do livro "Letal por Natureza", as partes de uma missão). Um local pode estar em várias. O cartão mostra uma faixa por sequência ("Letal por Natureza · 1 de 3"); "›" abre o cartão da etapa seguinte e o mapa voa até ela, com o foco no mesmo botão para seguir com Enter. No formulário do admin, o campo "Etapas": escolher uma sequência ou digitar o nome de uma nova, a posição (por padrão, no fim) e "Tirar". Todos veem; só o admin grava. As sequências vão no Exportar e voltam no Importar. Precisa da migração `20261218150000_etapas.sql` (#95).
- Categoria **Pessoal**, a primeira da coluna (com a seta) e a que abre primeiro: Refúgios (os lugares do Jason e da Lucia; o capítulo vai na descrição) e Garagens, com os desenhos do João no quadrado verde (#93).
- Locais de WAiNK ganhou a subclasse Marcas Sem Descarga, com a flor (#93).
- Colar um print com Ctrl+V: no formulário do local (novo, editar ou sugestão), uma imagem copiada vira print novo ("Imagem colada 1"), com as mesmas regras de escolher um arquivo. Texto colado num campo continua indo para o campo (#93).
- Sobreposição da live (OBS): o primeiro print do local aparece à direita do texto, inteiro (até 180 × 164 px). A fonte continua 640 × 240; com o print, cabem 3 etiquetas. Sem print, o cartão fica como antes (#93).
- Desenhos novos nos pinos (US-20):
  - Easter Eggs: o ovo de Páscoa, metade rosa e metade amarelo;
  - Operações ilegais: a máscara no octógono amarelo;
  - Locais de WAiNK: a flor;
  - Cestas de basquete: a tabela;
  - Flamingos de cocaína: o flamingo rosa (#89).
- As gangues em Roubos › Operações ilegais, cada uma com o desenho dela no octógono: Kingfishers, Kolt e Associados, M7, La Polilla Negra, Capítulo Final, San4San, PTT Youngin$ e Irmãos Guardia. Também entra Outros criminosos, com a máscara. São 173 classes (#89).
- Áreas no mapa (US-25): um local pode ter, em volta do pino, um círculo (como os Locais de Pesca) ou uma região desenhada ponto a ponto (como os Locais de Caça e os Animais notáveis e raros). A área fica embaixo dos pinos, translúcida, com a borda tracejada, na cor da categoria; vai e volta com o pino na busca e nos filtros, fica apagada nos já encontrados e não tira o toque do pino. O cartão a descreve ("Área: círculo de 250 m em volta do pino.") (#83).
- O admin desenha a área pelo cartão ("Desenhar a área" ou "Mudar a área"): uma faixa no alto do mapa com a forma (Círculo ou Região), o raio numa barra de 10 m a 2 km que mostra o círculo na hora, ou os pontos tocados no mapa, com "Desfazer ponto", "Apagar" e "Marcar o centro" (para quem usa o teclado); "Salvar área", "Tirar a área" e "Cancelar" (ou Esc). Ao abrir, o mapa aproxima se a área estiver pequena demais na tela. Salva na hora, como a posição (#83).
- Banco: a coluna `locais.area` (`jsonb`, opcional), com o formato conferido no banco (`area_valida`) e só em local com posição; todos leem, só o admin grava. Exportar leva a área, e Importar a traz de volta (#83).
- Classes novas em Roubos › Receptadores: Randy, Moses e Pay 'n' Sprays. São 164 classes (#81).
- Banco: a migração das seções de Roubos (`classes.grupo` e `ordem`) e das 3 subclasses dos Receptadores, sem mexer nos locais, e os testes (TB-19, e TB-09, TB-10 e TB-14 revistos). A migração precisa ser aplicada na produção (#81).
- Fonte condensada Oswald (licença OFL) nos títulos das seções, servida pelo próprio site, por causa da CSP (#81).
- Sugestões com aprovação (US-22): logado, um usuário padrão tem "Sugerir local novo" (o mesmo formulário, com prints), "Sugerir mudança" (o formulário do local preenchido) e "Relatar problema" (um texto curto), e vê em "Suas sugestões" a situação de cada uma. Nada aparece no mapa antes de aprovar, nem os prints (#80).
- "Sugestões", no painel do admin: as que aguardam e as já decididas; na mudança, o antes e o depois de cada campo. "Aprovar" aplica como veio, "Ajustar e aprovar" abre o formulário para mudar antes, "Recusar" apaga a sugestão e os prints dela, e o problema é marcado como resolvido (#80).
- Banco: as tabelas `admins` (fora da API), `pautas` (só o admin), `encontrados` (cada um os seus), `sugestoes` e `prints_sugeridos`, o bucket privado `sugestoes` e a função `eh_admin()`; leitura pública de locais, prints, categorias, classes e dos arquivos dos prints; só o admin escreve, e a live passa a ser só do admin. Até 20 sugestões aguardando por conta e 10 prints por sugestão. Testes TB-15 a TB-18, e TB-01 a TB-08 revistos. A migração tira as colunas `pauta` e `coletado` de `locais` (levando o que tinham para as tabelas novas) e precisa ser aplicada na produção junto com o merge (#80).
- Classes novas (#79): em Missões, Easter Eggs; em Roubos, Receptadores, Operações ilegais, Assaltos a banco, Assaltos a bancos grandes, Agências de empréstimo, Roubos rápidos, Caixas eletrônicos rebocáveis e Assaltos; em Atividades, Animais notáveis, Animais raros, o Receptador da caça (Provisões Killtelligence), Academias e Boates; em Exploração, Ache Outdoors do Peewees. São 161 classes, 56 de cima e 105 subclasses.
- Banco: a coluna `classes.pai_id`, com a mãe sempre da mesma categoria e no máximo dois níveis (gatilho `classes_dois_niveis`); mudar uma classe de categoria leva junto os locais e as subclasses (`on update cascade`); `local_na_live` com o ícone da mãe; e os testes (TB-14, e TB-09 a TB-13 revistos). A migração precisa ser aplicada na produção (#79).
- Três classes novas no fim de Coleções › Exploração, cada uma com o seu desenho no pino: Laboratórios de bala-gato (o frasco num quadrado lilás), Caixas de saque amarelas (a caixa amarela; o saque muda a cada vez) e Contêineres da Scoop (o contêiner amarelo) (#77).
- Banco: a migração das classes novas e dos ícones das classes, sem mexer nos locais, e os testes (TB-13). A migração precisa ser aplicada na produção (#77).
- Tipo "Ache carros para o Wyman": os carros que só se acham pelas missões do Wyman, com o carro lilás no pino e os 5 carros como classes (Transgressor (1967), Riata (1970), Mamba GT (1964), Reynolds Kit Car, Deviant (1972)). A classe "Carros do Wyman" saiu de Coleções: os locais dela passam para o tipo novo, com o carro do nome como classe, e um backup de antes importa do mesmo jeito (#75).
- Tipo "Eventos aleatórios", com a exclamação rosa num estouro no pino, sem classes por enquanto (#75).
- Banco: a migração dos ícones e dos tipos novos, que move os locais dos carros do Wyman sem mexer na data de atualização, e os testes (TB-12). A migração precisa ser aplicada na produção (#75).
- Ícone por classe: um local das Cartas Colecionáveis tem pino próprio, o desenho das duas cartas amarelas com contorno preto, sem o círculo do tipo, no mapa e no mapinha da live. As outras classes continuam com o ícone do tipo (#72).
- Banco: a coluna `classes.icone` (nula: o ícone do tipo), e `local_na_live` devolvendo o ícone do pino, com os testes (TB-11). A migração precisa ser aplicada na produção (#72).
- Classes de armas, animais, coleções e atividades (US-19): 89 classes do jogo no campo "Classe", na ordem e nos grupos de lá. Armas: Armas, Corpo a corpo, Explosivos, Variantes. Animais: Caça, Pesca, Mamíferos, Cães e gatos, Répteis e anfíbios, Aves, Animais aquáticos, Outros. Coleções: os Tesouros do Kenton, as Cartas Colecionáveis, os Locais de Waink, a Arte de Rua do Ahol, os Murais 1010 e a Exploração (com os Carros do Wyman). Atividades: Esportes, Corridas, Desafios de corrida, Estandes de Tiro, Jogos, Acrobacias e os Drones da Top Fun. O que acontece dentro do mesmo lugar (os estandes de um rancho, as conquistas de um fliperama) vai em "O que tem aqui" (#70).
- Banco: a migração dos tipos e das classes novas, que muda os locais de "Missões e atividades" para Atividades sem mexer na data de atualização, e os testes (TB-10). A migração precisa ser aplicada na produção (#70).
- Classes de veículos (US-18): no formulário, com o tipo Veículos, o campo "Classe" traz as 43 classes do jogo, agrupadas em Carros, Serviço e Distintos (Motos e outros, Veículos aquáticos e Aeronaves ficam soltas). A classe é opcional, uma por local, e aparece no detalhe ("Carros › Coupés") e na lista; a busca acha pela classe e pelo grupo ("coupe", "distintos"). Os filtros continuam por tipo. Exportar leva a classe; importar mantém só a que é do tipo do local (#68).
- Banco: a tabela `classes` (só leitura para quem está logado) e a coluna `locais.classe_id`, com uma chave estrangeira composta que só aceita uma classe do mesmo tipo do local, e os testes das políticas (TB-09). A migração precisa ser aplicada na produção (#68).
- Sobreposição para o OBS (US-17): em "Na live (OBS)", no painel, crie o link para uma fonte de navegador do OBS e copie; no detalhe de um local, "Mostrar na live" põe ele na tela da live, com o nome, o tipo, a região, até 5 itens e um mapinha com o pino e os créditos do mapa. A página troca sozinha em até 5 s e fica transparente sem local na live. Se o link vazar, "Trocar link" derruba o antigo. Só esses dados saem do banco, nunca a pauta, o "como chegar" ou os prints ([ADR-0008](docs/adr/0008-sobreposicao-do-obs-com-link-secreto.md), #31).
- Banco: a tabela `sobreposicoes` e as funções `nova_chave_da_live` e `local_na_live`, com os testes das políticas (TB-07, TB-08). A migração precisa ser aplicada na produção (#31).

### Corrigido
- Lista: quando o primeiro local entrava (numa lista vazia), o fim da lista era montado de novo e fechava a janela aberta nele. Agora a lista vazia e a cheia têm a mesma forma (#80).
- Pinos do mapa: no build, o CSS deles saía antes do CSS do Leaflet, que ganhava (`display: block`), e o círculo ficava 5 px acima e à esquerda do centro do alvo de toque e do anel de selecionado. Agora o módulo do pino importa o CSS do Leaflet antes do seu, e o E2E-15 confere o `display: grid` no app e no mapinha (#31).

## [1.0.0] - 2026-12-12

Dados e v1.0 (marco M7): a primeira versão estável. Tudo o que a v1.0 prometia está no ar desde a v0.6.0: o mapa, o login, os locais com prints, a busca, os filtros, o progresso e o backup (o exportar e importar, do M7, saiu adiantado na v0.5.0). Esta versão confere tudo isso: os fluxos principais rodam de ponta a ponta contra o Supabase de verdade a cada PR, e o checklist manual da versão (teclado, créditos em todas as larguras, toque e Lighthouse) virou teste onde dava, com dois acertos pequenos no caminho.

### Adicionado
- Testes ponta a ponta contra o Supabase local (`npm run test:e2e:supabase`): os fluxos E2E-01 a E2E-05 com login, banco, Storage e RLS de verdade, entrando pelo link do e-mail. Cada passo confere o que ficou no banco e no Storage e o que volta ao recarregar; qualquer pedido ao Supabase com erro reprova o teste (#26).
- CI: o workflow `Ponta a ponta` roda em cada push e PR as duas suítes do Playwright, com o Supabase falso e contra o Supabase local (#26).
- Teste do teclado (E2E-13): sem login, com a lista e com um local aberto, o Tab passa por todo elemento focável, cada um com o contorno de foco, e o Esc fecha cada janela devolvendo o foco a quem a abriu (#27).
- Teste dos créditos do mapa (E2E-14) em 13 tamanhos de tela, de 320 × 568 a 1920 × 1080: os dois links ficam inteiros na tela, sem nada por cima e longe dos botões de zoom (#27).
- Teste do toque no celular: arrastar com um dedo move o mapa e a pinça aproxima (#27).
- Checklist manual da v1.0.0, com o resultado em `docs/06-testes.md`: Lighthouse no celular com desempenho 95 sem login e 93 logado, acessibilidade 100 e 97 (#27).

### Alterado
- Créditos do mapa: o "CC BY 4.0" não quebra mais em duas linhas nas telas estreitas, e o link fica num pedaço só (#27).
- Supabase local: o link mágico pode voltar para o `npm run dev` (`http://localhost:5173/`) e para os testes (`http://localhost:5181/`); antes, ia para o `site_url` (#26).

### Corrigido
- Cancelar o "Novo local" aberto por "Cadastrar sem posição" (com o botão ou o Esc) deixava o foco perdido no corpo da página; agora ele volta para "+ Novo local" (#27).
- `npm run test:db` falhava com o banco local em uso (por exemplo, depois dos testes ponta a ponta): um teste da estrutura procurava o local pelo nome, sem filtrar pelo dono (#26).

## [0.6.0] - 2026-12-12

Publicação (marco M6): cabeçalhos de segurança e cache longo na Vercel, e a auditoria Lighthouse no celular. O app já estava no ar desde a v0.1.0; agora com uma CSP estrita, o mapa abrindo mais rápido no celular e o contraste AA em toda a lista.

### Adicionado
- Cabeçalhos de segurança na Vercel (`vercel.json`): CSP estrita (scripts, estilos e fontes só do próprio site; de fora, só o Supabase), `X-Content-Type-Options: nosniff` e `Referrer-Policy`. Decisão na ADR-0007 (#23).
- Cache longo: os blocos do mapa e os arquivos do build ficam 1 ano no navegador (`immutable`); o endereço dos blocos leva a versão deles, para os regerados chegarem na hora (#23).
- No celular, o `index.html` já pede o bloco que o mapa mostra ao abrir (a ilha inteira), que baixa junto com o JavaScript (#24).
- Auditoria Lighthouse no celular: desempenho 95 sem login e 92 logado; acessibilidade 100 e 97. Como medir de novo e o resultado em `docs/06-testes.md` (#24).
- Testes: TU-12 confere que o `vercel.json` continua estrito; os testes ponta a ponta rodam no build de produção com a CSP e falham se ela bloquear algo; no celular, o mapa abre no bloco pré-carregado, baixado uma vez só (#23, #24).

### Alterado
- A cor do tipo no pino entra pelo CSSOM, e não mais num `style` dentro do HTML do ícone, que a CSP bloqueia (#23).
- `npm run test:e2e` roda no build de produção (`vite build` e `vite preview`), e não mais no servidor de desenvolvimento (#23).

### Corrigido
- Contraste: os locais "já peguei" da lista e os tipos desligados nos filtros eram esmaecidos inteiros, e o texto ficava abaixo do mínimo AA (4,5:1). Agora o texto passa para o tom suave da paleta e só a bolinha de cor fica apagada (#24).

## [0.5.0] - 2026-12-02

Consulta (marco M5): a lista completa com busca, filtros por tipo e "só o que não peguei", centralizar o mapa no local escolhido e o progresso. Junto, adiantado do M7: exportar e importar os locais (backup).

### Adicionado
- Buscar (US-11): a lista completa dos locais no painel, em ordem alfabética e com a contagem, com a busca no alto (sem diferenciar acentos e maiúsculas; em nome, região, itens, como chegar e pauta). A lista e o mapa mostram só os resultados. Escolher um local na lista centraliza e aproxima o mapa nele. O atalho "/" leva à busca (#19).
- Filtrar (US-12): abaixo da busca, um botão liga/desliga por tipo, com a cor dele, e "Só o que ainda não peguei". Combinam com a busca; a lista e o mapa mostram só o que passa. Sem resultado, "Nada com esses filtros." e "Limpar filtros" (#20).
- Acompanhar progresso (US-13): no alto da lista, "Já peguei 5 de 12 locais (41 %)." com uma barra; conta todos os locais, mesmo com busca ou filtros (#21).
- Exportar e importar (US-15): "Seus dados", no fim do painel. "Exportar" baixa um backup em JSON com todos os locais e os caminhos dos prints. "Importar" aceita esse arquivo ou o texto do "Copiar dados" do protótipo, mostra quantos locais serão criados (os repetidos e os inválidos ficam de fora) e só cria depois de confirmar (#25).
- Testes: busca e filtros (TU-03 a TU-05), importação e exportação (TU-07, TU-08), componentes (TC-13 a TC-16) e ponta a ponta (E2E-03, E2E-05, E2E-12; o progresso no E2E-10) (#19, #20, #21, #25).

### Alterado
- A contagem do painel virou o título da lista ("N locais no mapa"); "← Voltar" devolve o foco ao item da lista quando o local foi aberto por ela (#19).
- O README e o `docs/10-setup.md` mandam usar `npm ci` em vez de `npm install`, que no Windows chegou a reescrever o `package-lock.json` (#25).

## [0.4.0] - 2026-12-02

Prints (marco M4): anexar os prints do PS5 aos locais, ver em miniatura e em tela cheia, e remover.

### Adicionado
- Prints do local (US-09): no cadastro e no "Editar", escolher vários prints de uma vez; cada um é reduzido no navegador pelo próprio app (lado maior até 1920 px, em WebP; JPEG no Safari), sem dependência nova, e só sobe ao salvar, depois do local. Se um print falhar, o local fica salvo e o detalhe avisa (#18).
- Miniaturas no detalhe e tela cheia com anterior e próximo (botões, setas do teclado e deslizar no celular); Esc fecha (#18).
- Remover um print no "Editar" ("Remover", com "Manter" para desfazer até salvar) (#18).
- Avisos no campo de prints: acima de 10 por local, acima de 5 MB mesmo reduzido ou com arquivo que não abre (#18).
- Testes TU-11, TC-11, TC-12 e E2E-11; o banco falso dos testes ponta a ponta num arquivo só (`e2e/banco-falso.ts`), agora com o Storage (#18).

## [0.3.0] - 2026-12-01

Locais (marco M3): cadastrar, ver, editar, mudar a posição, excluir e marcar "Já peguei" nos locais do mapa, com pinos na cor e no ícone de cada tipo.

### Adicionado
- Cadastrar um local (US-04): "+ Novo local" (ou a tecla N) liga o modo de tocar no mapa, com aviso, "Cancelar" e Esc; o toque abre o formulário com a posição marcada (em cima de um pino também vale). Nome obrigatório, tipo, região com sugestão das já usadas, itens um por linha, como chegar, pauta, situação e "Já peguei". Ao salvar, o pino aparece na hora e o detalhe abre (#12).
- Pinos na cor e com o ícone do tipo, do mesmo tamanho em qualquer zoom, com área de toque de 44 px e o nome do local para leitores de tela; os coletados ficam esmaecidos (#12, #13, #17).
- Ver um local (US-05): tocar num pino abre o detalhe no painel; pelo teclado, Tab chega nos pinos e Enter ou Espaço abre. O pino aberto ganha um anel coral e fica por cima dos outros. O foco vai para o detalhe, e "← Voltar" o devolve ao pino (#13).
- Painel dos locais: à direita no computador, embaixo do mapa no celular. Mostra quantos locais estão no mapa, o detalhe do local aberto e os avisos de carregando, erro e "Nenhum local ainda" (#12, #16).
- Editar um local (US-06): "Editar" abre o formulário "Editar local" preenchido; ao salvar, o detalhe e o pino mudam (#14).
- Mudar a posição (US-06): "Mudar posição" liga o modo de tocar no mapa, com o nome do local na faixa (no celular, a página rola até o mapa); o toque move o pino na hora e salva. Se o banco recusar, o pino volta e o detalhe avisa (#14).
- Excluir um local (US-07): a confirmação mostra o nome do local e o foco começa em "Manter". Confirmado, os arquivos dos prints saem do Storage e depois o local. Sem internet, a janela avisa e deixa tentar de novo (#15).
- Local sem posição (US-08): "Cadastrar sem posição" na faixa do "+ Novo local" (também o jeito de cadastrar só pelo teclado). Esses locais ficam em "Sem posição no mapa (N)" no painel, e "Posicionar no mapa" os leva ao mapa (#16).
- Marcar como coletado (US-10): a caixa "Já peguei" no detalhe salva na hora e o pino esmaece; sem internet, volta como estava e o detalhe avisa (#17).
- Testes: validação do local com `zod/mini`, a mesma regra no formulário e nos testes (TU-06), exclusão (TU-10), componentes (TC-01 a TC-05, TC-08 a TC-10) e ponta a ponta (E2E-02, E2E-04, E2E-08 a E2E-10) (#12 a #17).
- Dependências `@tanstack/react-query`, `react-hook-form`, `zod` e `@hookform/resolvers` (#12).

### Alterado
- No celular, título, "+ Novo local" e "Sair" cabem numa linha (de 360 px para cima) (#12).
- Estilos das janelas e formulários num arquivo só (`src/styles/janela.module.css`), usado pela janela "Entrar" e pelas do local (#12).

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

[Não lançado]: https://github.com/Jlucassp/mapa-leonida/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v1.0.0
[0.6.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.6.0
[0.5.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.5.0
[0.4.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.4.0
[0.3.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.3.0
[0.2.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.2.0
[0.1.0]: https://github.com/Jlucassp/mapa-leonida/releases/tag/v0.1.0
