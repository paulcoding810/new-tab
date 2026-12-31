const VIDEO_SELECTORS = ['meta[property="og:video"]', 'meta[property="og:video:url"]']
const IMAGE_SELECTORS = [
  'meta[property="og:image"]',
  'meta[property="og:image:url"]',
  'meta[name="twitter:image"]',
  'meta[name="twitter:image:src"]',
  'link[rel="image_src"]',
]

const webUrl = (value, pageUrl) => {
  if (!value?.trim()) return null
  try {
    const url = new URL(value.trim(), pageUrl)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

// The images and videos a web page advertises for link previews, best first
export function pageMediaUrls(html, pageUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const videoType = doc.querySelector('meta[property="og:video:type"]')?.getAttribute('content')
  const playable = !videoType || videoType.trim().startsWith('video/')
  const selectors = playable ? [...VIDEO_SELECTORS, ...IMAGE_SELECTORS] : IMAGE_SELECTORS
  const urls = selectors.map((selector) => {
    const el = doc.querySelector(selector)
    return webUrl(el?.getAttribute('content') ?? el?.getAttribute('href'), pageUrl)
  })
  return [...new Set(urls.filter(Boolean))]
}
