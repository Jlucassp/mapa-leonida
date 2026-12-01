/// <reference types="vite/client" />

// Variáveis do .env.local / da Vercel (docs/10-setup.md). Opcionais: sem elas, o mapa
// funciona e o login não aparece.
interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string
  readonly VITE_SUPABASE_ANON_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
