import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '../helper'
import Options from './Options'

vi.mock('./MediaSection', () => ({ default: () => null }))
vi.mock('./ApiKeyStatus', () => ({ default: () => null }))

describe('Options', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn((blob) => `blob:${blob.size}`)
    URL.revokeObjectURL = vi.fn()
  })

  it('previews blur on the applied wallpaper thumbnail', async () => {
    const thumb = new Blob(['thumb'], { type: 'image/webp' })
    vi.spyOn(db, 'get').mockResolvedValue({ id: 7, blob: new Blob(['full image']), thumb })
    await settingsStorage.setValue({ mediaId: 7, blur: 20, showsWallpaper: true })

    render(<Options />)

    await waitFor(() =>
      expect(screen.getByTestId('blur-preview').querySelector('img').getAttribute('src')).toBe(
        `blob:${thumb.size}`,
      ),
    )
    expect(db.get).toHaveBeenCalledWith(7)
  })

  it('shows no preview without an applied wallpaper', async () => {
    const get = vi.spyOn(db, 'get')
    await settingsStorage.setValue({ mediaId: null, blur: 20 })

    render(<Options />)

    await screen.findByRole('heading', { name: 'Wallpapers' })
    expect(screen.queryByTestId('blur-preview')).toBeNull()
    expect(get).not.toHaveBeenCalled()
  })
})
