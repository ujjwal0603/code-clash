import { test, expect } from '@playwright/test'
test('test-only ranked pairing, draft recovery and asynchronous sample feedback', async ({
  browser,
}) => {
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()])
  for (const p of [a, b]) {
    await p.goto('http://localhost:5192/')
    await expect(p.getByText('Write code against a friend.')).toBeVisible()
    if (p === a) await p.screenshot({ path: 'test-results/lobby.png', fullPage: true })
    await p.getByLabel('Nickname').fill(p === a ? 'PilotA' : 'PilotB')
    await p.getByText('Daily Bug', { exact: true }).click()
    await p.getByRole('button', { name: 'Play daily' }).click()
    await p.getByRole('button', { name: 'Back', exact: true }).click()
    await p.getByLabel('Ranked problem source').selectOption(p === a ? 'Codeforces' : 'Mixed')
    await p.getByText('Find rival').click()
  }
  for (const p of [a, b]) await p.getByText('Ready up').click()
  await expect(a.locator('.cm-content')).toBeVisible({ timeout: 40000 })
  await expect(a.locator('.topic')).toContainText('Codeforces')
  await expect(a.locator('.duel h2')).toHaveText(await b.locator('.duel h2').innerText())
  await expect(a.locator('.duel a')).toHaveCount(0)
  await a.getByRole('combobox', { name: 'Language' }).selectOption('cpp')
  await expect(a.locator('.cm-content')).toContainText('#include')
  await b.getByRole('combobox', { name: 'Language' }).selectOption('java')
  await expect(b.locator('.cm-content')).toContainText('class Main')
  await b.screenshot({ path: 'test-results/java.png', fullPage: true })
  await a.screenshot({ path: 'test-results/cpp.png', fullPage: true })
  await a.locator('.cm-content').click()
  await a.keyboard.press('Control+End')
  await a.keyboard.insertText(' // # draft')
  await a.reload()
  await expect(a.locator('.cm-content')).toContainText('# draft')
  await a.getByText('Run sample', { exact: false }).click()
  await expect(a.getByText('sample response')).toBeVisible()
  await expect(b.getByText('sample response')).toHaveCount(0)
  await a.getByRole('button', { name: /^Submit/ }).click()
  await expect(a.getByText('final · wrong')).toBeVisible()
  await expect(b.getByText('final · wrong')).toHaveCount(0)
  await b.getByRole('button', { name: /^Submit/ }).click()
  await expect(b.getByText('final · wrong')).toBeVisible()
  // Reproduce a final snapshot arriving while the profile response still has 1200.
  // Isolated to this local UI test. Integration tests verify the actual settlement.
  for (const p of [a, b]) {
    await p.route('**/api/v1/matches/*', async (route) => {
      const response = await route.fetch()
      const match = await response.json()
      match.state = 'FINISHED'
      for (const seat of match.seats) {
        const won = seat.nickname === 'PilotA'
        if (won) match.winnerId = seat.id
        seat.delta = won ? 12 : -12
        seat.rating = 1200 + seat.delta
      }
      await route.fulfill({ response, json: match })
    })
    await p.reload()
    const result = p === a ? '1212' : '1188'
    await expect(p.locator('.ratingResult')).toContainText(result + ' Elo')
    await expect(p.locator('header .badge')).toContainText(result)
  }
})
