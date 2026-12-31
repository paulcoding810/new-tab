export const SEARCH_ENGINES = [
  { value: 'google', label: 'Google', url: 'https://www.google.com/search?q=' },
  { value: 'duckduckgo', label: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  { value: 'bing', label: 'Bing', url: 'https://www.bing.com/search?q=' },
  { value: 'brave', label: 'Brave', url: 'https://search.brave.com/search?q=' },
]

const findEngine = (value) =>
  SEARCH_ENGINES.find((engine) => engine.value === value) ?? SEARCH_ENGINES[0]

const looksLikeAddress = (text) => /^[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(text)

export function searchTarget(query, engineValue) {
  const text = query.trim()
  if (!text) return null
  if (/^https?:\/\/\S+$/i.test(text)) return text
  if (looksLikeAddress(text)) return `https://${text}`
  return findEngine(engineValue).url + encodeURIComponent(text)
}

export const engineLabel = (value) => findEngine(value).label
