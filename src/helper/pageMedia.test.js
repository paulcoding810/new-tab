import { describe, expect, it } from 'vitest'
import { pageMediaUrls } from './pageMedia'

const page = (head) => `<!doctype html><html><head>${head}</head><body></body></html>`

describe('pageMediaUrls', () => {
  it('finds the Open Graph image', () => {
    const html = page('<meta property="og:image" content="https://img.test/photo.jpg">')
    expect(pageMediaUrls(html, 'https://site.test/photos/1')).toEqual([
      'https://img.test/photo.jpg',
    ])
  })

  it('puts a video before the image', () => {
    const html = page(
      '<meta property="og:image" content="https://img.test/poster.jpg">' +
        '<meta property="og:video" content="https://img.test/clip.mp4">',
    )
    expect(pageMediaUrls(html, 'https://site.test/')).toEqual([
      'https://img.test/clip.mp4',
      'https://img.test/poster.jpg',
    ])
  })

  it('skips a video that is an embedded player page', () => {
    const html = page(
      '<meta property="og:image" content="https://i.test/hq.jpg">' +
        '<meta property="og:video:url" content="https://www.youtube.com/embed/abc">' +
        '<meta property="og:video:type" content="text/html">',
    )
    expect(pageMediaUrls(html, 'https://www.youtube.com/watch?v=abc')).toEqual([
      'https://i.test/hq.jpg',
    ])
  })

  it('falls back to the Twitter card image and resolves relative URLs', () => {
    const html = page('<meta name="twitter:image" content="/media/a.png">')
    expect(pageMediaUrls(html, 'https://site.test/post/9')).toEqual([
      'https://site.test/media/a.png',
    ])
  })

  it('skips empty, non-web and repeated values', () => {
    const html = page(
      '<meta property="og:image" content=" ">' +
        '<meta property="og:image:url" content="javascript:alert(1)">' +
        '<meta name="twitter:image" content="https://img.test/ok.webp">' +
        '<link rel="image_src" href="https://img.test/ok.webp">',
    )
    expect(pageMediaUrls(html, 'https://site.test/')).toEqual(['https://img.test/ok.webp'])
  })

  it('is empty when the page has no preview media', () => {
    expect(pageMediaUrls(page('<title>Hi</title>'), 'https://site.test/')).toEqual([])
  })
})
