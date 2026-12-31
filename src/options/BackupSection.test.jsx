import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Toast, toastRef } from '../components/Toast'
import * as backup from '../helper/backup'
import BackupSection from './BackupSection'
import * as utils from './utils'

const renderSection = (props) =>
  render(
    <>
      <BackupSection {...props} />
      <Toast ref={toastRef} />
    </>,
  )

const chooseFile = (file) =>
  fireEvent.change(screen.getByLabelText('Backup file'), { target: { files: [file] } })

describe('BackupSection', () => {
  beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => {}))

  it('downloads a dated backup file', async () => {
    const blob = new Blob(['backup'])
    vi.spyOn(backup, 'createBackup').mockResolvedValue(blob)
    const download = vi.spyOn(utils, 'downloadBlob').mockImplementation(() => {})
    renderSection()

    fireEvent.click(screen.getByText('Export backup'))

    await waitFor(() =>
      expect(download).toHaveBeenCalledWith(
        blob,
        expect.stringMatching(/^new-tab-backup-\d{4}-\d{2}-\d{2}\.newtab-backup$/),
      ),
    )
  })

  it('restores a chosen file, refreshes the library and reports what happened', async () => {
    const restore = vi.spyOn(backup, 'restoreBackup').mockResolvedValue({ added: 3, skipped: 1 })
    const onRestored = vi.fn()
    const beforeRestore = vi.fn()
    renderSection({ beforeRestore, onRestored })
    const file = new File(['x'], 'b.newtab-backup')

    chooseFile(file)

    await waitFor(() => expect(onRestored).toHaveBeenCalled())
    expect(restore).toHaveBeenCalledWith(file, { beforeAdding: beforeRestore })
    expect(screen.getByRole('status').textContent).toBe(
      'Restored 3 wallpapers and settings. Skipped 1 already in your library.',
    )
  })

  it('shows why a restore failed', async () => {
    vi.spyOn(backup, 'restoreBackup').mockRejectedValue(
      new Error("That file isn't a New Tab backup."),
    )
    const onRestored = vi.fn()
    renderSection({ onRestored })

    chooseFile(new File(['x'], 'photo.jpg'))

    expect(await screen.findByText("That file isn't a New Tab backup.")).toBeTruthy()
    expect(onRestored).not.toHaveBeenCalled()
  })
})
