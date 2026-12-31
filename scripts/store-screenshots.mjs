import { Buffer } from 'node:buffer'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { startChrome } from './chrome.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const OUT = resolve(ROOT, process.argv[2] ?? 'qa/store')
const BUILD = join(ROOT, 'build/chrome')
const WIDTH = 1280
const HEIGHT = 800
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

// Sample data a fresh browser profile lacks
const TOP_SITES = [
  { url: 'https://www.wikipedia.org/', title: 'Wikipedia' },
  { url: 'https://github.com/', title: 'GitHub' },
  { url: 'https://www.youtube.com/', title: 'YouTube' },
  { url: 'https://mail.google.com/', title: 'Gmail' },
  { url: 'https://www.reddit.com/', title: 'Reddit' },
]
const coords = { latitude: 38.72, longitude: -9.14, name: 'Lisbon, PT' }
const weatherCache = {
  params: new URLSearchParams({
    lat: coords.latitude,
    lon: coords.longitude,
    appid: 'store-key',
    units: 'metric',
  }).toString(),
  fetchedAt: Date.now() + 60 * 60 * 1000,
  data: {
    name: 'Lisbon',
    main: { temp: 21.3, feels_like: 21.0, temp_max: 23.4, temp_min: 16.8 },
    weather: [{ icon: '02d', description: 'few clouds' }],
  },
}
const baseSettings = {
  rotation: 'off',
  showsWallpaper: true,
  showsTime: true,
  showsDate: true,
  clockFormat: '24',
  showsSearch: true,
  searchEngine: 'google',
  showsShortcuts: true,
  hiddenShortcuts: [],
  showsWeather: true,
  weatherApiKey: 'store-key',
  weatherUnit: 'C',
  coords,
  cardBoxes: true,
  tintCards: true,
  wallpaperFit: 'cover',
  blur: 0,
}

// Grant most visited sites up front, as a user who turned them on would have
function prepareExtension() {
  const ext = mkdtempSync(join(tmpdir(), 'new-tab-store-ext-'))
  cpSync(BUILD, ext, { recursive: true })
  const manifest = JSON.parse(readFileSync(join(ext, 'manifest.json'), 'utf8'))
  manifest.permissions = [...manifest.permissions, 'topSites']
  manifest.optional_permissions = []
  writeFileSync(join(ext, 'manifest.json'), JSON.stringify(manifest))
  return ext
}

async function extensionOrigin(send) {
  for (let i = 0; i < 50; i++) {
    const { targetInfos } = await send('Target.getTargets')
    const worker = targetInfos.find(
      (t) => t.type === 'service_worker' && t.url.endsWith('/service-worker-loader.js'),
    )
    if (worker) return `chrome-extension://${new URL(worker.url).host}`
    await sleep(200)
  }
  throw new Error('The extension did not start')
}

const opener = (send, origin) =>
  async function open(page, { dark = false } = {}) {
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const session = (method, params) => send(method, params, { sessionId })
    await session('Page.enable')
    await session('Emulation.setDeviceMetricsOverride', {
      width: WIDTH,
      height: HEIGHT,
      deviceScaleFactor: 1,
      mobile: false,
    })
    await session('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }],
    })
    await session('Page.addScriptToEvaluateOnNewDocument', {
      source: `if (globalThis.chrome?.topSites) chrome.topSites.get = async () => ${JSON.stringify(TOP_SITES)}`,
    })
    await session('Page.navigate', { url: `${origin}/${page}` })
    await sleep(2500)
    return {
      evaluate: async (expression) => {
        const result = await session('Runtime.evaluate', {
          expression,
          awaitPromise: true,
          returnByValue: true,
        })
        if (result.exceptionDetails)
          throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed')
        return result.result.value
      },
      save: async (name) => {
        await session('Runtime.evaluate', {
          expression: 'Promise.all(document.getAnimations().map((a) => a.finished))',
          awaitPromise: true,
        })
        const { data } = await session('Page.captureScreenshot', { format: 'png' })
        const file = join(OUT, name)
        writeFileSync(file, Buffer.from(data, 'base64'))
        console.log(`Screenshot: ${file}`)
      },
      close: () => send('Target.closeTarget', { targetId }),
    }
  }

// A fresh install adds the default wallpapers; key them by name
const seed = `(async () => {
  for (let i = 0; i < 50 && !(await settingsStorage.get('initialized')); i++) {
    await new Promise((r) => setTimeout(r, 200))
  }
  await chrome.storage.local.set({ weather: ${JSON.stringify(weatherCache)} })
  const ids = {}
  for (const { id, url } of await db.getAll()) ids[url.match(/(\\w+)\\.svg$/)[1]] = id
  return ids
})()`

const scrollBelowHeader = (element, offset) => `(() => {
  const el = ${element}
  window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - ${offset})
})()`

if (!existsSync(join(BUILD, 'manifest.json'))) {
  console.error(`${BUILD} has no manifest.json. Run \`pnpm build\` first.`)
  process.exit(2)
}

const ext = prepareExtension()
const profile = mkdtempSync(join(tmpdir(), 'new-tab-store-profile-'))
const chrome = await startChrome(profile, [
  `--disable-extensions-except=${ext}`,
  `--load-extension=${ext}`,
])
let exitCode = 0

try {
  mkdirSync(OUT, { recursive: true })
  const open = opener(chrome.send, await extensionOrigin(chrome.send))

  const options = await open('options.html')
  const ids = await options.evaluate(seed)
  const apply = (extra) =>
    options.evaluate(
      `settingsStorage.update(${JSON.stringify({ ...baseSettings, rotatedAt: Date.now(), ...extra })})`,
    )

  // The settings page makes thumbnails and picks each wallpaper's color
  await apply({ mediaId: ids.sunset })
  await options.evaluate('location.reload()')
  await sleep(5000)

  const newTabs = [
    ['01-new-tab.png', { mediaId: ids.sunset }],
    [
      '02-new-tab-minimal.png',
      { mediaId: ids.aurora, cardBoxes: false, showsShortcuts: false, clockFormat: '12' },
    ],
    ['03-new-tab-forest.png', { mediaId: ids.forest }],
  ]
  for (const [name, settings] of newTabs) {
    await apply(settings)
    const tab = await open('newtab.html')
    await tab.save(name)
    await tab.close()
  }

  await apply({ mediaId: ids.sunset })
  await options.close()

  const library = await open('options.html')
  await sleep(1500)
  await library.evaluate(
    scrollBelowHeader(`document.querySelector('#media-url').closest('.grid')`, 80),
  )
  await sleep(800)
  await library.save('04-settings-wallpapers.png')
  await library.close()

  const widgets = await open('options.html', { dark: true })
  await sleep(1500)
  await widgets.evaluate(scrollBelowHeader(`document.getElementById('widgets')`, 96))
  await sleep(800)
  await widgets.save('05-settings-widgets.png')
  await widgets.close()
} catch (error) {
  console.error(error.message)
  exitCode = 2
} finally {
  await chrome.stop()
  rmSync(profile, { recursive: true, force: true })
  rmSync(ext, { recursive: true, force: true })
}
process.exit(exitCode)
