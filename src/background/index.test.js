import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '../helper'

const image = new Blob(['pixels'], { type: 'image/png' })

const mockFetch = (response) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => response),
  )

const loadBackground = async () => {
  vi.resetModules()
  await import('./index.js')
}

// Modules are reloaded per test, so compare injected functions by name
const injected = () =>
  chrome.scripting.executeScript.mock.calls.map(([call]) => ({ ...call, func: call.func.name }))

describe('background', () => {
  beforeEach(async () => {
    vi.spyOn(chrome.scripting, 'executeScript')
    vi.spyOn(chrome.contextMenus, 'create')
    await db.clear()
  })

  it('registers the context menu when it loads', async () => {
    const calls = []
    vi.spyOn(chrome.contextMenus, 'removeAll').mockImplementation((callback) => {
      calls.push('removeAll')
      callback()
    })
    chrome.contextMenus.create.mockImplementation(() => calls.push('create'))
    await loadBackground()

    // Menus outlive the background script, so a restart would otherwise create a duplicate
    expect(calls).toEqual(['removeAll', 'create'])
    expect(chrome.contextMenus.create).toHaveBeenCalledWith({
      id: 'set-background',
      title: 'Set as NewTab background',
      contexts: ['image', 'video'],
    })
  })

  it('opens the options page from the toolbar button', async () => {
    const create = vi.spyOn(chrome.tabs, 'create')
    await loadBackground()

    await chrome.action.onClicked.dispatch({ id: 1 })

    expect(create).toHaveBeenCalledWith({ url: 'chrome-extension://test-id/options.html' })
  })

  it('deletes media handed over by a closing options page and clears the applied one', async () => {
    const keep = await db.add({ url: 'keep' })
    const applied = await db.add({ url: 'applied' })
    const other = await db.add({ url: 'other' })
    await settingsStorage.setValue({ mediaId: applied })
    await loadBackground()

    chrome.runtime.onMessage.dispatch({ type: 'DELETE_MEDIA', ids: [applied, other] }, {})

    await vi.waitFor(async () => expect(await db.getAllKeys()).toEqual([keep]))
    await vi.waitFor(async () => expect(await settingsStorage.get('mediaId')).toBeNull())
  })

  describe('on install', () => {
    it('seeds the default wallpapers, applies the sunset and sets defaults', async () => {
      mockFetch({ ok: true, blob: async () => image })
      await loadBackground()

      await chrome.runtime.onInstalled.dispatch({ reason: 'install' })

      const wallpapers = ['dunes', 'ocean', 'forest', 'aurora', 'sunset'].map(
        (name) => `chrome-extension://test-id/img/wallpapers/${name}.svg`,
      )
      expect(fetch.mock.calls.map(([url]) => url)).toEqual(wallpapers)
      expect((await db.getAll()).map((record) => record.url)).toEqual(wallpapers)
      const settings = await settingsStorage.get()
      expect(settings).toMatchObject({
        initialized: true,
        showsTime: true,
        showsWallpaper: true,
        showsWeather: false,
        weatherUnit: 'C',
      })
      expect((await db.get(settings.mediaId)).url).toBe(wallpapers.at(-1))
    })

    it('keeps existing settings on update', async () => {
      mockFetch({ ok: true, blob: async () => image })
      await settingsStorage.setValue({ initialized: true, blur: 40 })
      await loadBackground()

      await chrome.runtime.onInstalled.dispatch({ reason: 'update' })

      expect(fetch).not.toHaveBeenCalled()
      expect(await settingsStorage.get()).toEqual({ initialized: true, blur: 40 })
    })
  })

  describe('Set as NewTab background', () => {
    const click = (srcUrl) =>
      chrome.contextMenus.onClicked.dispatch({ menuItemId: 'set-background', srcUrl }, { id: 7 })

    beforeEach(async () => {
      await settingsStorage.setValue({ maxBlobSize: 1_000_000 })
    })

    it('saves the image, applies it and reports success in the page', async () => {
      mockFetch({ ok: true, blob: async () => image })
      await loadBackground()

      await click('https://example.com/cat.png')

      const [saved] = await db.getAll()
      expect(saved.url).toBe('https://example.com/cat.png')
      expect(await settingsStorage.get('mediaId')).toBe(saved.id)
      expect(Date.now() - (await settingsStorage.get('rotatedAt'))).toBeLessThan(1000)
      expect(injected().map((call) => call.func)).toEqual([
        'showLoading',
        'showSuccess',
        'hideLoading',
      ])
      expect(injected()[0].target).toEqual({ tabId: 7 })
    })

    it('applies an image that is already saved instead of downloading it again', async () => {
      mockFetch({ ok: true, blob: async () => image })
      const id = await db.add({ url: 'https://example.com/cat.png' })
      await loadBackground()

      await click('https://example.com/cat.png')

      expect(fetch).not.toHaveBeenCalled()
      expect(await settingsStorage.get('mediaId')).toBe(id)
      expect(await db.getAll()).toHaveLength(1)
      expect(injected().map((call) => call.func)).toEqual([
        'showLoading',
        'showSuccess',
        'hideLoading',
      ])
      expect(injected()[1].args).toEqual(['Already in your library. Applied it.'])
    })

    it('reports HTTP errors', async () => {
      mockFetch({ ok: false, status: 404 })
      await loadBackground()

      await click('https://example.com/missing.png')

      expect(injected()[1]).toMatchObject({ func: 'showError', args: ['HTTP error: 404'] })
      expect(await db.getAll()).toEqual([])
    })

    it('rejects files that are not images or videos', async () => {
      mockFetch({ ok: true, blob: async () => new Blob(['<html>'], { type: 'text/html' }) })
      await loadBackground()

      await click('https://example.com/page')

      expect(injected()[1].func).toBe('showError')
      expect(injected()[1].args[0]).toMatch(/text\/html/)
    })
  })
})
