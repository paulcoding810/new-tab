import { useEffect, useState } from 'react'
import { db } from '../helper'
import { analyzeMedia } from '../helper/media'
import useSettings from '../helper/useSettings'
import '../index.css'
import Background from './Background'
import Time from './Time'
import Weather from './Weather'

export const NewTab = () => {
  const [config] = useSettings()
  const [media, setMedia] = useState(null)
  const mediaId = config?.mediaId

  useEffect(() => {
    if (!mediaId) return setMedia(null)
    let cancelled = false
    const load = async () => {
      const data = await db.get(mediaId)
      if (cancelled || !data) return
      setMedia(data)
      if (data.luminance !== undefined) return
      const updated = { ...data, ...(await analyzeMedia(data.blob)) }
      await db.update(updated)
      if (!cancelled) setMedia(updated)
    }
    load().catch((err) => console.error('[NewTab]: Failed to load media', err))
    return () => {
      cancelled = true
    }
  }, [mediaId])

  if (!config) return null

  const isLight = (media?.luminance ?? 0) > 0.6
  const cardClass = isLight ? 'bg-white/50 text-gray-900' : 'bg-black/30 text-white'

  return (
    <div className="fixed inset-0 flex flex-col w-screen h-screen">
      {config.showsWallpaper && (
        <div className="absolute inset-0 pointer-events-none select-none -z-10">
          {media && <Background blob={media.blob} blur={config.blur} />}
        </div>
      )}

      {config.showsWeather && (
        <div className="absolute font-bold top-5 right-5">
          <Weather
            className={cardClass}
            apiKey={config.weatherApiKey}
            unit={config.weatherUnit ?? 'C'}
          />
        </div>
      )}

      {config.showsTime && (
        <div className="absolute font-bold tracking-tight bottom-8 right-8 text-7xl">
          <Time className={cardClass} />
        </div>
      )}
    </div>
  )
}

export default NewTab
