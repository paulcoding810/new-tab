import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Storage from '../helper/Storage'
import Weather from './Weather'

const weatherCache = new Storage('weather')
const hanoi = { latitude: 21.03, longitude: 105.85 }
const paris = { latitude: 48.85, longitude: 2.35 }
const response = (name, temp = 21) => ({
  name,
  main: { temp },
  weather: [{ icon: '01d', description: 'clear sky' }],
})
const paramsFor = (coords, unit = 'metric', appid = 'key') =>
  new URLSearchParams({
    lat: coords.latitude,
    lon: coords.longitude,
    appid,
    units: unit,
  }).toString()

const mockFetch = (body, ok = true) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok, json: async () => body })),
  )

const mockGeolocation = (impl) =>
  Object.defineProperty(navigator, 'geolocation', {
    configurable: true,
    value: { getCurrentPosition: vi.fn(impl) },
  })

describe('Weather', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    mockGeolocation(() => {})
  })

  it('fetches with the API key, coords and unit, then caches the response', async () => {
    mockFetch(response('Hanoi'))
    render(<Weather apiKey="key" unit="F" coords={hanoi} />)

    await screen.findByText('Hanoi')
    expect(screen.getByText('21°F')).toBeTruthy()

    const url = new URL(fetch.mock.calls[0][0])
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: '21.03',
      lon: '105.85',
      appid: 'key',
      units: 'imperial',
    })
    await waitFor(async () => expect((await weatherCache.get())?.data.name).toBe('Hanoi'))
  })

  it('uses a fresh cache instead of fetching', async () => {
    mockFetch(response('Network'))
    await weatherCache.setValue({
      params: paramsFor(hanoi),
      data: response('Cached'),
      fetchedAt: Date.now(),
    })

    render(<Weather apiKey="key" unit="C" coords={hanoi} />)

    await screen.findByText('Cached')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refetches when the cache is older than 15 minutes', async () => {
    mockFetch(response('Fresh'))
    await weatherCache.setValue({
      params: paramsFor(hanoi),
      data: response('Stale'),
      fetchedAt: Date.now() - 16 * 60 * 1000,
    })

    render(<Weather apiKey="key" unit="C" coords={hanoi} />)

    await screen.findByText('Fresh')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('refetches when the unit differs from the cached request', async () => {
    mockFetch(response('Imperial'))
    await weatherCache.setValue({
      params: paramsFor(hanoi),
      data: response('Metric'),
      fetchedAt: Date.now(),
    })

    render(<Weather apiKey="key" unit="F" coords={hanoi} />)

    await screen.findByText('Imperial')
  })

  it('refetches for the new place when the location changes', async () => {
    mockFetch(response('Hanoi'))
    const { rerender } = render(<Weather apiKey="key" unit="C" coords={hanoi} />)
    await screen.findByText('Hanoi')

    mockFetch(response('Paris'))
    rerender(<Weather apiKey="key" unit="C" coords={{ ...paris, name: 'Paris, FR' }} />)

    await screen.findByText('Paris')
    expect(new URL(fetch.mock.calls[0][0]).searchParams.get('lat')).toBe('48.85')
  })

  it('does not refetch when settings re-render with equal coords', async () => {
    mockFetch(response('Hanoi'))
    const { rerender } = render(<Weather apiKey="key" unit="C" coords={hanoi} />)
    await screen.findByText('Hanoi')

    rerender(<Weather apiKey="key" unit="C" coords={{ ...hanoi }} />)
    await new Promise((r) => setTimeout(r, 0))

    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('asks for an API key with a link to settings when none is set', async () => {
    mockFetch(response('Nope'))
    const openOptionsPage = vi.spyOn(chrome.runtime, 'openOptionsPage')

    render(<Weather apiKey={null} unit="C" coords={hanoi} />)

    expect(screen.getByRole('alert').textContent).toContain('Add an OpenWeatherMap API key')
    fireEvent.click(screen.getByText('Open settings'))
    expect(openOptionsPage).toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('keeps API errors on the card and does not cache them', async () => {
    mockFetch({ message: 'Invalid API key' }, false)

    render(<Weather apiKey="bad" unit="C" coords={hanoi} />)

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Weather unavailable: Invalid API key',
    )
    expect(await weatherCache.get()).toBeUndefined()
  })

  it('asks for a location in settings instead of prompting on the new tab', async () => {
    mockFetch(response('Hanoi'))
    const openOptionsPage = vi.spyOn(chrome.runtime, 'openOptionsPage')

    render(<Weather apiKey="key" unit="C" coords={null} />)

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Set your location to see the weather.',
    )
    expect(navigator.geolocation.getCurrentPosition).not.toHaveBeenCalled()
    expect(fetch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Open settings'))
    expect(openOptionsPage).toHaveBeenCalled()
  })

  it('sends nothing until Firefox has location consent', async () => {
    mockFetch(response('Hanoi'))
    chrome.runtime.getManifest = () => ({
      browser_specific_settings: {
        gecko: { data_collection_permissions: { required: ['none'], optional: ['locationInfo'] } },
      },
    })
    chrome.permissions.getAll = async () => ({ permissions: [], data_collection: [] })

    render(<Weather apiKey="key" unit="C" coords={hanoi} />)

    expect((await screen.findByRole('alert')).textContent).toContain(
      'Allow sharing your location with OpenWeatherMap to see the weather.',
    )
    expect(fetch).not.toHaveBeenCalled()
  })

  it('applies the card class and style', async () => {
    mockFetch(response('Styled'))
    render(
      <Weather
        apiKey="key"
        unit="C"
        coords={hanoi}
        className="text-white"
        style={{ color: 'red' }}
      />,
    )

    const card = (await screen.findByText('Styled')).parentElement
    expect(card.className).toContain('text-white')
    expect(card.style.color).toBe('red')
  })

  it('rounds the temperature and capitalizes the description', async () => {
    mockFetch(response('Hanoi', 28.47))

    render(<Weather apiKey="key" unit="C" coords={hanoi} />)

    expect(await screen.findByText('28°C')).toBeTruthy()
    expect(screen.getByText('clear sky').className).toContain('capitalize')
  })

  it('refreshes stale weather when the tab becomes visible again', async () => {
    mockFetch(response('Morning'))
    await weatherCache.setValue({
      params: paramsFor(hanoi),
      data: response('Morning'),
      fetchedAt: Date.now(),
    })
    render(<Weather apiKey="key" unit="C" coords={hanoi} />)
    await screen.findByText('Morning')

    fireEvent(document, new Event('visibilitychange'))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(fetch).not.toHaveBeenCalled()

    await weatherCache.setValue({
      params: paramsFor(hanoi),
      data: response('Morning'),
      fetchedAt: Date.now() - 16 * 60 * 1000,
    })
    mockFetch(response('Afternoon'))
    fireEvent(document, new Event('visibilitychange'))

    await screen.findByText('Afternoon')
  })

  it('shows feels-like, high and low when the response has them', async () => {
    mockFetch({
      ...response('Hanoi', 28.4),
      main: { temp: 28.4, feels_like: 31.6, temp_max: 29.5, temp_min: 25.2 },
    })

    render(<Weather apiKey="key" unit="C" coords={hanoi} />)

    expect(await screen.findByText(/Feels 32°/)).toBeTruthy()
    expect(screen.getByText(/Feels/).textContent).toBe('Feels 32° · H 30° L 25°')
  })
})
