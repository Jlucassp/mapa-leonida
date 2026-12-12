import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/obs.css'
import { lerLocalNaLive } from './features/obs/api'
import { clienteDaLive } from './features/obs/cliente'
import { PaginaDaSobreposicao, type BuscarLocalDaLive } from './features/obs/PaginaDaSobreposicao'

// Ponto de entrada da sobreposição do OBS (obs.html, US-17, ADR-0008). Sem login: o cliente
// do Supabase daqui é anônimo e só chama a função `local_na_live`, com a chave do link.

const cliente = clienteDaLive(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
)
const buscar: BuscarLocalDaLive | null = cliente ? (chave) => lerLocalNaLive(cliente, chave) : null

const raiz = document.getElementById('root')
if (!raiz) {
  throw new Error('Elemento #root não encontrado no obs.html.')
}

createRoot(raiz).render(
  <StrictMode>
    <PaginaDaSobreposicao buscar={buscar} />
  </StrictMode>,
)
