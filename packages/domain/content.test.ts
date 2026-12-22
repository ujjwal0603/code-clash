import { it, expect } from 'vitest'
import { extraHunts } from '../../content/private/hunts'
import { hunts, duels } from '../../content/private/seed'
it('has unique patch keys and distinct alternatives', () => {
  expect(hunts).toHaveLength(24)
  for (const lang of ['cpp', 'java'])
    expect(extraHunts.filter((h) => h.pub.language === lang)).toHaveLength(24)
  const all = [...hunts, ...extraHunts]
  expect(new Set(all.map((h) => h.id)).size).toBe(72)
  for (const p of all) {
    expect(new Set(p.pub.options.map((o) => o.text)).size).toBe(4)
    expect(p.pub.options.filter((o) => o.id === p.priv.correctId)).toHaveLength(1)
  }
})
it('has bounded fixtures that reject constant zero', () => {
  expect(duels.length).toBeGreaterThanOrEqual(6)
  for (const { priv } of duels) {
    expect(priv.final.expected.split('\n')).toHaveLength(8)
    expect(priv.final.expected).toMatch(/[1-9]/)
    expect(priv.final.input.startsWith('8\n')).toBe(true)
  }
})
