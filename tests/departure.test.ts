import { randomUUID } from 'node:crypto'
import { it, expect } from 'vitest'
import { sandbox } from './local'
import { provider } from './provider'

it('distinguishes cancellation, resumable disconnects, forfeits and abandoned matches', async () => {
  const stub = await provider()
  const app = await sandbox(3059, stub.settings)
  const { db, guest } = app
  const [a, b, outsider] = await Promise.all(['PilotA', 'PilotB', 'Viewer'].map(guest))
  const peers = [a, b]
  async function pair() {
    await Promise.all(peers.map((p) => p.call('queue', { pace: 'blitz' })))
    await expect.poll(async () => (await a.call('me')).matchId, { timeout: 8000 }).toBeTruthy()
    const id = (await a.call('me')).matchId
    const path = 'matches/' + id
    expect((await b.call('me')).matchId).toBe(id)
    const ready = () => Promise.all(peers.map((p) => p.call(path + '/ready', {})))
    const start = async () => {
      await ready()
      await db.query("update matches set starts_at=now()-interval '1 second' where id=$1", [id])
      expect((await a.call(path)).state).toBe('ACTIVE')
    }
    return { id, path, ready, start }
  }
  const ledger = async () => (await db.query('select count(*)::int n from rating_events')).rows[0].n
  const expire = async (mid: string) =>
    db.query(
      "update seats set reconnect_by=clock_timestamp()-interval '1 second' where match_id=$1 and reconnect_by is not null",
      [mid],
    )
  try {
    await Promise.all(peers.map((p) => p.connect()))
    await expect
      .poll(async () => (await a.call('capabilities')).ranked, { timeout: 12000 })
      .toBe(true)
    await a.call('queue', { pace: 'blitz' })
    await a.call('queue', {}, undefined, 'DELETE')
    const waiting = await pair()
    await expect(a.call(waiting.path + '/forfeit', {})).rejects.toMatchObject({ status: 409 })
    await a.call(waiting.path + '/cancel', {})
    const countdown = await pair()
    await countdown.ready()
    await b.call(countdown.path + '/cancel', {})
    expect(await a.call(countdown.path)).toMatchObject({ state: 'CANCELLED', winnerId: null })
    expect(await ledger()).toBe(0)
    for (const p of peers)
      expect(await p.call('me')).toMatchObject({
        state: 'free',
        blitz_rating: 1200,
        blitz_games: 0,
      })

    const duel = await pair()
    await duel.start()
    await expect(b.call(duel.path + '/cancel', {})).rejects.toMatchObject({ status: 409 })
    await expect(outsider.call(duel.path + '/forfeit', {})).rejects.toMatchObject({ status: 404 })
    b.socket.disconnect()
    const by = async () =>
      (
        await db.query('select reconnect_by from seats where match_id=$1 and player_id=$2', [
          duel.id,
          b.id,
        ])
      ).rows[0].reconnect_by
    await expect.poll(by).toBeTruthy()
    await b.connect()
    await expect.poll(by).toBeNull()
    expect((await a.call(duel.path)).state).toBe('ACTIVE')
    expect(await ledger()).toBe(0)
    b.socket.disconnect()
    await expect.poll(by).toBeTruthy()
    // A drop in the last seconds keeps the grace window but never extends the submission clock.
    await db.query('update matches set ends_at=clock_timestamp() where id=$1', [duel.id])
    expect((await a.call(duel.path)).state).toBe('SETTLING')
    await expect(
      a.call(duel.path + '/submissions', { language: 'cpp', source: 'late' }),
    ).rejects.toMatchObject({ status: 409 })
    await expire(duel.id)
    const result = await a.call(duel.path)
    expect(result).toMatchObject({
      state: 'FINISHED',
      reason: 'disconnect',
      winnerId: a.id,
      elapsedMs: null,
    })
    await b.connect()
    await expect(b.call(duel.path + '/forfeit', {})).rejects.toMatchObject({ status: 409 })
    expect(await a.call('me')).toMatchObject({
      blitz_rating: 1212,
      blitz_games: 1,
      rating: 1200,
      games: 0,
    })
    expect(await b.call('me')).toMatchObject({
      blitz_rating: 1188,
      blitz_games: 1,
      rating: 1200,
      games: 0,
    })
    expect(await ledger()).toBe(2)
    expect(await a.call('me/progress')).toMatchObject({
      earned: ['crown'],
      current: 0,
      totals: { solves: 0, rankedWins: 1 },
    })

    const empty = await pair()
    await empty.start()
    for (const p of peers) p.socket.disconnect()
    await expect
      .poll(
        async () =>
          (
            await db.query(
              'select count(*)::int n from seats where match_id=$1 and reconnect_by is not null',
              [empty.id],
            )
          ).rows[0].n,
      )
      .toBe(2)
    await expire(empty.id)
    await expect.poll(async () => (await a.call('me')).state).toBe('free')
    expect(await a.call(empty.path)).toMatchObject({
      state: 'VOID',
      reason: 'abandoned',
      winnerId: null,
    })
    expect(await ledger()).toBe(2)
    await Promise.all(peers.map((p) => p.connect()))
    const final = await pair()
    await final.start()
    const key = randomUUID()
    const leave = () => a.call(final.path + '/forfeit', {}, key)
    const both = await Promise.all([leave(), leave()])
    expect(both[0]).toEqual(both[1])
    expect(await b.call(final.path)).toMatchObject({
      state: 'FINISHED',
      reason: 'forfeit',
      winnerId: b.id,
      elapsedMs: null,
    })
    expect(await ledger()).toBe(4)
    expect((await db.query('select reserved from budgets')).rows[0].reserved).toBe(0)
    const friend = await a.call('rooms', { kind: 'bug' })
    await b.call('rooms/join', { token: friend.token })
    const room = 'matches/' + friend.matchId
    await Promise.all(peers.map((p) => p.call(room + '/ready', {})))
    await db.query("update matches set starts_at=now()-interval '1 second' where id=$1", [
      friend.matchId,
    ])
    await a.call(room + '/forfeit', {})
    expect(await b.call(room)).toMatchObject({ winnerId: b.id, reason: 'forfeit', ranked: false })
    expect(await ledger()).toBe(4)
  } finally {
    for (const p of peers) p.socket.disconnect()
    stub.close()
    await app.stop()
  }
}, 90000)
