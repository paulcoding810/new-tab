import { fireEvent, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import Background from './Background'

const image = new Blob(['img'], { type: 'image/png' })
const video = new Blob(['vid'], { type: 'video/mp4' })

describe('Background', () => {
  let n
  beforeEach(() => {
    n = 0
    URL.createObjectURL = vi.fn(() => `blob:${n++}`)
    URL.revokeObjectURL = vi.fn()
  })

  it('renders an image for image blobs', () => {
    const { container } = render(<Background blob={image} />)
    expect(container.querySelector('img').getAttribute('src')).toBe('blob:0')
  })

  it('renders a muted looping video for video blobs', () => {
    const { container } = render(<Background blob={video} autoPlay={false} preload="metadata" />)
    const el = container.querySelector('video')
    expect(el.getAttribute('src')).toBe('blob:0')
    expect(el.muted).toBe(true)
    expect(el.loop).toBe(true)
    expect(el.autoplay).toBe(false)
    expect(el.getAttribute('preload')).toBe('metadata')
  })

  it('renders nothing without a blob or for unsupported types', () => {
    expect(render(<Background />).container.innerHTML).toBe('')
    const text = new Blob(['x'], { type: 'text/plain' })
    expect(render(<Background blob={text} />).container.innerHTML).toBe('')
  })

  it('creates one object URL per blob across re-renders', () => {
    const { rerender } = render(<Background blob={image} blur={0} />)
    rerender(<Background blob={image} blur={50} />)
    rerender(<Background blob={image} blur={100} />)

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
  })

  it('revokes the old URL when the blob changes and on unmount', () => {
    const other = new Blob(['other'], { type: 'image/png' })
    const { rerender, unmount } = render(<Background blob={image} />)

    rerender(<Background blob={other} />)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:0')

    unmount()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1')
  })

  it('keeps a live URL when StrictMode mounts it twice', () => {
    const { container } = render(
      <StrictMode>
        <Background blob={image} />
      </StrictMode>,
    )
    const src = container.querySelector('img').getAttribute('src')
    const revoked = URL.revokeObjectURL.mock.calls.map(([url]) => url)
    expect(revoked).not.toContain(src)
  })

  it('applies no filter and passes size through when blur is 0', () => {
    const { container } = render(<Background blob={image} width="100%" height="50%" />)
    const { style } = container.querySelector('img')
    expect(style.filter).toBe('')
    expect(style.width).toBe('100%')
    expect(style.height).toBe('50%')
    expect(style.transform).toBe('')
  })

  it('blurs at full size for small blur values', () => {
    const { container } = render(<Background blob={image} blur={25} />)
    const { style } = container.querySelector('img')
    expect(style.filter).toBe('blur(5px)')
    expect(style.transform).toBe('')
  })

  it('blurs a downscaled copy and scales it back up for large blur values', () => {
    const { container } = render(<Background blob={image} blur={100} />)
    const { style } = container.querySelector('img')
    expect(style.filter).toBe('blur(5px)')
    expect(style.width).toBe('25%')
    expect(style.height).toBe('25%')
    expect(style.transform).toBe('scale(4)')
  })

  it('fades the image in once it has loaded', () => {
    const { container } = render(<Background blob={new Blob(['x'], { type: 'image/png' })} />)
    const img = container.querySelector('img')
    expect(img.className).toContain('opacity-0')

    fireEvent.load(img)

    expect(img.className).toContain('opacity-100')
  })

  describe('video playback in hidden tabs', () => {
    const video = new Blob(['v'], { type: 'video/mp4' })
    const setVisibility = (state) => {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
      document.dispatchEvent(new Event('visibilitychange'))
    }

    it('pauses while the tab is hidden and resumes when it is shown', () => {
      const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
      const play = vi
        .spyOn(HTMLMediaElement.prototype, 'play')
        .mockImplementation(() => Promise.resolve())
      render(<Background blob={video} />)

      setVisibility('hidden')
      expect(pause).toHaveBeenCalledTimes(1)

      setVisibility('visible')
      expect(play).toHaveBeenCalledTimes(1)
    })

    it('leaves click-to-play previews alone', () => {
      const play = vi
        .spyOn(HTMLMediaElement.prototype, 'play')
        .mockImplementation(() => Promise.resolve())
      render(<Background blob={video} autoPlay={false} />)

      setVisibility('hidden')
      setVisibility('visible')

      expect(play).not.toHaveBeenCalled()
    })
  })

  it('fills the screen by default and can show the whole image instead', () => {
    const { container, rerender } = render(<Background blob={image} />)
    expect(container.querySelector('img').className).toContain('object-cover')

    rerender(<Background blob={image} fit="contain" />)
    expect(container.querySelector('img').className).toContain('object-contain')
  })
})
