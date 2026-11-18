import { afterEach, describe, expect, it, vi } from 'vitest'
import IndexedDBWrapper from './IDB'

let n = 0
const createDb = () =>
  new IndexedDBWrapper(`test-${n++}`, 'media', 1, [
    { name: 'urlIndex', keyPath: 'url', options: { unique: true } },
  ])

describe('IndexedDBWrapper', () => {
  afterEach(() => vi.restoreAllMocks())

  it('opens the database once for concurrent callers', async () => {
    const open = vi.spyOn(indexedDB, 'open')
    const db = createDb()

    const [a, b] = await Promise.all([db.get(1), db.getAll(), db.open()])

    expect(open).toHaveBeenCalledTimes(1)
    expect(a).toBeUndefined()
    expect(b).toEqual([])
  })

  it('retries opening after a failure', async () => {
    const db = createDb()
    const realOpen = indexedDB.open.bind(indexedDB)
    vi.spyOn(indexedDB, 'open')
      .mockImplementationOnce(() => {
        const request = {}
        queueMicrotask(() => request.onerror({ target: { error: new Error('blocked') } }))
        return request
      })
      .mockImplementation(realOpen)

    await expect(db.open()).rejects.toThrow('blocked')
    await expect(db.open()).resolves.toBeTruthy()
  })

  it('adds, reads, updates and deletes records', async () => {
    const db = createDb()
    const id = await db.add({ url: 'a' })

    expect(await db.get(id)).toEqual({ id, url: 'a' })
    expect(await db.getByIndex('urlIndex', 'a')).toEqual({ id, url: 'a' })

    await db.update({ id, url: 'a', color: '#fff' })
    expect((await db.get(id)).color).toBe('#fff')

    await db.delete(id)
    expect(await db.getAll()).toEqual([])
  })

  it('lists record keys without loading records', async () => {
    const db = createDb()
    const a = await db.add({ url: 'a' })
    const b = await db.add({ url: 'b' })
    expect(await db.getAllKeys()).toEqual([a, b])
  })
})
