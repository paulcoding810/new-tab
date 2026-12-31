import { fetchMedia } from '../xhr'
import { pageMediaUrls } from './pageMedia'
import { analyzeMedia } from './media'
import IndexedDBWrapper from './IDB'
import Storage from './Storage'

const settingsStorage = new Storage('settings')
const db = new IndexedDBWrapper('NewTab', 'media', 2, [
  { name: 'urlIndex', keyPath: 'url', options: { unique: true } },
])

async function fetchUrlAndSaveMediaBlob(mediaUrl, onProgress) {
  const blob = await fetchMedia(mediaUrl, onProgress)
  if (!blob.type.startsWith('text/html')) return saveMediaBlob(mediaUrl, blob)

  let lastError = null
  for (const found of pageMediaUrls(await blob.text(), mediaUrl)) {
    try {
      const media = await fetchMedia(found, onProgress)
      if (isMediaType(media.type)) return saveMediaBlob(mediaUrl, media)
    } catch (err) {
      lastError = err
    }
  }
  throw lastError ?? new Error('That page has no image or video to use. Try a direct link.')
}

const isMediaType = (type) => type.startsWith('video') || type.startsWith('image')

async function saveMediaBlob(url, blob) {
  await validateBlob(blob)

  const meta = await analyzeMedia(blob).catch(() => ({}))
  const id = await db.add({ blob, url, ...meta })

  const media = await db.get(id)
  return media
}

async function validateBlob(blob) {
  const MAX_BLOB_SIZE = await settingsStorage.get('maxBlobSize')

  if (blob.size > MAX_BLOB_SIZE) {
    throw new Error(
      `The blob size (${bytesToMB(blob.size)}) exceeds the maximum allowed size of ${bytesToMB(MAX_BLOB_SIZE)}.`,
    )
  }
  if (blob.size === 0) {
    throw new Error('Empty blob!')
  }
  if (!isMediaType(blob.type)) {
    throw new Error(
      `Type (${blob.type}) is not supported. It should be either 'video/*' or 'image/*'.`,
    )
  }
  return true
}

async function isUrlDuplicated(url) {
  const foundMedia = await db.getByIndex('urlIndex', url)
  return Boolean(foundMedia)
}

async function contentKey(blob) {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer())
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return `file://sha256-${hex}`
}

const DELETE_MEDIA = 'DELETE_MEDIA'

async function deleteMediaRecords(ids) {
  await Promise.all(ids.map((id) => db.delete(id)))
  if (ids.includes(await settingsStorage.get('mediaId'))) {
    await settingsStorage.set('mediaId', null)
  }
}

function bytesToMB(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2) + ' MB'
}

async function isPermissionsGranted() {
  return await chrome.permissions.contains({
    origins: ['https://*/*'],
  })
}

function isValidURL(string) {
  try {
    new URL(string)
    return true
  } catch (_) {
    return false
  }
}

export {
  bytesToMB,
  contentKey,
  DELETE_MEDIA,
  deleteMediaRecords,
  db,
  fetchUrlAndSaveMediaBlob,
  isPermissionsGranted,
  isUrlDuplicated,
  isValidURL,
  saveMediaBlob,
  settingsStorage,
  validateBlob,
}

globalThis['db'] = db
globalThis['settingsStorage'] = settingsStorage
