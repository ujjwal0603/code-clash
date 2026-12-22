import { test, expect } from '@playwright/test'
test('guest bot practice, difficulty controls and typed editor restrictions', async ({ page }) => {
  await page.goto('http://localhost:5192/')
  await expect(page.getByText('Race Tempo Bot', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /GFG guide/ })).toHaveCount(3)
  await expect(page.getByRole('button', { name: /Solve here/ })).toHaveCount(3)
  await page.getByLabel('Practice difficulty').selectOption('Hard')
  await expect(page.getByText('Trapping Rain Water')).toBeVisible()
  await page.getByRole('button', { name: 'Codeforces', exact: true }).click()
  await expect(page.getByText('Longest Regular Bracket Sequence')).toBeVisible()
  await expect(page.locator('.cf a')).toHaveCount(0)
  await page.getByRole('button', { name: /Extra links/ }).click()
  await expect(page.locator('.cf a')).toHaveCount(3)
  await page.getByLabel('Nickname').fill('BotTester')
  await page.getByLabel('Bot difficulty').selectOption('Hard')
  await page.getByRole('button', { name: /Play bot/ }).click()
  await page.getByRole('button', { name: /Start practice/ }).click()
  await page.getByRole('button', { name: 'Ready up' }).click()
  await expect(page.getByText(/BOT PRACTICE · UNRATED/)).toBeVisible()
  await expect(page.locator('.topic')).toContainText('Hard')
  await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption('python3')
  const editor = page.locator('.cm-content')
  await expect(editor).toContainText('input()')
  await editor.click()
  await page.keyboard.press('Control+End')
  await page.keyboard.type(' # hello')
  await expect(editor).toContainText('# hello')
  const before = await editor.innerText()
  await page.keyboard.press('Control+a')
  for (const action of ['Control+c', 'Control+x', 'Control+v', 'Shift+Insert']) {
    await page.keyboard.press(action)
    await expect(page.getByText(/Action blocked/)).toBeVisible()
    expect(await editor.innerText()).toBe(before)
  }
  for (const name of ['copy', 'cut', 'paste', 'drop', 'dragstart'])
    expect(
      await editor
        .dispatchEvent(name, { cancelable: true, bubbles: true })
        .then(() => editor.innerText()),
    ).toBe(before)
  const events = await editor.evaluate((el) =>
    ['copy', 'cut', 'paste', 'drop', 'dragstart', 'beforeinput'].map((type) => {
      const ev =
        type === 'beforeinput'
          ? new InputEvent(type, { bubbles: true, cancelable: true, inputType: 'insertFromPaste' })
          : new Event(type, { bubbles: true, cancelable: true })
      return el.dispatchEvent(ev)
    }),
  )
  expect(events).toEqual([false, false, false, false, false, false])
  await page.getByRole('button', { name: 'End practice' }).click()
  await expect(page.getByText('Room closed')).toBeVisible()
  await page.getByRole('button', { name: 'Back to arcade' }).click()
  await expect(page.getByText('Race Tempo Bot', { exact: true })).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBeLessThanOrEqual(390)
  await page.screenshot({ path: 'test-results/practice-mobile.png', fullPage: true })
})
