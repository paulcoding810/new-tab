import { describe, expect, it } from 'vitest'
import { isDue, pickNext } from './rotation'

const HOUR = 60 * 60 * 1000

describe('isDue', () => {
  it('is never due when off or per tab', () => {
    expect(isDue('off', 0, 10 * HOUR)).toBe(false)
    expect(isDue('tab', 0, 10 * HOUR)).toBe(false)
  })

  it('is due when it has never rotated', () => {
    expect(isDue('hour', undefined, 0)).toBe(true)
  })

  it('waits for the full interval', () => {
    expect(isDue('hour', 0, HOUR - 1)).toBe(false)
    expect(isDue('hour', 0, HOUR)).toBe(true)
    expect(isDue('day', 0, 23 * HOUR)).toBe(false)
    expect(isDue('day', 0, 24 * HOUR)).toBe(true)
  })
})

describe('pickNext', () => {
  it('never repeats the excluded id when there is a choice', () => {
    for (const r of [0, 0.5, 0.999]) {
      expect(pickNext([1, 2, 3], 2, () => r)).not.toBe(2)
    }
  })

  it('spreads picks across the remaining ids', () => {
    expect(pickNext([1, 2, 3], 2, () => 0)).toBe(1)
    expect(pickNext([1, 2, 3], 2, () => 0.99)).toBe(3)
  })

  it('returns the only id even if it is excluded', () => {
    expect(pickNext([7], 7)).toBe(7)
  })

  it('returns null for an empty library', () => {
    expect(pickNext([], 1)).toBeNull()
  })
})
