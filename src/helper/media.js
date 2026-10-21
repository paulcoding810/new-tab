const THUMB_WIDTH = 480
const SAMPLE_WIDTH = 32

const averageLuminance = ({ data }) => {
  let sum = 0
  for (let i = 0; i < data.length; i += 4) {
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]
  }
  return sum / (data.length / 4) / 255
}

const drawScaled = (bitmap, width) => {
  const height = Math.max(1, Math.round((bitmap.height * width) / bitmap.width))
  const canvas = new OffscreenCanvas(width, height)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, width, height)
  return canvas
}

// Returns { luminance (0-1), thumb } for images; nulls for anything else
export async function analyzeMedia(blob) {
  if (!blob?.type.startsWith('image')) return { luminance: null, thumb: null }

  const bitmap = await createImageBitmap(blob, {
    resizeWidth: THUMB_WIDTH,
    resizeQuality: 'medium',
  })
  try {
    const thumb = await drawScaled(bitmap, THUMB_WIDTH).convertToBlob({
      type: 'image/webp',
      quality: 0.8,
    })
    const sample = drawScaled(bitmap, SAMPLE_WIDTH)
    const pixels = sample.getContext('2d').getImageData(0, 0, sample.width, sample.height)
    return { luminance: averageLuminance(pixels), thumb }
  } finally {
    bitmap.close()
  }
}
