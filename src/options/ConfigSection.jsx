import { useEffect, useState } from 'react'
import Input from '../components/Input'
import ApiKeyStatus from './ApiKeyStatus'
import Background from '../newtab/Background'
import { ROTATION_OPTIONS } from '../newtab/rotation'
import { SEARCH_ENGINES } from '../newtab/search'
import WeatherLocation from './WeatherLocation'

const Toggle = ({ label, checked, onChange }) => (
  <label className="flex items-center justify-between py-2 cursor-pointer group">
    <span className="text-gray-700 dark:text-gray-200 group-hover:text-gray-900 dark:group-hover:text-white">
      {label}
    </span>
    <div className="relative">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="sr-only peer"
      />
      <div className="h-6 transition-colors bg-gray-300 dark:bg-gray-600 rounded-full w-11 peer-checked:bg-blue-500 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-400 peer-focus-visible:ring-offset-2 dark:peer-focus-visible:ring-offset-gray-800" />
      <div className="absolute left-0.5 top-0.5 w-5 h-5 bg-white rounded-full transition-transform peer-checked:translate-x-5" />
    </div>
  </label>
)

const Choices = ({ label, options, value, onSelect }) => (
  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
    {options.map((option) => {
      const selected = value === option.value
      return (
        <button
          key={option.value}
          role="radio"
          aria-checked={selected}
          onClick={() => onSelect(option.value)}
          className={`px-4 py-2 rounded border transition-colors ${
            selected
              ? 'bg-blue-500 text-white border-blue-500'
              : 'bg-white dark:bg-gray-800 text-gray-600 dark:text-gray-300 border-gray-300 dark:border-gray-600 hover:border-blue-400'
          }`}
        >
          {option.label}
        </button>
      )
    })}
  </div>
)

const CLOCK_FORMATS = [
  { value: '24', label: '24-hour' },
  { value: '12', label: '12-hour' },
]

const FITS = [
  { value: 'cover', label: 'Fill the screen' },
  { value: 'contain', label: 'Show the whole image' },
]

const UNITS = [
  { value: 'C', label: '°C' },
  { value: 'F', label: '°F' },
]

const useDebouncedSetting = (config, key, onChange, delay) => {
  const value = config[key]
  const [draft, setDraft] = useState(null)

  useEffect(() => {
    if (!draft) return
    if (draft.value === value) return setDraft(null)
    const timeout = setTimeout(() => onChange(key, draft.value), delay)
    return () => clearTimeout(timeout)
  }, [draft, value, key, onChange, delay])

  return [draft ? draft.value : value, (next) => setDraft({ value: next })]
}

const ConfigSection = ({ config, onChange, preview }) => {
  const { showsTime, showsWeather, showsWallpaper, weatherUnit } = config
  const [weatherApiKey, setWeatherApiKey] = useDebouncedSetting(
    config,
    'weatherApiKey',
    onChange,
    500,
  )
  const [blur, setBlur] = useDebouncedSetting(config, 'blur', onChange, 150)
  const [showApiKey, setShowApiKey] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-bold">Display Settings</h2>

      <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
        <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
          Components
        </h3>
        <div className="divide-y divide-gray-100 dark:divide-gray-700">
          <Toggle
            label="Wallpaper"
            checked={showsWallpaper}
            onChange={(checked) => onChange('showsWallpaper', checked)}
          />
          <Toggle
            label="Clock"
            checked={showsTime}
            onChange={(checked) => onChange('showsTime', checked)}
          />
          <Toggle
            label="Search box"
            checked={config.showsSearch !== false}
            onChange={(checked) => onChange('showsSearch', checked)}
          />
          <Toggle
            label="Most visited sites"
            checked={Boolean(config.showsShortcuts)}
            onChange={(checked) => {
              if (!checked) return onChange('showsShortcuts', false)
              chrome.permissions.request({ permissions: ['topSites'] }, (granted) => {
                if (granted) onChange('showsShortcuts', true)
              })
            }}
          />
          <Toggle
            label="Weather"
            checked={showsWeather}
            onChange={(checked) => onChange('showsWeather', checked)}
          />
        </div>
      </div>

      {config.showsSearch !== false && (
        <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
          <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
            Search Engine
          </h3>
          <Choices
            label="Search engine"
            options={SEARCH_ENGINES}
            value={config.searchEngine ?? 'google'}
            onSelect={(value) => onChange('searchEngine', value)}
          />
        </div>
      )}

      {config.showsShortcuts && config.hiddenShortcuts?.length > 0 && (
        <div className="flex items-center justify-between p-4 text-sm bg-white border rounded-lg shadow-sm dark:border-gray-700 dark:bg-gray-800">
          <span className="text-gray-600 dark:text-gray-300">
            {config.hiddenShortcuts.length} most visited{' '}
            {config.hiddenShortcuts.length === 1 ? 'site is' : 'sites are'} hidden
          </span>
          <button
            onClick={() => onChange('hiddenShortcuts', [])}
            className="font-semibold text-blue-600 hover:underline dark:text-blue-300"
          >
            Show them again
          </button>
        </div>
      )}

      {showsTime && (
        <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
          <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
            Clock
          </h3>
          <Choices
            label="Clock format"
            options={CLOCK_FORMATS}
            value={config.clockFormat ?? '24'}
            onSelect={(value) => onChange('clockFormat', value)}
          />
          <Toggle
            label="Show date"
            checked={Boolean(config.showsDate)}
            onChange={(checked) => onChange('showsDate', checked)}
          />
        </div>
      )}

      {showsWallpaper && (
        <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
          <h3 className="mb-1 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
            Change Wallpaper
          </h3>
          <p className="mb-3 text-sm text-gray-500 dark:text-gray-400">
            Show a random wallpaper from your library instead of always the applied one.
          </p>
          <Choices
            label="Change wallpaper"
            options={ROTATION_OPTIONS}
            value={config.rotation ?? 'off'}
            onSelect={(value) => onChange('rotation', value)}
          />
          <h3 className="mt-5 mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
            Fit
          </h3>
          <Choices
            label="Wallpaper fit"
            options={FITS}
            value={config.wallpaperFit ?? 'cover'}
            onSelect={(value) => onChange('wallpaperFit', value)}
          />
        </div>
      )}

      {showsWeather && (
        <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
          <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
            Weather
          </h3>
          <div className="space-y-4">
            <div>
              <label className="block mb-1 text-sm text-gray-600 dark:text-gray-300">
                OpenWeatherMap API Key
              </label>
              <div className="relative">
                <Input
                  value={weatherApiKey}
                  setValue={setWeatherApiKey}
                  placeholder="Enter your OpenWeatherMap API key"
                  type={showApiKey ? 'text' : 'password'}
                  onPaste={(e) => e.stopPropagation()}
                />
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="absolute text-sm text-gray-400 dark:text-gray-500 -translate-y-1/2 right-2 top-1/2 hover:text-gray-600 dark:hover:text-gray-300"
                >
                  {showApiKey ? 'Hide' : 'Show'}
                </button>
              </div>
              <ApiKeyStatus apiKey={config.weatherApiKey} />
            </div>
            <WeatherLocation coords={config.coords} apiKey={weatherApiKey} onChange={onChange} />
            <div>
              <label className="block mb-1 text-sm text-gray-600 dark:text-gray-300">
                Temperature Unit
              </label>
              <Choices
                label="Temperature unit"
                options={UNITS}
                value={weatherUnit}
                onSelect={(value) => onChange('weatherUnit', value)}
              />
            </div>
          </div>
        </div>
      )}

      <div className="p-4 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-sm">
        <h3 className="mb-3 text-sm font-semibold tracking-wide text-gray-500 dark:text-gray-400 uppercase">
          Effects
        </h3>
        <Toggle
          label="Show boxes behind the clock and weather"
          checked={config.cardBoxes !== false}
          onChange={(checked) => onChange('cardBoxes', checked)}
        />
        {config.cardBoxes !== false && (
          <Toggle
            label="Match clock and weather color to wallpaper"
            checked={config.tintCards !== false}
            onChange={(checked) => onChange('tintCards', checked)}
          />
        )}
        <div className="pt-2 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-gray-700 dark:text-gray-200">Background Blur</label>
            <span className="text-sm font-medium text-gray-500 dark:text-gray-400">{blur}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            value={blur}
            onChange={(e) => {
              setBlur(parseInt(e.target.value))
            }}
            className="w-full h-2 bg-gray-200 dark:bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
          {preview && (
            <div className="mt-4 overflow-hidden border dark:border-gray-700 rounded-lg">
              <div
                className="relative h-32 overflow-hidden"
                style={{ filter: `blur(${blur / 10}px)` }}
                data-testid="blur-preview"
              >
                <Background blob={preview} width="100%" height="100%" autoPlay={false} />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ConfigSection
