import { useEffect, useState } from 'react'
import { showToast } from '../components/Toast'
import { settingsStorage } from '../helper'
import Storage from '../helper/Storage'

const CACHE_TTL = 15 * 60 * 1000
const weatherCache = new Storage('weather')

function Weather({ apiKey, unit, className = '', style }) {
  const [weather, setWeather] = useState(null)
  const [coords, setCoords] = useState(null)

  useEffect(() => {
    async function getCoords() {
      const savedCoords = await settingsStorage.get('coords')
      setCoords(savedCoords)

      if (!savedCoords) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            const newCoords = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
            }
            settingsStorage.set('coords', newCoords)
            setCoords(newCoords)
          },
          (error) => {
            showToast(error.message)
            console.error(error)
          },
        )
      }
    }
    getCoords()
  }, [])

  useEffect(() => {
    if (!apiKey) return console.warn('Please provide weather API key in settings')
    if (!coords) return

    let cancelled = false
    const params = new URLSearchParams({
      lat: coords.latitude,
      lon: coords.longitude,
      appid: apiKey,
      units: unit === 'C' ? 'metric' : 'imperial',
    }).toString()

    async function getWeather() {
      const cached = await weatherCache.get()
      if (cached?.params === params && Date.now() - cached.fetchedAt < CACHE_TTL) {
        return cached.data
      }
      const res = await fetch(`https://api.openweathermap.org/data/2.5/weather?${params}`)
      const json = await res.json()
      if (!res.ok) {
        throw new Error(json.message ?? 'Unknown error occurred while fetching weather data.')
      }
      weatherCache.setValue({ params, data: json, fetchedAt: Date.now() })
      return json
    }

    getWeather()
      .then((data) => !cancelled && setWeather(data))
      .catch((error) => {
        console.error(error)
        showToast(error.message)
      })
    return () => {
      cancelled = true
    }
  }, [coords, apiKey, unit])

  if (!weather) {
    return null
  }

  return (
    <div
      className={`flex flex-col justify-center p-3 transition-all duration-500 ease-in-out transform rounded-lg shadow-md ${className}`}
      style={style}
    >
      <p>{weather.name}</p>
      <p>
        {weather.main.temp}&deg;{unit}
      </p>
      {/* <p>Humidity: {weather.main.humidity}%</p>
      <p>Pressure: {weather.main.pressure}hPa</p> */}
      <p className="flex flex-col items-center">
        <img src={`/img/weathers/${weather.weather[0].icon}.png`} />
        {weather.weather[0].description}
      </p>
    </div>
  )
}

export default Weather
