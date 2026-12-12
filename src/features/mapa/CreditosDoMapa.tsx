import estilos from './mapa.module.css'

/**
 * Créditos dos blocos do mapa, exigidos pela licença CC BY 4.0 (RF-04, RNF-13).
 * Ficam sempre visíveis; o texto é o mesmo do protótipo e do ATTRIBUTION.md. Onde mais os
 * blocos aparecem (o mapinha da sobreposição do OBS), vão os mesmos créditos, só com outro
 * lugar na tela (`className`).
 */
export function CreditosDoMapa({ className = estilos.creditos }: { className?: string }) {
  return (
    <p className={className}>
      Mapa: GTA VI Map Tiles,{' '}
      <a href="https://map.gtadb.org" target="_blank" rel="noopener noreferrer">
        gtadb.org
      </a>{' '}
      e colaboradores,{' '}
      <a
        href="https://creativecommons.org/licenses/by/4.0/deed.pt-br"
        target="_blank"
        rel="noopener noreferrer"
      >
        CC BY 4.0
      </a>
      . Blocos recombinados e convertidos.
    </p>
  )
}
