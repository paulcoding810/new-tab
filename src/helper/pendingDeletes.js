import Storage from './Storage'

const pendingStorage = new Storage('pendingDeletes')

// Long enough for the deletes to land after the undo window, so a crashed settings page can't hide wallpapers for good
const SLACK_MS = 10_000

export const markPendingDeletes = (ids, undoMs) =>
  ids.length
    ? pendingStorage.setValue({ ids, until: Date.now() + undoMs + SLACK_MS })
    : pendingStorage.clear()

export async function pendingDeleteIds(now = Date.now()) {
  const pending = await pendingStorage.get()
  return pending && pending.until > now ? pending.ids : []
}
