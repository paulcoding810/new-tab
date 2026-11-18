const API = 'https://api.openweathermap.org'

export function detectLocation() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('Geolocation is not supported'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ latitude: coords.latitude, longitude: coords.longitude }),
      reject,
    )
  })
}

export async function searchCities(query, apiKey) {
  const params = new URLSearchParams({ q: query, limit: 5, appid: apiKey })
  const res = await fetch(`${API}/geo/1.0/direct?${params}`)
  const json = await res.json()
  if (!res.ok) throw new Error(json.message ?? 'City search failed')
  return json.map(({ name, state, country, lat, lon }) => ({
    name: [name, state, country].filter(Boolean).join(', '),
    latitude: lat,
    longitude: lon,
  }))
}

export async function fetchWeather(params) {
  const res = await fetch(`${API}/data/2.5/weather?${params}`)
  const json = await res.json()
  if (!res.ok)
    throw new Error(json.message ?? 'Unknown error occurred while fetching weather data.')
  return json
}

export const formatLocation = (coords) =>
  coords.name ?? `Current location (${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)})`
