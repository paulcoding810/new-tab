export const WIDTH = 1920
export const HEIGHT = 1080

const rng = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const n = (value) => String(Math.round(value * 10) / 10)

const mix = (a, b, t) => {
  const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16))
  const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16))
  return `#${pa
    .map((v, i) =>
      Math.round(v + (pb[i] - v) * t)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`
}

const stops = (list) =>
  list
    .map(([at, color, opacity = 1]) =>
      opacity === 1
        ? `<stop offset="${at}" stop-color="${color}"/>`
        : `<stop offset="${at}" stop-color="${color}" stop-opacity="${opacity}"/>`,
    )
    .join('')

const vertical = (id, list, y0 = 0, y1 = HEIGHT) =>
  `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="${y0}" x2="0" y2="${y1}">${stops(list)}</linearGradient>`

const svg = (defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}"><defs>${defs}</defs>${body}</svg>\n`

const ridge = (base, amp, seed, color, step = 8) => {
  const r = rng(seed)
  const phases = [r() * 6, r() * 6, r() * 6]
  const points = []
  for (let x = 0; x <= WIDTH + step; x += step) {
    const y =
      base -
      amp *
        (0.55 * Math.sin(x / 310 + phases[0]) +
          0.3 * Math.sin(x / 130 + phases[1]) +
          0.15 * Math.sin(x / 47 + phases[2]) +
          0.08 * (r() - 0.5))
    points.push(`${x} ${n(y)}`)
  }
  return `<path fill="${color}" d="M0 ${HEIGHT}L${points.join('L')}L${WIDTH} ${HEIGHT}Z"/>`
}

// One tree, 1 unit tall with its base at the origin, scaled into place by <use>
const PINE = (() => {
  const parts = []
  for (let i = 0; i < 4; i++) {
    const top = -1 + i / 5
    const span = (0.42 * (i + 1.4)) / 4.4
    const bottom = top + 1 / 2.6
    parts.push(`M0 ${n3(top)}L${n3(-span)} ${n3(bottom)}L${n3(span)} ${n3(bottom)}Z`)
  }
  parts.push('M-.02 -.12h.04v.14h-.04Z')
  return `<path id="pine" d="${parts.join('')}"/>`
})()

function n3(value) {
  return String(Math.round(value * 1000) / 1000)
}

const pine = (x, baseY, height) =>
  `<use href="#pine" transform="translate(${n(x)} ${n(baseY)}) scale(${n(height)})"/>`

// Many small marks share a path per opacity, which keeps the file small
const grouped = (marks, draw) => {
  const groups = new Map()
  for (const mark of marks) {
    const key = mark.key
    groups.set(key, [...(groups.get(key) ?? []), draw(mark)])
  }
  return groups
}

export const WALLPAPERS = {
  sunset() {
    const defs = [
      vertical('sky', [
        [0, '#1b1040'],
        [0.38, '#7b2c6b'],
        [0.62, '#e0607e'],
        [0.8, '#f7a46b'],
      ]),
      `<radialGradient id="glow" gradientUnits="userSpaceOnUse" cx="1290" cy="690" r="520" fr="20">${stops(
        [
          [0, '#ffe2a0', 0.95],
          [0.18, '#ffbe78', 0.55],
          [1, '#ff9678', 0],
        ],
      )}</radialGradient>`,
    ]
    const body = [
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`,
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#glow)"/>`,
      '<circle cx="1290" cy="690" r="92" fill="#fff1c9"/>',
    ]
    for (let i = 0; i < 5; i++) {
      body.push(ridge(640 + i * 95, 170 - i * 22, 11 + i * 7, mix('a3507a', '160a24', i / 4)))
    }
    return svg(defs.join(''), body.join(''))
  },

  aurora() {
    const defs = [
      vertical('sky', [
        [0, '#020617'],
        [0.55, '#0b1d3a'],
        [1, '#0d3340'],
      ]),
      PINE,
    ]
    const r = rng(7)
    const stars = []
    for (let i = 0; i < 520; i++) {
      const alpha = 0.25 + r() * 0.75
      const size = r() < 0.93 ? 1.2 : 2.4
      stars.push({ key: Math.round(alpha * 10) / 10, x: r() * WIDTH, y: r() * HEIGHT * 0.75, size })
    }
    const starPaths = [
      ...grouped(stars, ({ x, y, size }) => `M${n(x)} ${n(y)}h${size}v${size}h-${size}Z`),
    ].map(([alpha, d]) => `<path fill="#fff" fill-opacity="${alpha}" d="${d.join('')}"/>`)

    // Soft blobs along each band look like a blur but are far cheaper to draw than a blur filter
    const bands = [
      ['#34d399', 0.4, 250, 110, 0.4],
      ['#2dd4bf', 0.28, 400, 90, 1.7],
      ['#818cf8', 0.35, 240, 70, 3.1],
      ['#34d399', 0.22, 180, 60, 4.4],
    ].map(([color, opacity, base, amp, phase], i) => {
      defs.push(
        `<radialGradient id="band${i}">${stops([
          [0, color, opacity],
          [0.5, color, opacity * 0.55],
          [1, color, 0],
        ])}</radialGradient>`,
      )
      const blobs = []
      for (let x = -160; x <= WIDTH + 160; x += 40) {
        const y = base + amp * Math.sin(x / 260 + phase) + 40 * Math.sin(x / 90 + phase * 2)
        blobs.push(`<ellipse cx="${x}" cy="${n(y)}" rx="110" ry="135"/>`)
      }
      return `<g fill="url(#band${i})" fill-opacity=".42">${blobs.join('')}</g>`
    })

    const trees = rng(5)
    const treeUses = []
    for (let x = -20; x < WIDTH + 40; x += 18 + trees() * 26) {
      treeUses.push(pine(x, 1000 + trees() * 40, 90 + trees() * 120))
    }
    const body = [
      `<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`,
      ...starPaths,
      bands.join(''),
      ridge(900, 70, 3, '#06101f'),
      `<g fill="#020814">${treeUses.join('')}<rect y="1030" width="${WIDTH}" height="${HEIGHT - 1030}"/></g>`,
    ]
    return svg(defs.join(''), body.join(''))
  },

  forest() {
    const defs = [
      vertical('sky', [
        [0, '#d7e3ea'],
        [0.6, '#eef2f3'],
        [1, '#c9d6dc'],
      ]),
      PINE,
    ]
    const body = [`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`]
    const layers = 5
    for (let i = 0; i < layers; i++) {
      const color = mix('b4c6cf', '1c2b30', i / (layers - 1))
      const r = rng(31 + i)
      const baseY = 560 + i * 120
      body.push(ridge(baseY + 40, 30, 50 + i, color))
      const trees = []
      for (let x = -30; x < WIDTH + 60; x += 22 + r() * (40 - i * 4)) {
        trees.push(pine(x, baseY + 50 + r() * 30, 110 + i * 45 + r() * 90))
      }
      body.push(`<g fill="${color}">${trees.join('')}</g>`)
      if (i < layers - 1) {
        defs.push(
          vertical(
            `fog${i}`,
            [
              [0, '#eef2f3', 0],
              [1, '#eef2f3', 0.55],
            ],
            baseY - 160,
            baseY + 80,
          ),
        )
        body.push(`<rect y="${baseY - 160}" width="${WIDTH}" height="240" fill="url(#fog${i})"/>`)
      }
    }
    return svg(defs.join(''), body.join(''))
  },

  ocean() {
    const horizon = 640
    const defs = [
      vertical(
        'sky',
        [
          [0, '#7fb3e6'],
          [0.45, '#c9b8e8'],
          [1, '#ffd2b0'],
        ],
        0,
        horizon,
      ),
      vertical(
        'sea',
        [
          [0, '#5b7fb8'],
          [1, '#0f2a55'],
        ],
        horizon,
        HEIGHT,
      ),
    ]
    const r = rng(17)
    const waves = []
    for (let i = 0; i < 260; i++) {
      const y = horizon + 6 + Math.pow(r(), 1.6) * (HEIGHT - horizon)
      const near = (y - horizon) / (HEIGHT - horizon)
      const len = 30 + near * 260 * r()
      const x = 640 + (r() - 0.5) * (160 + near * 900)
      const opacity = Math.min(1, Math.round((0.15 + (1 - near) * 0.5) * 1.4 * 20) / 20)
      const width = Math.round((1 + near * 3) * 2) / 2
      waves.push({ key: `${opacity}|${width}`, x, y, len })
    }
    const wavePaths = [
      ...grouped(waves, ({ x, y, len }) => `M${n(x - len / 2)} ${n(y)}h${n(len)}`),
    ].map(([key, d]) => {
      const [opacity, width] = key.split('|')
      return `<path stroke-opacity="${opacity}" stroke-width="${width}" d="${d.join('')}"/>`
    })
    const body = [
      `<rect width="${WIDTH}" height="${horizon}" fill="url(#sky)"/>`,
      `<rect y="${horizon}" width="${WIDTH}" height="${HEIGHT - horizon}" fill="url(#sea)"/>`,
      `<circle cx="640" cy="${horizon - 40}" r="70" fill="#fff0dc" fill-opacity=".9"/>`,
      `<g fill="none" stroke="#ffe4c8">${wavePaths.join('')}</g>`,
    ]
    return svg(defs.join(''), body.join(''))
  },

  dunes() {
    const defs = [
      vertical('sky', [
        [0, '#fde7c8'],
        [0.5, '#fbc58a'],
        [1, '#f39a5b'],
      ]),
    ]
    const body = [`<rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>`]
    ;['#f0a35e', '#de8442', '#c2652d', '#9a4a1f', '#6e3214'].forEach((color, i) => {
      const base = 520 + i * 120
      const shift = i * 260
      body.push(
        `<path fill="${color}" d="M0 ${HEIGHT}L0 ${base + 60}C${380 + shift} ${base - 140} ${760 - shift / 2} ${base + 160} 1180 ${base - 20}C1480 ${base - 120} 1700 ${base + 80} ${WIDTH} ${base - 40}L${WIDTH} ${HEIGHT}Z"/>`,
      )
    })
    return svg(defs.join(''), body.join(''))
  },
}
