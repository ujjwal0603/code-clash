import { language, type Language } from '../../packages/contracts'
import { normalize } from '../../packages/domain/rules'
import { dailyCap } from './limits'
type Config = Record<string, string | undefined>
export type Result = { verdict: string; feedback?: string }
export class Judge {
  readonly url: string
  readonly ids: Partial<Record<Language, number>> = {}
  languages: Language[] = []
  constructor(readonly settings: Config) {
    const url = new URL(settings.JUDGE_BASE_URL || '')
    const test =
      settings.NODE_ENV === 'test' && settings.JUDGE_MODE === 'stub' && url.hostname === '127.0.0.1'
    for (const [lang, key] of Object.entries({
      python3: 'JUDGE_PYTHON_ID',
      cpp: 'JUDGE_CPP_ID',
      java: 'JUDGE_JAVA_ID',
    })) {
      const id = Number(settings[key])
      if (Number.isSafeInteger(id) && id > 0) this.ids[language.parse(lang)] = id
    }
    if (
      (!test &&
        (settings.JUDGE_MODE !== 'remote' ||
          url.protocol !== 'https:' ||
          settings.JUDGE_ISOLATION_CONFIRMED !== 'true')) ||
      !settings.JUDGE_AUTH_TOKEN?.trim() ||
      !Object.keys(this.ids).length ||
      url.href !== url.origin + '/' ||
      !dailyCap(settings)
    )
      throw Error('Judge disabled: check isolation, endpoint, token, runtime and cap')
    this.url = url.origin
  }
  async request(path: string, body?: unknown) {
    const res = await fetch(this.url + path, {
      method: body ? 'POST' : 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(3500),
      headers: {
        'X-Auth-Token': this.settings.JUDGE_AUTH_TOKEN!,
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!res.ok || !res.body) {
      await res.body?.cancel()
      throw Error('Provider unavailable')
    }
    const reader = res.body.getReader(),
      chunks: Uint8Array[] = []
    let size = 0
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.length
      if (size > 100000) {
        await reader.cancel()
        throw Error('Oversized response')
      }
      chunks.push(value)
    }
    return JSON.parse(Buffer.concat(chunks).toString())
  }
  async check() {
    // Concurrent submissions can keep using the last verified runtime set
    // while a periodic capability refresh is in flight.
    try {
      this.languages = await this.probe()
    } catch (error) {
      this.languages = []
      throw error
    }
  }
  private async probe() {
    const cfg = await this.request('/config_info')
    if (
      cfg.enable_network !== false ||
      !(
        cfg.max_wall_time_limit >= 5 &&
        cfg.max_memory_limit >= 262144 &&
        cfg.max_max_file_size >= 64 &&
        cfg.max_max_processes_and_or_threads >= 8 &&
        cfg.max_cpu_time_limit >= 2
      )
    )
      throw Error('Incompatible judge configuration')
    const patterns = {
      cpp: /^C\+\+(?:\s|\(|$)/i,
      java: /^Java(?:\s|\(|$)/i,
      python3: /^Python \(?3/i,
    }
    const tested = await Promise.all(
      language.options.map(async (lang) => {
        const id = this.ids[lang]
        if (!id || (lang === 'java' && !(cfg.max_max_processes_and_or_threads >= 32))) return
        try {
          const runtime = await this.request('/languages/' + id)
          if (runtime.id === id && patterns[lang].test(runtime.name) && !runtime.is_archived)
            return lang
        } catch {
          return
        }
      }),
    )
    const supported = tested.filter((v): v is Language => !!v)
    if (!supported.length) throw Error('No compatible runtime')
    return supported
  }
  async create(source: string, input: string, lang: Language = 'python3'): Promise<string> {
    if (!this.languages.includes(lang)) throw Error('Compiler unavailable')
    const encode = (s: string) => Buffer.from(s).toString('base64')
    const data = await this.request('/submissions?wait=false&base64_encoded=true', {
      language_id: this.ids[lang],
      source_code: encode(source),
      stdin: encode(input),
      cpu_time_limit: 2,
      wall_time_limit: 5,
      memory_limit: 262144,
      max_processes_and_or_threads: lang === 'java' ? 32 : 8,
      max_file_size: 64,
      enable_network: false,
    })
    if (typeof data.token !== 'string' || !/^[\w-]{1,128}$/.test(data.token))
      throw Error('Indeterminate creation')
    return data.token
  }
  async poll(token: string, expected: string, sample: boolean): Promise<Result> {
    const data = await this.request(
      '/submissions/' + encodeURIComponent(token) + '?base64_encoded=true&fields=status,stdout',
    )
    const id = data.status?.id
    if (id === 1 || id === 2) return { verdict: 'pending' }
    if (id === 5) return { verdict: 'timeout' }
    if ([4, 6, 7, 8, 9, 10, 11, 12, 14].includes(id)) return { verdict: 'runtime' }
    if (id !== 3) return { verdict: 'error' }
    const encoded = data.stdout ?? ''
    if (typeof encoded !== 'string' || !/^[a-zA-Z0-9+/=\r\n]*$/.test(encoded))
      return { verdict: 'error' }
    const bytes = Buffer.from(encoded, 'base64')
    if (bytes.length > 65536) return { verdict: 'runtime' }
    const out = bytes.toString('utf8')
    return {
      verdict: normalize(out) === normalize(expected) ? 'pass' : 'wrong',
      ...(sample && { feedback: out.slice(0, 1024) }),
    }
  }
}
