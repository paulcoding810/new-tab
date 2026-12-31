import { useEffect, useState } from 'react'
import Input from '../components/Input'
import { hasLocationConsent, requestLocationConsent } from '../helper/locationConsent'
import { SEARCH_ENGINES } from '../newtab/search'
import ApiKeyStatus from './ApiKeyStatus'
import { buttonClass, Card, Choices, SettingRow, ToggleRow, useDebouncedSetting } from './ui'
import WeatherLocation from './WeatherLocation'

const CLOCK_FORMATS = [
  { value: '24', label: '24-hour' },
  { value: '12', label: '12-hour' },
]

const UNITS = [
  { value: 'C', label: '°C' },
  { value: 'F', label: '°F' },
]

const WidgetCard = ({ title, hint, checked, onToggle, children }) => (
  <Card>
    <ToggleRow label={title} hint={hint} checked={checked} onChange={onToggle} />
    {checked && children && (
      <div className="border-t border-gray-100 divide-y divide-gray-100 dark:border-gray-700 dark:divide-gray-700">
        {children}
      </div>
    )}
  </Card>
)

const ApiKeyField = ({ config, onChange }) => {
  const [apiKey, setApiKey] = useDebouncedSetting(config, 'weatherApiKey', onChange, 500)
  const [visible, setVisible] = useState(false)

  return (
    <div className="px-5 py-4">
      <label className="block text-sm font-medium text-gray-900 dark:text-gray-100">
        OpenWeatherMap API key
      </label>
      <p className="mt-0.5 mb-2 text-sm text-gray-500 dark:text-gray-400">
        Free from{' '}
        <a
          href="https://home.openweathermap.org/api_keys"
          target="_blank"
          rel="noreferrer"
          className="text-blue-600 hover:underline dark:text-blue-300"
        >
          openweathermap.org
        </a>
        .
      </p>
      <div className="relative">
        <Input
          value={apiKey ?? ''}
          setValue={setApiKey}
          placeholder="Paste your API key"
          type={visible ? 'text' : 'password'}
          onPaste={(e) => e.stopPropagation()}
        />
        <button
          type="button"
          onClick={() => setVisible(!visible)}
          className="absolute text-sm text-gray-500 -translate-y-1/2 right-3 top-1/2 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
      <ApiKeyStatus apiKey={config.weatherApiKey} />
    </div>
  )
}

const TOP_SITES = { permissions: ['topSites'] }

// A restored backup can turn a widget on in a browser that never granted what it needs
const useGranted = (check) => {
  const [granted, setGranted] = useState(null)
  useEffect(() => {
    let cancelled = false
    check().then((result) => !cancelled && setGranted(result))
    return () => {
      cancelled = true
    }
  }, [check])
  return [granted, setGranted]
}

const hasTopSites = () => chrome.permissions.contains(TOP_SITES)

const WidgetSettings = ({ config, onChange }) => {
  const hidden = config.hiddenShortcuts ?? []
  const [topSitesGranted, setTopSitesGranted] = useGranted(hasTopSites)
  const [locationConsent, setLocationConsent] = useGranted(hasLocationConsent)

  return (
    <>
      <WidgetCard
        title="Clock"
        hint="The time in the bottom-right corner."
        checked={config.showsTime}
        onToggle={(checked) => onChange('showsTime', checked)}
      >
        <SettingRow label="Format">
          <Choices
            label="Clock format"
            options={CLOCK_FORMATS}
            value={config.clockFormat ?? '24'}
            onSelect={(value) => onChange('clockFormat', value)}
          />
        </SettingRow>
        <ToggleRow
          label="Show date"
          checked={Boolean(config.showsDate)}
          onChange={(checked) => onChange('showsDate', checked)}
        />
      </WidgetCard>

      <WidgetCard
        title="Search box"
        hint="Press / on the new tab to start typing."
        checked={config.showsSearch !== false}
        onToggle={(checked) => onChange('showsSearch', checked)}
      >
        <SettingRow label="Search with">
          <Choices
            label="Search engine"
            options={SEARCH_ENGINES}
            value={config.searchEngine ?? 'google'}
            onSelect={(value) => onChange('searchEngine', value)}
          />
        </SettingRow>
      </WidgetCard>

      <WidgetCard
        title="Most visited sites"
        hint="Shortcuts to the sites you visit most. Asks for permission the first time."
        checked={Boolean(config.showsShortcuts) && topSitesGranted !== false}
        onToggle={(checked) => {
          if (!checked) return onChange('showsShortcuts', false)
          chrome.permissions.request(TOP_SITES, (granted) => {
            if (!granted) return
            setTopSitesGranted(true)
            onChange('showsShortcuts', true)
          })
        }}
      >
        {hidden.length > 0 && (
          <SettingRow
            label={`${hidden.length} most visited ${hidden.length === 1 ? 'site is' : 'sites are'} hidden`}
          >
            <button className={buttonClass.link} onClick={() => onChange('hiddenShortcuts', [])}>
              Show them again
            </button>
          </SettingRow>
        )}
      </WidgetCard>

      <WidgetCard
        title="Weather"
        hint="Current weather in the top-right corner. Your location is sent to OpenWeatherMap."
        checked={Boolean(config.showsWeather) && locationConsent !== false}
        onToggle={(checked) => {
          if (!checked) return onChange('showsWeather', false)
          requestLocationConsent().then((granted) => {
            if (!granted) return
            setLocationConsent(true)
            onChange('showsWeather', true)
          })
        }}
      >
        <ApiKeyField config={config} onChange={onChange} />
        <div className="px-5 py-4">
          <WeatherLocation
            coords={config.coords}
            apiKey={config.weatherApiKey}
            onChange={onChange}
          />
        </div>
        <SettingRow label="Temperature unit">
          <Choices
            label="Temperature unit"
            options={UNITS}
            value={config.weatherUnit ?? 'C'}
            onSelect={(value) => onChange('weatherUnit', value)}
          />
        </SettingRow>
      </WidgetCard>
    </>
  )
}

export default WidgetSettings
