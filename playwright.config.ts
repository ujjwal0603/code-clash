import { defineConfig } from '@playwright/test'
import { existsSync } from 'node:fs'
const baseURL = 'http://127.0.0.1:5191'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  workers: 1,
  timeout: 90000,
  expect: { timeout: 20000 },
  use: {
    actionTimeout: 20000,
    baseURL,
    channel: existsSync('C:/Program Files/Google/Chrome/Application/chrome.exe') ? 'chrome' : undefined,
  },
  webServer: {
    command: 'node --import tsx tests/browser.ts',
    url: baseURL + '/api/v1/health/ready',
    timeout: 120000,
    gracefulShutdown: { signal: 'SIGTERM', timeout: 5000 },
  },
})
