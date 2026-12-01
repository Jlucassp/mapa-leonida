import { MapaLeonida } from '../features/mapa/MapaLeonida'
import estilos from './App.module.css'

export function App() {
  return (
    <div className={estilos.app}>
      <header className={estilos.barraSuperior}>
        <h1 className={estilos.titulo}>Mapa de Leonida</h1>
      </header>
      <main className={estilos.principal}>
        <MapaLeonida />
      </main>
    </div>
  )
}
