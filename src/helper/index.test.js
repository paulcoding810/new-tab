import { beforeEach, describe, expect, it, vi } from 'vitest'
import { contentKey, db, fetchUrlAndSaveMediaBlob, settingsStorage } from '.'
import { fetchMedia } from '../xhr'

vi.mock('../xhr', () => ({ fetchMedia: vi.fn() }))
vi.mock('./media', async (importOriginal) => ({
  ...(await importOriginal()),
  analyzeMedia: vi.fn(async () => ({})),
}))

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

describe('fetchUrlAndSaveMediaBlob', () => {
  const html = (head) => new Blob([`<html><head>${head}</head></html>`], { type: 'text/html' })
  const photo = new Blob(['jpeg bytes'], { type: 'image/jpeg' })

  beforeEach(async () => {
    await settingsStorage.setValue({ maxBlobSize: 1_000_000 })
    vi.spyOn(db, 'add').mockResolvedValue(1)
    vi.spyOn(db, 'get').mockResolvedValue({ id: 1 })
  })

  it('saves a direct image link as is', async () => {
    fetchMedia.mockResolvedValueOnce(photo)

    await fetchUrlAndSaveMediaBlob('https://img.test/a.jpg', () => {})

    expect(fetchMedia).toHaveBeenCalledTimes(1)
    expect(db.add).toHaveBeenCalledWith(
      expect.objectContaining({ blob: photo, url: 'https://img.test/a.jpg' }),
    )
  })

  it("uses the main image of a page link, keyed by the page's address", async () => {
    fetchMedia
      .mockResolvedValueOnce(html('<meta property="og:image" content="/full.jpg">'))
      .mockResolvedValueOnce(photo)

    await fetchUrlAndSaveMediaBlob('https://site.test/photos/1', () => {})

    expect(fetchMedia).toHaveBeenLastCalledWith('https://site.test/full.jpg', expect.any(Function))
    expect(db.add).toHaveBeenCalledWith(
      expect.objectContaining({ blob: photo, url: 'https://site.test/photos/1' }),
    )
  })

  it('moves on to the next candidate when one is not an image or video', async () => {
    fetchMedia
      .mockResolvedValueOnce(
        html(
          '<meta property="og:video" content="/player">' +
            '<meta property="og:image" content="/full.jpg">',
        ),
      )
      .mockResolvedValueOnce(html('<title>Player</title>'))
      .mockResolvedValueOnce(photo)

    await fetchUrlAndSaveMediaBlob('https://site.test/watch', () => {})

    expect(fetchMedia).toHaveBeenLastCalledWith('https://site.test/full.jpg', expect.any(Function))
    expect(db.add).toHaveBeenCalledWith(expect.objectContaining({ blob: photo }))
  })

  it('explains a page without an image', async () => {
    fetchMedia.mockResolvedValueOnce(html('<title>Nothing here</title>'))

    await expect(fetchUrlAndSaveMediaBlob('https://site.test/', () => {})).rejects.toThrow(
      'That page has no image or video to use. Try a direct link.',
    )
    expect(db.add).not.toHaveBeenCalled()
  })
})
