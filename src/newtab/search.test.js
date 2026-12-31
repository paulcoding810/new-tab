import { describe, expect, it } from 'vitest'
import { searchTarget } from './search'

describe('searchTarget', () => {
  it('searches with the chosen engine', () => {
    expect(searchTarget('cats & dogs', 'duckduckgo')).toBe(
      'https://duckduckgo.com/?q=cats%20%26%20dogs',
    )
  })

  it('falls back to Google for an unknown or unset engine', () => {
    expect(searchTarget('cats', undefined)).toBe('https://www.google.com/search?q=cats')
    expect(searchTarget('cats', 'nope')).toBe('https://www.google.com/search?q=cats')
  })

  it('opens full URLs and bare addresses directly', () => {
    expect(searchTarget('https://example.com/a?b=1', 'bing')).toBe('https://example.com/a?b=1')
    expect(searchTarget('  github.com/paulcoding810 ', 'bing')).toBe(
      'https://github.com/paulcoding810',
    )
  })

  it('searches for text that only resembles an address', () => {
    expect(searchTarget('node.js tutorial', 'google')).toBe(
      'https://www.google.com/search?q=node.js%20tutorial',
    )
    expect(searchTarget('3.14', 'google')).toBe('https://www.google.com/search?q=3.14')
  })

  it('ignores blank input', () => {
    expect(searchTarget('   ', 'google')).toBeNull()
  })
})
