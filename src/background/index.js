import { db, DELETE_MEDIA, deleteMediaRecords, settingsStorage, validateBlob } from '../helper'
import { hideLoading, showError, showLoading, showSuccess } from './scripts'

// The library lists the newest first, so the applied one goes last
const DEFAULT_WALLPAPERS = ['dunes', 'ocean', 'forest', 'aurora', 'sunset']

chrome.runtime.onInstalled.addListener(async () => {
  console.log('background has been installed')
  const initialized = await settingsStorage.get('initialized')
  if (initialized) {
    return
  }

  try {
    let id
    for (const name of DEFAULT_WALLPAPERS) {
      const url = chrome.runtime.getURL(`img/wallpapers/${name}.svg`)
      const blob = await (await fetch(url)).blob()
      id = await db.add({ blob, url })
    }

    // init settingsStorage with default values
    await settingsStorage.setValue({
      mediaId: id,
      blur: 0,
      showsTime: true,
      showsWallpaper: true,
      initialized: true,
      maxBlobSize: 52_428_800, // 50MB in bytes
      showsWeather: false,
      weatherApiKey: null,
      coords: null,
      weatherUnit: 'C',
    })
  } catch (error) {
    console.error('Failed to init data', error)
  }
})

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === DELETE_MEDIA) {
    deleteMediaRecords(message.ids).catch((error) => console.error('Failed to delete media', error))
  }
})

chrome.action.onClicked.addListener((tab) => {
  const url = chrome.runtime.getURL('options.html')
  chrome.tabs.create({ url })
})

// Menus outlive the background script, so clear the old one before adding it again
chrome.contextMenus.removeAll(() => {
  chrome.contextMenus.create({
    id: 'set-background',
    title: 'Set as NewTab background',
    contexts: ['image', 'video'],
  })
})

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  switch (info.menuItemId) {
    case 'set-background':
      chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: showLoading,
      })
      try {
        const url = info.srcUrl

        if (!url) throw new Error('No srcUrl')
        const existing = await db.getByIndex('urlIndex', url)
        if (existing) {
          await settingsStorage.update({ mediaId: existing.id, rotatedAt: Date.now() })
          chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: showSuccess,
            args: ['Already in your library. Applied it.'],
          })
          return
        }

        const response = await fetch(url)
        if (!response.ok) throw new Error(`HTTP error: ${response.status}`)

        const blob = await response.blob()
        await validateBlob(blob)

        const id = await db.add({ blob, url: url })
        await settingsStorage.update({ mediaId: id, rotatedAt: Date.now() })
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: showSuccess,
        })
      } catch (error) {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: showError,
          args: [error.message],
        })
      } finally {
        chrome.scripting.executeScript({
          target: { tabId: tab.id },
          func: hideLoading,
        })
      }
      break
    default:
      break
  }
})
