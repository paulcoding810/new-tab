import { useEffect, useRef, useState } from 'react'
import { db } from '../helper'
import useSettings from '../helper/useSettings'
import '../index.css'
import BackupSection from './BackupSection'
import LookSettings from './LookSettings'
import MediaSection from './MediaSection'
import { buttonClass, Section } from './ui'
import WallpaperOptions from './WallpaperOptions'
import WidgetSettings from './WidgetSettings'

const SECTIONS = [
  { id: 'wallpapers', label: 'Wallpapers' },
  { id: 'widgets', label: 'Widgets' },
  { id: 'look', label: 'Look' },
  { id: 'backup', label: 'Backup' },
]

const useWallpaperPreview = (mediaId) => {
  const [preview, setPreview] = useState(null)

  useEffect(() => {
    if (mediaId == null) return setPreview(null)
    let cancelled = false
    db.get(mediaId)
      .then((record) => !cancelled && setPreview(record ? (record.thumb ?? record.blob) : null))
      .catch((err) => console.error('[Options]: Failed to load preview', err))
    return () => {
      cancelled = true
    }
  }, [mediaId])

  return preview
}

const HEADER_OFFSET = 120

const isOnScreen = (id) => {
  const rect = document.getElementById(id)?.getBoundingClientRect()
  return Boolean(rect) && rect.top < window.innerHeight && rect.bottom > HEADER_OFFSET
}

// The last section whose top has scrolled under the header. At the bottom of the page the
// last sections can't reach the top, so the one picked from the menu (or the last) wins.
const sectionInView = (picked) => {
  const { scrollHeight } = document.documentElement
  if (window.innerHeight + window.scrollY >= scrollHeight - 2) {
    return picked && isOnScreen(picked) ? picked : SECTIONS.at(-1).id
  }
  let current = SECTIONS[0].id
  for (const { id } of SECTIONS) {
    const el = document.getElementById(id)
    if (el && el.getBoundingClientRect().top <= HEADER_OFFSET) current = id
  }
  return current
}

const useActiveSection = (ready) => {
  const [active, setActive] = useState(SECTIONS[0].id)
  const picked = useRef(null)

  useEffect(() => {
    if (!ready) return
    const update = () => setActive(sectionInView(picked.current))
    update()
    window.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    return () => {
      window.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
    }
  }, [ready])

  const pick = (id) => {
    picked.current = id
    setActive(id)
  }

  return [active, pick]
}

const Header = () => (
  <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/80 backdrop-blur dark:bg-gray-900/80 dark:border-gray-800">
    <div className="flex items-center justify-between max-w-5xl gap-4 px-4 mx-auto h-14 sm:px-6">
      <div className="flex items-center gap-2.5">
        <img src="/img/logo-32.png" alt="" className="w-7 h-7" />
        <h1 className="text-base font-semibold text-gray-900 dark:text-white">
          New Tab <span className="font-normal text-gray-500 dark:text-gray-400">Settings</span>
        </h1>
      </div>
      <button className={buttonClass.secondary} onClick={() => chrome.tabs.create({})}>
        Open a new tab
      </button>
    </div>
  </header>
)

const Nav = ({ active, onPick }) => (
  <nav aria-label="Settings sections" className="lg:sticky lg:top-24 lg:self-start">
    <ul className="flex gap-1 overflow-x-auto lg:flex-col">
      {SECTIONS.map(({ id, label }) => (
        <li key={id}>
          <a
            href={`#${id}`}
            aria-current={active === id ? 'true' : undefined}
            onClick={() => onPick(id)}
            className={`block px-3 py-2 text-sm font-medium rounded-lg whitespace-nowrap transition-colors ${
              active === id
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-gray-800'
            }`}
          >
            {label}
          </a>
        </li>
      ))}
    </ul>
  </nav>
)

export const Options = () => {
  const [config, setConfig] = useSettings()
  const preview = useWallpaperPreview(config?.mediaId)
  const [libraryVersion, setLibraryVersion] = useState(0)
  const library = useRef(null)
  const [active, pickSection] = useActiveSection(config != null)

  if (!config) return null

  return (
    <div className="min-h-screen text-gray-900 bg-gray-50 dark:bg-gray-900 dark:text-gray-100">
      <Header />
      <div className="grid max-w-5xl gap-8 px-4 py-8 mx-auto sm:px-6 lg:grid-cols-[180px_minmax(0,1fr)] lg:gap-12">
        <Nav active={active} onPick={pickSection} />
        <main className="flex flex-col min-w-0 gap-12">
          <Section
            id="wallpapers"
            title="Wallpapers"
            description="Add images and videos, then pick the one to show."
          >
            <WallpaperOptions config={config} onChange={setConfig} />
            <MediaSection ref={library} key={libraryVersion} appliedId={config.mediaId} />
          </Section>
          <Section id="widgets" title="Widgets" description="Choose what appears on the new tab.">
            <WidgetSettings config={config} onChange={setConfig} />
          </Section>
          <Section id="look" title="Look" description="Fine-tune how the new tab looks.">
            <LookSettings config={config} onChange={setConfig} preview={preview} />
          </Section>
          <Section id="backup" title="Backup">
            <BackupSection
              beforeRestore={() => library.current?.commitPendingDeletes()}
              onRestored={() => setLibraryVersion((version) => version + 1)}
            />
          </Section>
          <footer className="pb-4 text-xs text-gray-500 dark:text-gray-400">
            New Tab {chrome.runtime.getManifest?.().version} ·{' '}
            <a
              href="https://github.com/paulcoding810/new-tab"
              target="_blank"
              rel="noreferrer"
              className="hover:underline"
            >
              Source on GitHub
            </a>
          </footer>
        </main>
      </div>
    </div>
  )
}

export default Options
