import { it, expect } from 'vitest'
import { hunts, duels } from '../../content/private/seed'
it('has unique patch keys and distinct alternatives', () => {
  expect(hunts.length).toBeGreaterThanOrEqual(12)
  for (const p of hunts) {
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
