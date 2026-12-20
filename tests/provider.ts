import { createServer } from 'node:http'
export async function provider(port = 0) {
  const calls: Record<string, unknown>[] = []
  let status = 3,
    stdout = 'ok\n',
    delay = 0,
    malformed = false,
    offline = false
  const pending = new Map<string, number>()
  const server = createServer(async (req, res) => {
    res.setHeader('Content-Type', 'application/json')
    const send = (data: unknown) => res.end(JSON.stringify(data))
    if (offline) {
      res.statusCode = 503
      send({})
      return
    }
    if (malformed) {
      res.end('not JSON')
      return
    }
    if (req.url === '/config_info')
      send({
        enable_network: false,
        max_cpu_time_limit: 3,
        max_wall_time_limit: 10,
        max_memory_limit: 262144,
        max_max_file_size: 64,
        max_max_processes_and_or_threads: 32,
      })
    else if (req.url?.startsWith('/languages/')) {
      const id = Number(req.url.split('/').pop())
      send({
        id,
        name: (
          { 71: 'Python 3', 54: 'C++ (GCC 12)', 62: 'Java (OpenJDK 17)' } as Record<number, string>
        )[id],
      })
    } else if (req.method === 'POST') {
      let raw = ''
      for await (const chunk of req) raw += chunk
      calls.push(JSON.parse(raw))
      const token = 'scripted-' + calls.length
      pending.set(token, Date.now() + delay)
      send({ token })
    } else {
      const token = req.url!.split('?')[0].split('/').pop()!
      send({
        status: { id: Date.now() < (pending.get(token) || 0) ? 2 : status },
        stdout: Buffer.from(stdout).toString('base64'),
        stderr: 'private diagnostics',
      })
    }
  })
  await new Promise<void>((r) => server.listen(port, '127.0.0.1', r))
  const address = server.address()
  if (!address || typeof address === 'string') throw Error('Listener failed')
  return {
    calls,
    settings: {
      NODE_ENV: 'test',
      JUDGE_MODE: 'stub',
      JUDGE_PYTHON_ID: '71',
      JUDGE_CPP_ID: '54',
      JUDGE_JAVA_ID: '62',
      JUDGE_AUTH_TOKEN: 'test-only',
      JUDGE_DAILY_CAP: '160',
      JUDGE_BASE_URL: 'http://127.0.0.1:' + address.port,
      JUDGE_MAX_INFLIGHT: '2',
      ENABLE_RANKED: 'true',
      TEST_IDENTITY: '1',
    },
    set: (s: number, out = 'ok\n', ms = 0) => {
      status = s
      stdout = out
      delay = ms
    },
    malformed: () => (malformed = true),
    offline: () => (offline = true),
    close: () => server.close(),
  }
}
