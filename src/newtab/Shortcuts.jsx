import { useEffect, useState } from 'react'

const MAX_SHORTCUTS = 8

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const Shortcuts = ({ className = '', style }) => {
  const [sites, setSites] = useState([])

  useEffect(() => {
    if (!chrome.topSites) return
    let cancelled = false
    chrome.topSites
      .get()
      .then((list) => {
        if (cancelled) return
        setSites(list.filter((site) => /^https?:/.test(site.url)).slice(0, MAX_SHORTCUTS))
      })
      .catch((err) => console.error('[NewTab]: Failed to load most visited sites', err))
    return () => {
      cancelled = true
    }
  }, [])

  if (!sites.length) return null

  return (
    <nav aria-label="Most visited" className="flex flex-wrap justify-center max-w-xl gap-3 px-4">
      {sites.map((site) => {
        const host = hostOf(site.url)
        return (
          <a
            key={site.url}
            href={site.url}
            title={site.title || host}
            className={`flex flex-col items-center w-20 gap-1 p-2 text-xs rounded-lg shadow-md transition-transform hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${className}`}
            style={style}
          >
            <span
              aria-hidden="true"
              className="flex items-center justify-center w-8 h-8 text-base font-bold uppercase rounded-full bg-white/25"
            >
              {host.charAt(0)}
            </span>
            <span className="w-full text-center truncate">{site.title || host}</span>
          </a>
        )
      })}
    </nav>
  )
}

export default Shortcuts
