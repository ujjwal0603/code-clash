import { it, expect } from 'vitest'
import { sandbox, wait } from './local'
it.runIf(process.env.RUN_WANDBOX_TEST === '1' || process.env.TEST_ONLINECOMPILER === '1')(
  'pairs only equal clocks, verifies Java sample and C++ solve with the live provider and updates Blitz once',
  async () => {
    const app = await sandbox(3048, {
      TEST_IDENTITY: '1',
      JUDGE_MODE: process.env.TEST_ONLINECOMPILER === '1' ? 'onlinecompiler' : 'wandbox',
      ONLINECOMPILER_KEY: '',
      JUDGE_DAILY_CAP: '32',
      ENABLE_RANKED: 'true',
      ENABLE_PASSKEYS: 'true',
    })
    try {
      const { db, guest } = app
      await db.query(
        "update puzzles set enabled=false where kind='code' and public_spec->>'title'<>'Uphill stretch'",
      )
      const a = await guest('One'),
        b = await guest('Two')
      const auth = await a.call('auth/challenge', { kind: 'register', name: 'Racer' })
      expect(auth.authenticatorSelection.userVerification).toBe('required')
      await expect(
        a.call('auth/verify', { kind: 'register', response: { id: 'invalid' } }),
      ).rejects.toMatchObject({ status: 403 })
      expect((await db.query('select * from sign_in_challenges')).rowCount).toBe(0)
      await a.call('guests', { nickname: 'One' })
      const id = (await a.call('me')).id
      await a.call('queue', { pace: 'blitz' })
      await b.call('queue', { pace: 'rapid' })
      await wait(1700)
      expect((await a.call('me')).state).toBe('queued')
      await b.call('queue', {}, undefined, 'DELETE')
      await b.call('queue', { pace: 'blitz' })
      for (let i = 0; i < 30 && !(await a.call('me')).matchId; i++) await wait(200)
      const path = 'matches/' + (await a.call('me')).matchId
      await Promise.all([a, b].map((x) => x.call(path + '/ready', {})))
      await wait(3150)
      const m = await a.call(path)
      expect(m.pace).toBe('blitz')
      expect(m.endsAt - m.startsAt).toBe(180000)
      expect(m.languages).toEqual(
        process.env.TEST_ONLINECOMPILER === '1' ? ['cpp', 'java', 'python3'] : ['cpp', 'java'],
      )
      const sample = await b.call(path + '/runs', {
        language: 'java',
        source:
          'import java.util.*; public class Main {public static void main(String[] args){Scanner in=new Scanner(System.in);for(int t=in.nextInt();t>0;t--){int n=in.nextInt(),last=in.nextInt(),s=1,best=1;for(int i=1;i<n;i++){int v=in.nextInt();s=v>=last?s+1:1;last=v;best=Math.max(best,s);}System.out.println(best);}}}',
      })
      for (
        let i = 0;
        i < 110 && (await b.call('attempts/' + sample.attemptId)).verdict === 'pending';
        i++
      )
        await wait(220)
      expect((await b.call('attempts/' + sample.attemptId)).verdict).toBe('pass')
      await a.call(path + '/submissions', {
        language: 'cpp',
        source:
          '#include <iostream>\nusing namespace std; int main(){int t;cin>>t;while(t--){int n,last;cin>>n>>last;int s=1,best=1;while(--n){int v;cin>>v;s=v>=last?s+1:1;last=v;best=max(best,s);}cout<<best<<endl;}}',
      })
      for (let i = 0; i < 110 && (await a.call(path)).state === 'ACTIVE'; i++) await wait(220)
      expect((await b.call(path)).winnerId).toBe(id)
      expect((await a.call('me')).blitz_rating).toBe(1212)
      expect((await b.call('me')).blitz_rating).toBe(1188)
      expect((await a.call('me')).rating).toBe(1200)
      expect((await b.call('leaderboard?pace=blitz'))[0].rating).toBe(1212)
      expect((await db.query('select * from rating_events')).rowCount).toBe(2)
    } finally {
      await app.stop()
    }
  },
  90000,
)
