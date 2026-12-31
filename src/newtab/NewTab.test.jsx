import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '../helper'
import { analyzeMedia } from '../helper/media'
import * as Toast from '../components/Toast'
import Storage from '../helper/Storage'
import NewTab from './NewTab'

vi.mock('../helper/media', async (importOriginal) => ({
  ...(await importOriginal()),
  analyzeMedia: vi.fn(),
}))

const image = new Blob(['img'], { type: 'image/png' })
const settings = { showsWallpaper: true, showsTime: true, showsWeather: false, blur: 0 }

const card = (container) => container.querySelector('h1').parentElement

// fake-indexeddb can't clone jsdom Blobs, so back the db with a Map
const records = new Map()
let nextId = 1
const addRecord = (record) => {
  const id = nextId++
  records.set(id, { ...record, id })
  return id
}

describe('NewTab', () => {
  beforeEach(async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    records.clear()
    vi.spyOn(db, 'get').mockImplementation(async (id) => records.get(id))
    vi.spyOn(db, 'update').mockImplementation(async (record) => records.set(record.id, record))
  })

  it('tints cards with the stored color and picks contrasting text', async () => {
    const mediaId = addRecord({ blob: image, url: 'a', color: '#1e3a8a' })
    await settingsStorage.setValue({ ...settings, mediaId })

    const { container } = render(<NewTab />)

    await waitFor(() =>
      expect(card(container).style.backgroundColor).toBe('rgba(30, 58, 138, 0.55)'),
    )
    expect(card(container).className).toContain('text-white')
    expect(analyzeMedia).not.toHaveBeenCalled()
  })

  it('uses dark text on light colors', async () => {
    const mediaId = addRecord({ blob: image, url: 'a', color: '#fde68a' })
    await settingsStorage.setValue({ ...settings, mediaId })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
  })

  it('analyzes media without a color once and saves the result', async () => {
    analyzeMedia.mockResolvedValue({ color: '#ffffff', thumb: null })
    const mediaId = addRecord({ blob: image, url: 'a' })
    await settingsStorage.setValue({ ...settings, mediaId })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
    expect(analyzeMedia).toHaveBeenCalledTimes(1)
    expect(records.get(mediaId).color).toBe('#ffffff')
  })

  it('falls back to a neutral dark card without a color', async () => {
    const video = new Blob(['v'], { type: 'video/mp4' })
    const mediaId = addRecord({ blob: video, url: 'v', color: null })
    await settingsStorage.setValue({ ...settings, mediaId })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(container.querySelector('video')).toBeTruthy())
    expect(card(container).className).toContain('bg-black/30')
    expect(card(container).style.backgroundColor).toBe('')
  })

  it('switches wallpaper when mediaId changes in storage', async () => {
    const first = addRecord({ blob: image, url: 'a', color: '#000000' })
    const second = addRecord({ blob: image, url: 'b', color: '#ffffff' })
    await settingsStorage.setValue({ ...settings, mediaId: first })

    const { container } = render(<NewTab />)
    await waitFor(() => expect(card(container).className).toContain('text-white'))

    await settingsStorage.set('mediaId', second)

    await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
  })

  it('hides components that are turned off', async () => {
    await settingsStorage.setValue({ ...settings, showsTime: false, showsWallpaper: false })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(container.firstChild).toBeTruthy())
    expect(container.querySelector('h1')).toBeNull()
    expect(container.querySelector('img')).toBeNull()
  })

  it('explains an empty wallpaper and links to settings', async () => {
    const openOptionsPage = vi.spyOn(chrome.runtime, 'openOptionsPage')
    await settingsStorage.setValue({ ...settings, mediaId: null })

    render(<NewTab />)

    await screen.findByText('No wallpaper selected')
    fireEvent.click(screen.getByText('Open settings'))
    expect(openOptionsPage).toHaveBeenCalled()
  })

  it('shows the empty state when the applied wallpaper no longer exists', async () => {
    await settingsStorage.setValue({ ...settings, mediaId: 404 })

    render(<NewTab />)

    await screen.findByText('No wallpaper selected')
  })

  it('does not show the empty state when wallpaper is turned off', async () => {
    await settingsStorage.setValue({ ...settings, showsWallpaper: false, mediaId: null })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(container.firstChild).toBeTruthy())
    expect(screen.queryByText('No wallpaper selected')).toBeNull()
  })

  it('always offers a settings button', async () => {
    const openOptionsPage = vi.spyOn(chrome.runtime, 'openOptionsPage')
    const mediaId = addRecord({ blob: image, url: 'a', color: '#000000' })
    await settingsStorage.setValue({ ...settings, mediaId })

    render(<NewTab />)

    fireEvent.click(await screen.findByLabelText('Open settings'))
    expect(openOptionsPage).toHaveBeenCalled()
    expect(screen.queryByText('No wallpaper selected')).toBeNull()
  })

  it('uses the neutral card when color matching is turned off', async () => {
    const mediaId = addRecord({ blob: image, url: 'a', color: '#fde68a' })
    await settingsStorage.setValue({ ...settings, mediaId, tintCards: false })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(container.querySelector('img')).toBeTruthy())
    expect(card(container).className).toContain('bg-black/30')
    expect(card(container).style.backgroundColor).toBe('')
  })

  it('shows the search box unless it is turned off', async () => {
    const mediaId = addRecord({ blob: image, url: 'a', color: '#1e3a8a' })
    await settingsStorage.setValue({ ...settings, mediaId })
    render(<NewTab />)
    expect(await screen.findByRole('searchbox')).toBeTruthy()

    await settingsStorage.set('showsSearch', false)
    await waitFor(() => expect(screen.queryByRole('searchbox')).toBeNull())
  })

  it('drops the boxes for plain shadowed text when asked', async () => {
    const mediaId = addRecord({ blob: image, url: 'a', color: '#fde68a' })
    await settingsStorage.setValue({ ...settings, mediaId, cardBoxes: false })

    const { container } = render(<NewTab />)

    await waitFor(() => expect(card(container).className).toContain('text-shadow'))
    expect(card(container).className).toContain('text-white')
    expect(card(container).className).not.toMatch(/shadow-md|bg-black|backdrop-blur/)
    expect(card(container).style.backgroundColor).toBe('')
  })

  it('remembers removed shortcuts', async () => {
    chrome.topSites = {
      get: vi.fn(async () => [
        { url: 'https://a.test/', title: 'A' },
        { url: 'https://b.test/', title: 'B' },
      ]),
    }
    await settingsStorage.setValue({ ...settings, showsShortcuts: true })
    render(<NewTab />)

    fireEvent.click(await screen.findByRole('button', { name: 'Remove A' }))

    await waitFor(() => expect(screen.queryByRole('link', { name: /^a/i })).toBeNull())
    expect(await settingsStorage.get('hiddenShortcuts')).toEqual(['https://a.test/'])
    expect(screen.getByTitle('B')).toBeTruthy()
  })

  describe('next wallpaper button', () => {
    beforeEach(() => vi.spyOn(db, 'getAllKeys').mockImplementation(async () => [...records.keys()]))

    it('applies another wallpaper from the library', async () => {
      const first = addRecord({ blob: image, url: 'a', color: '#000000' })
      const second = addRecord({ blob: image, url: 'b', color: '#ffffff' })
      await settingsStorage.setValue({ ...settings, mediaId: first })
      const { container } = render(<NewTab />)
      await waitFor(() => expect(card(container).className).toContain('text-white'))

      fireEvent.click(screen.getByRole('button', { name: 'Next wallpaper' }))

      await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
      expect(await settingsStorage.get('mediaId')).toBe(second)
    })

    it.each(['off', 'tab'])('undoes the switch (rotation %s)', async (rotation) => {
      const first = addRecord({ blob: image, url: 'a', color: '#000000' })
      addRecord({ blob: image, url: 'b', color: '#ffffff' })
      vi.spyOn(Math, 'random').mockReturnValue(0)
      await settingsStorage.setValue({ ...settings, mediaId: first, rotation })
      const { container } = render(
        <>
          <NewTab />
          <Toast.Toast ref={Toast.toastRef} />
        </>,
      )
      await waitFor(() => expect(card(container).className).toContain('text-white'))

      fireEvent.click(screen.getByRole('button', { name: 'Next wallpaper' }))
      await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
      fireEvent.click(await screen.findByText('Undo'))

      await waitFor(() => expect(card(container).className).toContain('text-white'))
      if (rotation === 'tab') expect(await new Storage('rotation').get('lastId')).toBe(first)
      else expect(await settingsStorage.get('mediaId')).toBe(first)
    })

    it('switches only this tab when rotating every new tab', async () => {
      const first = addRecord({ blob: image, url: 'a', color: '#000000' })
      const second = addRecord({ blob: image, url: 'b', color: '#ffffff' })
      vi.spyOn(Math, 'random').mockReturnValue(0)
      await settingsStorage.setValue({ ...settings, mediaId: first, rotation: 'tab' })
      const { container } = render(<NewTab />)
      await waitFor(() => expect(card(container).className).toContain('text-white'))

      fireEvent.click(screen.getByRole('button', { name: 'Next wallpaper' }))

      await waitFor(() => expect(card(container).className).toContain('text-gray-900'))
      expect(await settingsStorage.get('mediaId')).toBe(first)
      expect(await new Storage('rotation').get('lastId')).toBe(second)
    })

    it('explains when there is nothing else to switch to', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const toast = vi.spyOn(Toast, 'showToast').mockImplementation(() => {})
      const only = addRecord({ blob: image, url: 'a', color: '#000000' })
      await settingsStorage.setValue({ ...settings, mediaId: only })
      render(<NewTab />)

      fireEvent.click(await screen.findByRole('button', { name: 'Next wallpaper' }))

      await waitFor(() =>
        expect(toast).toHaveBeenCalledWith(
          'Add more wallpapers in settings to switch between them',
        ),
      )
    })

    it('is hidden when the wallpaper is turned off', async () => {
      await settingsStorage.setValue({ ...settings, showsWallpaper: false, mediaId: 1 })
      render(<NewTab />)
      await screen.findByRole('button', { name: 'Open settings' })
      expect(screen.queryByRole('button', { name: 'Next wallpaper' })).toBeNull()
    })
  })

  describe('page color', () => {
    it('remembers the wallpaper color for the next tab', async () => {
      const mediaId = addRecord({ blob: image, url: 'a', color: '#1e3a8a' })
      await settingsStorage.setValue({ ...settings, mediaId })
      render(<NewTab />)

      await waitFor(() => expect(localStorage.getItem('pageColor')).toBe('#1e3a8a'))
      expect(document.documentElement.style.backgroundColor).toBe('rgb(30, 58, 138)')
    })

    it('forgets it when there is no wallpaper to show', async () => {
      localStorage.setItem('pageColor', '#1e3a8a')
      await settingsStorage.setValue({ ...settings, mediaId: null })
      render(<NewTab />)

      await screen.findByText('No wallpaper selected')
      await waitFor(() => expect(localStorage.getItem('pageColor')).toBeNull())
      expect(document.documentElement.style.backgroundColor).toBe('')
    })

    it('keeps the remembered color while the wallpaper is still loading', async () => {
      localStorage.setItem('pageColor', '#1e3a8a')
      vi.mocked(db.get).mockImplementation(() => new Promise(() => {}))
      await settingsStorage.setValue({ ...settings, mediaId: 1 })
      render(<NewTab />)

      await screen.findByRole('button', { name: 'Open settings' })
      expect(localStorage.getItem('pageColor')).toBe('#1e3a8a')
    })
  })
})
