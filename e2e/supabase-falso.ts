// Usado pelo playwright.config.ts (que roda no Node, sem os tipos do navegador) e pelos testes.

/** Endereço falso do Supabase nos testes: os pedidos para ele são respondidos pelo teste. */
export const SUPABASE_FALSO = 'http://supabase.e2e.invalid'
