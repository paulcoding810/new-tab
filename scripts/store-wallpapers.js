const rng = (seed) => () => {
  seed |= 0
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

const mix = (a, b, t) => {
  const pa = a.match(/\w\w/g).map((h) => parseInt(h, 16))
  const pb = b.match(/\w\w/g).map((h) => parseInt(h, 16))
  return `rgb(${pa.map((v, i) => Math.round(v + (pb[i] - v) * t)).join(',')})`
}

const vertical = (ctx, h, stops, y0 = 0, y1 = h) => {
  const g = ctx.createLinearGradient(0, y0, 0, y1)
  stops.forEach(([at, color]) => g.addColorStop(at, color))
  return g
}

const ridge = (ctx, w, h, base, amp, seed, color, step = 8) => {
  const r = rng(seed)
  const phases = [r() * 6, r() * 6, r() * 6]
  ctx.beginPath()
  ctx.moveTo(0, h)
  for (let x = 0; x <= w + step; x += step) {
    const y =
      base -
      amp *
        (0.55 * Math.sin(x / 310 + phases[0]) +
          0.3 * Math.sin(x / 130 + phases[1]) +
          0.15 * Math.sin(x / 47 + phases[2]) +
          0.08 * (r() - 0.5))
    ctx.lineTo(x, y)
  }
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
}

const pine = (ctx, x, baseY, height, color) => {
  const width = height * 0.42
  ctx.fillStyle = color
  for (let i = 0; i < 4; i++) {
    const top = baseY - height + (i * height) / 5
    const span = (width * (i + 1.4)) / 4.4
    ctx.beginPath()
    ctx.moveTo(x, top)
    ctx.lineTo(x - span, top + height / 2.6)
    ctx.lineTo(x + span, top + height / 2.6)
    ctx.closePath()
    ctx.fill()
  }
  ctx.fillRect(x - height * 0.02, baseY - height * 0.12, height * 0.04, height * 0.14)
}

const WALLPAPERS = {
  sunset(ctx, w, h) {
    ctx.fillStyle = vertical(ctx, h, [
      [0, '#1b1040'],
      [0.38, '#7b2c6b'],
      [0.62, '#e0607e'],
      [0.8, '#f7a46b'],
    ])
    ctx.fillRect(0, 0, w, h)
    const glow = ctx.createRadialGradient(1290, 690, 20, 1290, 690, 520)
    glow.addColorStop(0, 'rgba(255,226,160,0.95)')
    glow.addColorStop(0.18, 'rgba(255,190,120,0.55)')
    glow.addColorStop(1, 'rgba(255,150,120,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#fff1c9'
    ctx.beginPath()
    ctx.arc(1290, 690, 92, 0, Math.PI * 2)
    ctx.fill()
    const layers = 5
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      ridge(ctx, w, h, 640 + i * 95, 170 - i * 22, 11 + i * 7, mix('a3507a', '160a24', t))
    }
  },

  aurora(ctx, w, h) {
    ctx.fillStyle = vertical(ctx, h, [
      [0, '#020617'],
      [0.55, '#0b1d3a'],
      [1, '#0d3340'],
    ])
    ctx.fillRect(0, 0, w, h)
    const r = rng(7)
    for (let i = 0; i < 520; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.75})`
      const size = r() < 0.93 ? 1.2 : 2.4
      ctx.fillRect(r() * w, r() * h * 0.75, size, size)
    }
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.filter = 'blur(38px)'
    const bands = [
      ['rgba(52,211,153,0.4)', 250, 110, 0.4],
      ['rgba(45,212,191,0.28)', 400, 90, 1.7],
      ['rgba(129,140,248,0.35)', 240, 70, 3.1],
      ['rgba(52,211,153,0.22)', 180, 60, 4.4],
    ]
    for (const [color, base, amp, phase] of bands) {
      ctx.strokeStyle = color
      ctx.lineWidth = 120
      ctx.beginPath()
      for (let x = -100; x <= w + 100; x += 20) {
        const y = base + amp * Math.sin(x / 260 + phase) + 40 * Math.sin(x / 90 + phase * 2)
        x === -100 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
    ctx.restore()
    ridge(ctx, w, h, 900, 70, 3, '#06101f')
    const trees = rng(5)
    for (let x = -20; x < w + 40; x += 18 + trees() * 26) {
      pine(ctx, x, 1000 + trees() * 40, 90 + trees() * 120, '#020814')
    }
    ctx.fillStyle = '#020814'
    ctx.fillRect(0, 1030, w, h - 1030)
  },

  forest(ctx, w, h) {
    ctx.fillStyle = vertical(ctx, h, [
      [0, '#d7e3ea'],
      [0.6, '#eef2f3'],
      [1, '#c9d6dc'],
    ])
    ctx.fillRect(0, 0, w, h)
    const layers = 5
    for (let i = 0; i < layers; i++) {
      const t = i / (layers - 1)
      const color = mix('b4c6cf', '1c2b30', t)
      const r = rng(31 + i)
      const baseY = 560 + i * 120
      ridge(ctx, w, h, baseY + 40, 30, 50 + i, color)
      for (let x = -30; x < w + 60; x += 22 + r() * (40 - i * 4)) {
        pine(ctx, x, baseY + 50 + r() * 30, 110 + i * 45 + r() * 90, color)
      }
      ctx.fillStyle = vertical(
        ctx,
        h,
        [
          [0, 'rgba(238,242,243,0)'],
          [1, 'rgba(238,242,243,0.55)'],
        ],
        baseY - 160,
        baseY + 80,
      )
      if (i < layers - 1) ctx.fillRect(0, baseY - 160, w, 240)
    }
  },

  ocean(ctx, w, h) {
    const horizon = 640
    ctx.fillStyle = vertical(
      ctx,
      h,
      [
        [0, '#7fb3e6'],
        [0.45, '#c9b8e8'],
        [1, '#ffd2b0'],
      ],
      0,
      horizon,
    )
    ctx.fillRect(0, 0, w, horizon)
    ctx.fillStyle = vertical(
      ctx,
      h,
      [
        [0, '#5b7fb8'],
        [1, '#0f2a55'],
      ],
      horizon,
      h,
    )
    ctx.fillRect(0, horizon, w, h - horizon)
    ctx.fillStyle = 'rgba(255,240,220,0.9)'
    ctx.beginPath()
    ctx.arc(640, horizon - 40, 70, 0, Math.PI * 2)
    ctx.fill()
    const r = rng(17)
    for (let i = 0; i < 260; i++) {
      const y = horizon + 6 + Math.pow(r(), 1.6) * (h - horizon)
      const near = (y - horizon) / (h - horizon)
      const len = 30 + near * 260 * r()
      const x = 640 + (r() - 0.5) * (160 + near * 900)
      ctx.strokeStyle = `rgba(255,228,200,${0.15 + (1 - near) * 0.5})`
      ctx.lineWidth = 1 + near * 3
      ctx.beginPath()
      ctx.moveTo(x - len / 2, y)
      ctx.lineTo(x + len / 2, y)
      ctx.stroke()
    }
  },

  dunes(ctx, w, h) {
    ctx.fillStyle = vertical(ctx, h, [
      [0, '#fde7c8'],
      [0.5, '#fbc58a'],
      [1, '#f39a5b'],
    ])
    ctx.fillRect(0, 0, w, h)
    const colors = ['#f0a35e', '#de8442', '#c2652d', '#9a4a1f', '#6e3214']
    colors.forEach((color, i) => {
      const base = 520 + i * 120
      const shift = i * 260
      ctx.beginPath()
      ctx.moveTo(0, h)
      ctx.lineTo(0, base + 60)
      ctx.bezierCurveTo(380 + shift, base - 140, 760 - shift / 2, base + 160, 1180, base - 20)
      ctx.bezierCurveTo(1480, base - 120, 1700, base + 80, w, base - 40)
      ctx.lineTo(w, h)
      ctx.closePath()
      ctx.fillStyle = color
      ctx.fill()
    })
  },
}
