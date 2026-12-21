import { test, expect } from '@playwright/test'
test('a waiting player can switch to a labelled practice bot without changing Elo', async ({
  page,
}) => {
  await page.goto('http://localhost:5192/')
  await page.getByLabel('Nickname').fill('QueueTester')
  await page.getByText('Daily Bug', { exact: true }).click()
  await page.getByRole('button', { name: 'Play daily' }).click()
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await page.getByRole('button', { name: /Blitz · 3 min/ }).click()
  await page.getByRole('button', { name: 'Find rival' }).click()
  await expect(page.getByText(/Bot available in/)).toBeVisible()
  const start = page.getByRole('button', { name: /Switch to bot/ })
  await expect(start).not.toBeVisible()
  await expect(start).toBeVisible({ timeout: 24000 })
  await start.click()
  await expect(page.getByText('Tempo Bot', { exact: true })).toBeVisible()
  await expect(page.getByText(/BOT PRACTICE · UNRATED · BLITZ/)).toBeVisible()
  await page.getByRole('button', { name: 'Cancel room' }).click()
  await page.getByRole('button', { name: 'Back to arcade' }).click()
  await expect(page.getByRole('button', { name: /Blitz · 3 min · 1200/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Find rival' })).toBeEnabled()
})
