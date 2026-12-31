import { afterEach, describe, expect, it, vi } from 'vitest'
import { analyzeMedia, dominantColor, isLightColor } from './media'

const pixels = (...colors) => ({ data: Uint8ClampedArray.from(colors.flat()) })

describe('dominantColor', () => {
  it('returns the most common color', () => {
    const red = [255, 0, 0, 255]
    const blue = [0, 0, 255, 255]
    expect(dominantColor(pixels(red, red, blue))).toBe('#ff0000')
  })

  it('averages shades that fall in the same bucket', () => {
    expect(dominantColor(pixels([16, 32, 48, 255], [18, 34, 50, 255]))).toBe('#112131')
  })

  it('ignores mostly transparent pixels', () => {
    const clearRed = [255, 0, 0, 0]
    const green = [0, 255, 0, 255]
    expect(dominantColor(pixels(clearRed, clearRed, green))).toBe('#00ff00')
  })

  it('returns null when every pixel is transparent', () => {
    expect(dominantColor(pixels([255, 255, 255, 0]))).toBeNull()
  })
})

describe('isLightColor', () => {
  it.each([
    ['#ffffff', true],
    ['#ffff00', true],
    ['#000000', false],
    ['#0000ff', false],
    ['#1e3a8a', false],
  ])('%s → %s', (hex, expected) => {
    expect(isLightColor(hex)).toBe(expected)
  })
})

describe('analyzeMedia', () => {
  it('skips non-image blobs', async () => {
    const video = new Blob([], { type: 'video/mp4' })
    expect(await analyzeMedia(video)).toEqual({ color: null, thumb: null })
  })

  it('skips missing blobs', async () => {
    expect(await analyzeMedia(undefined)).toEqual({ color: null, thumb: null })
  })

  describe('SVG', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
      delete URL.createObjectURL
      delete URL.revokeObjectURL
    })

    it('draws it through an image, since createImageBitmap cannot decode SVG', async () => {
      const drawn = []
      class FakeCanvas {
        constructor(width, height) {
          Object.assign(this, { width, height })
        }
        getContext() {
          return {
            drawImage: (source, x, y, width, height) => drawn.push({ source, width, height }),
            getImageData: () => ({ data: new Uint8ClampedArray([14, 165, 233, 255]) }),
          }
        }
        convertToBlob = async () => new Blob(['thumb'], { type: 'image/webp' })
      }
      const image = { naturalWidth: 1600, naturalHeight: 900, decode: async () => {} }
      const createImageBitmap = vi.fn(async (source) => ({ ...source, close: () => {} }))
      vi.stubGlobal('OffscreenCanvas', FakeCanvas)
      vi.stubGlobal(
        'Image',
        vi.fn(() => image),
      )
      vi.stubGlobal('createImageBitmap', createImageBitmap)
      URL.createObjectURL = () => 'blob:svg'
      const revoke = (URL.revokeObjectURL = vi.fn())
      const svg = new Blob(['<svg/>'], { type: 'image/svg+xml' })

      const result = await analyzeMedia(svg)

      expect(image.src).toBe('blob:svg')
      expect(drawn[0]).toEqual({ source: image, width: 480, height: 270 })
      expect(createImageBitmap).not.toHaveBeenCalledWith(svg, expect.anything())
      expect(result.color).toBe('#0ea5e9')
      expect(result.thumb.type).toBe('image/webp')
      expect(revoke).toHaveBeenCalledWith('blob:svg')
    })
  })
})
