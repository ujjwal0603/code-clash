import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import { config } from 'dotenv'
config({ quiet: true })
const target = 'http://127.0.0.1:' + (process.env.PORT || 3000)
const url = new URL(process.env.PUBLIC_ORIGIN || 'http://localhost:5173')
export default defineConfig({
  root: 'apps/web',
  server: {
    host: url.hostname,
    port: Number(url.port) || 5173,
    strictPort: true,
    fs: { allow: [resolve('apps/web'), resolve('packages/contracts'), resolve('node_modules')] },
    proxy: { '/api': target, '/socket.io': { target, ws: true } },
  },
  build: { sourcemap: false },
})
