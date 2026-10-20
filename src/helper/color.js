import ColorThief from 'colorthief'

const colorThief = new ColorThief()
const SAMPLE_WIDTH = 100

const rgbToHex = (rgb) => '#' + rgb.map((x) => x.toString(16).padStart(2, '0')).join('')

export async function getDominantColor(blob) {
  if (!blob?.type.startsWith('image')) return null
  const bitmap = await createImageBitmap(blob, { resizeWidth: SAMPLE_WIDTH, resizeQuality: 'low' })
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height)
  const ctx = canvas.getContext('2d')
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const rgb = colorThief.getColor(ctx.getImageData(0, 0, canvas.width, canvas.height))
  return rgb ? rgbToHex(rgb) : null
}
