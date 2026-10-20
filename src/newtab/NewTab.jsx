import { useEffect, useState } from 'react'
import { db } from '../helper'
import useSettings from '../helper/useSettings'
import '../index.css'
import Background from './Background'
import Time from './Time'
import Weather from './Weather'

export const NewTab = () => {
  const [config] = useSettings()
  const [media, setMedia] = useState(null)
  const [dominantColor, setDominantColor] = useState(null)
  const mediaId = config?.mediaId

  useEffect(() => {
    if (!mediaId) return setMedia(null)
    db.get(mediaId)
      .then(setMedia)
      .catch((err) => console.error('[NewTab]: Failed to load media', err))
  }, [mediaId])

  if (!config) return null

  const textColor = dominantColor ?? 'white'

  return (
    <div className="fixed inset-0 flex flex-col w-screen h-screen">
      {config.showsWallpaper && (
        <div className="absolute inset-0 pointer-events-none select-none -z-10">
          {media && <Background media={media} blur={config.blur} onColorThief={setDominantColor} />}
        </div>
      )}

      {config.showsWeather && (
        <div
          className="absolute font-bold transition-colors top-5 right-5"
          style={{ color: textColor }}
        >
          <Weather apiKey={config.weatherApiKey} unit={config.weatherUnit ?? 'C'} />
        </div>
      )}

      {config.showsTime && (
        <div
          className="absolute font-bold tracking-tight transition-colors bottom-8 right-8 text-7xl"
          style={{ color: textColor }}
        >
          <Time />
        </div>
      )}
    </div>
  )
}

export default NewTab
