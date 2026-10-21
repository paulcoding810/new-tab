import { useEffect, useState } from 'react'
import { db } from '../helper'
import { analyzeMedia, isLightColor } from '../helper/media'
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
      if (data.color !== undefined) return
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

  const color = media?.color
  const card = color
    ? {
        className: `backdrop-blur-md ${isLightColor(color) ? 'text-gray-900' : 'text-white'}`,
        style: { backgroundColor: `${color}8c` },
      }
    : { className: 'backdrop-blur-md bg-black/30 text-white' }

  return (
    <div className="fixed inset-0 flex flex-col w-screen h-screen">
      {config.showsWallpaper && (
        <div className="absolute inset-0 pointer-events-none select-none -z-10">
          {media && <Background blob={media.blob} blur={config.blur} />}
        </div>
      )}

      {config.showsWeather && (
        <div className="absolute font-bold top-5 right-5">
          <Weather {...card} apiKey={config.weatherApiKey} unit={config.weatherUnit ?? 'C'} />
        </div>
      )}

      {config.showsTime && (
        <div className="absolute font-bold tracking-tight bottom-8 right-8 text-7xl">
          <Time {...card} />
        </div>
      )}
    </div>
  )
}

export default NewTab
