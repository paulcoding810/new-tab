import { useEffect, useState } from 'react'
import { showToast } from '../components/Toast'
import { db, settingsStorage } from '../helper'
import { analyzeMedia, isLightColor } from '../helper/media'
import useSettings from '../helper/useSettings'
import '../index.css'
import Background from './Background'
import { rememberPageColor } from './pageColor'
import SearchBox from './SearchBox'
import Shortcuts from './Shortcuts'
import Time from './Time'
import useWallpaperId, { nextWallpaper, showWallpaper } from './useWallpaperId'
import Weather from './Weather'

const openSettings = () => chrome.runtime.openOptionsPage()

const SettingsButton = () => (
  <button
    onClick={openSettings}
    title="Settings"
    aria-label="Open settings"
    className="absolute p-2 text-white transition-opacity rounded-full top-4 left-4 bg-black/30 opacity-40 hover:opacity-100 focus:opacity-100 backdrop-blur-md"
  >
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  </button>
)

const NextWallpaperButton = ({ onClick }) => (
  <button
    onClick={onClick}
    title="Next wallpaper"
    aria-label="Next wallpaper"
    className="absolute p-2 text-white transition-opacity rounded-full top-4 left-16 bg-black/30 opacity-40 hover:opacity-100 focus:opacity-100 backdrop-blur-md"
  >
    <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5" />
    </svg>
  </button>
)

const EmptyWallpaper = () => (
  <div className="flex flex-col items-center gap-3 p-8 text-center text-gray-600 dark:text-gray-300">
    <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">
      No wallpaper selected
    </h2>
    <p className="max-w-md text-sm">
      Pick one from your library, upload your own, or right-click any image or video on the web and
      choose “Set as NewTab background”.
    </p>
    <button
      onClick={openSettings}
      className="px-4 py-2 mt-2 font-semibold text-blue-600 border border-blue-500 rounded hover:bg-blue-50 dark:text-blue-300 dark:border-blue-400 dark:hover:bg-blue-950"
    >
      Open settings
    </button>
  </div>
)

const cardStyle = ({ boxed, color }) => {
  if (!boxed) return { className: 'text-white [text-shadow:0_1px_8px_rgba(0,0,0,0.7)]' }
  if (!color) return { className: 'shadow-md backdrop-blur-md bg-black/30 text-white' }
  return {
    className: `shadow-md backdrop-blur-md ${isLightColor(color) ? 'text-gray-900' : 'text-white'}`,
    style: { backgroundColor: `${color}8c` },
  }
}

export const NewTab = () => {
  const [config] = useSettings()
  const [media, setMedia] = useState(null)
  const [missing, setMissing] = useState(false)
  const pickedId = useWallpaperId(config)
  const [skippedTo, setSkippedTo] = useState(null)
  const wallpaperId = skippedTo ?? pickedId

  useEffect(() => setSkippedTo(null), [pickedId])

  const showNext = async () => {
    const rotation = config.rotation ?? 'off'
    const previous = wallpaperId
    try {
      const id = await nextWallpaper(rotation, previous)
      if (id == null) return showToast('Add more wallpapers in settings to switch between them')
      setSkippedTo(id)
      showToast('Wallpaper changed', {
        duration: 5000,
        action: {
          label: 'Undo',
          onClick: () =>
            showWallpaper(rotation, previous)
              .then(() => setSkippedTo(previous))
              .catch((err) => console.error('[NewTab]: Failed to undo', err)),
        },
      })
    } catch (err) {
      console.error('[NewTab]: Failed to switch wallpaper', err)
    }
  }

  useEffect(() => {
    if (wallpaperId === undefined) return
    if (wallpaperId === null) {
      setMedia(null)
      setMissing(true)
      return
    }
    let cancelled = false
    const load = async () => {
      const data = await db.get(wallpaperId)
      if (cancelled) return
      setMissing(!data)
      setMedia(data ?? null)
      if (!data) return
      if (data.color !== undefined) return
      const updated = { ...data, ...(await analyzeMedia(data.blob)) }
      await db.update(updated)
      if (!cancelled) setMedia(updated)
    }
    load().catch((err) => console.error('[NewTab]: Failed to load media', err))
    return () => {
      cancelled = true
    }
  }, [wallpaperId])

  const wallpaperColor = config?.showsWallpaper && !missing ? media?.color : null
  const settled = config != null && (!config.showsWallpaper || missing || media != null)

  useEffect(() => {
    if (settled) rememberPageColor(wallpaperColor)
  }, [settled, wallpaperColor])

  if (!config) return null

  const card = cardStyle({
    boxed: config.cardBoxes !== false,
    color: config.tintCards !== false ? media?.color : null,
  })

  return (
    <div className="fixed inset-0 flex flex-col w-screen h-screen">
      {config.showsWallpaper && (
        <div className="absolute inset-0 pointer-events-none select-none -z-10">
          {media && <Background blob={media.blob} blur={config.blur} fit={config.wallpaperFit} />}
        </div>
      )}

      <main className="flex flex-col items-center justify-center flex-1 gap-6 pb-[12vh]">
        {config.showsSearch !== false && <SearchBox engine={config.searchEngine} />}
        {config.showsShortcuts && (
          <Shortcuts
            {...card}
            hidden={config.hiddenShortcuts}
            onHide={(url) =>
              settingsStorage.update({
                hiddenShortcuts: [...(config.hiddenShortcuts ?? []), url],
              })
            }
          />
        )}
        {config.showsWallpaper && missing && <EmptyWallpaper />}
      </main>

      <SettingsButton />
      {config.showsWallpaper && wallpaperId != null && <NextWallpaperButton onClick={showNext} />}

      {config.showsWeather && (
        <div className="absolute font-bold top-5 right-5">
          <Weather
            {...card}
            apiKey={config.weatherApiKey}
            unit={config.weatherUnit ?? 'C'}
            coords={config.coords}
          />
        </div>
      )}

      {config.showsTime && (
        <div className="absolute font-bold tracking-tight bottom-8 right-8 text-7xl">
          <Time {...card} hour12={config.clockFormat === '12'} showsDate={config.showsDate} />
        </div>
      )}
    </div>
  )
}

export default NewTab
