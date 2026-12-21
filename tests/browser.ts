import { resolve } from 'node:path'
import { createServer } from 'vite'
import { provider } from './provider'
import { sandbox } from './local'
const base = 'http://127.0.0.1:5191'
const stub = await provider()
stub.set(3, 'sample response', 450)
const app = await sandbox(3031, { PUBLIC_ORIGIN: base })
const ranked = await sandbox(3032, {
  ...stub.settings,
  ENABLE_PASSKEYS: 'true',
  PUBLIC_ORIGIN: 'http://localhost:5192',
})
const servers = await Promise.all(
  [app, ranked].map(async ({ origin }, i) => {
    const s = await createServer({
      configFile: false,
      root: 'apps/web',
      cacheDir: 'node_modules/.vite/e2e' + i,
      server: {
        host: '127.0.0.1',
        port: 5191 + i,
        strictPort: true,
        fs: { allow: ['apps/web', 'packages/contracts', 'node_modules'].map((p) => resolve(p)) },
        proxy: { '/api': origin, '/socket.io': { target: origin, ws: true } },
      },
    })
    await s.listen()
    return s
  }),
)
for (const signal of ['SIGTERM', 'SIGINT'])
  process.once(signal, async () => {
    await Promise.all(servers.map((s) => s.close()))
    await Promise.all([app.stop(), ranked.stop()])
    stub.close()
  })
