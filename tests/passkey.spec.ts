import { test, expect } from '@playwright/test'
test('a local virtual passkey registers and signs back into the same player', async ({ page }) => {
  const device = await page.context().newCDPSession(page)
  await device.send('WebAuthn.enable')
  const { authenticatorId } = await device.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  })
  try {
    await page.goto('http://localhost:5192/')
    const signIn = page.locator('header').getByRole('button', { name: 'Sign in', exact: true })
    await signIn.click()
    await page.getByLabel('New player name').fill('ClashTester')
    await page.getByRole('button', { name: 'Create passkey' }).click()
    await expect(page.getByText('Welcome, ClashTester')).toBeVisible()
    await page.getByRole('button', { name: 'Log out' }).click()
    await signIn.click()
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click()
    await expect(page.getByText('Welcome, ClashTester')).toBeVisible()
    await page.getByRole('button', { name: /Blitz · 3 min/ }).click()
    await expect(page.getByText('Ranked Blitz')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Find rival' })).toBeVisible()
  } finally {
    await device.send('WebAuthn.removeVirtualAuthenticator', { authenticatorId })
    await device.detach()
  }
})
