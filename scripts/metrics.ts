import { pool, tx } from '../packages/db'
await tx(async (c) => {
  await c.query('set transaction read only')
  const report = async (label: string, sql: string) => {
    console.log(label)
    console.table((await c.query(sql)).rows)
  }
  await report(
    'Invitations by IST issue day',
    `select (i.at at time zone 'Asia/Kolkata')::date as issue_day,count(distinct i.mode) issued,count(distinct c.mode) claimed,round(count(distinct c.mode)::numeric/nullif(count(distinct i.mode),0),3) fraction
 from pilot_events i left join pilot_events c on c.mode=i.mode and c.event='claimed' where i.event='issued' and i.at<=now()-interval '10 minutes' group by 1 order by 1 desc`,
  )
  await report(
    'First finish and return by identity type',
    `with games as (select p.id,p.provider_id is not null verified,p.created_at,m.finished_at,(m.finished_at at time zone 'Asia/Kolkata')::date d
 from players p left join (seats s join matches m on m.id=s.match_id and m.state='FINISHED') on p.id=s.player_id),
 people as (select id,verified,created_at,min(finished_at) first_game,min(d) d,array_agg(d) days from games group by 1,2,3)
 select verified,count(*) filter(where created_at<now()-interval '24 hours') eligible_24h,
 count(*) filter(where created_at<now()-interval '24 hours' and first_game<=created_at+interval '24 hours') finished_24h,
 count(*) filter(where d+1<today) eligible_d1,count(*) filter(where d+1<today and d+1=any(days)) returned_d1,
 count(*) filter(where d+7<today) eligible_d7,count(*) filter(where d+7<today and d+7=any(days)) returned_d7
 from people cross join (select (now() at time zone 'Asia/Kolkata')::date today) t group by verified`,
  )
  await report(
    'Private rematches',
    `select count(*) completed,count(*) filter(where next.ready_deadline-interval '10 minutes'<=m.finished_at+interval '10 minutes') rematched from matches m left join matches next on next.id=m.successor where not m.ranked and m.state='FINISHED' and m.finished_at<now()-interval '10 minutes'`,
  )
  await report(
    'Queue over retained events',
    `with q as (select event,at,lead(event) over w as result,extract(epoch from lead(at) over w-at) seconds from pilot_events where event in ('queued','paired','cancelled','expired') window w as(partition by actor order by at,id))
 select count(*) joined,count(*) filter(where result='paired') paired,count(*) filter(where result='cancelled') cancelled,count(*) filter(where result='expired') expired,percentile_cont(array[.5,.95]) within group(order by seconds) filter(where result='paired') wait_seconds from q where event='queued'`,
  )
  await report(
    'Judge dispatches and queue delay',
    `select m.id,m.state,count(j.dispatched_at) dispatches,round(avg(extract(epoch from j.dispatched_at-a.received_at))::numeric,3) mean_wait_s,count(*) filter(where a.verdict='error') infra_errors from matches m left join attempts a on m.id=a.match_id left join judge_jobs j on a.id=j.attempt_id where m.kind='code' and m.state in ('FINISHED','VOID') group by m.id order by m.finished_at desc limit 100`,
  )
})
await pool.end()
