import { normalize } from '../../packages/domain/rules'
import { type Result } from './judge'
import { claim, record } from './jobs'
import { tx, env } from '../../packages/db'
import { inflightLimit } from './limits'

export const compilerName = () =>
  env.JUDGE_MODE === 'onlinecompiler' && (env.ONLINECOMPILER_KEY?.trim() || env.NODE_ENV === 'test')
    ? 'OnlineCompiler.io'
    : env.JUDGE_MODE === 'wandbox'
      ? 'Wandbox'
      : undefined
const compilers = { cpp: 'gcc-13.2.0', java: 'openjdk-jdk-21+35' }
export async function evaluate(
  source: string,
  language: string,
  fixture: { input: string; expected: string },
  sample: boolean,
): Promise<Result> {
  const provider = compilerName()
  if (!provider) return { verdict: 'error' }
  const online = provider === 'OnlineCompiler.io'
  const python = language === 'python3' && online
  if (!python && language !== 'cpp' && language !== 'java') return { verdict: 'error' }
  // The provider compiles prog.java. Keep the user's Main entry point package-private.
  const code =
    language === 'java' ? source.replace(/\bpublic\s+class\s+Main\b/g, 'class Main') : source
  const signal = AbortSignal.timeout(17000)
  const run = async (compiler: string): Promise<Result> => {
    const key = env.ONLINECOMPILER_KEY
    const endpoint = online
      ? key
        ? 'https://api.onlinecompiler.io/api/run-code-sync/'
        : 'https://api.onlinecompiler.io/api/guest/run-code/'
      : 'https://wandbox.org/api/compile.json'
    const res = await fetch(endpoint, {
      method: 'POST',
      redirect: 'error',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'CodeClash/1.0',
        ...(online && key ? { Authorization: key } : {}),
      },
      body: JSON.stringify(
        online
          ? {
              compiler: python ? 'python-3.14' : language === 'cpp' ? 'g++-15' : 'openjdk-25',
              code,
              input: fixture.input,
            }
          : { compiler, code, stdin: fixture.input, save: false },
      ),
    })
    if (!res.ok || !res.body) {
      await res.body?.cancel()
      return { verdict: 'error' }
    }
    const chunks: Uint8Array[] = []
    let size = 0
    for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length
      if (size > 512000) return { verdict: 'runtime' }
      chunks.push(chunk)
    }
    const data = JSON.parse(Buffer.concat(chunks).toString())
    if (online) {
      if (!Number.isInteger(data.exit_code) || typeof data.output !== 'string')
        return { verdict: 'error' }
      if (data.exit_code !== 0 || data.truncated || data.signal || data.status !== 'success')
        return {
          verdict: data.signal === 9 ? 'timeout' : 'runtime',
          feedback: sample ? String(data.error || 'Program failed').slice(0, 1024) : undefined,
        }
      return {
        verdict: normalize(data.output) === normalize(fixture.expected) ? 'pass' : 'wrong',
        feedback: sample ? data.output.slice(0, 1024) : undefined,
      }
    }
    if (data.status === '126' && /^Error: OCI runtime error:/.test(data.compiler_error ?? ''))
      return { verdict: 'infrastructure' }
    if (data.signal) return { verdict: /time|kill/i.test(data.signal) ? 'timeout' : 'runtime' }
    if (typeof data.status !== 'string' || !/^\d+$/.test(data.status)) return { verdict: 'error' }
    if (data.status !== '0')
      return {
        verdict: 'runtime',
        feedback: sample
          ? String(data.compiler_error || data.program_error || 'Program failed').slice(0, 1200)
          : undefined,
      }
    if (typeof data.program_output !== 'string') return { verdict: 'error' }
    return {
      verdict: normalize(data.program_output) === normalize(fixture.expected) ? 'pass' : 'wrong',
      feedback: sample ? data.program_output.slice(0, 1024) : undefined,
    }
  }
  let result = await run(python ? 'python-3.14' : compilers[language as keyof typeof compilers])
  if (result.verdict === 'infrastructure' && language === 'java' && !signal.aborted)
    result = await run('openjdk-jdk-22+36')
  return result.verdict === 'infrastructure' ? { verdict: 'error' } : result
}
let active = 0
export function pump() {
  const limit = Math.min(2, inflightLimit(env))
  if (active >= limit || !compilerName()) return
  active++
  void (async () => {
    const job = await tx((c) => claim(c, limit, 21))
    if (!job) return
    const result = job.dispatched_at
      ? { verdict: 'error' }
      : await evaluate(job.source, job.language, job.fixture, job.type === 'sample').catch(() => ({
          verdict: 'error',
        }))
    await tx((c) => record(c, job, result))
  })()
    .catch(() => console.warn('Duel job delayed'))
    .finally(() => {
      active--
    })
}
