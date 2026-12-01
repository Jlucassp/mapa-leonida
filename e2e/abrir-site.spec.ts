import { expect, test } from '@playwright/test'

// Teste de fumaça do M0. Vira o E2E-01 quando o mapa chegar (M1).
test('abre o site com a barra superior "Mapa de Leonida"', async ({ page }) => {
  await page.goto('/')

  await expect(page).toHaveTitle('Mapa de Leonida')
  await expect(page.locator('html')).toHaveAttribute('lang', 'pt-BR')
  await expect(
    page.getByRole('banner').getByRole('heading', { level: 1, name: 'Mapa de Leonida' }),
  ).toBeVisible()
})
