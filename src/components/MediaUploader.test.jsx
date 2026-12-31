import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import MediaUploader from './MediaUploader'

const paste = (files) => {
  const event = new Event('paste', { bubbles: true })
  event.clipboardData = { items: files.map((file) => ({ getAsFile: () => file })) }
  document.dispatchEvent(event)
}

describe('MediaUploader', () => {
  it('mentions drag and paste next to the file picker', () => {
    render(<MediaUploader onFiles={vi.fn()} />)
    expect(screen.getByText(/paste a copied image anywhere/)).toBeTruthy()
    expect(screen.getByLabelText('choose files')).toBeTruthy()
  })

  it('accepts images pasted anywhere on the page', () => {
    const onFiles = vi.fn()
    render(<MediaUploader onFiles={onFiles} />)
    const image = new File(['x'], 'shot.png', { type: 'image/png' })

    paste([image, new File(['t'], 'notes.txt', { type: 'text/plain' })])

    expect(onFiles).toHaveBeenCalledWith([image])
  })

  it('accepts dropped videos', () => {
    const onFiles = vi.fn()
    const { container } = render(<MediaUploader onFiles={onFiles} />)
    const video = new File(['v'], 'clip.mp4', { type: 'video/mp4' })

    fireEvent.drop(container.firstChild, { dataTransfer: { files: [video] } })

    expect(onFiles).toHaveBeenCalledWith([video])
  })
})
