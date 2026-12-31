import { useEffect, useState } from 'react'

const MAX_SHORTCUTS = 8

const hostOf = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

const Shortcuts = ({ hidden = [], onHide, className = '', style }) => {
  const [sites, setSites] = useState([])

  useEffect(() => {
    if (!chrome.topSites) return
    let cancelled = false
    chrome.topSites
      .get()
      .then((list) => {
        if (cancelled) return
        setSites(list.filter((site) => /^https?:/.test(site.url)))
      })
      .catch((err) => console.error('[NewTab]: Failed to load most visited sites', err))
    return () => {
      cancelled = true
    }
  }, [])

  const visible = sites.filter((site) => !hidden.includes(site.url)).slice(0, MAX_SHORTCUTS)
  if (!visible.length) return null

  return (
    <nav aria-label="Most visited" className="flex flex-wrap justify-center max-w-xl gap-3 px-4">
      {visible.map((site) => {
        const host = hostOf(site.url)
        const name = site.title || host
        return (
          <div key={site.url} className="relative group">
            <a
              href={site.url}
              title={name}
              className={`flex flex-col items-center w-20 gap-1 p-2 text-xs rounded-lg transition-transform hover:-translate-y-0.5 motion-reduce:transition-none motion-reduce:hover:translate-y-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${className}`}
              style={style}
            >
              <span
                aria-hidden="true"
                className="flex items-center justify-center w-8 h-8 text-base font-bold uppercase rounded-full bg-white/25"
              >
                {host.charAt(0)}
              </span>
              <span className="w-full text-center truncate">{name}</span>
            </a>
            {onHide && (
              <button
                onClick={() => onHide(site.url)}
                aria-label={`Remove ${name}`}
                title="Remove"
                className="absolute flex items-center justify-center w-5 h-5 text-xs text-white transition-opacity rounded-full opacity-0 -top-1.5 -right-1.5 bg-black/60 group-hover:opacity-100 focus:opacity-100"
              >
                ×
              </button>
            )}
          </div>
        )
      })}
    </nav>
  )
}

export default Shortcuts
