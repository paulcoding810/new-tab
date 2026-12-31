import { renderHook, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '../helper'
import { markPendingDeletes, pendingDeleteIds } from '../helper/pendingDeletes'
import Storage from '../helper/Storage'
import useWallpaperId, { nextWallpaper } from './useWallpaperId'

const HOUR = 60 * 60 * 1000
const rotationStorage = new Storage('rotation')

const renderWith = (config) =>
  renderHook((props) => useWallpaperId(props), { initialProps: config })

describe('useWallpaperId', () => {
  let ids
  beforeEach(async () => {
    await db.clear()
    ids = [await db.add({ url: 'a' }), await db.add({ url: 'b' }), await db.add({ url: 'c' })]
  })

  it('waits for settings to load', () => {
    const { result } = renderWith(null)
    expect(result.current).toBeUndefined()
  })

  it('shows the applied wallpaper when rotation is off', async () => {
    const { result } = renderWith({ mediaId: ids[1] })
    await waitFor(() => expect(result.current).toBe(ids[1]))
  })

  it('reports no wallpaper when none is applied and rotation is off', async () => {
    const { result } = renderWith({ mediaId: null, rotation: 'off' })
    await waitFor(() => expect(result.current).toBeNull())
  })

  describe('every new tab', () => {
    it('picks a different wallpaper than the previous tab and remembers it', async () => {
      await rotationStorage.setValue({ lastId: ids[0] })
      vi.spyOn(Math, 'random').mockReturnValue(0)

      const { result } = renderWith({ mediaId: ids[0], rotation: 'tab' })

      await waitFor(() => expect(result.current).toBe(ids[1]))
      expect(await rotationStorage.get('lastId')).toBe(ids[1])
    })

    it('keeps its pick when settings change while the tab is open', async () => {
      const { result, rerender } = renderWith({ mediaId: ids[0], rotation: 'tab', blur: 0 })
      await waitFor(() => expect(result.current).not.toBeUndefined())
      const picked = result.current

      vi.spyOn(Math, 'random').mockReturnValue(0.99)
      rerender({ mediaId: ids[2], rotation: 'tab', blur: 50 })
      await new Promise((r) => setTimeout(r, 0))

      expect(result.current).toBe(picked)
    })

    it('does not touch the shared applied wallpaper', async () => {
      await settingsStorage.setValue({ mediaId: ids[0], rotation: 'tab' })
      const { result } = renderWith({ mediaId: ids[0], rotation: 'tab' })
      await waitFor(() => expect(result.current).not.toBeUndefined())

      expect(await settingsStorage.get('mediaId')).toBe(ids[0])
    })
  })

  describe('hourly / daily', () => {
    it('keeps the applied wallpaper until the interval has passed', async () => {
      await settingsStorage.setValue({ mediaId: ids[0] })
      const { result } = renderWith({
        mediaId: ids[0],
        rotation: 'hour',
        rotatedAt: Date.now() - HOUR / 2,
      })

      await waitFor(() => expect(result.current).toBe(ids[0]))
      expect(await settingsStorage.get('rotatedAt')).toBeUndefined()
    })

    it('rotates once due and saves the new pick for every tab', async () => {
      await settingsStorage.setValue({ mediaId: ids[0], blur: 10 })
      vi.spyOn(Math, 'random').mockReturnValue(0.99)
      const before = Date.now()

      const { result } = renderWith({
        mediaId: ids[0],
        rotation: 'day',
        rotatedAt: before - 25 * HOUR,
      })

      await waitFor(() => expect(result.current).toBe(ids[2]))
      const saved = await settingsStorage.get()
      expect(saved.mediaId).toBe(ids[2])
      expect(saved.rotatedAt).toBeGreaterThanOrEqual(before)
      expect(saved.blur).toBe(10)
    })

    it('keeps a wallpaper applied just now even when the last rotation was long ago', async () => {
      await settingsStorage.setValue({ mediaId: ids[2], rotatedAt: Date.now() })
      const { result } = renderWith({ mediaId: ids[2], rotation: 'day', rotatedAt: Date.now() })

      await waitFor(() => expect(result.current).toBe(ids[2]))
      expect(await settingsStorage.get('mediaId')).toBe(ids[2])
    })

    it('picks another wallpaper right away when the applied one was deleted', async () => {
      await settingsStorage.setValue({ mediaId: 999 })
      const { result } = renderWith({ mediaId: 999, rotation: 'hour', rotatedAt: Date.now() })

      await waitFor(() => expect(ids).toContain(result.current))
      expect(await settingsStorage.get('mediaId')).toBe(result.current)
    })

    it('reports no wallpaper for an empty library', async () => {
      await db.clear()
      const { result } = renderWith({ mediaId: null, rotation: 'hour' })
      await waitFor(() => expect(result.current).toBeNull())
    })
  })

  describe('wallpapers waiting to be deleted', () => {
    it('are never the next wallpaper', async () => {
      await markPendingDeletes([ids[1]], 6000)
      vi.spyOn(Math, 'random').mockReturnValue(0)

      expect(await nextWallpaper('off', ids[0])).toBe(ids[2])
    })

    it('are skipped by rotation', async () => {
      await markPendingDeletes([ids[0], ids[1]], 6000)
      const { result } = renderWith({ mediaId: ids[0], rotation: 'hour', rotatedAt: Date.now() })

      await waitFor(() => expect(result.current).toBe(ids[2]))
    })

    it('count again once the undo window is long over', async () => {
      await markPendingDeletes([ids[1]], 6000)
      expect(await pendingDeleteIds(Date.now() + 60_000)).toEqual([])
    })
  })
})
