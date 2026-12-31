import { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, platform, tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({
  options: {
    browser: { type: 'string', default: 'chrome' },
    width: { type: 'string', default: '1280' },
    height: { type: 'string', default: '800' },
    empty: { type: 'boolean', default: false },
    dark: { type: 'boolean', default: false },
    settings: { type: 'string', default: '{}' },
    headed: { type: 'boolean', default: false },
    ext: { type: 'string' },
    out: { type: 'string', default: 'qa/pages' },
    name: { type: 'string' },
    help: { type: 'boolean', short: 'h', default: false },
  },
})

if (args.help) {
  console.log(`Opens the real New Tab and options pages, measures them and saves screenshots.

  --browser B   chrome (default) or firefox
  --width N     viewport width (default 1280)
  --height N    viewport height (default 800)
  --empty       seed no wallpaper, to check the "No wallpaper selected" state
  --dark        render with the dark color scheme
  --settings J  extra settings as JSON, e.g. '{"cardBoxes":false}'
  --headed      show the browser window instead of running headless
  --ext DIR     unpacked extension (default build/chrome or build/firefox)
  --out DIR     where screenshots go (default qa/pages)
  --name NAME   screenshot file prefix (default the browser name)

Chrome comes from CHROME_PATH, or the newest Playwright download in ~/Library/Caches/ms-playwright
or ~/.cache/ms-playwright. Branded Chrome ignores --load-extension, so it cannot be used.
Firefox comes from FIREFOX_PATH, or Firefox Developer Edition / Nightly.
Exits 1 when a widget overlaps another, leaves the window or is missing, or a page scrolls
sideways; 2 when the probe cannot run.`)
  process.exit(0)
}

if (!['chrome', 'firefox'].includes(args.browser)) {
  console.error(`Unknown browser "${args.browser}"; use chrome or firefox`)
  process.exit(2)
}

const GECKO_ID = 'new-tab@paulcoding.com'
const TIMEOUT = 15000
const viewport = { width: Number(args.width), height: Number(args.height) }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH
  const roots = [
    join(homedir(), 'Library/Caches/ms-playwright'),
    join(homedir(), '.cache/ms-playwright'),
  ]
  const app =
    {
      darwin: [
        'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
        'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
      ],
      linux: ['chrome-linux64/chrome', 'chrome-linux/chrome'],
    }[platform()] ?? []

  for (const root of roots.filter(existsSync)) {
    const versions = readdirSync(root)
      .filter((dir) => /^chromium-\d+$/.test(dir))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
    for (const version of versions) {
      const bin = app.map((rel) => join(root, version, rel)).find(existsSync)
      if (bin) return bin
    }
  }
  throw new Error(
    'No Chrome for Testing found. Set CHROME_PATH or run `npx playwright install chromium`.',
  )
}

function findFirefox() {
  if (process.env.FIREFOX_PATH) return process.env.FIREFOX_PATH
  const candidates =
    {
      darwin: [
        '/Applications/Firefox Developer Edition.app/Contents/MacOS/firefox',
        '/Applications/Firefox Nightly.app/Contents/MacOS/firefox',
      ],
      linux: ['/usr/bin/firefox-developer-edition', '/usr/bin/firefox-nightly'],
    }[platform()] ?? []
  const bin = candidates.find(existsSync)
  if (bin) return bin
  throw new Error('No Firefox Developer Edition or Nightly found. Set FIREFOX_PATH.')
}

function launch(bin, argv, env, pattern) {
  const child = spawn(bin, argv, {
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, ...env },
  })
  const url = new Promise((resolve, reject) => {
    let buffer = ''
    const read = (chunk) => {
      buffer += chunk
      const match = buffer.match(pattern)
      if (match) resolve(match[1])
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('exit', (code) => reject(new Error(`Browser exited early with code ${code}`)))
    setTimeout(() => reject(new Error('Browser did not open a debugging port within 30s')), 30000)
  })
  return { child, url }
}

async function connect(url, isReply, toError) {
  const ws = new WebSocket(url)
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve)
    ws.addEventListener('error', () => reject(new Error(`Could not connect to ${url}`)))
  })
  let nextId = 1
  const pending = new Map()
  ws.addEventListener('message', (event) => {
    const message = JSON.parse(event.data)
    if (!isReply(message)) return
    pending.get(message.id)?.(message)
    pending.delete(message.id)
  })
  const send = (method, params = {}, extra = {}) =>
    new Promise((resolve, reject) => {
      const id = nextId++
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error(`${method}: no reply within ${TIMEOUT / 1000}s`))
      }, TIMEOUT)
      pending.set(id, (m) => {
        clearTimeout(timer)
        const error = toError(m)
        error ? reject(new Error(`${method}: ${error}`)) : resolve(m.result)
      })
      ws.send(JSON.stringify({ id, method, params, ...extra }))
    })
  return { ws, send }
}

const stopper = (child, profile) => async () => {
  child.kill()
  await new Promise((r) => (child.exitCode === null ? child.once('exit', r) : r()))
  rmSync(profile, { recursive: true, force: true })
}

async function chromeDriver(ext) {
  const profile = mkdtempSync(join(tmpdir(), 'new-tab-probe-'))
  const { child, url } = launch(
    findChrome(),
    [
      `--user-data-dir=${profile}`,
      '--remote-debugging-port=0',
      '--no-first-run',
      '--no-default-browser-check',
      ...(args.headed ? [] : ['--headless=new']),
      `--disable-extensions-except=${ext}`,
      `--load-extension=${ext}`,
      'about:blank',
    ],
    {},
    /DevTools listening on (ws:\S+)/,
  )
  const close = stopper(child, profile)

  try {
    const { ws, send } = await connect(
      await url,
      (m) => m.id !== undefined,
      (m) => m.error?.message,
    )

    const findTarget = async (predicate, what) => {
      for (let i = 0; i < 50; i++) {
        const { targetInfos } = await send('Target.getTargets')
        const target = targetInfos.find(predicate)
        if (target) return target
        await sleep(200)
      }
      throw new Error(`Timed out waiting for ${what}`)
    }
    const evaluate = async (sessionId, expression) => {
      const result = await send(
        'Runtime.evaluate',
        { expression, awaitPromise: true, returnByValue: true },
        { sessionId },
      )
      if (result.exceptionDetails)
        throw new Error(result.exceptionDetails.exception?.description ?? 'evaluate failed')
      return result.result.value
    }

    const worker = await findTarget(
      (t) => t.type === 'service_worker' && t.url.endsWith('/service-worker-loader.js'),
      'the extension service worker',
    )
    const origin = `chrome-extension://${new URL(worker.url).host}`

    return {
      async open(page) {
        const { targetId } = await send('Target.createTarget', { url: `${origin}/${page}` })
        const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
        await send(
          'Emulation.setDeviceMetricsOverride',
          {
            ...viewport,
            deviceScaleFactor: 1,
            mobile: false,
          },
          { sessionId },
        )
        if (args.dark) {
          await send(
            'Emulation.setEmulatedMedia',
            { features: [{ name: 'prefers-color-scheme', value: 'dark' }] },
            { sessionId },
          )
        }
        await sleep(1500)
        return {
          evaluate: (expression) => evaluate(sessionId, expression),
          async screenshot() {
            return (await send('Page.captureScreenshot', { format: 'png' }, { sessionId })).data
          },
        }
      },
      async close() {
        ws.close()
        await close()
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}

async function firefoxDriver(ext) {
  const uuid = crypto.randomUUID()
  const profile = mkdtempSync(join(tmpdir(), 'new-tab-probe-'))
  const prefs = {
    'extensions.webextensions.uuids': JSON.stringify({ [GECKO_ID]: uuid }),
    'browser.shell.checkDefaultBrowser': false,
    'browser.aboutwelcome.enabled': false,
    'browser.startup.homepage_override.mstone': 'ignore',
    'datareporting.policy.dataSubmissionEnabled': false,
    ...(args.dark && { 'layout.css.prefers-color-scheme.content-override': 0 }),
  }
  writeFileSync(
    join(profile, 'user.js'),
    Object.entries(prefs)
      .map(([key, value]) => `user_pref(${JSON.stringify(key)}, ${JSON.stringify(value)});`)
      .join('\n'),
  )
  const { child, url } = launch(
    findFirefox(),
    [
      '--profile',
      profile,
      '--no-remote',
      ...(args.headed ? [] : ['--headless']),
      '--remote-debugging-port',
      '0',
      'about:blank',
    ],
    { MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: '1' },
    /WebDriver BiDi listening on (ws:\S+)/,
  )
  const close = stopper(child, profile)

  try {
    const { ws, send } = await connect(
      `${await url}/session`,
      (m) => m.type === 'success' || m.type === 'error',
      (m) => m.type === 'error' && `${m.error}: ${m.message}`,
    )
    const evaluate = async (context, expression) => {
      const result = await send('script.evaluate', {
        expression,
        target: { context },
        awaitPromise: true,
      })
      if (result.type === 'exception') throw new Error(result.exceptionDetails.text)
      return result.result.value
    }

    await send('session.new', { capabilities: {} })
    await send('webExtension.install', { extensionData: { type: 'path', path: ext } })

    const chromeWindow = (await send('browsingContext.getTree', { 'moz:scope': 'chrome' }))
      .contexts[0].context
    const known = new Set()

    return {
      async open(page) {
        const pageUrl = `moz-extension://${uuid}/${page}`
        await evaluate(
          chromeWindow,
          `(() => {
            gBrowser.selectedTab = gBrowser.addTab(${JSON.stringify(pageUrl)}, {
              triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
            })
          })()`,
        )
        let context
        for (let i = 0; i < 50 && !context; i++) {
          const { contexts } = await send('browsingContext.getTree', {})
          context = contexts.find((c) => c.url === pageUrl && !known.has(c.context))?.context
          if (!context) await sleep(200)
        }
        if (!context) throw new Error(`Timed out waiting for ${page}`)
        known.add(context)
        await evaluate(
          chromeWindow,
          `(() => {
            const page = gBrowser.selectedBrowser
            window.resizeTo(
              ${viewport.width} + window.outerWidth - page.clientWidth,
              ${viewport.height} + window.outerHeight - page.clientHeight,
            )
          })()`,
        )
        await sleep(1500)
        return {
          evaluate: (expression) => evaluate(context, expression),
          async screenshot() {
            const dataUrl = await evaluate(
              chromeWindow,
              `(async () => {
                const bitmap = await gBrowser.selectedBrowser.browsingContext.currentWindowGlobal
                  .drawSnapshot(null, 1, 'white')
                const canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas')
                canvas.width = bitmap.width
                canvas.height = bitmap.height
                canvas.getContext('2d').drawImage(bitmap, 0, 0)
                return canvas.toDataURL('image/png')
              })()`,
            )
            return dataUrl.split(',')[1]
          },
        }
      },
      async close() {
        ws.close()
        await close()
      },
    }
  } catch (error) {
    await close()
    throw error
  }
}

const coords = { latitude: 21.03, longitude: 105.85, name: 'Hanoi, VN' }
const weatherParams = new URLSearchParams({
  lat: coords.latitude,
  lon: coords.longitude,
  appid: 'probe-key',
  units: 'metric',
}).toString()
const weather = {
  name: 'Hanoi',
  main: { temp: 28.4, feels_like: 31.6, temp_max: 29.5, temp_min: 25.2 },
  weather: [{ icon: '01d', description: 'clear sky' }],
}

const seed = `(async () => {
  const api = globalThis.browser ?? chrome
  for (let i = 0; i < 50 && !(await settingsStorage.get('initialized')); i++) {
    await new Promise((r) => setTimeout(r, 200))
  }
  await db.clear()
  let mediaId = null
  if (!${args.empty}) {
    const canvas = new OffscreenCanvas(1920, 1080)
    const ctx = canvas.getContext('2d')
    const gradient = ctx.createLinearGradient(0, 0, 1920, 1080)
    gradient.addColorStop(0, '#1e3a8a')
    gradient.addColorStop(1, '#0f766e')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 1920, 1080)
    const blob = await canvas.convertToBlob({ type: 'image/png' })
    mediaId = await db.add({ blob, url: 'probe://wallpaper', color: '#1e3a8a', thumb: null })
  }
  await settingsStorage.update({
    mediaId,
    rotation: 'off',
    showsWallpaper: true,
    showsTime: true,
    showsWeather: true,
    showsShortcuts: true,
    weatherApiKey: 'probe-key',
    weatherUnit: 'C',
    coords: ${JSON.stringify(coords)},
    ...${JSON.stringify(JSON.parse(args.settings))},
  })
  await api.storage.local.set({
    weather: { params: ${JSON.stringify(weatherParams)}, data: ${JSON.stringify(weather)}, fetchedAt: Date.now() },
  })
  return mediaId
})()`

const measureNewTab = `(() => {
  const round = (r) => ({ left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom) })
  const box = (el) => el && round(el.getBoundingClientRect())
  const contentBox = (el) => {
    if (!el) return null
    const rects = [...el.children].map((child) => child.getBoundingClientRect())
    return round({
      left: Math.min(...rects.map((r) => r.left)),
      top: Math.min(...rects.map((r) => r.top)),
      right: Math.max(...rects.map((r) => r.right)),
      bottom: Math.max(...rects.map((r) => r.bottom)),
    })
  }
  const textEl = (tag, text) => [...document.querySelectorAll(tag)].find((el) => el.textContent === text)
  const luminance = (color) => {
    const [r, g, b] = color.match(/[\\d.]+/g).slice(0, 3).map((v) => {
      const c = v / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const contrast = (el) => {
    if (!el) return null
    const [a, b] = [getComputedStyle(el).color, getComputedStyle(document.documentElement).backgroundColor].map(luminance)
    return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10
  }
  const emptyHeading = textEl('h2', 'No wallpaper selected')
  return JSON.stringify({
    emptyStateContrast: contrast(emptyHeading),
    window: { width: innerWidth, height: innerHeight },
    page: { scrollWidth: document.documentElement.scrollWidth, scrollHeight: document.documentElement.scrollHeight },
    wallpaper: box(document.querySelector('img[src^="blob:"], video')),
    widgets: {
      settings: box(document.querySelector('[aria-label="Open settings"]')),
      // Firefox asks for location consent first, which a probe can't grant
      weather: box(
        (textEl('p', 'Hanoi') ??
          textEl('p', 'Allow sharing your location with OpenWeatherMap to see the weather.'))?.parentElement,
      ),
      clock: box(document.querySelector('h1')?.parentElement),
      search: box(document.querySelector('form[role="search"]')),
      shortcuts: box(document.querySelector('nav[aria-label="Most visited"]')),
      emptyState: contentBox(textEl('h2', 'No wallpaper selected')?.parentElement),
    },
  })
})()`

const measureOptions = `(() => JSON.stringify({
  window: { width: document.documentElement.clientWidth, height: innerHeight },
  page: { scrollWidth: document.documentElement.scrollWidth },
  headings: [...document.querySelectorAll('h2')].map((h) => h.textContent),
}))()`

const measureNavHighlight = `(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms))
  const current = () => document.querySelector('nav[aria-label="Settings sections"] [aria-current]')?.getAttribute('href')
  const results = {}
  for (const id of ['wallpapers', 'widgets', 'look', 'backup']) {
    document.querySelector('nav[aria-label="Settings sections"] a[href="#' + id + '"]').click()
    await wait(300)
    results[id] = current()
  }
  window.scrollTo({ top: 0, behavior: 'instant' })
  await wait(300)
  results.top = current()
  window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' })
  await wait(300)
  results.bottom = current()
  window.scrollTo({ top: 0, behavior: 'instant' })
  await wait(300)
  results.backToTop = current()
  return JSON.stringify(results)
})()`

const overlaps = (a, b) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom

function checkNewTab(metrics) {
  const problems = []
  const { width, height } = metrics.window
  const expected = args.empty
    ? ['settings', 'weather', 'clock', 'search', 'emptyState']
    : ['settings', 'weather', 'clock', 'search']
  for (const name of expected) {
    if (!metrics.widgets[name]) problems.push(`${name} is missing`)
  }
  if (!args.empty && !metrics.wallpaper) problems.push('wallpaper is missing')
  if (metrics.emptyStateContrast != null && metrics.emptyStateContrast < 4.5)
    problems.push(`empty state text contrast is ${metrics.emptyStateContrast}:1, below 4.5:1`)
  if (metrics.wallpaper && (metrics.wallpaper.right < width || metrics.wallpaper.bottom < height))
    problems.push(`wallpaper covers only ${metrics.wallpaper.right}x${metrics.wallpaper.bottom}`)

  const present = Object.entries(metrics.widgets).filter(([, b]) => b)
  for (const [name, b] of present) {
    if (b.left < 0 || b.top < 0 || b.right > width || b.bottom > height)
      problems.push(`${name} leaves the ${width}x${height} window (${JSON.stringify(b)})`)
  }
  for (let i = 0; i < present.length; i++) {
    for (let j = i + 1; j < present.length; j++) {
      if (overlaps(present[i][1], present[j][1]))
        problems.push(`${present[i][0]} overlaps ${present[j][0]}`)
    }
  }
  if (metrics.page.scrollWidth > width)
    problems.push(`new tab scrolls sideways (${metrics.page.scrollWidth}px)`)
  return problems
}

function checkOptions(metrics) {
  const problems = []
  if (!metrics.headings.includes('Wallpapers')) problems.push('options page did not render')
  const expected = {
    wallpapers: '#wallpapers',
    widgets: '#widgets',
    look: '#look',
    backup: '#backup',
    top: '#wallpapers',
    bottom: '#backup',
    backToTop: '#wallpapers',
  }
  for (const [place, href] of Object.entries(expected)) {
    if (metrics.nav[place] !== href)
      problems.push(
        `menu highlights ${metrics.nav[place] ?? 'nothing'} at ${place}, expected ${href}`,
      )
  }
  if (metrics.page.scrollWidth > metrics.window.width)
    problems.push(`options page scrolls sideways (${metrics.page.scrollWidth}px)`)
  return problems
}

const ext = resolve(args.ext ?? `build/${args.browser}`)
const name = args.name ?? args.browser
let exitCode = 0
let driver

try {
  if (!existsSync(join(ext, 'manifest.json'))) {
    throw new Error(
      `${ext} has no manifest.json. Run \`pnpm build${args.browser === 'firefox' ? ':firefox' : ''}\` first.`,
    )
  }

  driver = await (args.browser === 'firefox' ? firefoxDriver(ext) : chromeDriver(ext))

  const options = await driver.open('options.html')
  await options.evaluate(seed)
  await options.evaluate('location.reload()')
  await sleep(1500)
  const optionsMetrics = JSON.parse(await options.evaluate(measureOptions))
  optionsMetrics.nav = JSON.parse(await options.evaluate(measureNavHighlight))
  console.log('options', JSON.stringify(optionsMetrics, null, 2))
  const optionsShot = await options.screenshot()

  const newTab = await driver.open('newtab.html')
  await sleep(1000)
  const newTabMetrics = JSON.parse(await newTab.evaluate(measureNewTab))
  console.log('newtab', JSON.stringify(newTabMetrics, null, 2))
  const { width, height } = newTabMetrics.window
  if (width !== viewport.width || height !== viewport.height) {
    console.warn(
      `Note: asked for ${viewport.width}x${viewport.height}, the browser gave ${width}x${height}`,
    )
  }

  const problems = [...checkNewTab(newTabMetrics), ...checkOptions(optionsMetrics)]
  if (problems.length) {
    problems.forEach((problem) => console.error(`Problem: ${problem}`))
    exitCode = 1
  } else {
    console.log(
      `OK: widgets fit the ${newTabMetrics.window.width}x${newTabMetrics.window.height} window without overlapping`,
    )
  }

  mkdirSync(args.out, { recursive: true })
  const newTabFile = resolve(args.out, `${name}-newtab.png`)
  writeFileSync(newTabFile, Buffer.from(await newTab.screenshot(), 'base64'))
  console.log(`Screenshot: ${newTabFile}`)
  const optionsFile = resolve(args.out, `${name}-options.png`)
  writeFileSync(optionsFile, Buffer.from(optionsShot, 'base64'))
  console.log(`Screenshot: ${optionsFile}`)
} catch (error) {
  console.error(error.message)
  exitCode = 2
} finally {
  await driver?.close()
}
process.exit(exitCode)
