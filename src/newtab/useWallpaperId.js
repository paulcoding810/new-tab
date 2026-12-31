import { useEffect, useRef, useState } from 'react'
import { db, settingsStorage } from '../helper'
import Storage from '../helper/Storage'
import { isDue, pickNext } from './rotation'

const rotationStorage = new Storage('rotation')

async function pickForTab() {
  const ids = await db.getAllKeys()
  const id = pickNext(ids, await rotationStorage.get('lastId'))
  await rotationStorage.setValue({ lastId: id })
  return id
}

async function pickShared(rotation, mediaId, rotatedAt) {
  const ids = await db.getAllKeys()
  const exists = ids.includes(mediaId)
  if (exists && !isDue(rotation, rotatedAt)) return mediaId

  const id = pickNext(ids, mediaId)
  if (id != null && id !== mediaId) {
    await settingsStorage.update({ mediaId: id, rotatedAt: Date.now() })
  }
  return id
}

export async function showWallpaper(rotation, id) {
  if (rotation === 'tab') await rotationStorage.setValue({ lastId: id })
  else await settingsStorage.update({ mediaId: id, rotatedAt: Date.now() })
}

export async function nextWallpaper(rotation, currentId) {
  const id = pickNext(await db.getAllKeys(), currentId)
  if (id == null || id === currentId) return null
  await showWallpaper(rotation, id)
  return id
}

// Id of the wallpaper to show: undefined while deciding, null when there is none
export default function useWallpaperId(config) {
  const [wallpaperId, setWallpaperId] = useState(undefined)
  const tabPick = useRef(null)
  const loaded = config !== null
  const rotation = config?.rotation ?? 'off'
  const mediaId = config?.mediaId ?? null
  const rotatedAt = config?.rotatedAt

  useEffect(() => {
    if (!loaded) return
    let cancelled = false

    const choose = async () => {
      if (rotation === 'off') return mediaId
      if (rotation === 'tab') {
        tabPick.current ??= pickForTab()
        return tabPick.current
      }
      return pickShared(rotation, mediaId, rotatedAt)
    }

    choose()
      .then((id) => !cancelled && setWallpaperId(id ?? null))
      .catch((err) => {
        console.error('[NewTab]: Failed to pick wallpaper', err)
        if (!cancelled) setWallpaperId(mediaId)
      })
    return () => {
      cancelled = true
    }
  }, [loaded, rotation, mediaId, rotatedAt])

  return wallpaperId
}
