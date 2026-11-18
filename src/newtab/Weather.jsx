import { useEffect, useState } from 'react'
import { settingsStorage } from '../helper'
import Storage from '../helper/Storage'
import { detectLocation, fetchWeather } from '../helper/weather'

const CACHE_TTL = 15 * 60 * 1000
const weatherCache = new Storage('weather')

function Weather({ apiKey, unit, coords, className = '', style }) {
  const [weather, setWeather] = useState(null)
  const [error, setError] = useState(null)
  const latitude = coords?.latitude
  const longitude = coords?.longitude
  const hasCoords = latitude != null && longitude != null

  const hasKey = Boolean(apiKey)

  useEffect(() => {
    if (hasCoords || !hasKey) return
    let cancelled = false
    detectLocation()
      .then((detected) => settingsStorage.set('coords', detected))
      .catch((err) => {
        console.error(err)
        if (!cancelled) setError("Couldn't detect your location. Set a city in settings.")
      })
    return () => {
      cancelled = true
    }
  }, [hasCoords, hasKey])

  useEffect(() => {
    if (!apiKey || !hasCoords) return

    let cancelled = false
    const params = new URLSearchParams({
      lat: latitude,
      lon: longitude,
      appid: apiKey,
      units: unit === 'C' ? 'metric' : 'imperial',
    }).toString()

    async function getWeather() {
      const cached = await weatherCache.get()
      if (cached?.params === params && Date.now() - cached.fetchedAt < CACHE_TTL) {
        return cached.data
      }
      const data = await fetchWeather(params)
      weatherCache.setValue({ params, data, fetchedAt: Date.now() })
      return data
    }

    setError(null)
    getWeather()
      .then((data) => !cancelled && setWeather(data))
      .catch((err) => {
        console.error(err)
        if (!cancelled) setError(`Weather unavailable: ${err.message}`)
      })
    return () => {
      cancelled = true
    }
  }, [hasCoords, latitude, longitude, apiKey, unit])

  const cardClass = `flex flex-col justify-center p-3 transition-all duration-500 ease-in-out transform rounded-lg shadow-md ${className}`
  const message = !apiKey ? 'Add an OpenWeatherMap API key to see the weather.' : error

  if (message) {
    return (
      <div className={`${cardClass} max-w-xs text-sm font-normal`} style={style} role="alert">
        <p>{message}</p>
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          className="self-start mt-1 font-semibold underline"
        >
          Open settings
        </button>
      </div>
    )
  }

  if (!weather) return null

  return (
    <div className={cardClass} style={style}>
      <p>{weather.name}</p>
      <p>
        {weather.main.temp}&deg;{unit}
      </p>
      <p className="flex flex-col items-center">
        <img src={`/img/weathers/${weather.weather[0].icon}.png`} />
        {weather.weather[0].description}
      </p>
    </div>
  )
}

export default Weather
