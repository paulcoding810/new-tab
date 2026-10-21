import { describe, expect, it } from 'vitest'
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
})
