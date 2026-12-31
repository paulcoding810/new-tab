import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { homedir, platform, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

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

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const apps =
    {
      darwin: [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
      ],
      linux: ['chrome-linux64/chrome', 'chrome-linux/chrome'],
    }[platform()] ?? []
  const roots = [
    join(homedir(), 'Library/Caches/ms-playwright'),
    join(homedir(), '.cache/ms-playwright'),
  ]
  for (const root of roots.filter(existsSync)) {
    const versions = readdirSync(root)
      .filter((dir) => /^chromium-\d+$/.test(dir))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    for (const version of versions) {
      const bin = apps.map((app) => join(root, version, app)).find(existsSync)
      if (bin) return bin
    }
  }
  throw new Error(
    'No Chrome for Testing found. Set CHROME_PATH or run `npx playwright install chromium`.',
  )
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

async function startChrome(ext, profile) {
  const child = spawn(
    findChrome(),
    [
      `--user-data-dir=${profile}`,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      '--headless=new',
      '--hide-scrollbars',
      '--force-color-profile=srgb',
      `--disable-extensions-except=${ext}`,
      `--load-extension=${ext}`,
      'about:blank',
    ],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  )
  const wsUrl = await new Promise((resolve, reject) => {
    let buffer = ''
    const read = (chunk) => {
      buffer += chunk
      const match = buffer.match(/DevTools listening on (ws:\S+)/)
      if (match) resolve(match[1])
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('exit', (code) => reject(new Error(`Chrome exited early with code ${code}`)))
  })
  const ws = new WebSocket(wsUrl)
  await new Promise((resolve) => ws.addEventListener('open', resolve))
  let nextId = 1
  const pending = new Map()
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    pending.get(message.id)?.(message)
    pending.delete(message.id)
  })
  const send = (method, params = {}, extra = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      pending.set(id, (m) =>
        m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result),
      )
      ws.send(JSON.stringify({ id, method, params, ...extra }))
    })
  const stop = async () => {
    ws.close()
    child.kill()
    await new Promise((r) => (child.exitCode === null ? child.once('exit', r) : r()))
  }
  return { send, stop }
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
        const { data } = await session('Page.captureScreenshot', { format: 'png' })
        const file = join(OUT, name)
        writeFileSync(file, Buffer.from(data, 'base64'))
        console.log(`Screenshot: ${file}`)
      },
      close: () => send('Target.closeTarget', { targetId }),
    }
  }

const seed = `(async () => {
  for (let i = 0; i < 50 && !(await settingsStorage.get('initialized')); i++) {
    await new Promise((r) => setTimeout(r, 200))
  }
  await db.clear()
  ${readFileSync(join(ROOT, 'scripts/store-wallpapers.js'), 'utf8')}
  const ids = {}
  for (const [name, paint] of Object.entries(WALLPAPERS)) {
    const canvas = new OffscreenCanvas(1920, 1080)
    paint(canvas.getContext('2d'), 1920, 1080)
    const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.92 })
    ids[name] = await db.add({ blob, url: 'file://sha256-store-' + name })
  }
  await chrome.storage.local.set({ weather: ${JSON.stringify(weatherCache)} })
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
const chrome = await startChrome(ext, profile)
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
