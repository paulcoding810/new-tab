import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Toast, toastRef } from '../components/Toast'
import { db, settingsStorage } from '../helper'
import { analyzeMedia } from '../helper/media'
import { pendingDeleteIds } from '../helper/pendingDeletes'
import MediaSection from './MediaSection'

const UNDO_MS = 6000

vi.mock('../helper/media', async (importOriginal) => ({
  ...(await importOriginal()),
  analyzeMedia: vi.fn(async () => ({ color: '#000000', thumb: null })),
}))

const renderSection = (appliedId) =>
  render(
    <>
      <MediaSection appliedId={appliedId} />
      <Toast ref={toastRef} />
    </>,
  )

const cards = () => screen.queryAllByText(/^(Apply|Applied)$/)

describe('MediaSection', () => {
  let ids
  beforeEach(async () => {
    // fake-indexeddb can't clone jsdom Blobs, so store records without them
    const realAdd = db.add.bind(db)
    vi.spyOn(db, 'add').mockImplementation(({ blob, ...record }) => realAdd(record))
    await db.clear()
    ids = [
      await db.add({ url: 'https://a.test/1.png' }),
      await db.add({ url: 'https://a.test/2.png' }),
    ]
    await settingsStorage.setValue({ mediaId: ids[0], maxBlobSize: 1_000_000 })
  })
  afterEach(() => vi.useRealTimers())

  it('marks whichever wallpaper settings say is applied', async () => {
    const { rerender } = renderSection(ids[0])
    await waitFor(() => expect(screen.getByText('Applied')).toBeTruthy())

    rerender(
      <>
        <MediaSection appliedId={null} />
        <Toast ref={toastRef} />
      </>,
    )

    expect(screen.queryByText('Applied')).toBeNull()
  })

  it('shows a wallpaper added and applied from the context menu', async () => {
    const { rerender } = renderSection(ids[0])
    await waitFor(() => expect(cards()).toHaveLength(2))

    const added = await db.add({ url: 'https://site.test/menu.jpg' })
    rerender(
      <>
        <MediaSection appliedId={added} />
        <Toast ref={toastRef} />
      </>,
    )

    await waitFor(() => expect(cards()).toHaveLength(3))
    expect(screen.getByText('Applied')).toBeTruthy()
  })

  it('links web wallpapers to their source but not uploaded files', async () => {
    await db.add({ url: 'file://sha256-abc' })
    renderSection(ids[0])
    await waitFor(() => expect(cards()).toHaveLength(3))

    const links = screen.getAllByRole('link', { name: 'Open source page' })
    expect(links.map((a) => a.getAttribute('href')).sort()).toEqual([
      'https://a.test/1.png',
      'https://a.test/2.png',
    ])
    expect(links[0].getAttribute('target')).toBe('_blank')
  })

  it('shows how much space the library uses', async () => {
    URL.createObjectURL = vi.fn(() => 'blob:x')
    URL.revokeObjectURL = vi.fn()
    const mb = (n) => new Blob([new Uint8Array(n * 1024 * 1024)], { type: 'image/png' })
    vi.spyOn(db, 'getAll').mockResolvedValue([
      { id: 1, url: 'a', blob: mb(2), thumb: mb(1) },
      { id: 2, url: 'b', blob: mb(3), thumb: null },
    ])
    renderSection(1)

    expect(await screen.findByText('6.00 MB used')).toBeTruthy()
  })

  it('explains the other ways to add wallpapers', async () => {
    renderSection(ids[0])
    await waitFor(() => expect(cards()).toHaveLength(2))

    expect(screen.getByText('Set as NewTab background')).toBeTruthy()
    expect(screen.getByText(/anywhere on this page/)).toBeTruthy()
    expect(screen.getByText(/Videos work too/)).toBeTruthy()
  })

  it('restarts the rotation interval when a wallpaper is applied', async () => {
    await settingsStorage.update({ rotation: 'day', rotatedAt: 0 })
    renderSection(ids[0])
    await waitFor(() => expect(cards()).toHaveLength(2))

    fireEvent.click(screen.getByText('Apply'))

    await waitFor(async () => expect(await settingsStorage.get('mediaId')).toBe(ids[1]))
    expect(Date.now() - (await settingsStorage.get('rotatedAt'))).toBeLessThan(1000)
  })

  describe('thumbnail backfill', () => {
    const image = new Blob(['x'], { type: 'image/png' })

    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:x')
      URL.revokeObjectURL = vi.fn()
    })

    it('does not write back a record deleted while its thumbnail was being made', async () => {
      await db.clear()
      const id = await db.add({ url: 'old' })
      vi.spyOn(db, 'getAll').mockResolvedValue([{ id, url: 'old', blob: image }])
      let finish
      analyzeMedia.mockImplementationOnce(
        () => new Promise((resolve) => (finish = () => resolve({ color: '#fff', thumb: null }))),
      )

      renderSection(null)
      await waitFor(() => expect(finish).toBeDefined())
      await db.delete(id)
      finish()
      await new Promise((r) => setTimeout(r, 50))

      expect(await db.get(id)).toBeUndefined()
    })

    it('skips a record that is waiting to be deleted', async () => {
      const update = vi.spyOn(db, 'update')
      vi.spyOn(db, 'getAll').mockResolvedValue([{ id: ids[1], url: 'x', blob: image }])
      let finish
      analyzeMedia.mockImplementationOnce(
        () => new Promise((resolve) => (finish = () => resolve({ color: '#fff', thumb: null }))),
      )

      renderSection(null)
      await waitFor(() => expect(cards()).toHaveLength(1))
      await waitFor(() => expect(finish).toBeDefined())
      fireEvent.click(screen.getByTitle('Delete'))
      finish()
      await new Promise((r) => setTimeout(r, 50))

      expect(update).not.toHaveBeenCalled()
    })
  })

  describe('delete', () => {
    it('hides the card at once but keeps the data during the undo window', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])

      expect(cards()).toHaveLength(1)
      expect(screen.getByRole('status').textContent).toContain('Wallpaper deleted')
      expect(await db.getAll()).toHaveLength(2)
    })

    it('tells the new tab which wallpapers are waiting to be deleted', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      await waitFor(async () => expect(await pendingDeleteIds()).toEqual([ids[1]]))

      fireEvent.click(screen.getByText('Undo'))
      await waitFor(async () => expect(await pendingDeleteIds()).toEqual([]))
    })

    it('restores the card when Undo is clicked', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      fireEvent.click(screen.getAllByTitle('Delete')[0])
      fireEvent.click(screen.getByText('Undo'))
      act(() => vi.advanceTimersByTime(UNDO_MS))
      vi.useRealTimers()

      await waitFor(() => expect(cards()).toHaveLength(2))
      expect(await db.getAll()).toHaveLength(2)
    })

    it('deletes for real and clears the applied wallpaper once the window closes', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(screen.getByText('Applied')).toBeTruthy())

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      // Newest first, so the applied (first-added) item is the last card
      const deleteButtons = screen.getAllByTitle('Delete')
      fireEvent.click(deleteButtons[deleteButtons.length - 1])
      act(() => vi.advanceTimersByTime(UNDO_MS))
      vi.useRealTimers()

      await waitFor(async () => expect(await db.getAll()).toHaveLength(1))
      expect(await settingsStorage.get('mediaId')).toBeNull()
    })

    it('cancels the delete when the wallpaper is applied from elsewhere', async () => {
      const { rerender } = renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      fireEvent.click(screen.getAllByTitle('Delete')[0])
      rerender(
        <>
          <MediaSection appliedId={ids[1]} />
          <Toast ref={toastRef} />
        </>,
      )
      act(() => vi.advanceTimersByTime(UNDO_MS))
      vi.useRealTimers()

      await waitFor(() => expect(cards()).toHaveLength(2))
      expect(screen.getByText('Applied')).toBeTruthy()
      expect(screen.queryByText('Undo')).toBeNull()
      expect(await db.getAll()).toHaveLength(2)
    })

    it('keeps Undo when another action shows a toast during the window', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      fireEvent.click(screen.getByText('Applied'))
      await screen.findByText('Changes applied successfully')
      fireEvent.click(screen.getByText('Undo'))

      await waitFor(() => expect(cards()).toHaveLength(2))
      expect(await db.getAll()).toHaveLength(2)
    })

    it('keeps Undo while other deletes are still pending', async () => {
      const { rerender } = renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      for (const button of screen.getAllByTitle('Delete')) fireEvent.click(button)
      rerender(
        <>
          <MediaSection appliedId={ids[1]} />
          <Toast ref={toastRef} />
        </>,
      )

      await waitFor(() => expect(cards()).toHaveLength(1))
      expect(screen.getByText('Undo')).toBeTruthy()
    })

    it('undoes every delete made in a row', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      fireEvent.click(screen.getAllByTitle('Delete')[0])
      act(() => vi.advanceTimersByTime(4000))
      fireEvent.click(screen.getAllByTitle('Delete')[0])
      expect(screen.getByRole('status').textContent).toContain('2 wallpapers deleted')

      act(() => vi.advanceTimersByTime(4000))
      fireEvent.click(screen.getByText('Undo'))
      act(() => vi.advanceTimersByTime(UNDO_MS))
      vi.useRealTimers()

      await waitFor(() => expect(cards()).toHaveLength(2))
      expect(await db.getAll()).toHaveLength(2)
    })

    it('deletes pending wallpapers right away and drops Undo before a restore', async () => {
      const library = createRef()
      render(
        <>
          <MediaSection ref={library} appliedId={ids[0]} />
          <Toast ref={toastRef} />
        </>,
      )
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      await act(() => library.current.commitPendingDeletes())

      expect((await db.getAll()).map((record) => record.id)).toEqual([ids[0]])
      expect(screen.queryByText('Undo')).toBeNull()
    })

    it('hands pending deletes to the background when the page is hidden', async () => {
      const sendMessage = vi.spyOn(chrome.runtime, 'sendMessage')
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      window.dispatchEvent(new Event('pagehide'))

      expect(sendMessage).toHaveBeenCalledWith({ type: 'DELETE_MEDIA', ids: [ids[1]] })
    })

    it('hands pending deletes to the background on unmount, once', async () => {
      const sendMessage = vi.spyOn(chrome.runtime, 'sendMessage')
      const { unmount } = renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      window.dispatchEvent(new Event('pagehide'))
      unmount()

      expect(sendMessage).toHaveBeenCalledTimes(1)
    })
  })

  describe('upload', () => {
    const upload = (files) =>
      fireEvent.change(document.querySelector('input[type=file]'), { target: { files } })

    it('restores a file that is waiting to be deleted instead of skipping it', async () => {
      const sendMessage = vi.spyOn(chrome.runtime, 'sendMessage')
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))
      const file = () => new File(['pixels'], 'cat.png', { type: 'image/png' })
      upload([file()])
      await waitFor(() => expect(cards()).toHaveLength(3))

      fireEvent.click(screen.getAllByTitle('Delete')[0])
      expect(cards()).toHaveLength(2)
      upload([file()])

      await waitFor(() => expect(cards()).toHaveLength(3))
      expect(screen.getAllByRole('status').map((el) => el.textContent)).toContain(
        'Restored 1 wallpaper',
      )
      expect(screen.queryByText('Undo')).toBeNull()
      window.dispatchEvent(new Event('pagehide'))
      expect(sendMessage).not.toHaveBeenCalled()
    })

    it('skips files whose content is already in the library', async () => {
      renderSection(ids[0])
      await waitFor(() => expect(cards()).toHaveLength(2))

      upload([new File(['pixels'], 'cat.png', { type: 'image/png' })])
      await waitFor(() => expect(cards()).toHaveLength(3))

      upload([
        new File(['pixels'], 'cat (1).png', { type: 'image/png' }),
        new File(['other'], 'dog.png', { type: 'image/png' }),
      ])

      await waitFor(() => expect(cards()).toHaveLength(4))
      expect(screen.getByRole('status').textContent).toBe('Skipped 1 file already in your library')
    })
  })
})
