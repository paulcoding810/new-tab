import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import LookSettings from './LookSettings'
import WallpaperOptions from './WallpaperOptions'
import WidgetSettings from './WidgetSettings'

const Settings = (props) => (
  <>
    <WallpaperOptions {...props} />
    <WidgetSettings {...props} />
    <LookSettings {...props} />
  </>
)

const config = {
  showsTime: true,
  showsWeather: true,
  showsWallpaper: true,
  weatherUnit: 'C',
  weatherApiKey: '',
  blur: 0,
}

describe('settings', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, status: 200 })),
    )
  })
  afterEach(() => vi.useRealTimers())

  it('saves toggles immediately', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    fireEvent.click(screen.getByLabelText('Clock'))

    expect(onChange).toHaveBeenCalledWith('showsTime', false)
  })

  it('saves the temperature unit immediately', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    fireEvent.click(screen.getByText('°F'))

    expect(onChange).toHaveBeenCalledWith('weatherUnit', 'F')
  })

  it('updates the blur label at once but saves only after the slider settles', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)
    const slider = screen.getByRole('slider')

    fireEvent.change(slider, { target: { value: '10' } })
    fireEvent.change(slider, { target: { value: '40' } })
    act(() => vi.advanceTimersByTime(100))
    fireEvent.change(slider, { target: { value: '70' } })

    expect(screen.getByText('70%')).toBeTruthy()
    expect(onChange).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(150))
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith('blur', 70)
  })

  it('debounces the API key by 500ms', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)
    const input = screen.getByPlaceholderText('Paste your API key')

    fireEvent.change(input, { target: { value: 'abc' } })
    act(() => vi.advanceTimersByTime(499))
    expect(onChange).not.toHaveBeenCalled()

    act(() => vi.advanceTimersByTime(1))
    expect(onChange).toHaveBeenCalledWith('weatherApiKey', 'abc')
  })

  it('does not save when the value matches the stored one', () => {
    const onChange = vi.fn()
    render(<Settings config={{ ...config, blur: 30 }} onChange={onChange} />)

    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } })
    act(() => vi.advanceTimersByTime(1000))

    expect(onChange).not.toHaveBeenCalled()
  })

  it('hides weather settings when weather is off', () => {
    render(<Settings config={{ ...config, showsWeather: false }} onChange={vi.fn()} />)
    expect(screen.queryByRole('radiogroup', { name: 'Temperature unit' })).toBeNull()
  })

  it('saves the wallpaper rotation choice', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    expect(screen.getByRole('radio', { name: 'Off' }).getAttribute('aria-checked')).toBe('true')
    fireEvent.click(screen.getByRole('radio', { name: 'Daily' }))

    expect(onChange).toHaveBeenCalledWith('rotation', 'day')
  })

  it('hides rotation when the wallpaper is off', () => {
    render(<Settings config={{ ...config, showsWallpaper: false }} onChange={vi.fn()} />)
    expect(screen.queryByRole('radiogroup', { name: 'Change wallpaper' })).toBeNull()
  })

  it('lets users turn off matching card color to the wallpaper', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    const toggle = screen.getByLabelText('Match clock and weather color to wallpaper')
    expect(toggle.checked).toBe(true)
    fireEvent.click(toggle)

    expect(onChange).toHaveBeenCalledWith('tintCards', false)
  })

  it('shows changes saved elsewhere without writing them back', () => {
    const onChange = vi.fn()
    const { rerender } = render(<Settings config={config} onChange={onChange} />)

    rerender(
      <Settings
        config={{ ...config, weatherApiKey: 'from-elsewhere', blur: 60 }}
        onChange={onChange}
      />,
    )
    act(() => vi.advanceTimersByTime(1000))

    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByText('60%')).toBeTruthy()
    expect(screen.getByPlaceholderText('Paste your API key').value).toBe('from-elsewhere')
  })

  it('lets a local edit win over an older stored value', () => {
    const onChange = vi.fn()
    const { rerender } = render(<Settings config={config} onChange={onChange} />)

    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } })
    rerender(<Settings config={{ ...config, blur: 10 }} onChange={onChange} />)
    act(() => vi.advanceTimersByTime(150))

    expect(onChange).toHaveBeenCalledWith('blur', 30)
  })

  it('saves the clock format and date toggle', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    const format = screen.getByRole('radiogroup', { name: 'Clock format' })
    expect(
      within(format).getByRole('radio', { name: '24-hour' }).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(within(format).getByRole('radio', { name: '12-hour' }))
    fireEvent.click(screen.getByLabelText('Show date'))

    expect(onChange).toHaveBeenCalledWith('clockFormat', '12')
    expect(onChange).toHaveBeenCalledWith('showsDate', true)
  })

  it('hides clock options when the clock is off', () => {
    render(<Settings config={{ ...config, showsTime: false }} onChange={vi.fn()} />)
    expect(screen.queryByRole('radiogroup', { name: 'Clock format' })).toBeNull()
  })

  it('shows the search box by default and saves the engine', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    expect(screen.getByLabelText('Search box').checked).toBe(true)
    const engines = screen.getByRole('radiogroup', { name: 'Search engine' })
    expect(
      within(engines).getByRole('radio', { name: 'Google' }).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(within(engines).getByRole('radio', { name: 'DuckDuckGo' }))
    fireEvent.click(screen.getByLabelText('Search box'))

    expect(onChange).toHaveBeenCalledWith('searchEngine', 'duckduckgo')
    expect(onChange).toHaveBeenCalledWith('showsSearch', false)
  })

  it('previews the blur on the applied wallpaper, and only when there is one', () => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    URL.revokeObjectURL = vi.fn()
    const { rerender } = render(<Settings config={config} onChange={vi.fn()} />)
    expect(screen.queryByTestId('blur-preview')).toBeNull()

    rerender(
      <Settings
        config={{ ...config, blur: 40 }}
        onChange={vi.fn()}
        preview={new Blob(['x'], { type: 'image/webp' })}
      />,
    )

    const preview = screen.getByTestId('blur-preview')
    expect(preview.style.filter).toBe('blur(4px)')
    expect(preview.querySelector('img').getAttribute('src')).toBe('blob:preview')
  })

  it('asks for the most visited permission before turning shortcuts on', () => {
    const onChange = vi.fn()
    const request = vi
      .spyOn(chrome.permissions, 'request')
      .mockImplementationOnce((_, callback) => callback(false))
    render(<Settings config={config} onChange={onChange} />)

    fireEvent.click(screen.getByLabelText('Most visited sites'))
    expect(request).toHaveBeenCalledWith({ permissions: ['topSites'] }, expect.any(Function))
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.click(screen.getByLabelText('Most visited sites'))
    expect(onChange).toHaveBeenCalledWith('showsShortcuts', true)
  })

  it('turns shortcuts off without asking', () => {
    const onChange = vi.fn()
    const request = vi.spyOn(chrome.permissions, 'request')
    render(<Settings config={{ ...config, showsShortcuts: true }} onChange={onChange} />)

    fireEvent.click(screen.getByLabelText('Most visited sites'))

    expect(request).not.toHaveBeenCalled()
    expect(onChange).toHaveBeenCalledWith('showsShortcuts', false)
  })

  it('shows shortcuts off and asks again when the permission is missing', async () => {
    vi.spyOn(chrome.permissions, 'contains').mockResolvedValue(false)
    const request = vi
      .spyOn(chrome.permissions, 'request')
      .mockImplementationOnce((_, callback) => callback(true))
    const onChange = vi.fn()
    render(<Settings config={{ ...config, showsShortcuts: true }} onChange={onChange} />)
    const toggle = screen.getByLabelText('Most visited sites')
    await act(async () => {})

    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)

    expect(request).toHaveBeenCalledWith({ permissions: ['topSites'] }, expect.any(Function))
    expect(onChange).toHaveBeenCalledWith('showsShortcuts', true)
    expect(toggle.checked).toBe(true)
  })

  it('asks Firefox for location consent before turning weather on', async () => {
    chrome.runtime.getManifest = () => ({
      browser_specific_settings: {
        gecko: { data_collection_permissions: { required: ['none'], optional: ['locationInfo'] } },
      },
    })
    chrome.permissions.getAll = async () => ({ permissions: [], data_collection: [] })
    const request = vi
      .spyOn(chrome.permissions, 'request')
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true)
    const onChange = vi.fn()
    render(<Settings config={{ ...config, showsWeather: true }} onChange={onChange} />)
    const toggle = screen.getByLabelText('Weather')
    await act(async () => {})
    expect(toggle.checked).toBe(false)

    await act(async () => fireEvent.click(toggle))
    expect(request).toHaveBeenCalledWith({ data_collection: ['locationInfo'] })
    expect(onChange).not.toHaveBeenCalled()

    await act(async () => fireEvent.click(toggle))
    expect(onChange).toHaveBeenCalledWith('showsWeather', true)
    expect(toggle.checked).toBe(true)
  })

  it('saves how the wallpaper fits the screen', () => {
    const onChange = vi.fn()
    render(<Settings config={config} onChange={onChange} />)

    const fit = screen.getByRole('radiogroup', { name: 'Wallpaper fit' })
    expect(
      within(fit).getByRole('radio', { name: 'Fill the screen' }).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(within(fit).getByRole('radio', { name: 'Show the whole image' }))

    expect(onChange).toHaveBeenCalledWith('wallpaperFit', 'contain')
  })

  it('turns the boxes off and hides the color option that needs them', () => {
    const onChange = vi.fn()
    const { rerender } = render(<Settings config={config} onChange={onChange} />)

    fireEvent.click(screen.getByLabelText('Show boxes behind the clock and weather'))
    expect(onChange).toHaveBeenCalledWith('cardBoxes', false)

    rerender(<Settings config={{ ...config, cardBoxes: false }} onChange={onChange} />)
    expect(screen.queryByLabelText('Match clock and weather color to wallpaper')).toBeNull()
  })

  it('brings hidden shortcuts back', () => {
    const onChange = vi.fn()
    render(
      <Settings
        config={{ ...config, showsShortcuts: true, hiddenShortcuts: ['https://a.test/'] }}
        onChange={onChange}
      />,
    )

    expect(screen.getByText('1 most visited site is hidden')).toBeTruthy()
    fireEvent.click(screen.getByText('Show them again'))

    expect(onChange).toHaveBeenCalledWith('hiddenShortcuts', [])
  })
})
