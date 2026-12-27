import { randomInt } from 'node:crypto'
import { one, type DB } from '../../packages/db'
import { levelFor, type Difficulty, type Pace } from '../../packages/contracts'
import { deal } from '../../content/private/editions'
import { allCards, type Track } from '../../packages/contracts/catalog'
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

type History = { id: string; plays: number; seenAt: number; age: number; topic: string }
const byKey = new Map(allCards.map((e) => [e.key, e]))

// Each candidate carries the most recent exposure of either player. Work within the
// allowed source and Elo band only. Shuffle ties so repeat cycles are not predictable.
export function rotate<T extends History>(pool: T[], last?: string): T | undefined {
  if (!pool.length) return
  const current = pool.filter((p) => p.id !== last)
  const all = current.length ? current : pool
  const unseen = all.filter((p) => !p.plays)
  const lastTopics = new Set(pool.filter((p) => p.age === 1).map((p) => p.topic))
  let choices = unseen
  if (!choices.length) {
    // Avoid the four most recent distinct tasks for either player where possible.
    const rested = all.filter((p) => p.age > 4)
    const available = rested.length ? rested : all
    const fewest = Math.min(...available.map((p) => p.plays))
    const candidates = available
      .filter((p) => p.plays === fewest)
      .sort((a, b) => a.seenAt - b.seenAt)
    choices = candidates.slice(0, Math.ceil(candidates.length / 3))
  }
  const varied = choices.filter((p) => !lastTopics.has(p.topic))
  const pick = varied.length ? varied : choices
  return pick[randomInt(pick.length)]
}

export async function chooseCode(
  c: DB,
  ids: string[],
  pace: Pace,
  last?: string,
  options: { difficulty?: Difficulty; track?: Track; edition?: string; ranked?: boolean } = {},
) {
  const { rating } = await one(
    c,
    `select round(avg(case when $2='blitz' then blitz_rating else rating end))::int rating from players where id=any($1)`,
    ids,
    pace,
  )
  const level = options.difficulty ?? levelFor(rating)
  // A ranked draw is independent of deliberately selected practice cards. A timed
  // fallback uses the queued source but remembers all earlier races with the bot.
  const { rows } = await c.query<{
    id: string
    version: number
    title: string
    edition: string | null
    difficulty?: Difficulty
    recipe?: string
    topic?: string
    age: number
    plays: number
    seenAt: number
  }>(
    `with history as (
   select s.player_id,m.puzzle_id,count(*)::int plays,max(m.finished_at) played,
     row_number() over(partition by s.player_id order by max(m.finished_at) desc,m.puzzle_id) age
   from seats s join matches m on m.id=s.match_id
   where $3::text is null and s.player_id=any($1) and m.kind='code' and m.finished_at>=m.starts_at
     and (not $2::boolean or m.ranked)
   group by s.player_id,m.puzzle_id
  ), recent as (
   select puzzle_id,max(plays) plays,min(age)::int age,max(played) played
   from history group by puzzle_id
  )
  select p.id,p.version,p.public_spec->>'title' title,p.public_spec->>'edition' edition,
   p.public_spec->>'difficulty' difficulty,p.public_spec->>'topic' topic,p.private_spec->>'template' recipe,
   coalesce(r.age,0) age,coalesce(r.plays,0) plays,
   coalesce(extract(epoch from r.played),0)::float8 "seenAt"
  from puzzles p left join recent r on r.puzzle_id=p.id
  where p.enabled and p.kind='code'
  and ($3::text is null or p.public_spec->>'edition'=$3)
  and ($4::text is null or (p.public_spec ? 'edition' and p.public_spec->>'difficulty'=$4))
  and coalesce((p.private_spec->>'release')::int,0)<=(select elapsed from library_day)`,
    [ids, !!options.ranked, options.edition ?? null, options.track ? level : null],
  )

  const candidates = rows
    .filter((r) => {
      if (options.edition) return !options.ranked && r.edition === options.edition
      if (!options.track) return true
      const card = r.edition && byKey.get(r.edition)
      return card && (options.track === 'Mixed' || card.source === options.track)
    })
    .map((r) => ({
      ...r,
      difficulty: r.difficulty ?? classic[r.title]?.[0] ?? 'Easy',
      topic: r.topic ?? classic[r.title]?.[1] ?? 'Algorithms',
    }))
  const band = candidates.filter((r) => r.difficulty === level)
  const row = rotate(band.length || options.track ? band : candidates, last)
  if (!row) return
  const variant = row.edition
    ? deal(row.edition)
    : row.recipe
      ? generate(row.recipe)
      : {
          pub: {
            ...(
              await one(
                c,
                'select public_spec from puzzles where id=$1 and version=$2',
                row.id,
                row.version,
              )
            ).public_spec,
            difficulty: row.difficulty,
            topic: row.topic,
          },
        }
  return { id: row.id, version: row.version, variant, rating: Number(rating) }
}
// The bot is a timed practice rival. Its displayed strength is specific to this
// duel, never a change to the shared bot account or the human leaderboard.
export function targetMs(pace: Pace, level: Difficulty, rating?: number) {
  const seconds = pace === 'blitz' ? 180 : 600
  const base = { Easy: 81, Medium: 68, Hard: 55 }[level]
  const middle = { Easy: 1150, Medium: 1450, Hard: 1750 }[level]
  const adjustment =
    rating == null ? randomInt(12) : 5 - Math.max(-9, Math.min(9, (rating - middle) / 25))
  return Math.round((seconds * (base + adjustment)) / 100) * 1000
}
export const botId = '00000000-0000-4000-8000-000000000004'
