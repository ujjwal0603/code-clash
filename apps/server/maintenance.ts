import type { Server } from 'socket.io'
import { pool } from '../../packages/db'

// Snapshot the clients before the SELECT, so a new socket joining while it runs
// is never confused with a session that has expired.
export async function refreshSessions(io: Server) {
  const clients = [...io.sockets.sockets.values()]
  if (!clients.length) return
  const keys = [...new Set(clients.map((socket) => socket.data.k))]
  const found = await pool.query<{ token_hash: string }>(
    'select token_hash from sessions where token_hash=any($1::text[]) and revoked_at is null and expires_at>now()',
    [keys],
  )
  const valid = new Set(found.rows.map((row) => row.token_hash))
  for (const socket of clients)
    if (!valid.has(socket.data.k)) {
      socket.emit('session.revoked', {})
      socket.disconnect(true)
    }
}
export async function cleanup() {
  await pool.query(`delete from sign_in_challenges where expires_at<now();
delete from invites where expires_at<now();
delete from command_receipts where expires_at<now();
delete from sessions where expires_at<now() or revoked_at is not null;
update judge_jobs set status='done',lease_until=null,provider_token=null,lease_generation=lease_generation+1 where status!='done' and attempt_id in (select id from attempts where verdict!='pending');
delete from submissions where expires_at<now() or attempt_id in (select id from attempts where verdict!='pending');

 with old as (delete from pilot_events where at<now()-interval '30 days' returning at,event) insert into event_totals select at::date,event,count(*) from old group by 1,2 on conflict(day,event) do update set total=event_totals.total+excluded.total`)
}
