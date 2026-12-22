import { test, expect } from '@playwright/test'

test('the local problem library opens a real editor and shows the judge on the same page', async ({
  page,
}) => {
  await page.goto('http://localhost:5192/')
  await page
    .locator('.studyCard')
    .filter({ hasText: 'Two Sum' })
    .getByRole('button', { name: /Solve here/ })
    .click()
  const d = page.getByRole('dialog')
  await d.getByLabel('Nickname').fill('TwoSumTest')
  await d.getByRole('button', { name: 'Start practice' }).click()
  await page.getByText('Ready up').click()
  await expect(page.locator('.duel h2')).toHaveText('Two Sum', { timeout: 20000 })
  await expect(page.locator('.topic')).toContainText('LeetCode #1')
  await expect(page.getByText('Input & output')).toBeVisible()
  await page.getByRole('combobox', { name: 'Language' }).selectOption('python3')
  await expect(page.locator('.cm-content')).toContainText('k = int(next(row))')
  await page.getByRole('button', { name: /Run sample/ }).click()
  await expect(page.getByText('sample response')).toBeVisible()
  await page.getByRole('button', { name: /^Submit/ }).click()
  await expect(page.getByText('final · wrong')).toBeVisible()
  await expect(page.locator('.duel a')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
  expect(await page.locator('.typingRule').evaluate((el) => getComputedStyle(el).position)).toBe(
    'static',
  )
  await page.screenshot({ path: 'test-results/edition-mobile.png', fullPage: true })
  await page.getByRole('button', { name: 'End practice' }).click()
  await expect(page.getByText('Room closed')).toBeVisible()
})
