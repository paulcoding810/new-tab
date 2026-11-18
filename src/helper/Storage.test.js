import { describe, expect, it, vi } from 'vitest'
import Storage from './Storage'

describe('Storage', () => {
  it('merges keys into its namespace', async () => {
    const storage = new Storage('settings')
    await storage.set('a', 1)
    await storage.set('b', 2)

    expect(await storage.get()).toEqual({ a: 1, b: 2 })
    expect(await storage.get('a')).toBe(1)
    expect(await storage.get('missing')).toBeUndefined()
  })

  it('merges several keys at once with update', async () => {
    const storage = new Storage('settings')
    await storage.setValue({ a: 1, b: 2 })
    await storage.update({ b: 3, c: 4 })
    expect(await storage.get()).toEqual({ a: 1, b: 3, c: 4 })
  })

  it('replaces the whole namespace with setValue and removes it with clear', async () => {
    const storage = new Storage('settings')
    await storage.set('a', 1)
    await storage.setValue({ b: 2 })
    expect(await storage.get()).toEqual({ b: 2 })

    await storage.clear()
    expect(await storage.get()).toBeUndefined()
  })

  it('rejects when chrome reports an error', async () => {
    const storage = new Storage('settings')
    chrome.runtime.lastError = new Error('quota')
    await expect(storage.setValue({})).rejects.toThrow('quota')
  })

  it('notifies subscribers only about its own namespace', async () => {
    const settings = new Storage('settings')
    const other = new Storage('other')
    const listener = vi.fn()
    settings.subscribe(listener)

    await other.set('x', 1)
    await settings.set('a', 1)
    await Promise.resolve()

    expect(listener).toHaveBeenCalledTimes(1)
    expect(listener).toHaveBeenCalledWith({ a: 1 })
  })

  it('ignores changes from other storage areas', () => {
    const addListener = vi.spyOn(chrome.storage.onChanged, 'addListener')
    const listener = vi.fn()
    new Storage('settings').subscribe(listener)

    const [handler] = addListener.mock.calls[0]
    handler({ settings: { newValue: { a: 1 } } }, 'sync')

    expect(listener).not.toHaveBeenCalled()
  })

  it('stops notifying after unsubscribe', async () => {
    const storage = new Storage('settings')
    const listener = vi.fn()
    const unsubscribe = storage.subscribe(listener)
    unsubscribe()

    await storage.set('a', 1)
    await Promise.resolve()

    expect(listener).not.toHaveBeenCalled()
  })
})
