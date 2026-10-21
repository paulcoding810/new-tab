import { render, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '../helper'
import { analyzeMedia } from '../helper/media'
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
})
