const SELECTORS = [
  'meta[property="og:video"]',
  'meta[property="og:video:url"]',
  'meta[property="og:image"]',
  'meta[property="og:image:url"]',
  'meta[name="twitter:image"]',
  'meta[name="twitter:image:src"]',
  'link[rel="image_src"]',
]

// The main image or video a web page advertises for link previews
export function pageMediaUrl(html, pageUrl) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  for (const selector of SELECTORS) {
    const el = doc.querySelector(selector)
    const value = el?.getAttribute('content') ?? el?.getAttribute('href')
    if (!value?.trim()) continue
    try {
      const url = new URL(value.trim(), pageUrl)
      if (url.protocol === 'https:' || url.protocol === 'http:') return url.href
    } catch {
      continue
    }
  }
  return null
}
