import ColorThief from 'colorthief'

const colorThief = new ColorThief()
const THUMB_WIDTH = 480
const COLOR_SAMPLE_WIDTH = 100

const rgbToHex = (rgb) => '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('')

const drawScaled = (bitmap, width) => {
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width))
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  return canvas
}

// Returns { color, thumb } for images; nulls for anything else
export async function analyzeMedia(blob) {
  if (!blob?.type.startsWith('image')) return { color: null, thumb: null }

  const bitmap = await createImageBitmap(blob, {
    resizeWidth: THUMB_WIDTH,
    resizeQuality: 'medium',
  })
  try {
    const thumb = await drawScaled(bitmap, THUMB_WIDTH).convertToBlob({
      type: 'image/webp',
      quality: 0.8,
    })
    const sample = drawScaled(bitmap, COLOR_SAMPLE_WIDTH)
    const pixels = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height)
    const rgb = colorThief.getColor(pixels)
    return { color: rgb ? rgbToHex(rgb) : null, thumb }
  } finally {
    bitmap.close()
  }
}
