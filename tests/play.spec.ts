import { test, expect } from '@playwright/test'
import { extraHunts } from '../content/private/hunts'
test('invite, third seat, countdown, reload, winner, rematch and daily', async ({ browser }) => {
  const [a, b, c] = await Promise.all([
    browser.newPage(),
    browser.newPage({ viewport: { width: 390, height: 844 } }),
    browser.newPage(),
  ])
  for (const p of [a, b, c]) p.on('pageerror', (e) => console.log(e.message))

  await a.goto('/')
  await expect(a.getByText('Isolated judge offline')).toBeVisible()
  await a.screenshot({ path: 'test-results/home.png', fullPage: true })
  await a.getByText('Explore Elo', { exact: true }).click()
  await expect(a.getByText('1212', { exact: true })).toBeVisible()
  await a.screenshot({ path: 'test-results/rating.png' })
  await a.keyboard.press('Escape')
  await a.getByRole('button', { name: 'C++', exact: true }).click()
  await a.getByLabel('Nickname').fill('Aria')
  await a.getByText('Invite a friend').click()
  await expect(a.getByLabel('Invite link')).toHaveValue(/#.+/)
  const link = await a.getByLabel('Invite link').inputValue()
  for (const p of [b, c]) {
    await p.goto(link)
    await p.getByRole('dialog').getByLabel('Nickname').fill('Bea')
    await p.getByText('Join game').click()
    if (p === b) await expect(p.getByText('Ready up')).toBeVisible()
  }
  await expect(c.getByRole('alert')).toContainText('expired')
  for (const p of [a, b]) await p.getByText('Ready up').click()
  await expect(a.locator('.count')).toBeVisible()
  await expect(a.locator('pre')).toHaveCount(0)
  await expect(b.locator('.options')).toBeVisible({ timeout: 10000 })
  await b.reload()
  await expect(b.locator('.options')).toBeVisible()
  await expect(b.locator('body')).toHaveJSProperty('scrollWidth', 390)
  await b.screenshot({ path: 'test-results/mobile.png', fullPage: true })
  const title = await b.locator('article h2').innerText()
  const puzzle = extraHunts.find((x) => x.pub.title === title)!
  await b
    .locator('.options button')
    .nth(puzzle.pub.options.findIndex((x) => x.id === puzzle.priv.correctId))
    .click()
  await expect(a.getByText('Opponent won')).toBeVisible()
  await expect(b.getByText('You won!')).toBeVisible()
  await b.screenshot({ path: 'test-results/win.png', fullPage: true })
  for (const p of [a, b]) await p.getByText('Rematch', { exact: true }).click()
  for (const p of [a, b]) await expect(p.getByText('Ready up')).toBeVisible()
  await a.getByText('Cancel room').click()
  await b.getByText('Back to arcade').click()
  await b.getByText('Daily Bug', { exact: true }).click()
  await b.locator('.options button').first().click()
  await expect(b.getByText('Share result')).toBeVisible()
  await b.route('**/api/v1/me', async (route) => {
    const data = await route.fetch()
    await new Promise((resolve) => setTimeout(resolve, 750))
    await route.fulfill({ response: data })
  })
  await b.reload({ waitUntil: 'domcontentloaded' })
  await b.getByText('Daily Bug', { exact: true }).click()
  await expect(b.getByText('Share result')).toBeVisible()
  await expect(b.locator('.options button').first()).toBeDisabled()
})
