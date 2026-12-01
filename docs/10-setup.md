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
3. Em *Project Settings → API*, copie a **Project URL** e a chave **anon public** para o `.env.local`.
4. Em *Authentication → Providers*, ative **Email** (link mágico) e **GitHub**.
5. Em *Authentication → URL Configuration*, adicione `http://localhost:5173` e o domínio da Vercel.
6. **Nunca** copie a chave `service_role` para o projeto.

### Vercel (marco M6)

1. Entre em vercel.com com o GitHub e importe `Jlucassp/mapa-leonida`.
2. Preset **Vite**; adicione `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` em *Environment Variables*.
3. Cada PR passa a ganhar um link de preview.

## Rodar localmente

Requisitos: Node.js 22 LTS ou mais novo.

```bash
git clone https://github.com/Jlucassp/mapa-leonida.git
cd mapa-leonida
npm install
cp .env.example .env.local
npm run dev            # http://localhost:5173
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run lint` | ESLint e conferência de formatação (Prettier) |
| `npm run format` | Formata o código com o Prettier |
| `npm run typecheck` | TypeScript sem gerar arquivos (`tsc -b`) |
| `npm test` | Testes de unidade e componente |
| `npm run test:e2e` | Playwright (sobe o `npm run dev` sozinho). Na primeira vez, rode `npx playwright install chromium` |
| `npm run build` | Build de produção em `dist/` |

## Variáveis de ambiente

| Variável | Onde pegar | Pública? |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API | Sim (vai para o navegador) |
| `VITE_SUPABASE_ANON_KEY` | Supabase → Project Settings → API | Sim; a segurança vem do RLS |

## Regerar os blocos do mapa

Só é preciso se o gtadb.org atualizar o mapa. Instruções em [`tools/tiles/README.md`](../tools/tiles/README.md).
