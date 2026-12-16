import { esperarZoom } from '../suporte.ts'
import { expect, test } from './apoio.ts'

// E2E-01 contra o Supabase local: sem login, o app confere a sessão no Supabase de verdade e
// abre o mapa. Os detalhes dos blocos (só os visíveis, o pré-carregado no celular) estão em
// e2e/mapa.spec.ts: não dependem do Supabase.

test('E2E-01: sem login, abre com a ilha e os créditos; aproxima e volta à ilha inteira', async ({
  page,
}) => {
  await page.goto('/')

  const mapa = page.getByRole('region', { name: 'Mapa', exact: true })
  await expect(mapa.getByRole('link', { name: 'gtadb.org' })).toBeVisible()
  await expect(mapa.getByRole('link', { name: 'CC BY 4.0' })).toBeVisible()
  await expect(mapa.locator('img[src*="/tiles/1/0_0.webp"]')).toBeVisible()

  // Sem sessão salva: "Entrar" e o convite no rodapé da barra lateral.
  await expect(
    page.getByRole('complementary', { name: 'Locais' }).getByRole('button', { name: 'Entrar' }),
  ).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Locais' })).toContainText(
    'Entre para marcar o que já encontrou e sugerir locais.',
  )

  // Aproximar carrega blocos mais detalhados; "Ver a ilha inteira" volta ao começo.
  const aproximar = mapa.getByRole('button', { name: 'Aproximar' })
  for (let vez = 0; vez < 3; vez += 1) {
    await aproximar.click()
    await esperarZoom(page)
  }
  await expect(mapa.locator('img[src*="/tiles/"]:not([src*="/tiles/1/"])').first()).toBeVisible()
  await mapa.getByRole('button', { name: 'Ver a ilha inteira' }).click()
  await esperarZoom(page)
  await expect(mapa.locator('img[src*="/tiles/1/0_0.webp"]')).toBeVisible()
})
