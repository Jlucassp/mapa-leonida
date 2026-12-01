import { BotaoConta } from '../features/conta/BotaoConta'
import { SessaoProvider } from '../features/conta/SessaoProvider'
import { MapaLeonida } from '../features/mapa/MapaLeonida'
import { supabase } from '../lib/supabase'
import estilos from './App.module.css'

export function App() {
  return (
    <SessaoProvider auth={supabase?.auth ?? null}>
      <div className={estilos.app}>
        <header className={estilos.barraSuperior}>
          <h1 className={estilos.titulo}>Mapa de Leonida</h1>
          <BotaoConta />
        </header>
        <main className={estilos.principal}>
          <MapaLeonida />
        </main>
      </div>
    </SessaoProvider>
  )
}
