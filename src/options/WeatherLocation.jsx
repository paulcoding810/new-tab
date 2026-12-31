import { useState } from 'react'
import Input from '../components/Input'
import { detectLocation, formatLocation, searchCities } from '../helper/weather'

const WeatherLocation = ({ coords, apiKey, onChange }) => {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)

  const run = async (task) => {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const useCurrentLocation = () =>
    run(async () => {
      onChange('coords', await detectLocation())
      setResults(null)
    })

  const search = (event) => {
    event.preventDefault()
    run(async () => {
      const cities = await searchCities(query.trim(), apiKey)
      setResults(cities)
    })
  }

  const pick = (city) => {
    onChange('coords', city)
    setResults(null)
    setQuery('')
  }

  return (
    <div>
      <label className="block mb-1 text-sm text-gray-600 dark:text-gray-300">Location</label>
      <p className="mb-2 text-sm text-gray-800 dark:text-gray-100">
        {coords ? formatLocation(coords) : 'Not set — detected automatically on the next new tab'}
      </p>
      <form onSubmit={search} className="flex gap-2">
        <Input
          value={query}
          setValue={setQuery}
          placeholder={apiKey ? 'Search for a city' : 'Add an API key to search cities'}
          disabled={!apiKey}
          onPaste={(e) => e.stopPropagation()}
        />
        <button
          type="submit"
          disabled={!apiKey || !query.trim() || busy}
          className="px-4 py-2 text-sm font-semibold text-blue-600 dark:text-blue-300 border dark:border-gray-700 border-blue-500 rounded hover:bg-blue-50 dark:hover:bg-blue-950 disabled:text-gray-400 disabled:border-gray-300 disabled:hover:bg-transparent"
        >
          Search
        </button>
      </form>
      <button
        type="button"
        onClick={useCurrentLocation}
        disabled={busy}
        className="mt-2 text-sm font-medium text-blue-600 dark:text-blue-300 hover:underline disabled:text-gray-400"
      >
        Use my current location
      </button>
      {error && <p className="mt-2 text-sm text-red-600 dark:text-red-300">{error}</p>}
      {results &&
        (results.length ? (
          <ul className="mt-2 border dark:border-gray-700 divide-y rounded">
            {results.map((city) => (
              <li key={`${city.latitude},${city.longitude}`}>
                <button
                  type="button"
                  onClick={() => pick(city)}
                  className="w-full px-3 py-2 text-sm text-left hover:bg-blue-50 dark:hover:bg-blue-950"
                >
                  {city.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">No cities found</p>
        ))}
    </div>
  )
}

export default WeatherLocation
