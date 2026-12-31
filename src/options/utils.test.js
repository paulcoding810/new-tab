import { describe, expect, it } from 'vitest'
import { downloadName } from './utils'

const item = (type) => ({ id: 4, blob: new Blob(['x'], { type }) })

describe('downloadName', () => {
  it('names the file after the wallpaper with an extension for its type', () => {
    expect(downloadName(item('image/jpeg'))).toBe('wallpaper-4.jpg')
    expect(downloadName(item('image/png'))).toBe('wallpaper-4.png')
    expect(downloadName(item('image/svg+xml'))).toBe('wallpaper-4.svg')
    expect(downloadName(item('video/mp4'))).toBe('wallpaper-4.mp4')
    expect(downloadName(item('video/webm;codecs=vp9'))).toBe('wallpaper-4.webm')
  })

  it('leaves the extension off when the type is unknown', () => {
    expect(downloadName(item(''))).toBe('wallpaper-4')
  })
})
