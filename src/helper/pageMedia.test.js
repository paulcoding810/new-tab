import { describe, expect, it } from 'vitest'
import { pageMediaUrl } from './pageMedia'

const page = (head) => `<!doctype html><html><head>${head}</head><body></body></html>`

describe('pageMediaUrl', () => {
  it('finds the Open Graph image', () => {
    const html = page('<meta property="og:image" content="https://img.test/photo.jpg">')
    expect(pageMediaUrl(html, 'https://site.test/photos/1')).toBe('https://img.test/photo.jpg')
  })

  it('prefers a video over the image', () => {
    const html = page(
      '<meta property="og:image" content="https://img.test/poster.jpg">' +
        '<meta property="og:video" content="https://img.test/clip.mp4">',
    )
    expect(pageMediaUrl(html, 'https://site.test/')).toBe('https://img.test/clip.mp4')
  })

  it('falls back to the Twitter card image and resolves relative URLs', () => {
    const html = page('<meta name="twitter:image" content="/media/a.png">')
    expect(pageMediaUrl(html, 'https://site.test/post/9')).toBe('https://site.test/media/a.png')
  })

  it('skips empty and non-web values', () => {
    const html = page(
      '<meta property="og:image" content=" ">' +
        '<meta property="og:image:url" content="javascript:alert(1)">' +
        '<link rel="image_src" href="https://img.test/ok.webp">',
    )
    expect(pageMediaUrl(html, 'https://site.test/')).toBe('https://img.test/ok.webp')
  })

  it('returns null when the page has no preview media', () => {
    expect(pageMediaUrl(page('<title>Hi</title>'), 'https://site.test/')).toBeNull()
  })
})
