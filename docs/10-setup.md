# 10 · Setup

## Contas necessárias (o João cria; o Claude não cria contas)

| Serviço | Para quê | Plano |
|---|---|---|
| GitHub | Código, issues, CI | Gratuito |
| Supabase | Banco, login, prints | Gratuito |
| Vercel | Hospedagem e previews | Hobby (gratuito) |

### Supabase (marco M2)

1. Entre em supabase.com com a conta do GitHub e crie o projeto **mapa-leonida**, região **South America (São Paulo)**.
2. Guarde a senha do banco num gerenciador de senhas (não no navegador do Mac emprestado).
3. Copie a **Project URL** (*Integrations → Data API*) e a chave **publishable** (ou a **anon public**, em *Settings → API Keys*) para o `.env.local` e para a Vercel.
4. Em *Authentication → Sign In / Providers*, ative **Email** (link mágico) e **GitHub** (passo a passo abaixo).
5. Em *Authentication → URL Configuration*, adicione `http://localhost:5173` e o domínio da Vercel (`https://mapa-leonida-vi.vercel.app`).
6. **Nunca** copie a chave `service_role` (ou *secret*) para o projeto.
7. Depois do **primeiro login do João**, desligue *Authentication → Sign In / Providers → Allow new users to sign up*. O mapa fica só dele: ninguém mais cria conta (nem gasta o espaço gratuito de prints).

#### Login com GitHub

1. No GitHub: *Settings → Developer settings → OAuth Apps → New OAuth App*.
   - **Application name:** Mapa de Leonida
   - **Homepage URL:** `https://mapa-leonida-vi.vercel.app`
   - **Authorization callback URL:** `https://<id-do-projeto>.supabase.co/auth/v1/callback` (o mesmo começo da Project URL)
2. *Register application*. Copie o **Client ID** e gere um **client secret** (*Generate a new client secret*).
3. No Supabase: *Authentication → Sign In / Providers → GitHub*: ligue, cole o Client ID e o secret, *Save*.

O client secret só vai no Supabase: nunca no código, no `.env.local` nem na Vercel.

### Vercel (feito no M1)

1. Entre em vercel.com com o GitHub (plano Hobby) e importe `Jlucassp/mapa-leonida`, dando acesso só a este repositório (*Only select repositories*).
2. Preset **Vite**, com os padrões: build `npm run build`, saída `dist`.
3. Quando o projeto do Supabase existir (M2), adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em *Settings → Environment Variables*.

Como fica:

- **Produção:** https://mapa-leonida-vi.vercel.app. O nome sem sufixo já era de outra pessoa na Vercel; o domínio foi trocado em *Settings → Domains*. Cada merge na `main` publica sozinho.
- **Previews:** cada PR ganha um link, comentado pela Vercel no próprio PR. Os previews pedem login na Vercel (proteção padrão); no celular, entre uma vez pelo navegador.
- **Cabeçalhos:** o `vercel.json` põe a CSP, o `nosniff`, a `Referrer-Policy` e o cache de 1 ano dos blocos e do build ([ADR-0007](adr/0007-csp-e-cache-na-vercel.md)). Valem na produção e nos previews, não no `npm run dev`. Para conferir: DevTools → *Network* → recarregar → clicar no primeiro pedido (o do endereço do site) → *Response Headers*. Um bloqueio da CSP aparece em vermelho no *Console*, começando com "Refused to…". Nos previews, os que citam `vercel.live` são da barra de ferramentas da Vercel, que ela injeta só lá: a CSP bloqueia, e o app não depende dela. Qualquer outro é um defeito.
- **Supabase na CSP:** a CSP aceita qualquer `https://*.supabase.co`, porque o `vercel.json` não lê as variáveis de ambiente. Se quiser apertar, troque nas duas diretivas (`img-src` e `connect-src`) pelo começo exato da Project URL (`https://<id-do-projeto>.supabase.co`) e ajuste o TU-12; ao trocar de projeto do Supabase, lembre de mudar ali também.

## Rodar localmente

Requisitos: Node.js 22 LTS ou mais novo.

```bash
git clone https://github.com/Jlucassp/mapa-leonida.git
cd mapa-leonida
npm ci
cp .env.example .env.local
npm run dev            # http://localhost:5173
```

Use `npm ci` (e não `npm install`) para instalar ou atualizar as dependências depois de um `git pull`: ele instala exatamente as versões do `package-lock.json` e não mexe no arquivo, como no CI. No Windows, o `npm install` chegou a reescrever o `package-lock.json` e travar o `git pull` seguinte; se acontecer, `git checkout -- package-lock.json`, depois `git pull` e `npm ci`. O `npm install <pacote>` fica só para adicionar uma dependência nova.

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint e conferência de formatação (Prettier) |
| `npm run format` | Formata o código com o Prettier |
| `npm run typecheck` | TypeScript sem gerar arquivos (`tsc -b`) |
| `npm test` | Testes de unidade e componente |
| `npm run test:e2e` | Playwright: faz o build e sobe o `vite preview` sozinho, com a CSP da Vercel. Na primeira vez, rode `npx playwright install chromium` |
| `npm run test:e2e:supabase` | Os fluxos principais do Playwright contra o Supabase local: login, banco e Storage de verdade. Antes, `npm run db:start` (com o Docker aberto) |
| `npm run build` | Build de produção em `dist/` |
| `npm run db:start` / `db:stop` | Sobe / para o Supabase local (precisa de [Docker](https://www.docker.com/products/docker-desktop/)) |
| `npm run db:reset` | Recria o banco local a partir das migrações |
| `npm run test:db` | Testes das políticas do banco (pgTAP), com o Supabase local no ar |
| `npm run db:types` | Gera `src/types/database.ts` a partir do banco local |

## Banco: aplicar as migrações no Supabase

As migrações ficam em `supabase/migrations/` e entram no Supabase de produção **depois do merge** do PR que as traz. Pelo painel, sem instalar nada:

1. Abra o arquivo novo de `supabase/migrations/` no GitHub e copie o conteúdo (botão de copiar do arquivo).
2. No Supabase, vá em **SQL Editor → New query**, cole e clique em **Run**. Deve aparecer *Success*.
3. Confira em **Table Editor** que as tabelas apareceram.

O preview da Vercel usa o mesmo Supabase de produção. Quando o PR precisa do banco novo para ser testado no preview (uma tabela ou coluna que o app já usa), aplique a migração **antes** do merge, desde que ela só acrescente coisas (tabela nova, coluna que aceita nulo) e a versão no ar continue funcionando com ela. Foi o caso das classes (#68), das áreas (#83), dos ícones e gangues (#89) e de Pessoal e do print na live (#93: a versão no ar mostra Pessoal com os três pontinhos e ignora o print até o merge).

Quando a migração tira ou troca algo que a versão no ar usa, ela e o merge andam juntos: a versão no ar para de funcionar quando a migração roda, e o preview só funciona depois dela. Foi o caso da #80, que tira a pauta e o "já peguei" de `locais`: aplique a migração, marque o admin (abaixo), teste o preview e mescle em seguida.

Havendo mais de uma migração nova, aplique **na ordem do nome** (o começo do nome é a data e a hora). Uma migração roda uma vez só: rodar de novo dá erro ("already exists") e não muda nada. Se um dia o projeto passar a usar a CLI ligada ao Supabase (`supabase link`), as migrações já aplicadas pelo painel são marcadas com `supabase migration repair --status applied <versão>`.

## Marcar o admin (#80)

Desde a #80 o mapa é aberto ([ADR-0009](adr/0009-mapa-aberto-admin-e-sugestoes.md)): todo mundo vê, e só quem está na tabela `admins` cria, edita e exclui locais, usa a live, o Exportar e o Importar. Ninguém se marca pelo app nem pela API; o João se marca uma vez, no **SQL Editor**, com o e-mail da conta dele (o e-mail fica só no Supabase, nunca no código):

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'seu-email@exemplo.com';
```

Antes de aplicar a migração da #80, confira de quem são os locais que já estão no banco. Com ela, os locais de todas as contas ficam públicos e passam a ser do admin para editar:

```sql
select owner_id, count(*) from public.locais group by owner_id;
```

Se aparecer mais de um `owner_id`, os locais das outras contas também vão aparecer no mapa. Para tirar um admin: `delete from public.admins where user_id = '<id>';`. A pauta continua só do admin; o "já peguei" de cada conta vai para `encontrados` sem perder nada.

No Supabase local, os testes ponta a ponta marcam o admin do mesmo jeito, pelo SQL do banco (`docker exec` no contêiner `supabase_db_mapa-leonida`), nunca com a chave `service_role`. Por isso `npm run test:e2e:supabase` precisa do Docker no ar, como o `db:start`.

## Variáveis de ambiente

| Variável | Onde pegar | Pública? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | Sim (vai para o navegador) |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Sim; a segurança vem do RLS |

## Regerar os blocos do mapa

Só é preciso se o gtadb.org atualizar o mapa. Instruções em [`tools/tiles/README.md`](../tools/tiles/README.md).
