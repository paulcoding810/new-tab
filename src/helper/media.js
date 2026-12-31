const THUMB_WIDTH = 480
const SAMPLE_WIDTH = 64

const toHex = (rgb) => '#' + rgb.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('')

// Most common 4-bit-per-channel bucket, averaged to its exact color
export const dominantColor = ({ data }) => {
  const buckets = new Map()
  let best = null
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4)
    const b = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 }
    b.count++
    b.r += data[i]
    b.g += data[i + 1]
    b.b += data[i + 2]
    buckets.set(key, b)
    if (!best || b.count > best.count) best = b
  }
  return best ? toHex([best.r / best.count, best.g / best.count, best.b / best.count]) : null
}

export const isLightColor = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.5
}

const drawScaled = (bitmap, width) => {
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width))
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  return canvas
}

// createImageBitmap can't decode SVG, but an <img> can
async function decodeSvg(blob) {
  const url = URL.createObjectURL(blob)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const height = img.naturalWidth
      ? Math.max(1, Math.round((img.naturalHeight * THUMB_WIDTH) / img.naturalWidth))
      : Math.round((THUMB_WIDTH * 9) / 16)
    const canvas = new OffscreenCanvas(THUMB_WIDTH, height)
    canvas.getContext('2d').drawImage(img, 0, 0, THUMB_WIDTH, height)
    return await createImageBitmap(canvas)
  } finally {
    URL.revokeObjectURL(url)
  }
}

const decode = (blob) =>
  blob.type === 'image/svg+xml'
    ? decodeSvg(blob)
    : createImageBitmap(blob, { resizeWidth: THUMB_WIDTH, resizeQuality: 'medium' })

// Returns { color, thumb } for images; nulls for anything else
export async function analyzeMedia(blob) {
  if (!blob?.type.startsWith('image')) return { color: null, thumb: null }

  const bitmap = await decode(blob)
  try {
    const thumb = await drawScaled(bitmap, THUMB_WIDTH).convertToBlob({
      type: 'image/webp',
      quality: 0.8,
    })
    const sample = drawScaled(bitmap, SAMPLE_WIDTH)
    const pixels = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height)
    return { color: dominantColor(pixels), thumb }
  } finally {
    bitmap.close()
  }
}
