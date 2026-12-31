import { db, settingsStorage } from '.'

const MAGIC = 'NEWTAB-BACKUP 1\n'
const NOT_A_BACKUP = "That file isn't a New Tab backup."
const DEVICE_SETTINGS = ['initialized', 'maxBlobSize']

const describeBlob = (blob) => ({ type: blob.type, size: blob.size })

export async function createBackup() {
  const [records, settings] = await Promise.all([db.getAll(), settingsStorage.get()])
  const files = []
  const media = records.map((record) => {
    const entry = { id: record.id, url: record.url, color: record.color }
    entry.blob = describeBlob(record.blob)
    files.push(record.blob)
    if (record.thumb instanceof Blob) {
      entry.thumb = describeBlob(record.thumb)
      files.push(record.thumb)
    } else if (record.thumb === null) {
      entry.thumb = null
    }
    return entry
  })
  const header = JSON.stringify({ settings: settings ?? {}, media })
  const headerBytes = new TextEncoder().encode(header)
  return new Blob([MAGIC, `${headerBytes.length}\n`, headerBytes, ...files], {
    type: 'application/octet-stream',
  })
}

async function readHeader(file) {
  const start = await file.slice(0, MAGIC.length + 24).text()
  const lengthEnd = start.indexOf('\n', MAGIC.length)
  const length = Number(start.slice(MAGIC.length, lengthEnd))
  if (!start.startsWith(MAGIC) || lengthEnd < 0 || !Number.isInteger(length))
    throw new Error(NOT_A_BACKUP)
  const offset = lengthEnd + 1
  try {
    return {
      header: JSON.parse(await file.slice(offset, offset + length).text()),
      offset: offset + length,
    }
  } catch {
    throw new Error(NOT_A_BACKUP)
  }
}

// Adds the backup's wallpapers that aren't in the library yet and restores its settings
export async function restoreBackup(file, { beforeAdding } = {}) {
  const { header, offset: filesStart } = await readHeader(file)
  const media = header.media ?? []
  const size = media.reduce((sum, entry) => sum + entry.blob.size + (entry.thumb?.size ?? 0), 0)
  if (filesStart + size > file.size) throw new Error('This backup is incomplete.')
  await beforeAdding?.()
  let offset = filesStart
  const take = ({ type, size }) => {
    const blob = file.slice(offset, offset + size, type)
    offset += size
    return blob
  }

  const ids = new Map()
  let added = 0
  let skipped = 0
  for (const entry of media) {
    const blob = take(entry.blob)
    const thumb = entry.thumb ? take(entry.thumb) : entry.thumb
    const existing = await db.getByIndex('urlIndex', entry.url)
    if (existing) {
      ids.set(entry.id, existing.id)
      skipped++
      continue
    }
    const record = { blob, url: entry.url, color: entry.color }
    if (thumb !== undefined) record.thumb = thumb
    ids.set(entry.id, await db.add(record))
    added++
  }

  const settings = { ...header.settings }
  DEVICE_SETTINGS.forEach((key) => delete settings[key])
  settings.mediaId = ids.get(header.settings?.mediaId) ?? null
  await settingsStorage.update(settings)

  return { added, skipped }
}
