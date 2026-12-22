import { remix } from './remix'
import { allCards } from '../../packages/contracts/catalog'
import { id } from './seed'
import { interview } from './interview'
import { contests } from './contests'
import { moreInterviews } from './more-interviews'
import { moreContests } from './more-contests'
import { releases } from './releases'
import { arcadeSet } from './arcade-set'
const problems = {
  ...arcadeSet,
  ...interview,
  ...contests,
  ...moreInterviews,
  ...moreContests,
  ...releases,
}
const puzzles = new Map<
  string,
  Pick<typeof releases.lc9, 'prompt' | 'starters' | 'format' | 'make'>
>()
export const bank = allCards.map((item) => {
  const part = (key: string) => releases[key as keyof typeof releases]
  const problem = item.pair
    ? remix(part(item.pair[0]), part(item.pair[1]))
    : problems[item.key as keyof typeof problems]
  if (!problem) throw Error('Missing judge for ' + item.key)
  puzzles.set(item.key, problem)
  return {
    id: id('edition/' + item.key),
    kind: 'code',
    version: 1,
    pub: {
      title: item.title,
      difficulty: item.difficulty,
      topic: item.topic,
      edition: item.key,
      prompt: problem.prompt,
      code: problem.starters.python3,
    },
    priv: { edition: item.key, ...(item.release ? { release: item.release } : {}) },
  }
})
export function deal(key: string) {
  const card = bank.find((r) => r.priv.edition === key)
  if (!card) throw Error('Unknown edition')
  const { make, starters, format } = puzzles.get(key)!
  const priv = make()
  return {
    pub: {
      ...card.pub,
      starters,
      format,
      example: 'Input\n' + priv.sample.input + '\nOutput\n' + priv.sample.expected,
    },
    priv,
  }
}
