import { beforeEach, describe, expect, it, vi } from 'vitest'
import { db, settingsStorage } from '.'
import { createBackup, restoreBackup } from './backup'

// fake-indexeddb can't clone jsdom Blobs, so back the db with a Map
let records
let nextId
const useMapDb = () => {
  vi.spyOn(db, 'getAll').mockImplementation(async () => [...records.values()])
  vi.spyOn(db, 'getByIndex').mockImplementation(async (_, url) =>
    [...records.values()].find((record) => record.url === url),
  )
  vi.spyOn(db, 'add').mockImplementation(async (record) => {
    const id = nextId++
    records.set(id, { ...record, id })
    return id
  })
}

const seed = (record) => {
  const id = nextId++
  records.set(id, { ...record, id })
  return id
}

describe('backup', () => {
  beforeEach(() => {
    records = new Map()
    nextId = 1
    useMapDb()
  })

  it('restores wallpapers, thumbnails and settings into an empty library', async () => {
    const photo = seed({
      url: 'https://img.test/a.jpg',
      blob: new Blob(['photo bytes'], { type: 'image/jpeg' }),
      thumb: new Blob(['thumb'], { type: 'image/webp' }),
      color: '#123456',
    })
    seed({ url: 'file://sha256-v', blob: new Blob(['video'], { type: 'video/mp4' }), thumb: null })
    await settingsStorage.setValue({
      mediaId: photo,
      blur: 30,
      showsDate: true,
      initialized: true,
      maxBlobSize: 5,
    })
    const backup = await createBackup()

    records.clear()
    nextId = 50
    await settingsStorage.setValue({ initialized: true, maxBlobSize: 1_000_000, blur: 0 })
    const result = await restoreBackup(new File([backup], 'b.newtab-backup'))

    expect(result).toEqual({ added: 2, skipped: 0 })
    const [restoredPhoto, restoredVideo] = [...records.values()]
    expect(restoredPhoto).toMatchObject({ url: 'https://img.test/a.jpg', color: '#123456' })
    expect(await restoredPhoto.blob.text()).toBe('photo bytes')
    expect(restoredPhoto.blob.type).toBe('image/jpeg')
    expect(await restoredPhoto.thumb.text()).toBe('thumb')
    expect(restoredVideo.thumb).toBeNull()
    expect(await restoredVideo.blob.text()).toBe('video')
    expect(await settingsStorage.get()).toEqual({
      initialized: true,
      maxBlobSize: 1_000_000,
      mediaId: restoredPhoto.id,
      blur: 30,
      showsDate: true,
    })
  })

  it('keeps wallpapers that are already in the library and points settings at them', async () => {
    const id = seed({ url: 'https://img.test/a.jpg', blob: new Blob(['a'], { type: 'image/png' }) })
    await settingsStorage.setValue({ mediaId: id })
    const backup = await createBackup()

    const result = await restoreBackup(new File([backup], 'b'))

    expect(result).toEqual({ added: 0, skipped: 1 })
    expect(records.size).toBe(1)
    expect(await settingsStorage.get('mediaId')).toBe(id)
  })

  it('lets pending deletes land first so the backup brings those wallpapers back', async () => {
    const id = seed({ url: 'https://img.test/a.jpg', blob: new Blob(['a'], { type: 'image/png' }) })
    const backup = await createBackup()

    const result = await restoreBackup(new File([backup], 'b'), {
      beforeAdding: async () => records.delete(id),
    })

    expect(result).toEqual({ added: 1, skipped: 0 })
    expect([...records.values()].map((record) => record.url)).toEqual(['https://img.test/a.jpg'])
  })

  it('handles non-ASCII text in settings and URLs', async () => {
    seed({ url: 'https://img.test/phở.jpg', blob: new Blob(['a'], { type: 'image/png' }) })
    await settingsStorage.setValue({ coords: { name: 'Hà Nội, VN', latitude: 1, longitude: 2 } })
    const backup = await createBackup()
    records.clear()

    await restoreBackup(new File([backup], 'b'))

    expect([...records.values()][0].url).toBe('https://img.test/phở.jpg')
    expect(await [...records.values()][0].blob.text()).toBe('a')
    expect((await settingsStorage.get('coords')).name).toBe('Hà Nội, VN')
  })

  it('rejects files that are not backups', async () => {
    await expect(restoreBackup(new File(['{"hello":1}'], 'x.json'))).rejects.toThrow(
      "That file isn't a New Tab backup.",
    )
  })

  it('rejects a cut-off backup without adding anything', async () => {
    seed({ url: 'https://img.test/a.jpg', blob: new Blob(['0123456789'], { type: 'image/png' }) })
    const backup = await createBackup()
    records.clear()

    const beforeAdding = vi.fn()

    await expect(
      restoreBackup(new File([backup.slice(0, backup.size - 3)], 'b'), { beforeAdding }),
    ).rejects.toThrow('This backup is incomplete.')
    expect(records.size).toBe(0)
    expect(beforeAdding).not.toHaveBeenCalled()
  })
})
