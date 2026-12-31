const createEvent = () => {
  const listeners = new Set()
  return {
    addListener: (listener) => listeners.add(listener),
    removeListener: (listener) => listeners.delete(listener),
    dispatch: (...args) => Promise.all([...listeners].map((listener) => listener(...args))),
  }
}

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
    runtime: {
      lastError: undefined,
      openOptionsPage: () => {},
      getURL: (path) => `chrome-extension://test-id/${path}`,
      onInstalled: createEvent(),
      onMessage: createEvent(),
      sendMessage(message) {
        return this.onMessage.dispatch(message, {})
      },
    },
    action: { onClicked: createEvent() },
    contextMenus: {
      create: () => {},
      removeAll: (callback) => callback?.(),
      onClicked: createEvent(),
    },
    scripting: { executeScript: async () => [] },
    tabs: { create: async (props) => props },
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
