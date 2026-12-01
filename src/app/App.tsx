import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { SessaoProvider } from '../features/conta/SessaoProvider'
import { supabase } from '../lib/supabase'
import { TelaPrincipal } from './TelaPrincipal'

export function App() {
  // Um cliente de consultas por app (e por teste): o cache dos dados do servidor.
  const [consultas] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1 } } }))

  return (
    <QueryClientProvider client={consultas}>
      <SessaoProvider auth={supabase?.auth ?? null}>
        <TelaPrincipal />
      </SessaoProvider>
    </QueryClientProvider>
  )
}
