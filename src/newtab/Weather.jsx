import { useEffect, useState } from 'react'
import { hasLocationConsent } from '../helper/locationConsent'
import Storage from '../helper/Storage'
import { fetchWeather } from '../helper/weather'

const CACHE_TTL = 15 * 60 * 1000
const weatherCache = new Storage('weather')

function Weather({ apiKey, unit, coords, className = '', style }) {
  const [weather, setWeather] = useState(null)
  const [error, setError] = useState(null)
  const [visits, setVisits] = useState(0)
  const [consent, setConsent] = useState(null)
  const latitude = coords?.latitude
  const longitude = coords?.longitude
  const hasCoords = latitude != null && longitude != null

  useEffect(() => {
    const onVisibilityChange = () =>
      document.visibilityState === 'visible' && setVisits((count) => count + 1)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [])

  useEffect(() => {
    let cancelled = false
    hasLocationConsent()
      .then((granted) => !cancelled && setConsent(granted))
      .catch(() => !cancelled && setConsent(false))
    return () => {
      cancelled = true
    }
  }, [visits])

  useEffect(() => {
    if (!apiKey || !hasCoords || !consent) return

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
  }, [hasCoords, latitude, longitude, apiKey, unit, visits, consent])

  const cardClass = `flex flex-col justify-center p-3 transition-all duration-500 ease-in-out transform rounded-lg ${className}`
  const message = !apiKey
    ? 'Add an OpenWeatherMap API key to see the weather.'
    : !hasCoords
      ? 'Set your location to see the weather.'
      : consent === false
        ? 'Allow sharing your location with OpenWeatherMap to see the weather.'
        : error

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

  const [condition] = weather.weather
  return (
    <div className={`${cardClass} items-center text-center`} style={style}>
      <p>{weather.name}</p>
      <p className="text-2xl">
        {Math.round(weather.main.temp)}&deg;{unit}
      </p>
      {weather.main.feels_like != null && (
        <p className="text-xs font-medium opacity-90">
          Feels {Math.round(weather.main.feels_like)}&deg; &middot; H{' '}
          {Math.round(weather.main.temp_max)}&deg; L {Math.round(weather.main.temp_min)}&deg;
        </p>
      )}
      <img src={`/img/weathers/${condition.icon}.png`} alt="" className="w-12 h-12" />
      <p className="font-medium capitalize">{condition.description}</p>
    </div>
  )
}

export default Weather
