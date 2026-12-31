import { useRef, useState } from 'react'
import { showToast } from '../components/Toast'
import { createBackup, restoreBackup } from '../helper/backup'
import { buttonClass, Card, icons } from './ui'
import { downloadBlob } from './utils'

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`

const today = () => new Date().toISOString().slice(0, 10)

const BackupSection = ({ beforeRestore, onRestored }) => {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const fileInput = useRef(null)

  const run = async (task) => {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (err) {
      console.error('[Backup]:', err)
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const exportBackup = () =>
    run(async () => {
      downloadBlob(await createBackup(), `new-tab-backup-${today()}.newtab-backup`)
    })

  const importBackup = (file) =>
    run(async () => {
      const { added, skipped } = await restoreBackup(file, { beforeAdding: beforeRestore })
      onRestored?.()
      showToast(
        skipped
          ? `Restored ${plural(added, 'wallpaper')} and settings. Skipped ${skipped} already in your library.`
          : `Restored ${plural(added, 'wallpaper')} and settings`,
      )
    })

  return (
    <Card className="p-5">
      <p className="text-sm text-gray-600 dark:text-gray-300">
        Save your wallpapers and settings to one file, then restore it after reinstalling or on
        another computer. Restoring adds wallpapers you don't have and replaces your settings.
      </p>
      <div className="flex flex-wrap gap-2 mt-4">
        <button className={buttonClass.primary} onClick={exportBackup} disabled={busy}>
          <icons.download /> Export backup
        </button>
        <button
          className={buttonClass.secondary}
          onClick={() => fileInput.current.click()}
          disabled={busy}
        >
          <icons.upload /> Restore from backup
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".newtab-backup"
          aria-label="Backup file"
          className="hidden"
          onChange={(event) => {
            const [file] = event.target.files
            event.target.value = ''
            if (file) importBackup(file)
          }}
        />
      </div>
      {error && (
        <p className="p-3 mt-4 text-sm text-red-700 rounded-lg bg-red-50 dark:bg-red-950 dark:text-red-300">
          {error}
        </p>
      )}
    </Card>
  )
}

export default BackupSection
