import { it, expect } from 'vitest'
import { provider } from './provider'
import { Judge } from '../apps/worker/judge'
it('checks capabilities, sends only allowlisted inputs and redacts hidden outputs', async () => {
  const stub = await provider()
  try {
    const j = new Judge(stub.settings)
    await j.check()
    expect(j.languages).toEqual(['python3', 'cpp', 'java'])
    stub.set(3, 'ok\r\n', 100)
    const token = await j.create('untrusted text', 'input')
    expect(stub.calls[0]).toMatchObject({
      language_id: 71,
      enable_network: false,
      max_file_size: 64,
      wall_time_limit: 5,
    })
    expect(stub.calls[0]).not.toHaveProperty('expected_output')
    expect(await j.poll(token, 'ok', false)).toEqual({ verdict: 'pending' })
    await new Promise((r) => setTimeout(r, 120))
    expect(await j.poll(token, 'ok', false)).toEqual({ verdict: 'pass' })
    expect(await j.poll(token, 'bad', false)).toEqual({ verdict: 'wrong' })
    expect(await j.poll(token, 'bad', true)).toEqual({ verdict: 'wrong', feedback: 'ok\r\n' })
    for (const [status, verdict] of [
      [5, 'timeout'],
      [6, 'runtime'],
      [11, 'runtime'],
      [13, 'error'],
    ] as const) {
      stub.set(status)
      expect(await j.poll(token, 'ok', false)).toEqual({ verdict })
    }
    await j.create('compiler input', 'test', 'cpp')
    await j.create('compiler input', 'test', 'java')
    expect(stub.calls.slice(-2).map((x) => x.language_id)).toEqual([54, 62])
    const mismatch = new Judge({ ...stub.settings, JUDGE_CPP_ID: '62' })
    await mismatch.check()
    expect(mismatch.languages).not.toContain('cpp')
    await expect(mismatch.create('source', 'in', 'cpp')).rejects.toThrow()
    stub.malformed()
    await expect(j.create('x', 'y')).rejects.toThrow()
    stub.offline()
    await expect(j.check()).rejects.toThrow()
  } finally {
    stub.close()
  }
})
it('rejects unsafe providers, zero budget and production stubs', async () => {
  const stub = await provider()
  try {
    for (const override of [
      { NODE_ENV: 'production' },
      { JUDGE_DAILY_CAP: '0' },
      { JUDGE_MODE: 'remote' },
      { JUDGE_AUTH_TOKEN: '' },
    ]) {
      expect(() => new Judge({ ...stub.settings, ...override })).toThrow()
    }
  } finally {
    stub.close()
  }
})
