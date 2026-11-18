export default class Storage {
  constructor(namespace = '') {
    this.namespace = namespace
  }

  async set(key, value) {
    const data = await this.get()
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [this.namespace]: { ...data, [key]: value } }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError)
        } else {
          resolve(true)
        }
      })
    })
  }

  async update(values) {
    const data = await this.get()
    return this.setValue({ ...data, ...values })
  }

  async setValue(value) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [this.namespace]: value }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError)
        } else {
          resolve(true)
        }
      })
    })
  }

  async get(key = null) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(this.namespace, (result) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError)
        } else {
          resolve(key ? result[this.namespace]?.[key] : result[this.namespace])
        }
      })
    })
  }

  async clear() {
    return new Promise((resolve, reject) => {
      chrome.storage.local.remove(this.namespace, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError)
        } else {
          resolve(true)
        }
      })
    })
  }

  subscribe(listener) {
    const handler = (changes, area) => {
      if (area === 'local' && this.namespace in changes) listener(changes[this.namespace].newValue)
    }
    chrome.storage.onChanged.addListener(handler)
    return () => chrome.storage.onChanged.removeListener(handler)
  }
}
