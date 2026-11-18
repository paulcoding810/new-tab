// In-memory stand-in for the chrome.storage.local and runtime APIs used by the extension
export function createChromeMock(initial = {}) {
  const data = structuredClone(initial)
  const listeners = new Set()

  const emit = (changes) => listeners.forEach((listener) => listener(changes, 'local'))

  const local = {
    get(key, callback) {
      queueMicrotask(() => callback(key in data ? { [key]: structuredClone(data[key]) } : {}))
    },
    set(items, callback) {
      const changes = {}
      for (const [key, newValue] of Object.entries(items)) {
        changes[key] = { oldValue: data[key], newValue: structuredClone(newValue) }
        data[key] = structuredClone(newValue)
      }
      queueMicrotask(() => {
        callback?.()
        emit(changes)
      })
    },
    remove(key, callback) {
      const changes = { [key]: { oldValue: data[key] } }
      delete data[key]
      queueMicrotask(() => {
        callback?.()
        emit(changes)
      })
    },
  }

  return {
    runtime: { lastError: undefined, openOptionsPage: () => {} },
    permissions: { contains: async () => true, request: (_, callback) => callback(true) },
    storage: {
      local,
      onChanged: {
        addListener: (listener) => listeners.add(listener),
        removeListener: (listener) => listeners.delete(listener),
        emit,
      },
    },
    data,
  }
}
