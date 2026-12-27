import { pool } from '../../packages/db'
import { buildProgress } from '../../packages/domain/progress'

// The authenticated player is the only input. Recompute from accepted results so
// retries cannot increment the streak and pre-feature matches count immediately.
export async function progress(id: string) {
  const {
    rows: [r],
  } = await pool.query(
    `
  with solves as (
    select d.day,p.puzzle_id,'bug' kind,true daily,null::text language
    from daily_attempts d join daily_puzzles p on d.day=p.day
    where d.player_id=$1 and d.correct
    union all
    select (a.received_at at time zone 'Asia/Kolkata')::date,m.puzzle_id,m.kind,
      false,a.language
    from attempts a join matches m on m.id=a.match_id
    where a.player_id=$1 and a.type in ('patch','final') and a.verdict='pass'
      and m.state='FINISHED'
  )
  select today,remaining_ms,s.* from library_day cross join (
    select array_agg(distinct day::text) dates,count(*)::int solves,
      count(*) filter(where daily)::int daily,
      count(distinct puzzle_id) filter(where kind='bug')::int bugs,
      count(distinct puzzle_id) filter(where kind='code')::int code,
      count(distinct language) filter(where kind='code')::int languages,
      (select count(*)::int from matches m join seats s on s.match_id=m.id
       where s.player_id=$1 and m.ranked and m.winner_id=$1 and m.state='FINISHED') wins
    from solves
  ) s`,
    [id],
  )
  return buildProgress(
    r.today,
    r.dates ?? [],
    {
      solves: r.solves,
      bugs: r.bugs,
      code: r.code,
      languages: r.languages,
      daily: r.daily,
      rankedWins: r.wins,
    },
    r.remaining_ms,
  )
}
