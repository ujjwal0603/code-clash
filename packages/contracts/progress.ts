export type Totals = {
  solves: number
  longest: number
  daily: number
  bugs: number
  code: number
  languages: number
  rankedWins: number
}
type Badge = { name: string; goal: string; metric: keyof Totals; target: number }
export const badges = {
  spark: { name: 'First spark', goal: 'Solve your first challenge', metric: 'solves', target: 1 },
  scout: { name: 'Bug scout', goal: 'Fix 3 different bugs', metric: 'bugs', target: 3 },
  hattrick: {
    name: 'Hat trick',
    goal: 'Solve on 3 consecutive days',
    metric: 'longest',
    target: 3,
  },
  sunrise: { name: 'Daily regular', goal: 'Solve 7 Daily Bugs', metric: 'daily', target: 7 },
  week: { name: 'Perfect week', goal: 'Solve on 7 consecutive days', metric: 'longest', target: 7 },
  explorer: {
    name: 'Explorer',
    goal: 'Solve 10 different coding problems',
    metric: 'code',
    target: 10,
  },
  polyglot: {
    name: 'Polyglot',
    goal: 'Pass a final in C++, Java and Python',
    metric: 'languages',
    target: 3,
  },
  crown: { name: 'First crown', goal: 'Win a ranked duel', metric: 'rankedWins', target: 1 },
  legend: { name: 'On fire', goal: 'Solve on 30 consecutive days', metric: 'longest', target: 30 },
} satisfies Record<string, Badge>
export type BadgeKey = keyof typeof badges
export const badgeKeys = Object.keys(badges) as BadgeKey[]
export type Progress = {
  today: string
  current: number
  recent: { date: string; solved: boolean }[]
  totals: Totals
  earned: BadgeKey[]
  refreshInMs: number
}
