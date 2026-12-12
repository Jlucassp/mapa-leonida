# 07 · Processo de desenvolvimento

## Modelo

**Kanban com marcos.** Cada marco (M0 a M7) é um *milestone* no GitHub com um objetivo entregável. Sem sprints de data fixa: o projeto anda em paralelo com faculdade, aulas e canal. O quadro tem quatro colunas:

| Coluna | Entra quando |
|---|---|
| **Backlog** | A issue existe |
| **Pronto para fazer** | Cumpre a Definição de Pronto para Começar |
| **Fazendo** | Tem branch aberta (limite: 2 ao mesmo tempo) |
| **Feito** | PR aprovado e mesclado; cumpre a Definição de Pronto |

> O quadro do GitHub Projects é criado à mão pelo João (a API de quadros não está disponível para o Claude). As issues já nascem com marco e etiquetas, então basta adicioná-las ao quadro.

## Definição de Pronto para Começar (DoR)

- [ ] A issue tem objetivo claro e critérios de aceite.
- [ ] Está ligada a um requisito ou história (RF, RNF, US).
- [ ] Dependências resolvidas (ex.: tabela criada antes da tela que usa).
- [ ] Cabe em até 1 dia de trabalho; se não couber, dividir.

## Definição de Pronto (DoD)

- [ ] Critérios de aceite atendidos e conferidos no navegador.
- [ ] Testes novos ou atualizados; CI verde (lint, tipos, testes, build e ponta a ponta).
- [ ] Sem `any`, sem `console.log` esquecido, sem `TODO` sem issue.
- [ ] Acessível por teclado; textos em português.
- [ ] Documentação atualizada se mudou comportamento, dados ou decisão (ADR nova se for decisão de arquitetura).
- [ ] `CHANGELOG.md` atualizado na seção "Não lançado".

## Git

**GitHub Flow:** `main` sempre funcionando e publicada; todo trabalho em branch curta, mesclada por PR.

| Tipo de branch | Padrão | Exemplo |
|---|---|---|
| Funcionalidade | `feat/<issue>-<resumo>` | `feat/12-cadastrar-local` |
| Correção | `fix/<issue>-<resumo>` | `fix/31-pino-some-no-zoom` |
| Documentação | `docs/<resumo>` | `docs/adr-0006-cache` |
| Manutenção | `chore/<resumo>` | `chore/atualizar-deps` |

Regras da `main` (configurar em *Settings → Branches*):
- Exigir PR antes de mesclar.
- Exigir os checks **CI** e **Ponta a ponta** verdes.
- Mesclar com *squash* (um commit por PR).

## Mensagens de commit

[Conventional Commits](https://www.conventionalcommits.org/pt-br/), em português, no imperativo:

```text
feat(locais): cadastrar local tocando no mapa (#12)
fix(mapa): manter pinos do mesmo tamanho em qualquer zoom (#31)
docs(adr): registrar escolha do Leaflet
test(busca): cobrir busca sem acento
chore(deps): atualizar supabase-js
```

Tipos: `feat`, `fix`, `docs`, `test`, `refactor`, `style`, `perf`, `chore`, `ci`.

## Pull requests

- Título no formato de commit; corpo com `Closes #<issue>`.
- Checklist do template preenchido (ver `.github/pull_request_template.md`).
- Prints ou GIF quando mudar algo visível.
- Revisão: o Claude revisa o próprio PR com olhar de revisor antes de pedir a aprovação do João; o João aprova e mescla.

## Etiquetas (labels)

| Etiqueta | Uso |
|---|---|
| `tipo: funcionalidade` · `tipo: bug` · `tipo: docs` · `tipo: técnico` | Natureza do trabalho |
| `área: mapa` · `área: locais` · `área: prints` · `área: consulta` · `área: conta` · `área: dados` · `área: infra` | Parte do sistema |
| `prioridade: alta` · `prioridade: média` · `prioridade: baixa` | Ordem de ataque |
| `bom para começar` | Pequena e isolada |
| `bloqueada` | Esperando algo externo |

## Versões

[SemVer](https://semver.org/lang/pt-BR/): `0.x` até a v1.0. Cada marco concluído gera uma tag e uma *release* no GitHub com as notas do `CHANGELOG.md` (formato [Keep a Changelog](https://keepachangelog.com/pt-BR/)).

Como fazer (o João pede "faz a release X.Y.Z"):

1. O Claude abre o PR `chore(release): X.Y.Z`: move o que está em "Não lançado" para `## [X.Y.Z] - AAAA-MM-DD`, atualiza os links do fim do `CHANGELOG.md` e sobe a versão com `npm version X.Y.Z --no-git-tag-version`.
2. O João fecha o marco e mescla o PR.
3. O João cria a *release* na interface do GitHub (*Releases → Draft a new release*): tag nova `vX.Y.Z` no commit mesclado, título `vX.Y.Z · <nome do marco>` e, como descrição, as notas dessa versão no `CHANGELOG.md`, que o Claude entrega prontas para colar.

> As sessões do Claude Code na web não podem criar *releases* nem enviar tags (o GitHub recusa com 403). Por isso o passo 3 é do João.

| Versão | Marco |
|---|---|
| 0.1.0 | M1 · Mapa base |
| 0.2.0 | M2 · Conta e banco |
| 0.3.0 | M3 · Locais |
| 0.4.0 | M4 · Prints |
| 0.5.0 | M5 · Consulta |
| 0.6.0 | M6 · Publicação |
| 1.0.0 | M7 · Dados e lançamento |

## Como trabalhar com o Claude (Claude Code na web)

1. Abrir uma sessão no repositório `Jlucassp/mapa-leonida`.
2. Pedir pela issue: "pega a issue #12".
3. O Claude lê `CLAUDE.md`, a issue e os documentos ligados, cria a branch, implementa com testes, roda o CI local, abre o PR e mostra o código alterado.
4. João testa o preview da Vercel no PR, aprova e mescla.
