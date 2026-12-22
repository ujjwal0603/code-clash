import { editions } from '../../packages/contracts/catalog'
import { id } from './seed'
import { interview } from './interview'
import { contests } from './contests'
import { moreInterviews } from './more-interviews'
import { moreContests } from './more-contests'
const problems = { ...interview, ...contests, ...moreInterviews, ...moreContests }
export const bank = editions.map((item) => {
  const problem = problems[item.key as keyof typeof problems]
  if (!problem) throw Error('Missing judge for ' + item.key)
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
    priv: { edition: item.key },
  }
})
export function deal(key: string) {
  const card = bank.find((r) => r.priv.edition === key)
  if (!card) throw Error('Unknown edition')
  const { make, starters, format } = problems[key as keyof typeof problems]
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
