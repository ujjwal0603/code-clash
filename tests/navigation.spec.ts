import { test, expect } from '@playwright/test'

test('arcade keyboard access, motion preference and responsive widths', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await expect(page.getByLabel('Nickname')).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Skip to content' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('#content')).toBeFocused()
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      width + 1,
    )
    if (width === 1440 || width === 390) {
      await page.evaluate(() => window.scrollTo(0, 0))
      await page.screenshot({ path: 'test-results/arcade-' + width + '.png' })
    }
  }
  const help = page.getByRole('button', { name: 'How to play', exact: true })
  await help.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toHaveAccessibleName(/.+/)
  await page.keyboard.press('Escape')
  await expect(help).toBeFocused()
})
