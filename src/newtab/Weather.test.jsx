import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { settingsStorage } from '../helper'
import Storage from '../helper/Storage'
import Weather from './Weather'

const weatherCache = new Storage('weather')
const coords = { latitude: 10, longitude: 20 }
const response = (name, temp = 21) => ({
  name,
  main: { temp },
  weather: [{ icon: '01d', description: 'clear sky' }],
})

const mockFetch = (body, ok = true) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok, json: async () => body })),
  )

describe('Weather', () => {
  beforeEach(async () => {
    await settingsStorage.setValue({ coords })
  })

  it('fetches with the API key, coords and unit, then caches the response', async () => {
    mockFetch(response('Hanoi'))
    render(<Weather apiKey="key" unit="F" />)

    await screen.findByText('Hanoi')
    expect(screen.getByText('21°F')).toBeTruthy()

    const url = new URL(fetch.mock.calls[0][0])
    expect(Object.fromEntries(url.searchParams)).toEqual({
      lat: '10',
      lon: '20',
      appid: 'key',
      units: 'imperial',
    })
    await waitFor(async () => expect((await weatherCache.get())?.data.name).toBe('Hanoi'))
  })

  it('uses a fresh cache instead of fetching', async () => {
    mockFetch(response('Network'))
    const params = new URLSearchParams({ ...{ lat: 10, lon: 20 }, appid: 'key', units: 'metric' })
    await weatherCache.setValue({
      params: params.toString(),
      data: response('Cached'),
      fetchedAt: Date.now(),
    })

    render(<Weather apiKey="key" unit="C" />)

    await screen.findByText('Cached')
    expect(fetch).not.toHaveBeenCalled()
  })

  it('refetches when the cache is older than 15 minutes', async () => {
    mockFetch(response('Fresh'))
    const params = new URLSearchParams({ lat: 10, lon: 20, appid: 'key', units: 'metric' })
    await weatherCache.setValue({
      params: params.toString(),
      data: response('Stale'),
      fetchedAt: Date.now() - 16 * 60 * 1000,
    })

    render(<Weather apiKey="key" unit="C" />)

    await screen.findByText('Fresh')
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('refetches when the unit differs from the cached request', async () => {
    mockFetch(response('Imperial'))
    const params = new URLSearchParams({ lat: 10, lon: 20, appid: 'key', units: 'metric' })
    await weatherCache.setValue({
      params: params.toString(),
      data: response('Metric'),
      fetchedAt: Date.now(),
    })

    render(<Weather apiKey="key" unit="F" />)

    await screen.findByText('Imperial')
  })

  it('does not fetch without an API key', async () => {
    mockFetch(response('Nope'))
    vi.spyOn(console, 'warn').mockImplementation(() => {})

    const { container } = render(<Weather apiKey={null} unit="C" />)
    await new Promise((r) => setTimeout(r, 0))

    expect(fetch).not.toHaveBeenCalled()
    expect(container.innerHTML).toBe('')
  })

  it('does not cache failed responses', async () => {
    mockFetch({ message: 'Invalid API key' }, false)
    vi.spyOn(console, 'error').mockImplementation(() => {})

    render(<Weather apiKey="bad" unit="C" />)

    await waitFor(() => expect(console.error).toHaveBeenCalled())
    expect(console.error.mock.calls[0][0].message).toBe('Invalid API key')
    expect(await weatherCache.get()).toBeUndefined()
  })

  it('applies the card class and style', async () => {
    mockFetch(response('Styled'))
    render(<Weather apiKey="key" unit="C" className="text-white" style={{ color: 'red' }} />)

    const card = (await screen.findByText('Styled')).parentElement
    expect(card.className).toContain('text-white')
    expect(card.style.color).toBe('red')
  })
})
