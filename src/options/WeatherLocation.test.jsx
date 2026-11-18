import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import WeatherLocation from './WeatherLocation'

const mockFetch = (body, ok = true) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok, json: async () => body })),
  )

describe('WeatherLocation', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        getCurrentPosition: vi.fn((resolve) =>
          resolve({ coords: { latitude: 1.5, longitude: 2.5 } }),
        ),
      },
    })
  })

  it('shows the saved city name', () => {
    render(<WeatherLocation coords={{ latitude: 1, longitude: 2, name: 'Paris, FR' }} apiKey="k" />)
    expect(screen.getByText('Paris, FR')).toBeTruthy()
  })

  it('shows detected coordinates when there is no name', () => {
    render(<WeatherLocation coords={{ latitude: 21.0285, longitude: 105.8542 }} apiKey="k" />)
    expect(screen.getByText('Current location (21.03, 105.85)')).toBeTruthy()
  })

  it('explains when no location is set yet', () => {
    render(<WeatherLocation coords={null} apiKey="k" />)
    expect(screen.getByText(/Not set/)).toBeTruthy()
  })

  it('re-detects the current location on demand', async () => {
    const onChange = vi.fn()
    render(
      <WeatherLocation
        coords={{ latitude: 9, longitude: 9, name: 'Old' }}
        apiKey="k"
        onChange={onChange}
      />,
    )

    fireEvent.click(screen.getByText('Use my current location'))

    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith('coords', { latitude: 1.5, longitude: 2.5 }),
    )
  })

  it('searches cities and saves the one picked', async () => {
    mockFetch([
      { name: 'Paris', country: 'FR', lat: 48.85, lon: 2.35 },
      { name: 'Paris', state: 'Texas', country: 'US', lat: 33.66, lon: -95.55 },
    ])
    const onChange = vi.fn()
    render(<WeatherLocation coords={null} apiKey="key" onChange={onChange} />)

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), {
      target: { value: 'Paris' },
    })
    fireEvent.click(screen.getByText('Search'))
    fireEvent.click(await screen.findByText('Paris, Texas, US'))

    const url = new URL(fetch.mock.calls[0][0])
    expect(url.pathname).toBe('/geo/1.0/direct')
    expect(url.searchParams.get('q')).toBe('Paris')
    expect(url.searchParams.get('appid')).toBe('key')
    expect(onChange).toHaveBeenCalledWith('coords', {
      name: 'Paris, Texas, US',
      latitude: 33.66,
      longitude: -95.55,
    })
  })

  it('says when no city matches', async () => {
    mockFetch([])
    render(<WeatherLocation coords={null} apiKey="key" onChange={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), { target: { value: 'Zzz' } })
    fireEvent.click(screen.getByText('Search'))

    await screen.findByText('No cities found')
  })

  it('shows search errors inline', async () => {
    mockFetch({ message: 'Invalid API key' }, false)
    render(<WeatherLocation coords={null} apiKey="bad" onChange={vi.fn()} />)

    fireEvent.change(screen.getByPlaceholderText('Search for a city'), {
      target: { value: 'Paris' },
    })
    fireEvent.click(screen.getByText('Search'))

    await screen.findByText('Invalid API key')
  })

  it('disables city search without an API key', () => {
    render(<WeatherLocation coords={null} apiKey="" />)
    expect(screen.getByPlaceholderText('Add an API key to search cities').disabled).toBe(true)
  })
})
