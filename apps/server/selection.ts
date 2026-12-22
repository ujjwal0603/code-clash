import { randomInt } from 'node:crypto'
import { one, type DB } from '../../packages/db'
import { levelFor, type Difficulty, type Pace } from '../../packages/contracts'
import { deal } from '../../content/private/editions'
import { editions, type Track } from '../../packages/contracts/catalog'
import { generate } from '../../content/private/challenges'

// Stable puzzles are still playable, including matches started before the generator was deployed.
const classic: Record<string, [Difficulty, string]> = {
  'Solo signal': ['Easy', 'Frequency counts'],
  'High tide': ['Easy', 'Arithmetic'],
  'Twin tickets': ['Easy', 'Counting'],
  'Frequency peak': ['Easy', 'Hash maps'],
  'Biggest step': ['Easy', 'Arrays'],
  'Clean slate': ['Easy', 'Prefix sums'],
  'Uphill stretch': ['Easy', 'Sequences'],
  'Majority vault': ['Medium', 'Greedy'],
  'Lasting charge': ['Medium', 'Dynamic programming'],
  'Balance point': ['Medium', 'Prefix sums'],
}
export async function chooseCode(
  c: DB,
  ids: string[],
  pace: Pace,
  last?: string,
  options: { difficulty?: Difficulty; track?: Track; edition?: string } = {},
) {
  const { rating } = await one(
    c,
    `select round(avg(case when $2='blitz' then blitz_rating else rating end))::int rating from players where id=any($1)`,
    ids,
    pace,
  )
  const level = options.difficulty ?? levelFor(rating)
  const rows = (
    await c.query(
      `with recent as (
 select m.puzzle_id,max(m.finished_at) played from seats s join matches m on m.id=s.match_id
 where s.player_id=any($1) and m.kind='code' and (not $3::boolean or m.ranked) and m.state in ('FINISHED','VOID') group by m.puzzle_id)
 select p.id,p.version,p.public_spec pub,p.private_spec->>'template' recipe
 from puzzles p left join recent r on r.puzzle_id=p.id where p.enabled and p.kind='code'
 order by (p.id=$2) asc,r.played asc nulls first,random()`,
      [ids, last ?? null, !!options.track],
    )
  ).rows
  // A specific card can only be requested in unrated practice. Ranked draws are server-side.
  const eligible = rows.filter((r) => {
    if (options.edition) return r.pub.edition === options.edition
    if (!options.track) return !r.pub.edition
    const card = editions.find((e) => e.key === r.pub.edition)
    return card && (options.track === 'Mixed' || card.source === options.track)
  })
  const row =
    eligible.find((r) => (r.pub.difficulty ?? classic[r.pub.title]?.[0] ?? 'Easy') === level) ??
    (options.track ? undefined : eligible[0])
  if (!row) return
  const [difficulty, topic] = classic[row.pub.title] ?? [
    row.pub.difficulty ?? 'Easy',
    row.pub.topic ?? 'Algorithms',
  ]
  const variant = row.pub.edition
    ? deal(row.pub.edition)
    : row.recipe
      ? generate(row.recipe)
      : { pub: { ...row.pub, difficulty, topic } }
  return { id: row.id, version: row.version, variant }
}
export function targetMs(pace: Pace, level: Difficulty) {
  const seconds = pace === 'blitz' ? 180 : 600
  const percent = { Easy: 81, Medium: 68, Hard: 55 }[level] + randomInt(12)
  return Math.round((seconds * percent) / 100) * 1000
}
export const botId = '00000000-0000-4000-8000-000000000004'
