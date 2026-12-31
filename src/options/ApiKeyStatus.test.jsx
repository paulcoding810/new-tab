import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ApiKeyStatus from './ApiKeyStatus'

const mockFetch = (impl) => vi.stubGlobal('fetch', vi.fn(impl))

describe('ApiKeyStatus', () => {
  it('says nothing without a key', () => {
    mockFetch(async () => ({ ok: true, status: 200 }))
    const { container } = render(<ApiKeyStatus apiKey="" />)
    expect(container.firstChild).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
  })

  it('confirms a working key', async () => {
    mockFetch(async () => ({ ok: true, status: 200 }))
    render(<ApiKeyStatus apiKey="good" />)

    expect(screen.getByText('Checking key…')).toBeTruthy()
    expect(await screen.findByText('✓ Key works')).toBeTruthy()
    expect(fetch.mock.calls[0][0]).toContain('appid=good')
  })

  it('explains a rejected key', async () => {
    mockFetch(async () => ({ ok: false, status: 401 }))
    render(<ApiKeyStatus apiKey="bad" />)

    expect(await screen.findByText(/OpenWeatherMap rejected this key/)).toBeTruthy()
  })

  it('does not blame the key when the service is unreachable', async () => {
    mockFetch(async () => {
      throw new TypeError('Failed to fetch')
    })
    render(<ApiKeyStatus apiKey="maybe" />)

    expect(await screen.findByText("Couldn't reach OpenWeatherMap to check this key.")).toBeTruthy()
  })

  it('checks again when the key changes', async () => {
    mockFetch(async (url) => ({
      ok: !url.includes('bad'),
      status: url.includes('bad') ? 401 : 200,
    }))
    const { rerender } = render(<ApiKeyStatus apiKey="good" />)
    await screen.findByText('✓ Key works')

    rerender(<ApiKeyStatus apiKey="bad" />)

    expect(await screen.findByText(/rejected/)).toBeTruthy()
  })
})
