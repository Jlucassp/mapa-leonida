# 09 · Riscos

Probabilidade (P) e impacto (I) de 1 a 3. Exposição = P × I.

| ID | Risco | P | I | Exp. | Mitigação | Gatilho para agir |
|---|---|---|---|---|---|---|
| R-01 | O mapa da comunidade não bate com o jogo final em alguns trechos | 2 | 2 | 4 | Coordenadas normalizadas permitem trocar a base e remapear pinos com um script | Pino visivelmente fora do lugar |
| R-02 | gtadb.org mudar a licença ou atualizar os blocos | 1 | 2 | 2 | Blocos versionados no repositório; licença registrada na data da cópia (ATTRIBUTION.md) | Aviso no repositório deles |
| R-03 | Estourar o plano gratuito do Supabase (1 GB de arquivos) | 2 | 2 | 4 | Compressão de prints (≈ 300 KB cada); limite por local; painel de uso | Uso acima de 70 % |
| R-04 | Pausa do projeto Supabase gratuito por inatividade (7 dias) | 3 | 1 | 3 | Usar com frequência; exportação JSON como backup; reativar pelo painel | Projeto pausado |
| R-05 | Falta de tempo (faculdade, aulas, canal) | 3 | 2 | 6 | Issues pequenas (≤ 1 dia); marcos independentes; o Claude implementa e o João revisa | Marco parado por 2 semanas |
| R-06 | Vazamento de dados por política RLS errada | 1 | 3 | 3 | Testes de políticas obrigatórios no CI; revisão de toda migração | Qualquer teste TB falhando |
| R-07 | Desempenho ruim do mapa em celular fraco | 2 | 2 | 4 | Blocos WebP; só blocos visíveis; testar no celular em cada marco | Arraste abaixo de 30 fps |
| R-08 | Uso indevido de marcas da Rockstar/Take-Two | 1 | 2 | 2 | Sem logos oficiais; aviso de não afiliação no rodapé e no README | Pedido de remoção |
| R-09 | Mac emprestado: sessões e senhas salvas em máquina de terceiros | 2 | 2 | 4 | Claude Code na web; não salvar senhas no navegador do Mac; sair da conta ao terminar | Uso no Mac |
| R-10 | Mapa aberto (#80): sugestões em massa ou com prints impróprios | 2 | 2 | 4 | Só quem entrou sugere; até 20 aguardando por conta e 10 prints de até 5 MB por sugestão (RN-09); nada aparece antes de aprovar; recusar apaga a sugestão e os prints ([ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md)) | Muitas sugestões de uma conta só ou uso do Storage subindo sem aprovar nada |
