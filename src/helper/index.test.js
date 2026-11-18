import { describe, expect, it } from 'vitest'
import { contentKey } from '.'

describe('contentKey', () => {
  it('is the same for identical content regardless of file name', async () => {
    const a = new File(['same bytes'], 'a.png', { type: 'image/png' })
    const b = new File(['same bytes'], 'copy of a.png', { type: 'image/png' })
    expect(await contentKey(a)).toBe(await contentKey(b))
  })

  it('differs for different content', async () => {
    const a = new Blob(['one'])
    const b = new Blob(['two'])
    expect(await contentKey(a)).not.toBe(await contentKey(b))
  })

  it('looks like a file URL with a sha256 digest', async () => {
    expect(await contentKey(new Blob(['x']))).toMatch(/^file:\/\/sha256-[0-9a-f]{64}$/)
  })
})
